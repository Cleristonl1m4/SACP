import sql from 'mssql';
import type { CigamFollowupWriter, GeacompRecord } from '../application/ports.js';

/** Valores das colunas obrigatórias da GEACOMP sem significado para o SACP, a confirmar com o suporte do ERP. */
export interface GeacompDefaults {
  /** Campo26 char(1): o Cigam grava 'S'/'N'; o modelo testado usou ' '. */
  campo26: string;
  /** Campo39 bit: o Cigam grava 1; o modelo testado usou 0. */
  campo39: boolean;
}

/**
 * Insere o acompanhamento do item (Tipo_acompanham 'I') somente se o mesmo link ainda não estiver
 * gravado no item: uma nova tentativa depois de uma falha sem resposta não duplica o registro.
 * A busca filtra por cliente, pedido e item (índice IDX_N_GEACOMP_001) e é uma leitura comum,
 * sem travas na tabela do ERP: a reserva da fila já impede dois envios do mesmo evento ao mesmo tempo.
 * Id fica no padrão da coluna (0), como o próprio Cigam grava: nada de MAX(Id)+1.
 * Demais obrigatórias: valores neutros (0, ' ' ou bit 0). Opcionais ficam de fora.
 *
 * XACT_ABORT OFF (o padrão das sessões do SQL Server): a trigger da GEACOMP engole erros da
 * sincronização com o CRM (TRY/CATCH vazio), e com XACT_ABORT ON esse erro deixaria a transação
 * não confirmável. Qualquer erro do INSERT desfaz a transação e volta ao chamador (nova tentativa).
 */
export const GEACOMP_INSERT_SQL = `SET XACT_ABORT OFF;
SET @inserted = 0;
IF NOT EXISTS (
  SELECT 1 FROM dbo.GEACOMP
  WHERE Cd_empresa = @customerCode
    AND Embarque_pedido = @orderNumber
    AND Sequencia_item = @itemSequence
    AND Tipo_acompanham = 'I'
    AND Sharepoint = @link
)
BEGIN
  BEGIN TRY
    BEGIN TRANSACTION;
    INSERT INTO dbo.GEACOMP (
      Cd_empresa, Embarque_pedido, Contato_os_lanc, Sequencia_item, Tipo_acompanham, Codigo_titulo,
      Usuario, Sessao,
      Campo18, Campo19, Campo20, Campo21, Campo22, Campo23, Campo24, Campo25,
      Campo26, Campo27, Campo28, Campo29, Campo30, Campo31, Campo32, Campo33,
      Campo34, Campo35, Campo36, Campo37, Campo38, Campo39, Campo40, Campo41,
      Sequencia_conta, Contato, Cd_contatante,
      Data, Hora, Assunto, Historico, Usu_criacao, Sharepoint
    ) VALUES (
      @customerCode, @orderNumber, 0, @itemSequence, 'I', ' ',
      @userCode, 0,
      0, 0, 0, 0, 0, 0, 0, 0,
      @campo26, ' ', ' ', ' ', ' ', ' ', ' ', ' ',
      ' ', ' ', ' ', ' ', ' ', @campo39, 0, 0,
      0, ' ', ' ',
      @date, @time, @subject, @history, @userCode, @link
    );
    COMMIT TRANSACTION;
    SET @inserted = 1;
  END TRY
  BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
  END CATCH
END`;

/** Gravação do acompanhamento em dbo.GEACOMP, com a conexão de escrita do Cigam (CIGAM_WRITE_DB_*). */
export function createCigamFollowupWriter(
  getPool: () => Promise<sql.ConnectionPool>,
  defaults: GeacompDefaults,
): CigamFollowupWriter {
  return {
    async write(record: GeacompRecord) {
      const result = await (await getPool()).request()
        .input('customerCode', sql.Char(6), record.customerCode)
        .input('orderNumber', sql.Char(12), record.orderNumber)
        .input('itemSequence', sql.Int, record.itemSequence)
        .input('userCode', sql.Char(3), record.userCode)
        .input('campo26', sql.Char(1), defaults.campo26)
        .input('campo39', sql.Bit, defaults.campo39)
        // Meia-noite "de parede": o driver envia em UTC (useUTC), então a data vai sem deslocamento.
        .input('date', sql.DateTime, new Date(`${record.date}T00:00:00Z`))
        .input('time', sql.Char(6), record.time)
        .input('subject', sql.VarChar(256), record.subject)
        .input('history', sql.VarChar(2001), record.history)
        .input('link', sql.VarChar(sql.MAX), record.link)
        .output('inserted', sql.Bit)
        .query(GEACOMP_INSERT_SQL);
      // Parâmetro de saída: a trigger da GEACOMP pode devolver resultados próprios.
      return result.output.inserted ? 'inserted' : 'already_exists';
    },
  };
}
