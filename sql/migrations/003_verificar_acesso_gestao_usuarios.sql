-- Verificação pós-execução de sql/migrations/003_acesso_gestao_usuarios.sql.
-- Somente leitura. No SSMS, conectado ao REPTEC, execute o arquivo inteiro (F5).
-- Esperado: todas as linhas com Situacao = 'OK'.
SET NOCOUNT ON;

SELECT N'Funcao e 5 procedures de gestao existem' AS [Verificacao],
       CASE WHEN OBJECT_ID(N'dbo.ACESSO_fn_Administrador', N'IF') IS NOT NULL
             AND OBJECT_ID(N'dbo.ACESSO_sp_ListarUsuarios', N'P') IS NOT NULL
             AND OBJECT_ID(N'dbo.ACESSO_sp_ListarPerfis', N'P') IS NOT NULL
             AND OBJECT_ID(N'dbo.ACESSO_sp_BuscarPessoas', N'P') IS NOT NULL
             AND OBJECT_ID(N'dbo.ACESSO_sp_CadastrarUsuario', N'P') IS NOT NULL
             AND OBJECT_ID(N'dbo.ACESSO_sp_AlterarUsuario', N'P') IS NOT NULL
            THEN N'OK' ELSE N'FALHA' END AS [Situacao]
UNION ALL
SELECT N'CHECK de login em maiusculas habilitada e confiavel',
       CASE WHEN EXISTS (SELECT 1 FROM sys.check_constraints
                         WHERE [name] = N'CK_ACESSO_Usuario_LoginMaiusculo'
                           AND [parent_object_id] = OBJECT_ID(N'dbo.ACESSO_Usuario', N'U')
                           AND [is_disabled] = 0 AND [is_not_trusted] = 0)
            THEN N'OK' ELSE N'FALHA' END
UNION ALL
SELECT N'Visao do SACP usa a grafia oficial do perfil (pf.Perfil)',
       CASE WHEN OBJECT_DEFINITION(OBJECT_ID(N'dbo.ACESSO_vw_SACP')) LIKE N'%pf.\[Perfil\],%' ESCAPE N'\'
            THEN N'OK' ELSE N'FALHA' END
UNION ALL
SELECT N'Visao do SACP tem a coluna AcessoAlteradoEm',
       CASE WHEN COL_LENGTH(N'dbo.ACESSO_vw_SACP', N'AcessoAlteradoEm') IS NOT NULL THEN N'OK' ELSE N'FALHA' END
UNION ALL
SELECT N'Nenhum login fora do padrao (maiusculas, sem espacos) em nenhum projeto',
       CASE WHEN NOT EXISTS (SELECT 1 FROM dbo.ACESSO_Usuario
                             WHERE [Login] LIKE '%[^A-Z0-9._-]%' COLLATE Latin1_General_100_BIN2)
            THEN N'OK' ELSE N'FALHA' END
UNION ALL
SELECT N'Todos os perfis gravados com a grafia oficial',
       CASE WHEN NOT EXISTS (
            SELECT 1 FROM dbo.ACESSO_Usuario AS u
            JOIN dbo.ACESSO_Perfil AS pf ON pf.[Projeto] = u.[Projeto] AND pf.[Perfil] = u.[Perfil]
            WHERE u.[Perfil] COLLATE Latin1_General_100_BIN2 <> pf.[Perfil] COLLATE Latin1_General_100_BIN2)
            THEN N'OK' ELSE N'FALHA' END
UNION ALL
SELECT N'Administrador inicial continua liberado no SACP',
       CASE WHEN EXISTS (SELECT 1 FROM dbo.ACESSO_vw_SACP WHERE [Perfil] = 'Administrador' AND [AcessoLiberado] = 1)
            THEN N'OK' ELSE N'FALHA' END;

-- Quem tem EXECUTE nas procedures (vazio enquanto o SACP usar um usuário db_owner).
SELECT OBJECT_NAME(p.[major_id]) AS [Objeto], dp.[name] AS [Usuario], p.[permission_name] AS [Permissao], p.[state_desc] AS [Estado]
FROM sys.database_permissions AS p
JOIN sys.database_principals AS dp ON dp.[principal_id] = p.[grantee_principal_id]
WHERE p.[class] = 1 AND OBJECT_NAME(p.[major_id]) LIKE N'ACESSO[_]sp[_]%'
ORDER BY [Objeto], [Usuario];
