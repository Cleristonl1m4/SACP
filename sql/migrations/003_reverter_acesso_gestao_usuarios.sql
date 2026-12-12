-- REVERSÃO de sql/migrations/003_acesso_gestao_usuarios.sql.
-- Remove as procedures e a função de gestão, a CHECK de login em maiúsculas e volta a visão
-- do SACP ao formato da 002. NÃO apaga usuários, pessoas, perfis nem o histórico.
-- ORDEM: primeiro volte o CÓDIGO do SACP para a versão sem a tela de Usuários.
-- COMO EXECUTAR: no SSMS, conectado ao REPTEC, troque @Confirmacao para 'REVERTER-003' e F5.
DECLARE @Confirmacao VARCHAR(20) = '';  -- <<< troque para 'REVERTER-003' para confirmar

IF @@TRANCOUNT <> 0
BEGIN
    RAISERROR(N'Execute sem transacao externa; reversao cancelada.', 16, 1);
    RETURN;
END;
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;

IF @Confirmacao COLLATE Latin1_General_100_BIN2 <> 'REVERTER-003'
    THROW 51010, 'Confirmacao ausente: troque @Confirmacao para REVERTER-003. Nada foi alterado.', 1;
IF OBJECT_ID(N'sacp.authorizations', N'U') IS NULL
    THROW 51001, 'Banco errado: sacp.authorizations nao encontrada. Conecte-se ao banco REPTEC.', 1;

BEGIN TRY
    BEGIN TRANSACTION;
    IF OBJECT_ID(N'dbo.ACESSO_sp_AlterarUsuario', N'P') IS NOT NULL EXEC sys.sp_executesql N'DROP PROCEDURE dbo.ACESSO_sp_AlterarUsuario;';
    IF OBJECT_ID(N'dbo.ACESSO_sp_CadastrarUsuario', N'P') IS NOT NULL EXEC sys.sp_executesql N'DROP PROCEDURE dbo.ACESSO_sp_CadastrarUsuario;';
    IF OBJECT_ID(N'dbo.ACESSO_sp_BuscarPessoas', N'P') IS NOT NULL EXEC sys.sp_executesql N'DROP PROCEDURE dbo.ACESSO_sp_BuscarPessoas;';
    IF OBJECT_ID(N'dbo.ACESSO_sp_ListarPerfis', N'P') IS NOT NULL EXEC sys.sp_executesql N'DROP PROCEDURE dbo.ACESSO_sp_ListarPerfis;';
    IF OBJECT_ID(N'dbo.ACESSO_sp_ListarUsuarios', N'P') IS NOT NULL EXEC sys.sp_executesql N'DROP PROCEDURE dbo.ACESSO_sp_ListarUsuarios;';
    IF OBJECT_ID(N'dbo.ACESSO_fn_Administrador', N'IF') IS NOT NULL EXEC sys.sp_executesql N'DROP FUNCTION dbo.ACESSO_fn_Administrador;';
    IF OBJECT_ID(N'dbo.CK_ACESSO_Usuario_LoginMaiusculo', N'C') IS NOT NULL
        EXEC sys.sp_executesql N'ALTER TABLE dbo.ACESSO_Usuario DROP CONSTRAINT [CK_ACESSO_Usuario_LoginMaiusculo];';
    EXEC sys.sp_executesql N'ALTER VIEW dbo.ACESSO_vw_SACP
    AS
    SELECT u.[Login],
           p.[NomeCompleto] AS [Nome],
           u.[Perfil],
           pf.[Nivel],
           CAST(CASE WHEN p.[Ativo] = 1 AND u.[Ativo] = 1 AND pf.[Ativo] = 1 AND pr.[Ativo] = 1
                     THEN 1 ELSE 0 END AS BIT) AS [AcessoLiberado]
    FROM dbo.ACESSO_Usuario AS u
    JOIN dbo.ACESSO_Pessoa AS p ON p.[Id] = u.[PessoaId]
    JOIN dbo.ACESSO_Perfil AS pf ON pf.[Projeto] = u.[Projeto] AND pf.[Perfil] = u.[Perfil]
    JOIN dbo.ACESSO_Projeto AS pr ON pr.[Codigo] = u.[Projeto]
    WHERE u.[Projeto] = ''SACP'';';
    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
