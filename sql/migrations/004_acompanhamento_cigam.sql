-- Migração 004: histórico das autorizações, link público por linha e fila de envio do
-- acompanhamento ao Cigam (dbo.GEACOMP).
-- Banco: REPTEC. Pré-requisito: migração 001 aplicada (sacp.authorizations).
-- Depois de executar, rode sql/migrations/004_verificar_acompanhamento_cigam.sql.
--
-- O que faz (nada além disto):
--   1. sacp.authorization_events: um registro IMUTÁVEL por item confirmado (cópia da linha do
--      relatório no momento da confirmação, com o percentual anterior quando houve substituição).
--      Guarda só o HASH SHA-256 do token do link público (link_token_hash), nunca o token.
--      link_revoked_at preenchido = link revogado (a página pública passa a responder "não encontrado").
--   2. sacp.erp_followups: fila de envio ao Cigam, uma linha por evento (chave = event_id, o que
--      impede enfileirar o mesmo evento duas vezes). A aplicação grava o evento e a fila na MESMA
--      transação da autorização; o envio ao Cigam acontece depois, com novas tentativas.
--      `link` guarda o endereço completo só até o envio (o acompanhamento no Cigam também o guarda)
--      e é apagado quando o envio é concluído.
--   Nada é gravado no Cigam por esta migração.
--
-- A aplicação só usa estas tabelas com ERP_FOLLOWUP_ENABLED=true. Com a chave desligada (padrão),
-- o SACP funciona como antes, mesmo sem esta migração.
--
-- Permissões: não concede nada. O usuário de banco da aplicação usa as tabelas com as permissões
-- que já tem no REPTEC (as mesmas de sacp.authorizations): SELECT, INSERT e UPDATE.
--
-- COMO EXECUTAR: no SSMS, conectado ao banco REPTEC, execute o arquivo inteiro (F5).
-- Sucesso: "Commands completed successfully". Erro: nada é alterado.

IF @@TRANCOUNT <> 0
BEGIN
    RAISERROR(N'Execute sem transacao externa; migracao cancelada.', 16, 1);
    RETURN;
END;

SET NOCOUNT ON;
SET XACT_ABORT ON;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;

IF OBJECT_ID(N'sacp.authorizations', N'U') IS NULL
    THROW 51001, 'Banco errado: sacp.authorizations nao encontrada. Conecte-se ao banco REPTEC.', 1;

BEGIN TRY
    BEGIN TRANSACTION;

    IF OBJECT_ID(N'sacp.authorization_events', N'U') IS NULL
    BEGIN
        CREATE TABLE sacp.authorization_events (
            id uniqueidentifier NOT NULL
                CONSTRAINT PK_authorization_events PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
            order_number nvarchar(80) NOT NULL,
            item_sequence nvarchar(40) NOT NULL,
            order_date date NOT NULL,
            customer_code nvarchar(80) NOT NULL,
            customer_name nvarchar(250) NOT NULL,
            representative_code nvarchar(80) NOT NULL,
            representative_name nvarchar(250) NOT NULL,
            material_code nvarchar(80) NOT NULL,
            specification nvarchar(80) NULL,
            material_description nvarchar(500) NOT NULL,
            quantity decimal(18,4) NOT NULL,
            item_total decimal(18,2) NOT NULL,
            authorized_percentage decimal(5,2) NOT NULL,
            previous_percentage decimal(5,2) NULL,
            responsible_user_id nvarchar(100) NOT NULL,
            responsible_name nvarchar(200) NOT NULL,
            confirmed_at datetime2(3) NOT NULL
                CONSTRAINT DF_authorization_events_confirmed_at DEFAULT SYSUTCDATETIME(),
            link_token_hash binary(32) NOT NULL,
            link_revoked_at datetime2(3) NULL,
            CONSTRAINT UQ_authorization_events_link UNIQUE (link_token_hash),
            CONSTRAINT CK_authorization_events_percentage
                CHECK (authorized_percentage >= 0 AND authorized_percentage <= 100),
            CONSTRAINT CK_authorization_events_previous
                CHECK (previous_percentage IS NULL OR (previous_percentage >= 0 AND previous_percentage <= 100))
        );
        EXEC sys.sp_executesql N'CREATE INDEX IX_authorization_events_order_item
            ON sacp.authorization_events(order_number, item_sequence, confirmed_at);';
    END;

    IF OBJECT_ID(N'sacp.erp_followups', N'U') IS NULL
    BEGIN
        CREATE TABLE sacp.erp_followups (
            event_id uniqueidentifier NOT NULL
                CONSTRAINT PK_erp_followups PRIMARY KEY
                CONSTRAINT FK_erp_followups_event REFERENCES sacp.authorization_events(id),
            status varchar(10) NOT NULL
                CONSTRAINT DF_erp_followups_status DEFAULT 'pending',
            attempts int NOT NULL
                CONSTRAINT DF_erp_followups_attempts DEFAULT 0,
            next_attempt_at datetime2(3) NOT NULL
                CONSTRAINT DF_erp_followups_next DEFAULT SYSUTCDATETIME(),
            locked_until datetime2(3) NULL,
            last_error varchar(60) NULL,
            link nvarchar(400) NULL,
            created_at datetime2(3) NOT NULL
                CONSTRAINT DF_erp_followups_created_at DEFAULT SYSUTCDATETIME(),
            sent_at datetime2(3) NULL,
            CONSTRAINT CK_erp_followups_status CHECK (status IN ('pending', 'sent', 'failed'))
        );
        EXEC sys.sp_executesql N'CREATE INDEX IX_erp_followups_due
            ON sacp.erp_followups(status, next_attempt_at);';
    END;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
