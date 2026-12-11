-- Verificação pós-execução de sql/migrations/002_acesso_usuario_sistema.sql.
-- Somente leitura (SELECT): não altera nenhum dado nem objeto.
-- No SSMS, conectado ao REPTEC, execute o arquivo inteiro (F5). Resultado esperado:
--   1) todas as linhas com Situacao = 'OK';
--   2) permissões concedidas nos objetos ACESSO_ (vazio enquanto o SACP usar um usuário db_owner);
--   3) o projeto SACP com os perfis Consulta (10), Autorizador (20) e Administrador (30);
--   4) resumo dos usuários do SACP (logo após a migração: 1 Administrador liberado).
SET NOCOUNT ON;

-- 1) Estrutura (OK / FALHA)
SELECT N'As 5 tabelas existem' AS [Verificacao],
       CASE WHEN OBJECT_ID(N'dbo.ACESSO_Pessoa', N'U') IS NOT NULL
             AND OBJECT_ID(N'dbo.ACESSO_Projeto', N'U') IS NOT NULL
             AND OBJECT_ID(N'dbo.ACESSO_Perfil', N'U') IS NOT NULL
             AND OBJECT_ID(N'dbo.ACESSO_Usuario', N'U') IS NOT NULL
             AND OBJECT_ID(N'dbo.ACESSO_Historico', N'U') IS NOT NULL
            THEN N'OK' ELSE N'FALHA' END AS [Situacao]
UNION ALL
SELECT N'Visao ACESSO_vw_SACP existe',
       CASE WHEN OBJECT_ID(N'dbo.ACESSO_vw_SACP', N'V') IS NOT NULL THEN N'OK' ELSE N'FALHA' END
UNION ALL
SELECT N'Colunas de ACESSO_Usuario no contrato',
       CASE WHEN (
            SELECT COUNT(*) FROM sys.columns AS c
            JOIN sys.types AS t ON t.[user_type_id] = c.[user_type_id]
            WHERE c.[object_id] = OBJECT_ID(N'dbo.ACESSO_Usuario', N'U')
              AND (
                   (c.[name] = N'Projeto'       AND t.[name] = N'varchar'  AND c.[max_length] = 30  AND c.[is_nullable] = 0)
                OR (c.[name] = N'Login'         AND t.[name] = N'varchar'  AND c.[max_length] = 100 AND c.[is_nullable] = 0)
                OR (c.[name] = N'PessoaId'      AND t.[name] = N'int'      AND c.[is_nullable] = 0)
                OR (c.[name] = N'Perfil'        AND t.[name] = N'varchar'  AND c.[max_length] = 30  AND c.[is_nullable] = 0)
                OR (c.[name] = N'Ativo'         AND t.[name] = N'bit'      AND c.[is_nullable] = 0)
                OR (c.[name] = N'Observacao'    AND t.[name] = N'varchar'  AND c.[max_length] = 500 AND c.[is_nullable] = 1)
                OR (c.[name] = N'CriadoPor'     AND t.[name] = N'varchar'  AND c.[max_length] = 100 AND c.[is_nullable] = 0)
                OR (c.[name] = N'CriadoEm'      AND t.[name] = N'datetime' AND c.[is_nullable] = 0)
                OR (c.[name] = N'AtualizadoPor' AND t.[name] = N'varchar'  AND c.[max_length] = 100 AND c.[is_nullable] = 1)
                OR (c.[name] = N'AtualizadoEm'  AND t.[name] = N'datetime' AND c.[is_nullable] = 1)
              )
        ) = 10 THEN N'OK' ELSE N'FALHA' END
UNION ALL
SELECT N'Chaves primarias e UQs (pessoa+projeto, projeto+nivel) presentes',
       CASE WHEN (
            SELECT COUNT(*) FROM sys.key_constraints
            WHERE [name] IN (N'PK_ACESSO_Pessoa', N'PK_ACESSO_Projeto', N'PK_ACESSO_Perfil', N'PK_ACESSO_Usuario',
                             N'PK_ACESSO_Historico', N'UQ_ACESSO_Usuario_PessoaProjeto', N'UQ_ACESSO_Perfil_Nivel')
        ) = 7 THEN N'OK' ELSE N'FALHA' END
UNION ALL
SELECT N'FKs habilitadas e confiaveis (5)',
       CASE WHEN (
            SELECT COUNT(*) FROM sys.foreign_keys
            WHERE [name] IN (N'FK_ACESSO_Perfil_Projeto', N'FK_ACESSO_Usuario_Pessoa', N'FK_ACESSO_Usuario_Perfil',
                             N'FK_ACESSO_Historico_Projeto', N'FK_ACESSO_Historico_Pessoa')
              AND [is_disabled] = 0 AND [is_not_trusted] = 0
              AND [delete_referential_action] = 0 AND [update_referential_action] = 0
        ) = 5 THEN N'OK' ELSE N'FALHA' END
UNION ALL
SELECT N'CHECKs habilitadas e confiaveis (5)',
       CASE WHEN (
            SELECT COUNT(*) FROM sys.check_constraints
            WHERE [name] IN (N'CK_ACESSO_Pessoa_Nome', N'CK_ACESSO_Projeto_Codigo', N'CK_ACESSO_Perfil_Perfil',
                             N'CK_ACESSO_Usuario_Login', N'CK_ACESSO_Perfil_Nivel')
              AND [is_disabled] = 0 AND [is_not_trusted] = 0
        ) = 5 THEN N'OK' ELSE N'FALHA' END
UNION ALL
SELECT N'Nenhuma FK de/para tabelas OCR_FIN_* (ficha-financeira intocado)',
       CASE WHEN NOT EXISTS (
            SELECT 1 FROM sys.foreign_keys
            WHERE ([parent_object_id] IN (OBJECT_ID(N'dbo.ACESSO_Pessoa'), OBJECT_ID(N'dbo.ACESSO_Projeto'),
                                          OBJECT_ID(N'dbo.ACESSO_Perfil'), OBJECT_ID(N'dbo.ACESSO_Usuario'),
                                          OBJECT_ID(N'dbo.ACESSO_Historico'))
                   AND OBJECT_NAME([referenced_object_id]) LIKE N'OCR[_]FIN[_]%')
        ) THEN N'OK' ELSE N'FALHA' END
UNION ALL
SELECT N'Projeto SACP com perfis Consulta(10), Autorizador(20) e Administrador(30) ativos',
       CASE WHEN EXISTS (SELECT 1 FROM dbo.ACESSO_Projeto WHERE [Codigo] = 'SACP' AND [Ativo] = 1)
             AND (SELECT COUNT(*) FROM dbo.ACESSO_Perfil
                  WHERE [Projeto] = 'SACP' AND [Ativo] = 1
                    AND ( ([Perfil] COLLATE Latin1_General_100_BIN2 = 'Consulta' AND [Nivel] = 10) OR ([Perfil] COLLATE Latin1_General_100_BIN2 = 'Autorizador' AND [Nivel] = 20) OR ([Perfil] COLLATE Latin1_General_100_BIN2 = 'Administrador' AND [Nivel] = 30) )) = 3
            THEN N'OK' ELSE N'FALHA' END
UNION ALL
SELECT N'Administrador inicial CLERISTONL liberado no SACP',
       CASE WHEN EXISTS (SELECT 1 FROM dbo.ACESSO_vw_SACP
                         WHERE [Login] = 'CLERISTONL' AND [Perfil] = 'Administrador' AND [AcessoLiberado] = 1)
            THEN N'OK' ELSE N'FALHA' END;

-- 2) Permissões concedidas nos objetos de acesso (com usuário restrito: só SELECT na visão)
SELECT OBJECT_NAME(p.[major_id]) AS [Objeto], dp.[name] AS [Usuario], p.[permission_name] AS [Permissao], p.[state_desc] AS [Estado]
FROM sys.database_permissions AS p
JOIN sys.database_principals AS dp ON dp.[principal_id] = p.[grantee_principal_id]
WHERE p.[class] = 1 AND OBJECT_NAME(p.[major_id]) LIKE N'ACESSO[_]%'
ORDER BY [Objeto], [Usuario], [Permissao];

-- 3) Projeto e perfis
SELECT pr.[Codigo], pr.[Nome], pr.[Ativo] AS [ProjetoAtivo], pf.[Perfil], pf.[Nivel], pf.[Ativo] AS [PerfilAtivo], pf.[Descricao]
FROM dbo.ACESSO_Projeto AS pr
LEFT JOIN dbo.ACESSO_Perfil AS pf ON pf.[Projeto] = pr.[Codigo]
ORDER BY pr.[Codigo], pf.[Perfil];

-- 4) Usuários do SACP por perfil e situação
SELECT [Perfil], [Nivel], [AcessoLiberado], COUNT(*) AS [Quantidade]
FROM dbo.ACESSO_vw_SACP
GROUP BY [Perfil], [Nivel], [AcessoLiberado]
ORDER BY [Nivel] DESC, [AcessoLiberado];
