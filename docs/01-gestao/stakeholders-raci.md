# Partes interessadas e matriz RACI

| Informação | Valor |
|---|---|
| Documento | Partes interessadas e matriz RACI |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.0 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-11 |
| Responsável | Pendente de validação |
| Classificação | Interno |

As partes interessadas estão na ERS ([ers-v1.md](../02-requisitos/ers-v1.md), seção 3) e aparecem aqui por papel, para que o documento continue válido quando as pessoas mudarem.

## 1. Partes interessadas

| Papel | Interesse / responsabilidade | Perfil no SACP | Fonte | Estado |
|---|---|---|---|---|
| Gestor comercial (autorizador) | Consultar pedidos e autorizar comissões | Autorizador | ERS, seção 3 | Confirmado |
| Equipe de apuração de comissões | Consultar relatórios e alterar comissões manualmente no ERP | Consulta | ERS, seção 3; RN-014 | Inferido (o mapeamento para o perfil Consulta não foi formalizado) |
| Apoio de integração ERP | Apoiar a integração com o Cigam e o registro dos acompanhamentos | — | ERS, seção 3 | Confirmado |
| Vendedores / representantes | Solicitar negociações de comissão | Não usam o sistema | ERS, seção 3 | Confirmado |
| TI (desenvolvimento) | Desenvolver, integrar e manter a aplicação | Administrador | ERS, seção 3 | Confirmado |
| DBA / infraestrutura | Aplicar migrations, manter os bancos e operar o ambiente | — | [CADASTRO_DE_PERMISSOES.md](../CADASTRO_DE_PERMISSOES.md) | Inferido |
| Patrocinador | Aprovar escopo e entrega | — | — | Pendente de validação |

## 2. Matriz RACI (proposta)

R = executa, A = aprova (um por atividade), C = consultado, I = informado.

**Esta matriz é uma proposta.** Não há registro formal de atribuições no repositório. Estado: Pendente de validação.

| Atividade | Patrocinador | Gestor comercial | Apuração | TI | DBA |
|---|---|---|---|---|---|
| Aprovar requisitos e mudanças de escopo | A | C | C | R | I |
| Homologar funcionalidades | I | A | R | C | I |
| Desenvolver e testar | I | C | C | A/R | C |
| Aplicar migrations e permissões de banco | I | I | I | C | A/R |
| Implantar em produção | A | I | I | R | C |
| Gerir usuários e perfis do SACP | I | C | I | A/R | C |
| Operar o relatório de comissões | I | C | A/R | I | I |
| Suporte e manutenção | I | I | I | A/R | C |
