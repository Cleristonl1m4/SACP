# Glossário

| Informação | Valor |
|---|---|
| Documento | Glossário |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.0 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-11 |
| Responsável | Pendente de validação |
| Classificação | Interno |

| Termo | Definição |
|---|---|
| ADR | *Architecture Decision Record*: registro de uma decisão de arquitetura ([adr/](../04-arquitetura/adr/README.md)). |
| Administrador | Perfil do SACP que tem todas as funções do Autorizador e também gerencia os usuários. |
| Apuração | Processo de cálculo e conferência das comissões, feito fora do SACP com apoio do relatório. |
| Autorização | Registro, por item de pedido, da comissão acordada/final, com responsável e data/hora, na tabela `sacp.authorizations`. |
| Autorização vigente | Último registro de autorização de um item. Uma substituição sobrescreve o registro anterior. |
| Autorizador | Perfil que pesquisa pedidos, informa e confirma comissões e acessa o relatório. |
| Cadastro central de permissões | Tabelas `dbo.ACESSO_*` do REPTEC, compartilhadas por projetos internos, que definem quem acessa cada sistema e com qual perfil ([CADASTRO_DE_PERMISSOES.md](../CADASTRO_DE_PERMISSOES.md)). |
| Cigam | ERP corporativo, fonte dos pedidos, itens, clientes, representantes e usuários. O SACP só lê dados dele. |
| Comissão acordada/final | Percentual informado pelo gestor para um item. É o valor final, não um acréscimo sobre uma comissão anterior. |
| Consulta | Perfil que só gera e exporta o relatório de comissões. |
| Controle (do item) | Situação do item no Cigam (`FAITEMPE.Controle`). Define se o item é elegível. |
| CSRF | *Cross-Site Request Forgery*: ataque que usa a sessão do usuário a partir de outro site. |
| ERS | Especificação de Requisitos de Software ([ers-v1.md](../02-requisitos/ers-v1.md)). |
| Health check | Endpoint `GET /api/health`, que informa se a API alcança os bancos. |
| Item elegível | Item de pedido com controle permitido (RN-003), que pode receber autorização. |
| LGPD | Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018). |
| Mobile First | Abordagem que projeta a interface primeiro para smartphones. |
| MVP | *Minimum Viable Product*, ou produto mínimo viável: a etapa 1 da ERS. |
| Pedido | Pedido de venda do Cigam (`FAPEDIDO`), identificado por `Cd_pedido`. |
| Perfil | Nível de acesso no SACP: Consulta, Autorizador ou Administrador. |
| Rate limiting | Limite de tentativas por intervalo de tempo, para conter abuso e força bruta. |
| Reautenticação | Nova verificação da senha do Cigam exigida antes de gravar autorizações. |
| REPTEC | Banco SQL Server corporativo onde ficam os dados próprios do SACP. |
| Representante | Vendedor associado ao pedido no Cigam. |
| Sequência | Número da linha do item no pedido (`FAITEMPE.Sequencia`). Com `Cd_pedido`, forma a chave do item. |
| Sessão | Identificação do usuário autenticado, num cookie assinado `HttpOnly` (`sacp_session`). |
| Substituição | Troca do percentual de uma autorização vigente, feita só após confirmação explícita. |
| XLSX | Formato de planilha do Microsoft Excel, usado na exportação do relatório. |
