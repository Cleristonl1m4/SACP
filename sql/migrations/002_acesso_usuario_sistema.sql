-- Migração 002: cadastro central de permissões (vale para qualquer aplicação).
-- Banco: REPTEC. Independente do ficha-financeira: não lê, não altera e não referencia
-- nenhuma tabela OCR_FIN_*.
-- Não executar sem revisão, backup testado e autorização específica.
-- Executar ANTES de publicar o código do SACP que consulta a visão no login.
-- Depois de executar, rode sql/migrations/002_verificar_acesso_usuario_sistema.sql.
--
-- O que faz (nada além disto):
--   1. dbo.ACESSO_Pessoa     quem é a pessoa (código interno, nome completo, ativa).
--                            O nome NÃO é único (homônimos): serve para achar a pessoa ao
--                            cadastrar; a ligação entre projetos é pelo código (Id).
--   2. dbo.ACESSO_Projeto    as aplicações (código, nome, ativa).
--   3. dbo.ACESSO_Perfil     os níveis de permissão de cada projeto.
--   4. dbo.ACESSO_Usuario    pessoa + projeto + login naquele sistema + perfil + ativo.
--                            Um perfil por pessoa em cada projeto; um login por projeto.
--   5. dbo.ACESSO_Historico  auditoria das mudanças.
--   6. dbo.ACESSO_vw_SACP    visão só com os usuários do projeto SACP (é o que o SACP lê).
--   7. Cadastro do projeto SACP, dos perfis Consulta (nível 10), Autorizador (20) e
--      Administrador (30), e do administrador inicial: CLERISTONL (CLERISTON DOS SANTOS LIMA).
-- Projeto novo no futuro: INSERT em ACESSO_Projeto/ACESSO_Perfil e uma visão própria
-- (outra migração), sem alterar as tabelas.
--
-- COMO EXECUTAR: no SQL Server Management Studio, conectado ao banco REPTEC, abra este
-- arquivo e execute-o inteiro (F5), sem selecionar trechos. Não há parâmetros.
-- Sucesso: apenas "Commands completed successfully". Erro: nada é alterado.
--
-- Proteções: recusa rodar dentro de uma transação aberta e fora do banco do SACP (exige o
-- schema sacp com sacp.authorizations, criado pela migração 001). Se qualquer objeto-alvo
-- já existir, a execução é cancelada sem alterar nada (inclusive uma segunda execução).
-- O autor gravado no cadastro é o login conectado ao SQL Server (SUSER_SNAME()).
-- Pré-condição: permissão de CREATE TABLE e CREATE VIEW no schema dbo.
--
-- Permissão do SACP: hoje o usuário de banco do SACP é db_owner e já enxerga tudo, por isso
-- este script não concede permissões. Quando houver um usuário restrito para o SACP, ele
-- deve receber apenas:  GRANT SELECT ON dbo.ACESSO_vw_SACP TO [<usuario-do-sacp>];
IF @@TRANCOUNT <> 0
BEGIN
    -- RAISERROR não obedece a XACT_ABORT; recusar a transação externa antes de qualquer SET.
    RAISERROR(N'Execute sem transacao externa; migracao cancelada.', 16, 1);
    RETURN;
END;

SET NOCOUNT ON;
SET XACT_ABORT ON;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;

IF OBJECT_ID(N'sacp.authorizations', N'U') IS NULL
    THROW 51001, 'Banco errado: sacp.authorizations nao encontrada. Conecte-se ao banco REPTEC.', 1;

DECLARE @Executor VARCHAR(100) = LEFT(SUSER_SNAME(), 100);
IF @Executor IS NULL OR LEN(@Executor) = 0
    THROW 51000, 'Login conectado nao identificado; migracao cancelada.', 1;

BEGIN TRY
    BEGIN TRANSACTION;

    -- Não inferir compatibilidade de objetos já existentes nem sobrescrevê-los.
    IF EXISTS (
        SELECT 1 FROM sys.objects
        WHERE [schema_id] = SCHEMA_ID(N'dbo')
          AND [name] IN (N'ACESSO_Pessoa', N'ACESSO_Projeto', N'ACESSO_Perfil', N'ACESSO_Usuario',
                         N'ACESSO_Historico', N'ACESSO_vw_SACP')
    )
        THROW 51004, 'Objeto de acesso ja existe; revisao manual necessaria.', 1;
    -- Nomes de constraints são únicos no schema; recusar colisão com objetos de outra origem.
    IF EXISTS (
        SELECT 1 FROM sys.objects
        WHERE [schema_id] = SCHEMA_ID(N'dbo') AND [name] LIKE N'%[_]ACESSO[_]%'
    )
        THROW 51005, 'Nome de constraint de acesso ja em uso; revisao manual necessaria.', 1;

    EXEC sys.sp_executesql N'CREATE TABLE dbo.ACESSO_Pessoa (
        [Id] INT IDENTITY(1,1) NOT NULL,
        [NomeCompleto] VARCHAR(200) NOT NULL,
        [Ativo] BIT NOT NULL CONSTRAINT [DF_ACESSO_Pessoa_Ativo] DEFAULT (1),
        [Observacao] VARCHAR(500) NULL,
        [CriadoPor] VARCHAR(100) NOT NULL,
        [CriadoEm] DATETIME NOT NULL CONSTRAINT [DF_ACESSO_Pessoa_CriadoEm] DEFAULT (GETUTCDATE()),
        [AtualizadoPor] VARCHAR(100) NULL,
        [AtualizadoEm] DATETIME NULL,
        CONSTRAINT [PK_ACESSO_Pessoa] PRIMARY KEY ([Id]),
        CONSTRAINT [CK_ACESSO_Pessoa_Nome] CHECK (LEN(LTRIM([NomeCompleto])) > 0)
    );
    CREATE NONCLUSTERED INDEX [IX_ACESSO_Pessoa_NomeCompleto] ON dbo.ACESSO_Pessoa ([NomeCompleto]);';

    EXEC sys.sp_executesql N'CREATE TABLE dbo.ACESSO_Projeto (
        [Codigo] VARCHAR(30) NOT NULL,
        [Nome] VARCHAR(200) NOT NULL,
        [Descricao] VARCHAR(500) NULL,
        [Ativo] BIT NOT NULL CONSTRAINT [DF_ACESSO_Projeto_Ativo] DEFAULT (1),
        [CriadoPor] VARCHAR(100) NOT NULL,
        [CriadoEm] DATETIME NOT NULL CONSTRAINT [DF_ACESSO_Projeto_CriadoEm] DEFAULT (GETUTCDATE()),
        [AtualizadoPor] VARCHAR(100) NULL,
        [AtualizadoEm] DATETIME NULL,
        CONSTRAINT [PK_ACESSO_Projeto] PRIMARY KEY ([Codigo]),
        CONSTRAINT [CK_ACESSO_Projeto_Codigo] CHECK (
            LEN([Codigo]) > 0 AND CHARINDEX('' '', [Codigo]) = 0
            AND [Codigo] COLLATE Latin1_General_100_BIN2 = UPPER([Codigo]) COLLATE Latin1_General_100_BIN2)
    );';

    EXEC sys.sp_executesql N'CREATE TABLE dbo.ACESSO_Perfil (
        [Projeto] VARCHAR(30) NOT NULL,
        [Perfil] VARCHAR(30) NOT NULL,
        [Nivel] INT NOT NULL,
        [Descricao] VARCHAR(500) NULL,
        [Ativo] BIT NOT NULL CONSTRAINT [DF_ACESSO_Perfil_Ativo] DEFAULT (1),
        [CriadoPor] VARCHAR(100) NOT NULL,
        [CriadoEm] DATETIME NOT NULL CONSTRAINT [DF_ACESSO_Perfil_CriadoEm] DEFAULT (GETUTCDATE()),
        [AtualizadoPor] VARCHAR(100) NULL,
        [AtualizadoEm] DATETIME NULL,
        CONSTRAINT [PK_ACESSO_Perfil] PRIMARY KEY ([Projeto], [Perfil]),
        CONSTRAINT [FK_ACESSO_Perfil_Projeto] FOREIGN KEY ([Projeto]) REFERENCES dbo.ACESSO_Projeto ([Codigo]),
        CONSTRAINT [UQ_ACESSO_Perfil_Nivel] UNIQUE ([Projeto], [Nivel]),
        CONSTRAINT [CK_ACESSO_Perfil_Perfil] CHECK (LEN([Perfil]) > 0 AND CHARINDEX('' '', [Perfil]) = 0),
        CONSTRAINT [CK_ACESSO_Perfil_Nivel] CHECK ([Nivel] > 0)
    );';

    EXEC sys.sp_executesql N'CREATE TABLE dbo.ACESSO_Usuario (
        [Projeto] VARCHAR(30) NOT NULL,
        [Login] VARCHAR(100) NOT NULL,
        [PessoaId] INT NOT NULL,
        [Perfil] VARCHAR(30) NOT NULL,
        [Ativo] BIT NOT NULL CONSTRAINT [DF_ACESSO_Usuario_Ativo] DEFAULT (1),
        [Observacao] VARCHAR(500) NULL,
        [CriadoPor] VARCHAR(100) NOT NULL,
        [CriadoEm] DATETIME NOT NULL CONSTRAINT [DF_ACESSO_Usuario_CriadoEm] DEFAULT (GETUTCDATE()),
        [AtualizadoPor] VARCHAR(100) NULL,
        [AtualizadoEm] DATETIME NULL,
        CONSTRAINT [PK_ACESSO_Usuario] PRIMARY KEY ([Projeto], [Login]),
        CONSTRAINT [UQ_ACESSO_Usuario_PessoaProjeto] UNIQUE ([PessoaId], [Projeto]),
        CONSTRAINT [FK_ACESSO_Usuario_Pessoa] FOREIGN KEY ([PessoaId]) REFERENCES dbo.ACESSO_Pessoa ([Id]),
        CONSTRAINT [FK_ACESSO_Usuario_Perfil] FOREIGN KEY ([Projeto], [Perfil])
            REFERENCES dbo.ACESSO_Perfil ([Projeto], [Perfil]),
        CONSTRAINT [CK_ACESSO_Usuario_Login] CHECK (LEN([Login]) > 0 AND CHARINDEX('' '', [Login]) = 0)
    );';

    EXEC sys.sp_executesql N'CREATE TABLE dbo.ACESSO_Historico (
        [Id] INT IDENTITY(1,1) NOT NULL,
        [DataHora] DATETIME NOT NULL CONSTRAINT [DF_ACESSO_Historico_DataHora] DEFAULT (GETUTCDATE()),
        [Acao] VARCHAR(50) NOT NULL,
        [Projeto] VARCHAR(30) NULL,
        [Login] VARCHAR(100) NULL,
        [PessoaId] INT NULL,
        [Usuario] VARCHAR(100) NOT NULL,
        [Detalhe] VARCHAR(500) NULL,
        CONSTRAINT [PK_ACESSO_Historico] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_ACESSO_Historico_Projeto] FOREIGN KEY ([Projeto]) REFERENCES dbo.ACESSO_Projeto ([Codigo]),
        CONSTRAINT [FK_ACESSO_Historico_Pessoa] FOREIGN KEY ([PessoaId]) REFERENCES dbo.ACESSO_Pessoa ([Id])
    );
    CREATE NONCLUSTERED INDEX [IX_ACESSO_Historico_Projeto_Login] ON dbo.ACESSO_Historico ([Projeto], [Login]);
    CREATE NONCLUSTERED INDEX [IX_ACESSO_Historico_PessoaId] ON dbo.ACESSO_Historico ([PessoaId]);';

    -- Visão do SACP: só as linhas do projeto SACP. AcessoLiberado = 1 somente se pessoa,
    -- usuário no projeto, perfil e projeto estiverem todos ativos.
    EXEC sys.sp_executesql N'CREATE VIEW dbo.ACESSO_vw_SACP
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

    -- Cadastro do projeto SACP e dos seus perfis. Nivel maior = mais permissão; quem
    -- administra só concede perfis de nível menor ou igual ao seu (regra aplicada pela
    -- aplicação ao gerenciar usuários).
    INSERT INTO dbo.ACESSO_Projeto ([Codigo], [Nome], [Descricao], [CriadoPor])
    VALUES ('SACP', 'Sistema de Autorização de Comissões por Pedido',
            'Autorização de comissão por item dos pedidos do Cigam', @Executor);
    INSERT INTO dbo.ACESSO_Perfil ([Projeto], [Perfil], [Nivel], [Descricao], [CriadoPor])
    VALUES ('SACP', 'Consulta', 10, 'Consulta pedidos e itens, sem informar comissão', @Executor),
           ('SACP', 'Autorizador', 20, 'Consulta pedidos e informa e confirma o percentual de comissão dos itens elegíveis', @Executor),
           ('SACP', 'Administrador', 30, 'Tudo do Autorizador, mais cadastrar usuários do SACP e conceder perfis até o próprio nível', @Executor);
    INSERT INTO dbo.ACESSO_Historico ([Acao], [Projeto], [Usuario], [Detalhe])
    VALUES ('criar_projeto', 'SACP', @Executor, 'Migracao 002; perfis Consulta(10), Autorizador(20) e Administrador(30)');

    -- Primeiro usuário: administrador inicial do SACP (login Cigam e nome vindos do Cigam).
    DECLARE @PessoaAdmin INT;
    INSERT INTO dbo.ACESSO_Pessoa ([NomeCompleto], [CriadoPor])
    VALUES ('CLERISTON DOS SANTOS LIMA', @Executor);
    SET @PessoaAdmin = SCOPE_IDENTITY();
    INSERT INTO dbo.ACESSO_Usuario ([Projeto], [Login], [PessoaId], [Perfil], [CriadoPor])
    VALUES ('SACP', 'CLERISTONL', @PessoaAdmin, 'Administrador', @Executor);
    INSERT INTO dbo.ACESSO_Historico ([Acao], [Projeto], [Login], [PessoaId], [Usuario], [Detalhe])
    VALUES ('criar_pessoa', NULL, NULL, @PessoaAdmin, @Executor, 'Migracao 002'),
           ('criar_usuario', 'SACP', 'CLERISTONL', @PessoaAdmin, @Executor, 'Perfil=Administrador; administrador inicial');

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
