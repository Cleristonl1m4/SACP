import sql from 'mssql';
import type { CigamRepository } from '../application/ports.js';
import { ELIGIBLE_CONTROLS, EXCLUDED_CUSTOMER_CODES, EXCLUDED_ORDER_PREFIXES, ORDER_PERIOD_LIMIT, ORDER_SEARCH_LIMIT } from '../domain/eligibility.js';
import { escapeLike } from '../domain/validation.js';
import { withDeadlockRetry } from './retry.js';
import type { EligibleItem, OrderItemRow } from '../domain/types.js';

// Constantes internas (nunca vindas do cliente): seguro interpolar no SQL.
/**
 * Item elegível: a linha principal do item (Sequencia_dia = 0) com controle elegível.
 * A FAITEMPE guarda linhas adicionais da mesma Sequencia (Sequencia_dia 1, 2…; chave única
 * Cd_pedido + Sequencia + Dt_aprovacao + Sequencia_dia + Cd_unid_de_neg). Todo item tem a linha 0,
 * e o total do pedido corresponde à soma dessas linhas; ler as demais duplicava o item na tela e
 * fazia a confirmação recusar o item (duas linhas para uma sequência).
 * Pendente de confirmação do suporte do ERP (2026-12-15).
 */
export const ELIGIBLE_ITEM_SQL = `i.Sequencia_dia = 0 AND i.Controle IN (${ELIGIBLE_CONTROLS.map((c) => `N'${c}'`).join(', ')})`;
/** Exclui os clientes fora do SACP (Cd_cliente é char(6): compara sem os espaços). */
/**
 * Pedido com pelo menos um item elegível: pedidos sem itens ou sem itens elegíveis ficam fora do SACP.
 * Mesmo critério de listEligibleItems (inclusive o JOIN com ESMATERI), para nunca listar um pedido sem linhas.
 */
/**
 * Leitura sem esperar bloqueios (NOLOCK), usada SÓ para EXIBIR (listagem da tela inicial e
 * itens do pedido): uma tela do Cigam deixada aberta no meio de uma alteração mantém locks em FAITEMPE
 * por horas e, com leitura confirmada, a tela ficava parada até o timeout. Custo aceito: pode aparecer
 * um pedido em edição no estado ainda não gravado. A confirmação da comissão (findEligibleItems)
 * continua lendo só dados gravados.
 */
const NOLOCK = 'WITH (NOLOCK)';
const HAS_ELIGIBLE_ITEM_SQL = `EXISTS (SELECT 1 FROM FAITEMPE AS i ${NOLOCK}
          INNER JOIN ESMATERI AS m ${NOLOCK} ON i.Cd_material = m.Cd_material
          WHERE i.Cd_pedido = p.Cd_pedido AND ${ELIGIBLE_ITEM_SQL})`;
const INCLUDED_CUSTOMER_ONLY_SQL = `RTRIM(p.Cd_cliente) NOT IN (${EXCLUDED_CUSTOMER_CODES.map((c) => `N'${c}'`).join(', ')})`;
/** Exclui os pedidos com prefixo fora do SACP (ex.: CT). */
const INCLUDED_ORDER_SQL = EXCLUDED_ORDER_PREFIXES.map((prefix) => `LTRIM(p.Cd_pedido) NOT LIKE N'${prefix}%'`).join(' AND ');
/** Pedido dentro do SACP: cliente não excluído e número sem prefixo excluído (lista, itens e confirmação). */
export const INCLUDED_CUSTOMER_SQL = `${INCLUDED_CUSTOMER_ONLY_SQL} AND ${INCLUDED_ORDER_SQL}`;
const JOIN_CUSTOMER = 'INNER JOIN GEEMPRES AS e ON p.Cd_cliente = e.Cd_empresa';
const JOIN_REPRESENTATIVE_ITEM_MATERIAL = `INNER JOIN GEEMPRES AS r ON p.Cd_representant = r.Cd_empresa
        INNER JOIN FAITEMPE AS i ON p.Cd_pedido = i.Cd_pedido
        INNER JOIN ESMATERI AS m ON i.Cd_material = m.Cd_material`;

/** Acesso somente leitura ao CIGAM (FAPEDIDO/GEEMPRES/FAITEMPE/ESMATERI). */
export function createCigamRepository(getPool: () => Promise<sql.ConnectionPool>): CigamRepository {
  const repository: CigamRepository = {
    async listOrders(filters) {
      const pool = await getPool();
      const periodResult = await pool.request().query(`DECLARE @today date = CAST(GETDATE() AS date);
      DECLARE @weekStart date = DATEADD(
        day,
        -(DATEDIFF(day, CONVERT(date, '19000101'), @today) % 7),
        @today
      );
      SELECT
        CONVERT(char(10), @today, 23) AS today,
        CONVERT(char(10), @weekStart, 23) AS week_start,
        @weekStart AS week_start_date,
        DATEADD(day, 1, @today) AS tomorrow;`);
      const period = periodResult.recordset[0] as {
        today: string;
        week_start: string;
        week_start_date: Date;
        tomorrow: Date;
      };
      const like = (value: string) => (value ? escapeLike(value) : null);
      // Com número de pedido informado, a busca vale para QUALQUER data (até os 100 mais recentes);
      // sem número, vale o período escolhido (até 1000 pedidos) ou, sem período, a semana atual.
      const allDates = filters.number !== '';
      const chosen = !allDates ? filters.period : undefined;
      const limit = allDates ? ORDER_SEARCH_LIMIT : chosen ? ORDER_PERIOD_LIMIT : null;
      const dayAfter = (iso: string) => new Date(Date.parse(`${iso}T00:00:00Z`) + 86_400_000);
      const result = await pool.request()
        .input('weekStart', sql.Date, chosen ? new Date(`${chosen.from}T00:00:00Z`) : period.week_start_date)
        .input('tomorrow', sql.Date, chosen ? dayAfter(chosen.to) : period.tomorrow)
        .input('number', sql.NVarChar(80), filters.exactNumber ? null : like(filters.number))
        .input('numberExact', sql.NVarChar(80), filters.exactNumber && filters.number ? filters.number : null)
        .input('representative', sql.NVarChar(250), like(filters.representative))
        .input('client', sql.NVarChar(250), like(filters.client))
        .query(`SELECT ${limit ? `TOP (${limit + 1})` : ''}
          RTRIM(CAST(p.Cd_pedido AS nvarchar(80))) AS id,
          RTRIM(CAST(p.Cd_pedido AS nvarchar(80))) AS number,
          RTRIM(CAST(p.Cd_cliente AS nvarchar(80))) AS customer_code,
          e.Nome_completo AS customer,
          CONVERT(char(10), p.Dt_pedido, 23) AS order_date,
          p.Total_pedido AS total,
          RTRIM(CAST(p.Cd_representant AS nvarchar(80))) AS representative_code,
          r.Nome_completo AS representative_name
        FROM FAPEDIDO AS p ${NOLOCK}
        INNER JOIN GEEMPRES AS e ${NOLOCK} ON p.Cd_cliente = e.Cd_empresa
        INNER JOIN GEEMPRES AS r ${NOLOCK} ON p.Cd_representant = r.Cd_empresa
        WHERE ${allDates ? 'p.Dt_pedido < @tomorrow' : 'p.Dt_pedido >= @weekStart AND p.Dt_pedido < @tomorrow'}
          AND ${INCLUDED_CUSTOMER_SQL}
          AND ${HAS_ELIGIBLE_ITEM_SQL}
          AND (@number IS NULL OR RTRIM(CAST(p.Cd_pedido AS nvarchar(80))) LIKE N'%' + @number + N'%' ESCAPE N'\\')
          AND (@numberExact IS NULL OR RTRIM(CAST(p.Cd_pedido AS nvarchar(80))) = @numberExact)
          AND (@representative IS NULL
            OR RTRIM(CAST(p.Cd_representant AS nvarchar(80))) LIKE N'%' + @representative + N'%' ESCAPE N'\\'
            OR r.Nome_completo LIKE N'%' + @representative + N'%' ESCAPE N'\\')
          AND (@client IS NULL
            OR RTRIM(CAST(p.Cd_cliente AS nvarchar(80))) LIKE N'%' + @client + N'%' ESCAPE N'\\'
            OR e.Nome_completo LIKE N'%' + @client + N'%' ESCAPE N'\\')
        ORDER BY p.Dt_pedido DESC, p.Cd_pedido DESC`);
      const limited = limit !== null && result.recordset.length > limit;
      return {
        orders: limited ? result.recordset.slice(0, limit) : result.recordset,
        allDates,
        limited,
        weekStart: period.week_start,
        today: period.today,
        from: chosen?.from ?? period.week_start,
        to: chosen?.to ?? period.today,
      };
    },

    async listEligibleItems(orderNumber) {
      const result = await (await getPool()).request()
        .input('orderNumber', sql.NVarChar(80), orderNumber)
        .query(`SELECT
          RTRIM(CAST(p.Cd_pedido AS nvarchar(80))) AS order_id,
          CAST(i.Sequencia AS nvarchar(40)) AS line_number,
          RTRIM(CAST(i.Cd_material AS nvarchar(80))) AS material_code,
          m.Descricao AS description,
          RTRIM(CAST(i.Cd_especif1 AS nvarchar(80))) AS specification,
          CAST(i.Quantidade AS decimal(18,4)) AS quantity,
          CAST(i.Pr_unitario AS decimal(18,4)) AS unit_price,
          CAST(i.Vl_total_item_l AS decimal(18,2)) AS total,
          RTRIM(CAST(p.Cd_representant AS nvarchar(80))) AS representative_code,
          r.Nome_completo AS representative_name
        FROM FAPEDIDO AS p ${NOLOCK}
        INNER JOIN GEEMPRES AS r ${NOLOCK} ON p.Cd_representant = r.Cd_empresa
        INNER JOIN FAITEMPE AS i ${NOLOCK} ON p.Cd_pedido = i.Cd_pedido
        INNER JOIN ESMATERI AS m ${NOLOCK} ON i.Cd_material = m.Cd_material
        WHERE p.Cd_pedido = @orderNumber
          AND ${INCLUDED_CUSTOMER_SQL}
          AND ${ELIGIBLE_ITEM_SQL}
        ORDER BY i.Sequencia`);
      return result.recordset as unknown as OrderItemRow[];
    },

    async findEligibleItems(orderNumber, sequences) {
      if (!sequences.length) return [];
      const request = (await getPool()).request().input('orderNumber', sql.NVarChar(80), orderNumber);
      const params = sequences.map((sequence, index) => {
        request.input(`sequence${index}`, sql.NVarChar(40), sequence);
        return `@sequence${index}`;
      });
      const result = await request.query(`SELECT
        RTRIM(CAST(p.Cd_pedido AS nvarchar(80))) AS order_number,
        CAST(i.Sequencia AS nvarchar(40)) AS item_sequence,
        RTRIM(CAST(p.Cd_cliente AS nvarchar(80))) AS customer_code,
        e.Nome_completo AS customer_name,
        RTRIM(CAST(p.Cd_representant AS nvarchar(80))) AS representative_code,
        r.Nome_completo AS representative_name,
        CAST(p.Dt_pedido AS date) AS order_date,
        CAST(p.Total_pedido AS decimal(18,2)) AS order_total,
        RTRIM(CAST(i.Cd_material AS nvarchar(80))) AS material_code,
        m.Descricao AS material_description,
        RTRIM(CAST(i.Cd_especif1 AS nvarchar(80))) AS specification,
        CAST(i.Quantidade AS decimal(18,4)) AS quantity,
        CAST(i.Pr_unitario AS decimal(18,4)) AS unit_price,
        CAST(i.Vl_total_item_l AS decimal(18,2)) AS item_total
      FROM FAPEDIDO AS p
      ${JOIN_CUSTOMER}
      ${JOIN_REPRESENTATIVE_ITEM_MATERIAL}
      WHERE p.Cd_pedido = @orderNumber
        AND i.Sequencia IN (${params.join(',')})
        AND ${INCLUDED_CUSTOMER_SQL}
        AND ${ELIGIBLE_ITEM_SQL}`);
      return result.recordset as unknown as EligibleItem[];
    },
  };
  // O ERP grava nessas tabelas enquanto o SACP lê: uma leitura pode virar vítima de deadlock (1205)
  // ou, com NOLOCK, falhar por movimentação de dados (601); ambas são repetidas.
  return {
    listOrders: (filters) => withDeadlockRetry(() => repository.listOrders(filters)),
    listEligibleItems: (orderNumber) => withDeadlockRetry(() => repository.listEligibleItems(orderNumber)),
    findEligibleItems: (orderNumber, sequences) =>
      withDeadlockRetry(() => repository.findEligibleItems(orderNumber, sequences)),
  };
}
