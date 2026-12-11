-- REVERSÃO de sql/migrations/002_acesso_usuario_sistema.sql.
-- ATENÇÃO, DESTRUTIVO: apaga a visão dbo.ACESSO_vw_SACP e as tabelas ACESSO_Historico,
-- ACESSO_Usuario, ACESSO_Perfil, ACESSO_Projeto e ACESSO_Pessoa COM TODO O CONTEÚDO
-- (pessoas, logins, perfis de TODOS os projetos e a auditoria). Não há como recuperar
-- sem backup: exporte as tabelas antes.
-- Se outro projeto além do SACP já usar este cadastro, a reversão é recusada.
-- ORDEM OBRIGATÓRIA: primeiro volte o CÓDIGO do SACP para a versão que não consulta a
-- visão; só depois execute este script. (Com o código novo no ar e sem a visão, o login
-- do SACP é recusado para todos: a aplicação falha fechada.)
-- NÃO toca em nenhuma tabela do ficha-financeira.
--
-- COMO EXECUTAR: no SQL Server Management Studio, conectado ao banco REPTEC, troque o valor
-- de @Confirmacao logo abaixo para 'APAGAR-ACESSO' e execute o arquivo inteiro (F5).
-- Sem essa troca, nada é apagado.
DECLARE @Confirmacao VARCHAR(20) = '';  -- <<< troque para 'APAGAR-ACESSO' para confirmar

IF @@TRANCOUNT <> 0
BEGIN
    RAISERROR(N'Execute sem transacao externa; reversao cancelada.', 16, 1);
    RETURN;
END;

SET NOCOUNT ON;
SET XACT_ABORT ON;

IF @Confirmacao COLLATE Latin1_General_100_BIN2 <> 'APAGAR-ACESSO'
    THROW 51010, 'Confirmacao ausente: troque @Confirmacao para APAGAR-ACESSO. Nada foi apagado.', 1;

IF OBJECT_ID(N'sacp.authorizations', N'U') IS NULL
    THROW 51001, 'Banco errado: sacp.authorizations nao encontrada. Conecte-se ao banco REPTEC.', 1;

BEGIN TRY
    BEGIN TRANSACTION;

    -- Só reverte o estado exato produzido pela migração: todos os objetos presentes.
    IF OBJECT_ID(N'dbo.ACESSO_vw_SACP', N'V') IS NULL
       OR OBJECT_ID(N'dbo.ACESSO_Historico', N'U') IS NULL
       OR OBJECT_ID(N'dbo.ACESSO_Usuario', N'U') IS NULL
       OR OBJECT_ID(N'dbo.ACESSO_Perfil', N'U') IS NULL
       OR OBJECT_ID(N'dbo.ACESSO_Projeto', N'U') IS NULL
       OR OBJECT_ID(N'dbo.ACESSO_Pessoa', N'U') IS NULL
        THROW 51011, 'Objeto de acesso ausente; reversao cancelada.', 1;

    -- Cadastro já em uso por outro projeto: não apagar as permissões dele.
    IF EXISTS (SELECT 1 FROM dbo.ACESSO_Projeto WITH (UPDLOCK, HOLDLOCK) WHERE [Codigo] <> 'SACP')
        THROW 51012, 'Ha outros projetos no cadastro de acesso; revisao manual necessaria.', 1;

    -- Nenhum objeto de fora da migração pode depender das tabelas ou da visão.
    IF EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE [referenced_object_id] IN (OBJECT_ID(N'dbo.ACESSO_Pessoa'), OBJECT_ID(N'dbo.ACESSO_Projeto'),
                                         OBJECT_ID(N'dbo.ACESSO_Perfil'), OBJECT_ID(N'dbo.ACESSO_Usuario'),
                                         OBJECT_ID(N'dbo.ACESSO_Historico'))
          AND [name] NOT IN (N'FK_ACESSO_Perfil_Projeto', N'FK_ACESSO_Usuario_Pessoa', N'FK_ACESSO_Usuario_Perfil',
                             N'FK_ACESSO_Historico_Projeto', N'FK_ACESSO_Historico_Pessoa')
    ) OR EXISTS (
        SELECT 1 FROM sys.sql_expression_dependencies
        WHERE [referenced_id] IN (OBJECT_ID(N'dbo.ACESSO_Pessoa'), OBJECT_ID(N'dbo.ACESSO_Projeto'),
                                  OBJECT_ID(N'dbo.ACESSO_Perfil'), OBJECT_ID(N'dbo.ACESSO_Usuario'),
                                  OBJECT_ID(N'dbo.ACESSO_Historico'), OBJECT_ID(N'dbo.ACESSO_vw_SACP'))
          AND [referencing_id] <> OBJECT_ID(N'dbo.ACESSO_vw_SACP')
    )
        THROW 51013, 'Ha objetos dependentes do cadastro de acesso; revisao manual necessaria.', 1;

    -- Dependentes primeiro. DROP também remove as permissões (GRANT) concedidas.
    EXEC sys.sp_executesql N'DROP VIEW dbo.ACESSO_vw_SACP;';
    EXEC sys.sp_executesql N'DROP TABLE dbo.ACESSO_Historico;';
    EXEC sys.sp_executesql N'DROP TABLE dbo.ACESSO_Usuario;';
    EXEC sys.sp_executesql N'DROP TABLE dbo.ACESSO_Perfil;';
    EXEC sys.sp_executesql N'DROP TABLE dbo.ACESSO_Projeto;';
    EXEC sys.sp_executesql N'DROP TABLE dbo.ACESSO_Pessoa;';

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
