-- REVERSÃO de sql/migrations/004_acompanhamento_cigam.sql.
-- APAGA o histórico de autorizações (sacp.authorization_events) e a fila de envio ao Cigam
-- (sacp.erp_followups). Os links públicos já gravados nos acompanhamentos do Cigam deixam de
-- funcionar. Não altera sacp.authorizations nem o Cigam.
-- ORDEM: primeiro desligue ERP_FOLLOWUP_ENABLED (ou volte o CÓDIGO do SACP para a versão anterior).
-- COMO EXECUTAR: no SSMS, conectado ao REPTEC, troque @Confirmacao para 'REVERTER-004' e F5.
DECLARE @Confirmacao VARCHAR(20) = '';  -- <<< troque para 'REVERTER-004' para confirmar

IF @@TRANCOUNT <> 0
BEGIN
    RAISERROR(N'Execute sem transacao externa; reversao cancelada.', 16, 1);
    RETURN;
END;
SET NOCOUNT ON;
SET XACT_ABORT ON;

IF @Confirmacao COLLATE Latin1_General_100_BIN2 <> 'REVERTER-004'
    THROW 51010, 'Confirmacao ausente: troque @Confirmacao para REVERTER-004. Nada foi alterado.', 1;
IF OBJECT_ID(N'sacp.authorizations', N'U') IS NULL
    THROW 51001, 'Banco errado: sacp.authorizations nao encontrada. Conecte-se ao banco REPTEC.', 1;

BEGIN TRY
    BEGIN TRANSACTION;
    IF OBJECT_ID(N'sacp.erp_followups', N'U') IS NOT NULL EXEC sys.sp_executesql N'DROP TABLE sacp.erp_followups;';
    IF OBJECT_ID(N'sacp.authorization_events', N'U') IS NOT NULL EXEC sys.sp_executesql N'DROP TABLE sacp.authorization_events;';
    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
