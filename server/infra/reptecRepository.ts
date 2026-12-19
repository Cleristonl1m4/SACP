import sql from 'mssql';
import type { AuthorizationEventWrite, AuthorizationTx, AuthorizationWrite, CommissionReportRow, ReptecRepository } from '../application/ports.js';
import type { AuthorizationSnapshot } from '../domain/followup.js';
import { EXCLUDED_ORDER_PREFIXES } from '../domain/eligibility.js';
import { AppError } from '../application/errors.js';
import type { AuthorizationRow } from '../domain/types.js';
import { escapeLike } from '../domain/validation.js';

// Constantes internas (nunca vindas do cliente): seguro interpolar no SQL.
const INCLUDED_ORDER_SQL = EXCLUDED_ORDER_PREFIXES.map((prefix) => `LTRIM(order_number) NOT LIKE N'${prefix}%'`).join(' AND ');

export const REPORT_UNAVAILABLE_MESSAGE = 'Relatório indisponível no momento. Tente novamente em instantes.';

/** Relatório: autorizações vigentes com comissão maior que 0% no período (UTC), sem pedidos excluídos (ex.: CT). */
export const COMMISSION_REPORT_SQL = `SELECT TOP (@take)
    order_number, item_sequence, order_date, customer_code, customer_name,
    representative_code, representative_name, material_code, specification,
    material_description, quantity, item_total, authorized_percentage,
    responsible_name, created_at
  FROM sacp.authorizations
  WHERE created_at >= @fromUtc AND created_at < @toUtc
    AND authorized_percentage > 0
    AND ${INCLUDED_ORDER_SQL}
    AND (@representative IS NULL
      OR representative_code LIKE N'%' + @representative + N'%' ESCAPE N'\\'
      OR representative_name LIKE N'%' + @representative + N'%' ESCAPE N'\\')
    AND (@client IS NULL
      OR customer_code LIKE N'%' + @client + N'%' ESCAPE N'\\'
      OR customer_name LIKE N'%' + @client + N'%' ESCAPE N'\\')
  ORDER BY order_date DESC, TRY_CONVERT(bigint, order_number) DESC, order_number DESC, TRY_CONVERT(int, item_sequence), item_sequence
  OPTION (RECOMPILE)`;

function bindSequences(request: sql.Request, sequences: readonly string[]): string {
  return sequences.map((sequence, index) => {
    request.input(`sequence${index}`, sql.NVarChar(40), sequence);
    return `@sequence${index}`;
  }).join(',');
}

/** Colunas da cópia da linha em sacp.authorization_events (prefixo `e.`). */
export const EVENT_COLUMNS_SQL = `e.order_number, e.item_sequence, e.order_date, e.customer_code, e.customer_name,
  e.representative_code, e.representative_name, e.material_code, e.specification, e.material_description,
  e.quantity, e.item_total, e.authorized_percentage, e.previous_percentage, e.responsible_user_id,
  e.responsible_name, e.confirmed_at`;

/** Linha de sacp.authorization_events (EVENT_COLUMNS_SQL) para a cópia da linha confirmada. */
export function toSnapshot(row: Record<string, unknown>): AuthorizationSnapshot {
  const decimal = (value: unknown) => Number(value);
  return {
    orderNumber: String(row.order_number),
    itemSequence: String(row.item_sequence),
    orderDate: row.order_date as Date,
    customerCode: String(row.customer_code),
    customerName: String(row.customer_name),
    representativeCode: String(row.representative_code),
    representativeName: String(row.representative_name),
    materialCode: String(row.material_code),
    specification: row.specification === null || row.specification === undefined ? null : String(row.specification),
    materialDescription: String(row.material_description),
    quantity: decimal(row.quantity),
    itemTotal: decimal(row.item_total),
    percent: decimal(row.authorized_percentage),
    previousPercent: row.previous_percentage === null || row.previous_percentage === undefined ? null : decimal(row.previous_percentage),
    responsibleUserId: String(row.responsible_user_id),
    responsibleName: String(row.responsible_name),
    confirmedAt: row.confirmed_at as Date,
  };
}

async function insertEvent(transaction: sql.Transaction, { write, previousPercent, tokenHash, link }: AuthorizationEventWrite) {
  const { item } = write;
  await transaction.request()
    .input('orderNumber', sql.NVarChar(80), item.order_number)
    .input('sequence', sql.NVarChar(40), item.item_sequence)
    .input('orderDate', sql.Date, item.order_date)
    .input('customerCode', sql.NVarChar(80), item.customer_code)
    .input('customerName', sql.NVarChar(250), item.customer_name)
    .input('representativeCode', sql.NVarChar(80), item.representative_code)
    .input('representativeName', sql.NVarChar(250), item.representative_name)
    .input('materialCode', sql.NVarChar(80), item.material_code)
    .input('specification', sql.NVarChar(80), item.specification)
    .input('materialDescription', sql.NVarChar(500), item.material_description)
    .input('quantity', sql.Decimal(18, 4), item.quantity)
    .input('itemTotal', sql.Decimal(18, 2), item.item_total)
    .input('percent', sql.Decimal(5, 2), write.percent)
    .input('previousPercent', sql.Decimal(5, 2), previousPercent)
    .input('userId', sql.NVarChar(100), write.userId)
    .input('userName', sql.NVarChar(200), write.userName)
    .input('tokenHash', sql.VarBinary(32), tokenHash)
    .input('link', sql.NVarChar(400), link)
    .query(`DECLARE @event TABLE (id uniqueidentifier);
      INSERT INTO sacp.authorization_events (
        order_number, item_sequence, order_date, customer_code, customer_name,
        representative_code, representative_name, material_code, specification,
        material_description, quantity, item_total, authorized_percentage,
        previous_percentage, responsible_user_id, responsible_name, link_token_hash
      ) OUTPUT inserted.id INTO @event
      VALUES (
        @orderNumber, @sequence, @orderDate, @customerCode, @customerName,
        @representativeCode, @representativeName, @materialCode, @specification,
        @materialDescription, @quantity, @itemTotal, @percent,
        @previousPercent, @userId, @userName, @tokenHash
      );
      INSERT INTO sacp.erp_followups (event_id, link) SELECT id, @link FROM @event;`);
}

function createTx(transaction: sql.Transaction): AuthorizationTx {
  return {
    async findExisting(orderNumber, sequences) {
      const check = transaction.request();
      check.input('orderNumber', sql.NVarChar(80), orderNumber);
      const params = bindSequences(check, sequences);
      const result = await check.query(`SELECT item_sequence, authorized_percentage
      FROM sacp.authorizations WITH (UPDLOCK, HOLDLOCK)
      WHERE order_number = @orderNumber AND item_sequence IN (${params})`);
      return new Map<string, number>(result.recordset.map((row) => [
        row.item_sequence as string,
        row.authorized_percentage as number,
      ]));
    },

    async save({ item, percent, userId, userName }: AuthorizationWrite, mode) {
      const request = transaction.request()
        .input('orderNumber', sql.NVarChar(80), item.order_number)
        .input('sequence', sql.NVarChar(40), item.item_sequence)
        .input('userId', sql.NVarChar(100), userId)
        .input('userName', sql.NVarChar(200), userName)
        .input('customerCode', sql.NVarChar(80), item.customer_code)
        .input('customerName', sql.NVarChar(250), item.customer_name)
        .input('representativeCode', sql.NVarChar(80), item.representative_code)
        .input('representativeName', sql.NVarChar(250), item.representative_name)
        .input('orderDate', sql.Date, item.order_date)
        .input('orderTotal', sql.Decimal(18, 2), item.order_total)
        .input('materialCode', sql.NVarChar(80), item.material_code)
        .input('materialDescription', sql.NVarChar(500), item.material_description)
        .input('specification', sql.NVarChar(80), item.specification)
        .input('quantity', sql.Decimal(18, 4), item.quantity)
        .input('unitPrice', sql.Decimal(18, 4), item.unit_price)
        .input('itemTotal', sql.Decimal(18, 2), item.item_total)
        .input('percent', sql.Decimal(5, 2), percent);
      if (mode === 'update') {
        await request.query(`UPDATE sacp.authorizations SET
          authorized_percentage = @percent,
          responsible_user_id = @userId,
          responsible_name = @userName,
          customer_code = @customerCode,
          customer_name = @customerName,
          representative_code = @representativeCode,
          representative_name = @representativeName,
          order_date = @orderDate,
          order_total = @orderTotal,
          material_code = @materialCode,
          material_description = @materialDescription,
          specification = @specification,
          quantity = @quantity,
          unit_price = @unitPrice,
          item_total = @itemTotal,
          created_at = SYSUTCDATETIME()
        WHERE order_number = @orderNumber AND item_sequence = @sequence`);
      } else {
        await request.query(`INSERT INTO sacp.authorizations (
          order_number, item_sequence, customer_code, customer_name,
          representative_code, representative_name, order_date, order_total,
          material_code, material_description, specification, quantity,
          unit_price, item_total, authorized_percentage, responsible_user_id,
          responsible_name
        ) VALUES (
          @orderNumber, @sequence, @customerCode, @customerName,
          @representativeCode, @representativeName, @orderDate, @orderTotal,
          @materialCode, @materialDescription, @specification, @quantity,
          @unitPrice, @itemTotal, @percent, @userId, @userName
        )`);
      }
    },

    recordEvent(event) {
      return insertEvent(transaction, event);
    },
  };
}

/** Banco REPTEC (próprio do SACP): autorizações vigentes em sacp.authorizations. */
export function createReptecRepository(getPool: () => Promise<sql.ConnectionPool>): ReptecRepository {
  return {
    async listAuthorizations(orderNumber) {
      const result = await (await getPool()).request()
        .input('orderNumber', sql.NVarChar(80), orderNumber)
        .query(`SELECT id, order_number, item_sequence,
        representative_code, representative_name, authorized_percentage,
        responsible_user_id, responsible_name, created_at
      FROM sacp.authorizations
      WHERE order_number = @orderNumber`);
      return result.recordset as unknown as AuthorizationRow[];
    },

    async listCommissionReport(filters, take) {
      const like = (value: string) => (value ? escapeLike(value) : null);
      try {
        const result = await (await getPool()).request()
          .input('take', sql.Int, take)
          .input('fromUtc', sql.DateTime2(3), filters.fromUtc)
          .input('toUtc', sql.DateTime2(3), filters.toUtcExclusive)
          .input('representative', sql.NVarChar(250), like(filters.representative))
          .input('client', sql.NVarChar(250), like(filters.client))
          .query(COMMISSION_REPORT_SQL);
        return result.recordset as unknown as CommissionReportRow[];
      } catch (error) {
        // A mensagem do driver pode trazer host/porta: só a causa (name:code) vai para o log.
        throw Object.assign(new AppError('UNAVAILABLE', REPORT_UNAVAILABLE_MESSAGE), { cause: error });
      }
    },

    async findPublicView(tokenHash) {
      const result = await (await getPool()).request()
        .input('tokenHash', sql.VarBinary(32), tokenHash)
        .query(`SELECT ${EVENT_COLUMNS_SQL},
          (SELECT MIN(n.confirmed_at) FROM sacp.authorization_events AS n
            WHERE n.order_number = e.order_number AND n.item_sequence = e.item_sequence
              AND n.confirmed_at > e.confirmed_at) AS superseded_at
        FROM sacp.authorization_events AS e
        WHERE e.link_token_hash = @tokenHash AND e.link_revoked_at IS NULL`);
      const row = result.recordset[0] as Record<string, unknown> | undefined;
      return row ? { snapshot: toSnapshot(row), supersededAt: (row.superseded_at as Date | null) ?? null } : null;
    },

    async transaction(work) {
      const transaction = new sql.Transaction(await getPool());
      await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
      let finished = false;
      try {
        const result = await work(createTx(transaction));
        await transaction.commit();
        finished = true;
        return result;
      } catch (error) {
        if (!finished) {
          finished = true;
          await transaction.rollback().catch(() => undefined);
        }
        throw error;
      }
    },
  };
}
