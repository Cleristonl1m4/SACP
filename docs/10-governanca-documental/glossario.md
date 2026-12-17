# Glossário

| Informação | Valor |
|---|---|
| Documento | Glossário |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.1 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-15 |
| Responsável | Pendente de validação |
| Classificação | Interno |

| Termo | Definição |
|---|---|
| Acompanhamento | Registro de histórico de um pedido ou item no Cigam (tabela `GEACOMP`). Com `ERP_FOLLOWUP_ENABLED=true`, o SACP inclui um acompanhamento do item (`Tipo_acompanham = 'I'`) a cada confirmação de comissão, com o link público ([acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md)). Desligado por padrão. |
| ADR | *Architecture Decision Record*: registro de uma decisão de arquitetura ([adr/](../04-arquitetura/adr/README.md)). |
| Administrador | Perfil do SACP que tem todas as funções do Autorizador e também gerencia os usuários. |
| Apuração | Processo de cálculo e conferência das comissões, feito fora do SACP com apoio do relatório. |
| Autorização | Registro, por item de pedido, da comissão acordada/final, com responsável e data/hora, na tabela `sacp.authorizations`. |
| Autorização vigente | Último registro de autorização de um item. Uma substituição sobrescreve o registro anterior em `sacp.authorizations`; com o acompanhamento ligado, cada confirmação fica também em `sacp.authorization_events`. |
| Autorizador | Perfil que busca o pedido pelo número completo e informa e confirma comissões. Não vê a lista de pedidos nem o relatório. |
| Cadastro central de permissões | Tabelas `dbo.ACESSO_*` do REPTEC, compartilhadas por projetos internos, que definem quem acessa cada sistema e com qual perfil ([CADASTRO_DE_PERMISSOES.md](../CADASTRO_DE_PERMISSOES.md)). |
| Cigam | ERP corporativo, fonte dos pedidos, itens, clientes, representantes e usuários. O SACP lê dados dele e, só com o acompanhamento ligado, inclui acompanhamentos na `GEACOMP`. |
| Comissão acordada/final | Percentual informado pelo gestor para um item. É o valor final, não um acréscimo sobre uma comissão anterior. |
| Consulta | Perfil que só gera e exporta o relatório de comissões. |
| Controle (do item) | Situação do item no Cigam (`FAITEMPE.Controle`). Define se o item é elegível. |
| CSRF | *Cross-Site Request Forgery*: ataque que usa a sessão do usuário a partir de outro site. |
| ERS | Especificação de Requisitos de Software ([ers-v1.md](../02-requisitos/ers-v1.md)). |
| Fila de envio | Tabela `sacp.erp_followups` do REPTEC: uma linha por confirmação a enviar ao Cigam, com situação (`pending`, `sent` ou `failed`), tentativas e próxima tentativa. É a outbox do SACP. |
| GEACOMP | Tabela de acompanhamentos do Cigam (`dbo.GEACOMP`). É a única tabela do Cigam em que o SACP grava, e só com o acompanhamento ligado. |
| Health check | Endpoint `GET /api/health`, que informa se a API alcança os bancos. |
| Item elegível | Item de pedido com controle permitido (RN-003), que pode receber autorização. |
| LGPD | Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018). |
| Linha principal do item | Linha da `FAITEMPE` com `Sequencia_dia = 0`. A `FAITEMPE` pode guardar mais de uma linha por item (`Sequencia_dia` 1, 2…); o SACP lê só a principal. Que a linha 0 é a principal foi deduzido dos dados (Pendente de validação com o suporte do ERP). |
| Link público | Endereço `https://<domínio público>/comissao/#<token>`, gravado no acompanhamento do item, que abre sem login uma página só com aquela comissão. Não expira, mas pode ser revogado. |
| Mobile First | Abordagem que projeta a interface primeiro para smartphones. |
| MVP | *Minimum Viable Product*, ou produto mínimo viável: a etapa 1 da ERS. |
| Outbox | Padrão em que a mensagem para outro sistema é gravada numa tabela na mesma transação da operação e enviada depois, com novas tentativas. No SACP, é a fila de envio `sacp.erp_followups` ([ADR-015](../04-arquitetura/adr/adr-015-acompanhamento-no-cigam-com-outbox-e-link-publico.md)). |
| Pedido | Pedido de venda do Cigam (`FAPEDIDO`), identificado por `Cd_pedido`. |
| Perfil | Nível de acesso no SACP: Consulta, Autorizador ou Administrador. |
| Rate limiting | Limite de tentativas por intervalo de tempo, para conter abuso e força bruta. |
| Reautenticação | Nova verificação da senha do Cigam exigida antes de gravar autorizações. |
| REPTEC | Banco SQL Server corporativo onde ficam os dados próprios do SACP. |
| Representante | Vendedor associado ao pedido no Cigam. |
| Revogação (do link) | Invalidação de um link público pelo DBA, preenchendo `link_revoked_at` em `sacp.authorization_events`. O link passa a responder "Link inválido ou indisponível"; o acompanhamento no Cigam não é apagado. |
| Sequência | Número da linha do item no pedido (`FAITEMPE.Sequencia`). Com `Cd_pedido`, forma a chave do item. |
| Sequencia_dia | Coluna da `FAITEMPE` que distingue as linhas de uma mesma sequência do item. Ver "Linha principal do item". |
| Sessão | Identificação do usuário autenticado, num cookie assinado `HttpOnly` (`sacp_session`). |
| Substituição | Troca do percentual de uma autorização vigente, feita só após confirmação explícita. |
| Token (do link) | Valor aleatório de 256 bits, em base64url, que identifica uma confirmação no link público. Vai no fragmento (`#`) do endereço; o banco guarda só o hash SHA-256 dele. |
| XLSX | Formato de planilha do Microsoft Excel, usado na exportação do relatório. |
