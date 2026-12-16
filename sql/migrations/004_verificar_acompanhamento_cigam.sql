-- Verificação pós-execução de sql/migrations/004_acompanhamento_cigam.sql.
-- Somente leitura. No SSMS, conectado ao REPTEC, execute o arquivo inteiro (F5).
-- Esperado: todas as linhas com Situacao = 'OK'.
SET NOCOUNT ON;

SELECT N'Tabela sacp.authorization_events existe' AS [Verificacao],
       CASE WHEN OBJECT_ID(N'sacp.authorization_events', N'U') IS NOT NULL THEN N'OK' ELSE N'FALHA' END AS [Situacao]
UNION ALL
SELECT N'Tabela sacp.erp_followups existe',
       CASE WHEN OBJECT_ID(N'sacp.erp_followups', N'U') IS NOT NULL THEN N'OK' ELSE N'FALHA' END
UNION ALL
SELECT N'Hash do link e unico (UQ_authorization_events_link)',
       CASE WHEN EXISTS (SELECT 1 FROM sys.key_constraints
                         WHERE [name] = N'UQ_authorization_events_link'
                           AND [parent_object_id] = OBJECT_ID(N'sacp.authorization_events', N'U'))
            THEN N'OK' ELSE N'FALHA' END
UNION ALL
SELECT N'Fila tem uma linha por evento (PK_erp_followups em event_id)',
       CASE WHEN EXISTS (SELECT 1 FROM sys.key_constraints
                         WHERE [name] = N'PK_erp_followups'
                           AND [parent_object_id] = OBJECT_ID(N'sacp.erp_followups', N'U'))
            THEN N'OK' ELSE N'FALHA' END
UNION ALL
SELECT N'Indice da fila (IX_erp_followups_due)',
       CASE WHEN EXISTS (SELECT 1 FROM sys.indexes
                         WHERE [name] = N'IX_erp_followups_due'
                           AND [object_id] = OBJECT_ID(N'sacp.erp_followups', N'U'))
            THEN N'OK' ELSE N'FALHA' END
UNION ALL
SELECT N'Indice do historico (IX_authorization_events_order_item)',
       CASE WHEN EXISTS (SELECT 1 FROM sys.indexes
                         WHERE [name] = N'IX_authorization_events_order_item'
                           AND [object_id] = OBJECT_ID(N'sacp.authorization_events', N'U'))
            THEN N'OK' ELSE N'FALHA' END;

-- Situação da fila (informativo).
IF OBJECT_ID(N'sacp.erp_followups', N'U') IS NOT NULL
    EXEC sys.sp_executesql N'SELECT status, COUNT(*) AS quantidade FROM sacp.erp_followups GROUP BY status;';
