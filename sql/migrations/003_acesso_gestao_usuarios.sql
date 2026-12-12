-- Migração 003: gestão de usuários PELA APLICAÇÃO sobre o cadastro central (dbo.ACESSO_*).
-- Banco: REPTEC. Pré-requisito: migração 002 aplicada.
-- Depois de executar, rode sql/migrations/003_verificar_acesso_gestao_usuarios.sql.
--
-- O que faz (nada além disto):
--   1. Grava o Perfil de cada usuário com a grafia oficial de ACESSO_Perfil (correção de caixa).
--   2. CHECK CK_ACESSO_Usuario_LoginMaiusculo: login sempre em maiúsculas.
--   3. ALTER VIEW dbo.ACESSO_vw_SACP: o perfil passa a vir de ACESSO_Perfil (grafia oficial) e
--      ganha [AcessoAlteradoEm] (última mudança no acesso, UTC) para a aplicação descartar sessões
--      emitidas antes de uma desativação/reativação/troca de perfil.
--      ALTER mantém as permissões já concedidas na visão.
--   4. Cria as rotinas que as aplicações usam para gerenciar usuários. As REGRAS ficam aqui,
--      num lugar só, valendo para qualquer projeto:
--        dbo.ACESSO_fn_Administrador     nível de quem administra e o nível máximo do projeto
--        dbo.ACESSO_sp_ListarUsuarios    lista os usuários do projeto (só para administrador)
--        dbo.ACESSO_sp_ListarPerfis      perfis ativos do projeto, por nível
--        dbo.ACESSO_sp_BuscarPessoas     pessoas por parte do nome (para evitar duplicidade)
--        dbo.ACESSO_sp_CadastrarUsuario  cadastra usuário (e a pessoa, se for nova)
--        dbo.ACESSO_sp_AlterarUsuario    troca perfil, desativa ou reativa
--      Regras: só o administrador ativo (perfil de nível mais alto) gerencia; concede/altera
--      apenas até o próprio nível; não altera o próprio acesso; o projeto nunca fica sem
--      administrador ativo; homônimo exige confirmação; tudo vai para ACESSO_Historico.
--      @ConcedidoPor é o login de quem está usando a aplicação: a APLICAÇÃO o autentica, e as
--      procedures confiam nele. Por isso só a aplicação do próprio projeto pode ter EXECUTE.
--      Invariante: o perfil de nível mais alto do projeto é o de administrador da aplicação
--      (no SACP, "Administrador"); não crie perfil de nível maior que ele.
--   5. Se @UsuarioBancoApp for informado abaixo, concede a ele EXECUTE nas procedures
--      (com usuário db_owner não é necessário).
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

------------------------------------------------------------------ OPCIONAL
DECLARE @UsuarioBancoApp SYSNAME = NULL;  -- usuário de banco restrito do SACP (NULL = não conceder)
------------------------------------------------------------------

IF OBJECT_ID(N'sacp.authorizations', N'U') IS NULL
    THROW 51001, 'Banco errado: sacp.authorizations nao encontrada. Conecte-se ao banco REPTEC.', 1;
IF OBJECT_ID(N'dbo.ACESSO_Usuario', N'U') IS NULL OR OBJECT_ID(N'dbo.ACESSO_vw_SACP', N'V') IS NULL
    THROW 51002, 'Migracao 002 nao aplicada; migracao cancelada.', 1;
IF @UsuarioBancoApp IS NOT NULL AND DATABASE_PRINCIPAL_ID(@UsuarioBancoApp) IS NULL
    THROW 51003, '@UsuarioBancoApp nao existe neste banco.', 1;

BEGIN TRY
    BEGIN TRANSACTION;

    IF EXISTS (SELECT 1 FROM sys.objects WHERE [schema_id] = SCHEMA_ID(N'dbo')
               AND [name] IN (N'ACESSO_fn_Administrador', N'ACESSO_sp_ListarUsuarios', N'ACESSO_sp_ListarPerfis', N'ACESSO_sp_BuscarPessoas', N'ACESSO_sp_CadastrarUsuario', N'ACESSO_sp_AlterarUsuario', N'CK_ACESSO_Usuario_LoginMaiusculo'))
        THROW 51004, 'Objeto da migracao 003 ja existe; revisao manual necessaria.', 1;

    -- Logins fora do padrão precisam de revisão manual (são chave primária).
    IF EXISTS (SELECT 1 FROM dbo.ACESSO_Usuario WITH (UPDLOCK, HOLDLOCK)
               WHERE [Login] COLLATE Latin1_General_100_BIN2 <> UPPER(LTRIM(RTRIM([Login]))) COLLATE Latin1_General_100_BIN2)
        THROW 51005, 'Ha login fora do padrao (minusculas ou espacos); corrija antes de migrar.', 1;

    -- 1. Grafia oficial do perfil.
    UPDATE u SET [Perfil] = pf.[Perfil]
    FROM dbo.ACESSO_Usuario AS u
    JOIN dbo.ACESSO_Perfil AS pf ON pf.[Projeto] = u.[Projeto] AND pf.[Perfil] = u.[Perfil]
    WHERE u.[Perfil] COLLATE Latin1_General_100_BIN2 <> pf.[Perfil] COLLATE Latin1_General_100_BIN2;

    -- 2. Login sempre em maiúsculas.
    EXEC sys.sp_executesql N'ALTER TABLE dbo.ACESSO_Usuario WITH CHECK ADD CONSTRAINT [CK_ACESSO_Usuario_LoginMaiusculo]
    CHECK ([Login] COLLATE Latin1_General_100_BIN2 = UPPER([Login]) COLLATE Latin1_General_100_BIN2);';

    -- 3. Visão do SACP com a grafia oficial do perfil.
    EXEC sys.sp_executesql N'ALTER VIEW dbo.ACESSO_vw_SACP
AS
SELECT u.[Login],
       p.[NomeCompleto] AS [Nome],
       pf.[Perfil],
       pf.[Nivel],
       CAST(CASE WHEN p.[Ativo] = 1 AND u.[Ativo] = 1 AND pf.[Ativo] = 1 AND pr.[Ativo] = 1
                 THEN 1 ELSE 0 END AS BIT) AS [AcessoLiberado],
       -- Última mudança no acesso (UTC): sessões emitidas antes disso são descartadas pela aplicação.
       (SELECT MAX(x.[Data]) FROM (VALUES (u.[CriadoEm]), (u.[AtualizadoEm]), (p.[AtualizadoEm])) AS x([Data])) AS [AcessoAlteradoEm]
FROM dbo.ACESSO_Usuario AS u
JOIN dbo.ACESSO_Pessoa AS p ON p.[Id] = u.[PessoaId]
JOIN dbo.ACESSO_Perfil AS pf ON pf.[Projeto] = u.[Projeto] AND pf.[Perfil] = u.[Perfil]
JOIN dbo.ACESSO_Projeto AS pr ON pr.[Codigo] = u.[Projeto]
WHERE u.[Projeto] = ''SACP'';';

    -- 4. Rotinas de gestão.
    EXEC sys.sp_executesql N'CREATE FUNCTION dbo.ACESSO_fn_Administrador (@Projeto VARCHAR(30), @Login VARCHAR(100))
RETURNS TABLE
AS
-- Nível de quem administra (usuário, pessoa, perfil e projeto ativos) e o nível máximo do projeto.
RETURN
    SELECT pf.[Nivel],
           (SELECT MAX(x.[Nivel]) FROM dbo.ACESSO_Perfil AS x
            WHERE x.[Projeto] = @Projeto AND x.[Ativo] = 1) AS [NivelMaximo]
    FROM dbo.ACESSO_Usuario AS u
    JOIN dbo.ACESSO_Pessoa AS p ON p.[Id] = u.[PessoaId]
    JOIN dbo.ACESSO_Perfil AS pf ON pf.[Projeto] = u.[Projeto] AND pf.[Perfil] = u.[Perfil]
    JOIN dbo.ACESSO_Projeto AS pr ON pr.[Codigo] = u.[Projeto]
    WHERE u.[Projeto] = @Projeto AND u.[Login] = @Login
      AND u.[Ativo] = 1 AND p.[Ativo] = 1 AND pf.[Ativo] = 1 AND pr.[Ativo] = 1;';

    EXEC sys.sp_executesql N'CREATE PROCEDURE dbo.ACESSO_sp_ListarUsuarios
    @Projeto VARCHAR(30),
    @ConcedidoPor VARCHAR(100)
AS
BEGIN
    SET NOCOUNT ON;
    SET @Projeto = UPPER(LTRIM(RTRIM(@Projeto)));
    SET @ConcedidoPor = UPPER(LTRIM(RTRIM(@ConcedidoPor)));
    DECLARE @NivelConcedente INT, @NivelMaximo INT;
    SELECT @NivelConcedente = [Nivel], @NivelMaximo = [NivelMaximo]
    FROM dbo.ACESSO_fn_Administrador(@Projeto, @ConcedidoPor);
    IF @NivelConcedente IS NULL OR @NivelConcedente < @NivelMaximo
        THROW 52005, ''Apenas administradores ativos do projeto podem gerenciar usuarios.'', 1;

    SELECT u.[Login], p.[NomeCompleto] AS [Nome], u.[PessoaId], pf.[Perfil], pf.[Nivel],
           u.[Ativo] AS [UsuarioAtivo], p.[Ativo] AS [PessoaAtiva],
           CAST(CASE WHEN p.[Ativo] = 1 AND u.[Ativo] = 1 AND pf.[Ativo] = 1 AND pr.[Ativo] = 1
                     THEN 1 ELSE 0 END AS BIT) AS [AcessoLiberado],
           u.[Observacao], u.[CriadoPor], u.[CriadoEm], u.[AtualizadoPor], u.[AtualizadoEm]
    FROM dbo.ACESSO_Usuario AS u
    JOIN dbo.ACESSO_Pessoa AS p ON p.[Id] = u.[PessoaId]
    JOIN dbo.ACESSO_Perfil AS pf ON pf.[Projeto] = u.[Projeto] AND pf.[Perfil] = u.[Perfil]
    JOIN dbo.ACESSO_Projeto AS pr ON pr.[Codigo] = u.[Projeto]
    WHERE u.[Projeto] = @Projeto
    ORDER BY p.[NomeCompleto], u.[Login];
END;';

    EXEC sys.sp_executesql N'CREATE PROCEDURE dbo.ACESSO_sp_ListarPerfis
    @Projeto VARCHAR(30)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT [Perfil], [Nivel], [Descricao]
    FROM dbo.ACESSO_Perfil
    WHERE [Projeto] = UPPER(LTRIM(RTRIM(@Projeto))) AND [Ativo] = 1
    ORDER BY [Nivel];
END;';

    EXEC sys.sp_executesql N'CREATE PROCEDURE dbo.ACESSO_sp_BuscarPessoas
    @Projeto VARCHAR(30),
    @ConcedidoPor VARCHAR(100),
    @Nome VARCHAR(200)
AS
BEGIN
    SET NOCOUNT ON;
    SET @Projeto = UPPER(LTRIM(RTRIM(@Projeto)));
    SET @ConcedidoPor = UPPER(LTRIM(RTRIM(@ConcedidoPor)));
    DECLARE @NivelConcedente INT, @NivelMaximo INT;
    SELECT @NivelConcedente = [Nivel], @NivelMaximo = [NivelMaximo]
    FROM dbo.ACESSO_fn_Administrador(@Projeto, @ConcedidoPor);
    IF @NivelConcedente IS NULL OR @NivelConcedente < @NivelMaximo
        THROW 52005, ''Apenas administradores ativos do projeto podem gerenciar usuarios.'', 1;
    SET @Nome = LTRIM(RTRIM(ISNULL(@Nome, '''')));
    IF LEN(@Nome) < 3
        THROW 52017, ''Informe ao menos 3 letras do nome.'', 1;
    -- Curingas do LIKE tratados como texto.
    DECLARE @Padrao VARCHAR(402) =
        ''%'' + REPLACE(REPLACE(REPLACE(REPLACE(@Nome, ''\'', ''\\''), ''%'', ''\%''), ''_'', ''\_''), ''['', ''\['') + ''%'';
    SELECT TOP (20) p.[Id] AS [PessoaId], p.[NomeCompleto], p.[Ativo] AS [PessoaAtiva],
           (SELECT u.[Login] FROM dbo.ACESSO_Usuario AS u
            WHERE u.[PessoaId] = p.[Id] AND u.[Projeto] = @Projeto) AS [LoginNoProjeto],
           STUFF((SELECT '', '' + u.[Projeto] FROM dbo.ACESSO_Usuario AS u
                  WHERE u.[PessoaId] = p.[Id] ORDER BY u.[Projeto] FOR XML PATH('''')), 1, 2, '''') AS [Projetos]
    FROM dbo.ACESSO_Pessoa AS p
    WHERE p.[Ativo] = 1
      AND p.[NomeCompleto] COLLATE Latin1_General_CI_AI LIKE @Padrao COLLATE Latin1_General_CI_AI ESCAPE ''\''
    ORDER BY CASE WHEN p.[NomeCompleto] COLLATE Latin1_General_CI_AI = @Nome COLLATE Latin1_General_CI_AI THEN 0 ELSE 1 END,
             p.[NomeCompleto], p.[Id];
END;';

    EXEC sys.sp_executesql N'CREATE PROCEDURE dbo.ACESSO_sp_CadastrarUsuario
    @Projeto VARCHAR(30),
    @ConcedidoPor VARCHAR(100),
    @Login VARCHAR(100),
    @NomeCompleto VARCHAR(200) = NULL,
    @Perfil VARCHAR(30),
    @PessoaId INT = NULL,
    @CriarNovaPessoa BIT = 0,
    @Observacao VARCHAR(500) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET @Projeto = UPPER(LTRIM(RTRIM(@Projeto)));
    SET @ConcedidoPor = UPPER(LTRIM(RTRIM(@ConcedidoPor)));
    SET @Login = UPPER(LTRIM(RTRIM(ISNULL(@Login, ''''))));
    SET @NomeCompleto = UPPER(LTRIM(RTRIM(ISNULL(@NomeCompleto, ''''))));
    SET @Perfil = LTRIM(RTRIM(ISNULL(@Perfil, '''')));
    SET @Observacao = NULLIF(LTRIM(RTRIM(@Observacao)), '''');
    DECLARE @Autor VARCHAR(100) = @ConcedidoPor;

    IF @Login = '''' OR @Login LIKE ''%[^A-Z0-9._-]%'' COLLATE Latin1_General_100_BIN2
        THROW 52001, ''Login invalido: use letras, numeros, ponto, hifen ou sublinhado.'', 1;
    IF @PessoaId IS NULL AND LEN(@NomeCompleto) < 3
        THROW 52002, ''Informe o nome completo.'', 1;

    BEGIN TRY
        BEGIN TRANSACTION;
        -- Trava o registro do ator: um rebaixamento concorrente espera esta operação terminar.
        DECLARE @TravaAtor INT;
        SELECT @TravaAtor = 1 FROM dbo.ACESSO_Usuario WITH (UPDLOCK, HOLDLOCK)
        WHERE [Projeto] = @Projeto AND [Login] = @ConcedidoPor;

    DECLARE @NivelConcedente INT, @NivelMaximo INT;
    SELECT @NivelConcedente = [Nivel], @NivelMaximo = [NivelMaximo]
    FROM dbo.ACESSO_fn_Administrador(@Projeto, @ConcedidoPor);
    IF @NivelConcedente IS NULL OR @NivelConcedente < @NivelMaximo
        THROW 52005, ''Apenas administradores ativos do projeto podem gerenciar usuarios.'', 1;

        DECLARE @NivelAlvo INT;
        SELECT @NivelAlvo = [Nivel], @Perfil = [Perfil]
        FROM dbo.ACESSO_Perfil WHERE [Projeto] = @Projeto AND [Perfil] = @Perfil AND [Ativo] = 1;
        IF @NivelAlvo IS NULL
            THROW 52004, ''Perfil inexistente ou inativo neste projeto.'', 1;
        IF @NivelAlvo > @NivelConcedente
            THROW 52006, ''Voce so pode conceder perfis de nivel menor ou igual ao seu.'', 1;

        IF EXISTS (SELECT 1 FROM dbo.ACESSO_Usuario WITH (UPDLOCK, HOLDLOCK)
                   WHERE [Projeto] = @Projeto AND [Login] = @Login)
            THROW 52007, ''Este login ja esta cadastrado no projeto.'', 1;

        IF @PessoaId IS NOT NULL
        BEGIN
            IF NOT EXISTS (SELECT 1 FROM dbo.ACESSO_Pessoa WHERE [Id] = @PessoaId AND [Ativo] = 1)
                THROW 52008, ''Pessoa inexistente ou inativa.'', 1;
            IF EXISTS (SELECT 1 FROM dbo.ACESSO_Usuario WITH (UPDLOCK, HOLDLOCK)
                       WHERE [PessoaId] = @PessoaId AND [Projeto] = @Projeto)
                THROW 52009, ''Esta pessoa ja tem um login neste projeto.'', 1;
        END
        ELSE
        BEGIN
            IF @CriarNovaPessoa = 0 AND EXISTS (
                SELECT 1 FROM dbo.ACESSO_Pessoa WITH (UPDLOCK, HOLDLOCK)
                WHERE [NomeCompleto] COLLATE Latin1_General_CI_AI = @NomeCompleto COLLATE Latin1_General_CI_AI)
                THROW 52016, ''Ja existe pessoa com esse nome: confirme se e a mesma pessoa.'', 1;
            INSERT INTO dbo.ACESSO_Pessoa ([NomeCompleto], [CriadoPor]) VALUES (@NomeCompleto, @Autor);
            SET @PessoaId = SCOPE_IDENTITY();
            INSERT INTO dbo.ACESSO_Historico ([Acao], [Projeto], [PessoaId], [Usuario], [Detalhe])
            VALUES (''criar_pessoa'', @Projeto, @PessoaId, @Autor, @Observacao);
        END;

        INSERT INTO dbo.ACESSO_Usuario ([Projeto], [Login], [PessoaId], [Perfil], [Observacao], [CriadoPor])
        VALUES (@Projeto, @Login, @PessoaId, @Perfil, @Observacao, @Autor);
        INSERT INTO dbo.ACESSO_Historico ([Acao], [Projeto], [Login], [PessoaId], [Usuario], [Detalhe])
        VALUES (''criar_usuario'', @Projeto, @Login, @PessoaId, @Autor,
                LEFT(''Perfil='' + @Perfil + ISNULL(''; '' + @Observacao, ''''), 500));

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;

    SELECT u.[Login], p.[NomeCompleto] AS [Nome], u.[PessoaId], pf.[Perfil], pf.[Nivel],
           u.[Ativo] AS [UsuarioAtivo], p.[Ativo] AS [PessoaAtiva],
           CAST(CASE WHEN p.[Ativo] = 1 AND u.[Ativo] = 1 AND pf.[Ativo] = 1 AND pr.[Ativo] = 1
                     THEN 1 ELSE 0 END AS BIT) AS [AcessoLiberado],
           u.[Observacao], u.[CriadoPor], u.[CriadoEm], u.[AtualizadoPor], u.[AtualizadoEm]
    FROM dbo.ACESSO_Usuario AS u
    JOIN dbo.ACESSO_Pessoa AS p ON p.[Id] = u.[PessoaId]
    JOIN dbo.ACESSO_Perfil AS pf ON pf.[Projeto] = u.[Projeto] AND pf.[Perfil] = u.[Perfil]
    JOIN dbo.ACESSO_Projeto AS pr ON pr.[Codigo] = u.[Projeto]
    WHERE u.[Projeto] = @Projeto AND u.[Login] = @Login;
END;';

    EXEC sys.sp_executesql N'CREATE PROCEDURE dbo.ACESSO_sp_AlterarUsuario
    @Projeto VARCHAR(30),
    @ConcedidoPor VARCHAR(100),
    @Login VARCHAR(100),
    @NovoPerfil VARCHAR(30) = NULL,
    @Ativo BIT = NULL,
    @Observacao VARCHAR(500) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET @Projeto = UPPER(LTRIM(RTRIM(@Projeto)));
    SET @ConcedidoPor = UPPER(LTRIM(RTRIM(@ConcedidoPor)));
    SET @Login = UPPER(LTRIM(RTRIM(ISNULL(@Login, ''''))));
    SET @NovoPerfil = NULLIF(LTRIM(RTRIM(@NovoPerfil)), '''');
    SET @Observacao = NULLIF(LTRIM(RTRIM(@Observacao)), '''');
    DECLARE @Autor VARCHAR(100) = @ConcedidoPor;

    IF @NovoPerfil IS NULL AND @Ativo IS NULL
        THROW 52010, ''Nada a alterar: informe o novo perfil e/ou a situacao.'', 1;
    IF @Login = @ConcedidoPor
        THROW 52011, ''Voce nao pode alterar o seu proprio acesso.'', 1;

    BEGIN TRY
        BEGIN TRANSACTION;
        -- Trava o registro do ator: um rebaixamento concorrente espera esta operação terminar.
        DECLARE @TravaAtor INT;
        SELECT @TravaAtor = 1 FROM dbo.ACESSO_Usuario WITH (UPDLOCK, HOLDLOCK)
        WHERE [Projeto] = @Projeto AND [Login] = @ConcedidoPor;

    DECLARE @NivelConcedente INT, @NivelMaximo INT;
    SELECT @NivelConcedente = [Nivel], @NivelMaximo = [NivelMaximo]
    FROM dbo.ACESSO_fn_Administrador(@Projeto, @ConcedidoPor);
    IF @NivelConcedente IS NULL OR @NivelConcedente < @NivelMaximo
        THROW 52005, ''Apenas administradores ativos do projeto podem gerenciar usuarios.'', 1;

        DECLARE @PerfilAtual VARCHAR(30), @AtivoAtual BIT, @NivelAtual INT, @PessoaId INT;
        SELECT @PerfilAtual = u.[Perfil], @AtivoAtual = u.[Ativo], @NivelAtual = pf.[Nivel], @PessoaId = u.[PessoaId]
        FROM dbo.ACESSO_Usuario AS u WITH (UPDLOCK, HOLDLOCK)
        JOIN dbo.ACESSO_Perfil AS pf ON pf.[Projeto] = u.[Projeto] AND pf.[Perfil] = u.[Perfil]
        WHERE u.[Projeto] = @Projeto AND u.[Login] = @Login;
        IF @PerfilAtual IS NULL
            THROW 52012, ''Usuario nao cadastrado neste projeto.'', 1;
        IF @NivelAtual > @NivelConcedente
            THROW 52013, ''Voce nao pode alterar um usuario de nivel maior que o seu.'', 1;

        DECLARE @PerfilNovo VARCHAR(30) = @PerfilAtual, @NivelNovo INT = @NivelAtual;
        IF @NovoPerfil IS NOT NULL
        BEGIN
            SET @PerfilNovo = NULL;
            SELECT @PerfilNovo = [Perfil], @NivelNovo = [Nivel]
            FROM dbo.ACESSO_Perfil WHERE [Projeto] = @Projeto AND [Perfil] = @NovoPerfil AND [Ativo] = 1;
            IF @PerfilNovo IS NULL
                THROW 52004, ''Perfil inexistente ou inativo neste projeto.'', 1;
            IF @NivelNovo > @NivelConcedente
                THROW 52006, ''Voce so pode conceder perfis de nivel menor ou igual ao seu.'', 1;
        END;
        DECLARE @AtivoNovo BIT = ISNULL(@Ativo, @AtivoAtual);

        IF @PerfilNovo COLLATE Latin1_General_100_BIN2 = @PerfilAtual COLLATE Latin1_General_100_BIN2
           AND @AtivoNovo = @AtivoAtual
            THROW 52014, ''O usuario ja esta com esse perfil e situacao.'', 1;

        -- O projeto nunca fica sem administrador ativo (trava os administradores ativos).
        IF @NivelAtual = @NivelMaximo AND @AtivoAtual = 1 AND (@NivelNovo < @NivelMaximo OR @AtivoNovo = 0)
           AND NOT EXISTS (
                SELECT 1 FROM dbo.ACESSO_Usuario AS u WITH (UPDLOCK, HOLDLOCK)
                JOIN dbo.ACESSO_Pessoa AS p ON p.[Id] = u.[PessoaId]
                JOIN dbo.ACESSO_Perfil AS pf ON pf.[Projeto] = u.[Projeto] AND pf.[Perfil] = u.[Perfil]
                WHERE u.[Projeto] = @Projeto AND u.[Login] <> @Login
                  AND pf.[Nivel] = @NivelMaximo AND u.[Ativo] = 1 AND p.[Ativo] = 1)
            THROW 52015, ''Este e o ultimo administrador ativo do projeto.'', 1;

        UPDATE dbo.ACESSO_Usuario
        SET [Perfil] = @PerfilNovo, [Ativo] = @AtivoNovo,
            [Observacao] = ISNULL(@Observacao, [Observacao]),
            [AtualizadoPor] = @Autor, [AtualizadoEm] = GETUTCDATE()
        WHERE [Projeto] = @Projeto AND [Login] = @Login;

        IF @PerfilNovo COLLATE Latin1_General_100_BIN2 <> @PerfilAtual COLLATE Latin1_General_100_BIN2
            INSERT INTO dbo.ACESSO_Historico ([Acao], [Projeto], [Login], [PessoaId], [Usuario], [Detalhe])
            VALUES (''alterar_perfil'', @Projeto, @Login, @PessoaId, @Autor,
                    LEFT(''Perfil='' + @PerfilAtual + '' -> '' + @PerfilNovo + ISNULL(''; '' + @Observacao, ''''), 500));
        IF @AtivoNovo <> @AtivoAtual
            INSERT INTO dbo.ACESSO_Historico ([Acao], [Projeto], [Login], [PessoaId], [Usuario], [Detalhe])
            VALUES (CASE WHEN @AtivoNovo = 1 THEN ''ativar_usuario'' ELSE ''desativar_usuario'' END,
                    @Projeto, @Login, @PessoaId, @Autor, @Observacao);

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;

    SELECT u.[Login], p.[NomeCompleto] AS [Nome], u.[PessoaId], pf.[Perfil], pf.[Nivel],
           u.[Ativo] AS [UsuarioAtivo], p.[Ativo] AS [PessoaAtiva],
           CAST(CASE WHEN p.[Ativo] = 1 AND u.[Ativo] = 1 AND pf.[Ativo] = 1 AND pr.[Ativo] = 1
                     THEN 1 ELSE 0 END AS BIT) AS [AcessoLiberado],
           u.[Observacao], u.[CriadoPor], u.[CriadoEm], u.[AtualizadoPor], u.[AtualizadoEm]
    FROM dbo.ACESSO_Usuario AS u
    JOIN dbo.ACESSO_Pessoa AS p ON p.[Id] = u.[PessoaId]
    JOIN dbo.ACESSO_Perfil AS pf ON pf.[Projeto] = u.[Projeto] AND pf.[Perfil] = u.[Perfil]
    JOIN dbo.ACESSO_Projeto AS pr ON pr.[Codigo] = u.[Projeto]
    WHERE u.[Projeto] = @Projeto AND u.[Login] = @Login;
END;';

    -- 5. Permissão opcional para um usuário de banco restrito.
    IF @UsuarioBancoApp IS NOT NULL
    BEGIN
        DECLARE @Grant NVARCHAR(MAX) =
              N'GRANT EXECUTE ON dbo.ACESSO_sp_ListarUsuarios TO ' + QUOTENAME(@UsuarioBancoApp) + N'; '
            + N'GRANT EXECUTE ON dbo.ACESSO_sp_ListarPerfis TO ' + QUOTENAME(@UsuarioBancoApp) + N'; '
            + N'GRANT EXECUTE ON dbo.ACESSO_sp_BuscarPessoas TO ' + QUOTENAME(@UsuarioBancoApp) + N'; '
            + N'GRANT EXECUTE ON dbo.ACESSO_sp_CadastrarUsuario TO ' + QUOTENAME(@UsuarioBancoApp) + N'; '
            + N'GRANT EXECUTE ON dbo.ACESSO_sp_AlterarUsuario TO ' + QUOTENAME(@UsuarioBancoApp) + N';';
        EXEC sys.sp_executesql @Grant;
    END;

    INSERT INTO dbo.ACESSO_Historico ([Acao], [Projeto], [Usuario], [Detalhe])
    VALUES ('migracao', 'SACP', LEFT(ISNULL(SUSER_SNAME(), 'migracao'), 100), 'Migracao 003: gestao de usuarios pela aplicacao');

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
