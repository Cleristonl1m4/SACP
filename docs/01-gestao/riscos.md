# Registro de riscos

| Informação | Valor |
|---|---|
| Documento | Registro de riscos |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.0 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-11 |
| Responsável | Pendente de validação |
| Classificação | Interno |

Probabilidade e impacto são avaliações qualitativas preliminares (Inferido), a serem validadas pelo patrocinador e pela TI. Os riscos técnicos de segurança estão detalhados, sem dados exploráveis, em [seguranca.md](../05-seguranca/seguranca.md).

| ID | Risco | Causa / evidência | Prob. | Impacto | Mitigação existente | Ação recomendada | Estado |
|---|---|---|---|---|---|---|---|
| R-01 | Regras de elegibilidade e totais diferentes das esperadas pelo negócio | Pendências "Totais", "Situação" e "Momento" abertas na ERS, seção 13 | Média | Alto | Regras centralizadas em `server/domain/eligibility.ts` | Homologar as regras com o gestor comercial | Aberto |
| R-02 | Perda do percentual anterior ao substituir uma autorização | A substituição atualiza o registro, sem histórico (RN-012) | Média | Médio | Confirmação explícita antes de substituir | Avaliar a necessidade de trilha de auditoria | Aberto |
| R-03 | Indisponibilidade do Cigam ou da API de login impede o uso | Dependência síncrona (login, reautenticação, leituras) | Média | Alto | Timeout, retentativa e mensagens de indisponibilidade | Definir SLA e contingência com a TI | Aberto |
| R-04 | Operação fora de servidor gerenciado (máquina local, HTTP) | O modo `npm run dev:lan` existe para uso em rede local | Média | Alto | Documentado como uso restrito à rede interna | Implantar em servidor com HTTPS | Aberto |
| R-05 | Credencial de banco com privilégio maior que o necessário | Usuário de banco dedicado não definido | Média | Alto | Cigam acessado só por consultas de leitura no código | Criar usuário SQL de menor privilégio | Pendente de validação |
| R-06 | Ausência de CI e de controle automático de versão do schema | Não há pipeline nem ferramenta de migrations | Alta | Médio | `npm run check` local; scripts verificar e reverter | Criar pipeline de integração e registro de migrations aplicadas | Aberto |
| R-07 | Desempenho do relatório com volume alto | Ainda não há índice em `sacp.authorizations(created_at)` | Baixa | Médio | Limite de 5.000 linhas e 366 dias | Criar o índice ao crescer o volume | Pendente de validação |
| R-08 | Tratamento de dados pessoais sem base legal documentada | Nomes de usuários, clientes e representantes | Média | Médio | Acesso por perfil; sem dados sensíveis | Validar com o encarregado de dados (LGPD) | Pendente de validação |
| R-09 | Dependência de conhecimento concentrado | Histórico Git com um único commit | Média | Médio | Esta documentação | Formalizar responsáveis e revisão de código | Aberto |
| R-10 | Repositório publicado indevidamente expõe estrutura do ERP | Código e docs citam tabelas do Cigam e REPTEC | Baixa | Alto | Docs classificadas como Interno | Manter o repositório privado ([SECURITY.md](../../SECURITY.md)) | Aberto |
