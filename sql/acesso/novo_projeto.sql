-- NOVO PROJETO no cadastro central de permissões (dbo.ACESSO_*), para uma aplicação nova.
-- Pré-requisito: as tabelas já existem (sql/migrations/002_acesso_usuario_sistema.sql).
--
-- O que faz, numa única transação:
--   1. cadastra o projeto em ACESSO_Projeto;
--   2. cadastra os perfis dele em ACESSO_Perfil (nível maior = mais permissão);
--   3. cria a visão dbo.ACESSO_vw_<CODIGO>, a única coisa que a aplicação deve ler;
--   4. cadastra o primeiro administrador (perfil de nível mais alto);
--   5. se @UsuarioBancoApp for informado, concede a ele SELECT só na visão e, se a migração 003
--      estiver aplicada, EXECUTE nas procedures de gestão de usuários (a tela de Usuários da
--      aplicação usa essas procedures; veja docs/CADASTRO_DE_PERMISSOES.md).
--
-- COMO USAR (SQL Server Management Studio, conectado ao banco REPTEC):
--   1. Preencha o bloco "PREENCHA AQUI", inclusive a lista de perfis.
--   2. Execute o arquivo inteiro (F5). Erro: nada é gravado.
-- Precisa de permissão para CREATE VIEW (e para GRANT, se usar @UsuarioBancoApp).
IF @@TRANCOUNT <> 0
BEGIN
    RAISERROR(N'Execute sem transacao externa; nada foi gravado.', 16, 1);
    RETURN;
END;
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;

------------------------------------------------------------------ PREENCHA AQUI
DECLARE @Codigo          VARCHAR(30)  = '';   -- ex.: 'COMPRAS' (maiúsculas, letras, números e _)
DECLARE @Nome            VARCHAR(200) = '';   -- ex.: 'Sistema de Compras'
DECLARE @Descricao       VARCHAR(500) = NULL;
-- Perfis do projeto: um por linha. Nível maior = mais permissão; o maior é o administrador.
DECLARE @Perfis TABLE ([Perfil] VARCHAR(30) NOT NULL, [Nivel] INT NOT NULL, [Descricao] VARCHAR(500) NULL);
INSERT INTO @Perfis ([Perfil], [Nivel], [Descricao]) VALUES
    ('Consulta',      10, 'Somente consulta'),
    ('Operador',      20, 'Consulta e operação do dia a dia'),
    ('Administrador', 30, 'Tudo, mais cadastrar usuários e conceder perfis até o próprio nível');
-- Primeiro administrador do projeto.
DECLARE @AdminLogin      VARCHAR(100) = '';   -- login dele NESTE sistema
DECLARE @AdminPessoaId   INT          = NULL; -- Id em ACESSO_Pessoa, se ele já usa outro projeto
DECLARE @AdminNome       VARCHAR(200) = '';   -- nome completo, se for pessoa nova
-- Usuário de BANCO da aplicação (opcional; recomendado: usuário restrito, não db_owner).
DECLARE @UsuarioBancoApp SYSNAME      = NULL;
------------------------------------------------------------------

SET @Codigo = UPPER(LTRIM(RTRIM(@Codigo)));
SET @AdminLogin = UPPER(LTRIM(RTRIM(@AdminLogin)));
SET @AdminNome = UPPER(LTRIM(RTRIM(@AdminNome)));
DECLARE @Autor VARCHAR(100) = LEFT(ISNULL(SUSER_SNAME(), 'script'), 100);
DECLARE @Visao SYSNAME = N'ACESSO_vw_' + @Codigo;

IF OBJECT_ID(N'dbo.ACESSO_Projeto', N'U') IS NULL
    THROW 53000, 'Cadastro de acesso nao encontrado: conecte-se ao banco REPTEC.', 1;
IF @Codigo = '' OR @Codigo LIKE '%[^A-Z0-9_]%' COLLATE Latin1_General_100_BIN2 OR LEN(@Codigo) > 30
    THROW 53001, 'Codigo invalido: use maiusculas, numeros e _ (ate 30).', 1;
IF LTRIM(@Nome) = ''
    THROW 53002, 'Informe @Nome.', 1;
IF EXISTS (SELECT 1 FROM dbo.ACESSO_Projeto WHERE [Codigo] = @Codigo) OR OBJECT_ID(N'dbo.' + @Visao) IS NOT NULL
    THROW 53003, 'Projeto ou visao ja existe; nada foi gravado.', 1;
IF NOT EXISTS (SELECT 1 FROM @Perfis)
    THROW 53004, 'Informe ao menos um perfil.', 1;
IF @AdminLogin = '' OR @AdminLogin LIKE '%[^A-Z0-9._-]%' COLLATE Latin1_General_100_BIN2
    THROW 53005, 'Informe @AdminLogin: letras, numeros, ponto, hifen ou sublinhado.', 1;
IF @AdminPessoaId IS NULL AND @AdminNome = ''
    THROW 53006, 'Informe @AdminNome ou @AdminPessoaId.', 1;
IF @AdminPessoaId IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.ACESSO_Pessoa WHERE [Id] = @AdminPessoaId AND [Ativo] = 1)
    THROW 53007, '@AdminPessoaId inexistente ou inativo.', 1;
IF @UsuarioBancoApp IS NOT NULL AND DATABASE_PRINCIPAL_ID(@UsuarioBancoApp) IS NULL
    THROW 53008, '@UsuarioBancoApp nao existe neste banco.', 1;

BEGIN TRY
    BEGIN TRANSACTION;

    INSERT INTO dbo.ACESSO_Projeto ([Codigo], [Nome], [Descricao], [CriadoPor])
    VALUES (@Codigo, LTRIM(RTRIM(@Nome)), @Descricao, @Autor);
    INSERT INTO dbo.ACESSO_Perfil ([Projeto], [Perfil], [Nivel], [Descricao], [CriadoPor])
    SELECT @Codigo, LTRIM(RTRIM([Perfil])), [Nivel], [Descricao], @Autor FROM @Perfis;
    INSERT INTO dbo.ACESSO_Historico ([Acao], [Projeto], [Usuario], [Detalhe])
    VALUES ('criar_projeto', @Codigo, @Autor,
            LEFT('Perfis: ' + STUFF((SELECT ', ' + [Perfil] + '(' + CAST([Nivel] AS VARCHAR(10)) + ')'
                                     FROM @Perfis ORDER BY [Nivel] FOR XML PATH('')), 1, 2, ''), 500));

    -- Mesma estrutura da visão do SACP; o código do projeto vai como parâmetro literal validado acima.
    DECLARE @Sql NVARCHAR(MAX) = N'CREATE VIEW dbo.' + QUOTENAME(@Visao) + N'
    AS
    SELECT u.[Login],
           p.[NomeCompleto] AS [Nome],
           pf.[Perfil],
           pf.[Nivel],
           CAST(CASE WHEN p.[Ativo] = 1 AND u.[Ativo] = 1 AND pf.[Ativo] = 1 AND pr.[Ativo] = 1
                     THEN 1 ELSE 0 END AS BIT) AS [AcessoLiberado],
           (SELECT MAX(x.[Data]) FROM (VALUES (u.[CriadoEm]), (u.[AtualizadoEm]), (p.[AtualizadoEm])) AS x([Data])) AS [AcessoAlteradoEm]
    FROM dbo.ACESSO_Usuario AS u
    JOIN dbo.ACESSO_Pessoa AS p ON p.[Id] = u.[PessoaId]
    JOIN dbo.ACESSO_Perfil AS pf ON pf.[Projeto] = u.[Projeto] AND pf.[Perfil] = u.[Perfil]
    JOIN dbo.ACESSO_Projeto AS pr ON pr.[Codigo] = u.[Projeto]
    WHERE u.[Projeto] = ''' + @Codigo + N''';';
    EXEC sys.sp_executesql @Sql;

    -- Primeiro administrador: perfil de nível mais alto.
    DECLARE @PerfilAdmin VARCHAR(30) = (SELECT TOP (1) LTRIM(RTRIM([Perfil])) FROM @Perfis ORDER BY [Nivel] DESC);
    IF @AdminPessoaId IS NULL
    BEGIN
        INSERT INTO dbo.ACESSO_Pessoa ([NomeCompleto], [CriadoPor]) VALUES (@AdminNome, @Autor);
        SET @AdminPessoaId = SCOPE_IDENTITY();
        INSERT INTO dbo.ACESSO_Historico ([Acao], [PessoaId], [Usuario], [Detalhe])
        VALUES ('criar_pessoa', @AdminPessoaId, @Autor, 'Administrador inicial de ' + @Codigo);
    END;
    INSERT INTO dbo.ACESSO_Usuario ([Projeto], [Login], [PessoaId], [Perfil], [CriadoPor])
    VALUES (@Codigo, @AdminLogin, @AdminPessoaId, @PerfilAdmin, @Autor);
    INSERT INTO dbo.ACESSO_Historico ([Acao], [Projeto], [Login], [PessoaId], [Usuario], [Detalhe])
    VALUES ('criar_usuario', @Codigo, @AdminLogin, @AdminPessoaId, @Autor, 'Perfil=' + @PerfilAdmin + '; administrador inicial');

    IF @UsuarioBancoApp IS NOT NULL
    BEGIN
        DECLARE @Grant NVARCHAR(MAX) = N'GRANT SELECT ON dbo.' + QUOTENAME(@Visao) + N' TO ' + QUOTENAME(@UsuarioBancoApp) + N';';
        SELECT @Grant = @Grant + N' GRANT EXECUTE ON dbo.' + QUOTENAME(o.[name]) + N' TO ' + QUOTENAME(@UsuarioBancoApp) + N';'
        FROM sys.objects AS o
        WHERE o.[schema_id] = SCHEMA_ID(N'dbo') AND o.[type] = 'P'
          AND o.[name] IN (N'ACESSO_sp_ListarUsuarios', N'ACESSO_sp_ListarPerfis', N'ACESSO_sp_BuscarPessoas',
                           N'ACESSO_sp_CadastrarUsuario', N'ACESSO_sp_AlterarUsuario');
        EXEC sys.sp_executesql @Grant;
    END;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;

DECLARE @Conferir NVARCHAR(MAX) = N'SELECT * FROM dbo.' + QUOTENAME(@Visao) + N';';
EXEC sys.sp_executesql @Conferir;
