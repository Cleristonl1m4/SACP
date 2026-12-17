# Registro de riscos

| Informação | Valor |
|---|---|
| Documento | Registro de riscos |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.1 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-15 |
| Responsável | Pendente de validação |
| Classificação | Interno |

Probabilidade e impacto são avaliações qualitativas preliminares (Inferido), a serem validadas pelo patrocinador e pela TI. Os riscos técnicos de segurança estão detalhados, sem dados exploráveis, em [seguranca.md](../05-seguranca/seguranca.md).

| ID | Risco | Causa / evidência | Prob. | Impacto | Mitigação existente | Ação recomendada | Estado |
|---|---|---|---|---|---|---|---|
| R-01 | Regras de elegibilidade e totais diferentes das esperadas pelo negócio | Pendências "Totais", "Situação" e "Momento" abertas na ERS, seção 13 | Média | Alto | Regras centralizadas em `server/domain/eligibility.ts` | Homologar as regras com o gestor comercial | Aberto |
| R-02 | Perda do percentual anterior ao substituir uma autorização | A substituição atualiza o registro em `sacp.authorizations` (RN-012) | Média | Médio | Confirmação explícita antes de substituir. Com `ERP_FOLLOWUP_ENABLED=true`, cada confirmação, com o percentual anterior, fica em `sacp.authorization_events` e no acompanhamento do item no Cigam | Ligar a chave depois das validações de [acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md), seção 9 | Mitigado com a chave ligada; aberto enquanto ela estiver desligada (padrão) |
| R-03 | Indisponibilidade do Cigam ou da API de login impede o uso | Dependência síncrona (login, reautenticação, leituras) | Média | Alto | Timeout, retentativa e mensagens de indisponibilidade | Definir SLA e contingência com a TI | Aberto |
| R-04 | Operação fora de servidor gerenciado (máquina local, HTTP) | O modo `npm run dev:lan` existe para uso em rede local | Média | Alto | Documentado como uso restrito à rede interna | Implantar em servidor com HTTPS | Aberto |
| R-05 | Credencial de banco com privilégio maior que o necessário | Usuário de banco dedicado não definido | Média | Alto | No código, o Cigam é acessado por consultas de leitura e, com o acompanhamento ligado, por um `INSERT` na `dbo.GEACOMP` (ver R-12) | Criar usuário SQL de menor privilégio | Pendente de validação |
| R-06 | Ausência de CI e de controle automático de versão do schema | Não há pipeline nem ferramenta de migrations | Alta | Médio | `npm run check` local; scripts verificar e reverter | Criar pipeline de integração e registro de migrations aplicadas | Aberto |
| R-07 | Desempenho do relatório com volume alto | Ainda não há índice em `sacp.authorizations(created_at)` | Baixa | Médio | Limite de 5.000 linhas e 366 dias | Criar o índice ao crescer o volume | Pendente de validação |
| R-08 | Tratamento de dados pessoais sem base legal documentada | Nomes de usuários, clientes e representantes | Média | Médio | Acesso por perfil; sem dados sensíveis | Validar com o encarregado de dados (LGPD) | Pendente de validação |
| R-09 | Dependência de conhecimento concentrado | Histórico Git com um único commit | Média | Médio | Esta documentação | Formalizar responsáveis e revisão de código | Aberto |
| R-10 | Repositório publicado indevidamente expõe estrutura do ERP | Código e docs citam tabelas do Cigam e REPTEC | Baixa | Alto | Docs classificadas como Interno | Manter o repositório privado ([SECURITY.md](../../SECURITY.md)) | Aberto |
| R-11 | Exposição de dados comerciais pelo link público da comissão | A página `/comissao/` abre sem login e mostra cliente, representante, material, valor, percentual e o nome de quem lançou a quem tiver o link (RF-019). O link fica em claro no Cigam (`Historico` e `Sharepoint` da `GEACOMP`) e, até o envio, na fila do REPTEC; não expira | Baixa | Alto | Token de 256 bits, só o hash no banco, revogação por SQL, mesmo `404` para link inválido ou revogado, limites por IP, `noindex`, código do usuário não exposto; rota desligada com a chave | Antes de ligar: publicar só `/comissao/`, `/assets/` e a rota pública no proxy, com HTTPS e limite na borda; levantar quem lê `dbo.GEACOMP` fora da tela do Cigam | Aberto (chave desligada) |
| R-12 | Permissão excessiva do usuário do SACP no Cigam | O usuário de banco do SACP tem `CONTROL` na `dbo.GEACOMP` em produção e homologação (conferido em 2026-12-15); o necessário é `SELECT` nas tabelas lidas e `INSERT` na `GEACOMP`. A mesma credencial faz as leituras e a escrita | Baixa | Alto | O código só faz `INSERT` com `IF NOT EXISTS` | Reduzir a permissão com o DBA | Pendente de validação |
| R-13 | Efeito da trigger de CRM da `GEACOMP` | A trigger `GDI_GEACOMP_BIDM_FA_ACOMPANHAMENTO_CRM` sincroniza com o CRM a cada inclusão; efeito para acompanhamentos gerados por sistema e se o link sai do Cigam são desconhecidos | Média | Médio | Chave desligada por padrão | Validar com o suporte do ERP e testar a gravação em homologação | Pendente de validação |
| R-14 | `Campo26` e `Campo39` da `GEACOMP` sem validação | O SACP grava `' '` e `0` por padrão (`ERP_FOLLOWUP_CAMPO26`, `ERP_FOLLOWUP_CAMPO39`); o Cigam grava `S`/`N` e `1`. Valor errado pode afetar telas ou rotinas do ERP | Média | Médio | Valores configuráveis por variável de ambiente; chave desligada por padrão | Validar significado e valor com o suporte do ERP | Pendente de validação |
| R-15 | Linha principal da `FAITEMPE` deduzida dos dados | A correção de itens repetidos (2026-12-15) lê só `Sequencia_dia = 0`; que essa é a linha principal foi deduzido dos dados (cerca de 26 mil itens com linha repetida nos últimos 90 dias). Se a premissa falhar, item pode sumir ou mostrar dados de outra linha | Baixa | Alto | Filtro único (`ELIGIBLE_ITEM_SQL`) e teste do SQL | Confirmar com o suporte do ERP | Pendente de validação |
