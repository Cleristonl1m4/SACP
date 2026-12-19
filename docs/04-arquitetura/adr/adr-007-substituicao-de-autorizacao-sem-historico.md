# ADR-007: Substituição de autorização vigente sem histórico

| Informação | Valor |
|---|---|
| Documento | ADR-007: Substituição de autorização vigente sem histórico |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.1 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-15 |
| Responsável | Pendente de validação |
| Classificação | Interno |

| Campo | Valor |
|---|---|
| Identificador | ADR-007 |
| Título | Uma autorização vigente por item; substituição com confirmação explícita e sem histórico |
| Status | Aceita, parcialmente substituída pela [ADR-015](adr-015-acompanhamento-no-cigam-com-outbox-e-link-publico.md) |
| Data | Não registrada |

> **Nota (2026-12-15):** esta decisão foi parcialmente substituída pela [ADR-015](adr-015-acompanhamento-no-cigam-com-outbox-e-link-publico.md). Com `ERP_FOLLOWUP_ENABLED=true` (desligada por padrão), cada confirmação, inclusive a substituída e o percentual anterior, fica num histórico imutável em `sacp.authorization_events`. A linha única por item em `sacp.authorizations` e a substituição com confirmação continuam como abaixo; sem a chave, continua valendo a substituição sem histórico. O texto original foi preservado; ele estava evidenciado no código, na ERS, seções 13 e 18, e no README, regras 10 e 11.

## Contexto

Um item já autorizado pode receber uma nova negociação. A ERS marca a questão como resolvida: "Autorizações repetidas: Avisar; com confirmação, substituir no REPTEC" (seção 13).

## Problema

Como tratar uma nova autorização para um item que já tem comissão vigente?

## Decisão

- Há uma linha por item em `sacp.authorizations`, com chave única `(order_number, item_sequence)`.
- Sem `confirmReplacement: true`, a API responde 409 `REPLACEMENT_REQUIRED`, informando o percentual atual e o novo.
- Com a confirmação, a API faz `UPDATE` do registro, sobrescrevendo o percentual, o responsável, os dados do item e `created_at`.
- A leitura usa `UPDLOCK, HOLDLOCK` numa transação `SERIALIZABLE`.

## Alternativas

Não registradas. Manter histórico não aparece como alternativa avaliada.

## Justificativa

A ERS, seção 18, registra que "o percentual anterior não é mantido como histórico". O motivo de não manter histórico está Pendente de validação.

## Consequências

- (+) O modelo e o relatório ficam simples: o relatório mostra o último lançamento de cada item.
- (+) Os locks e a chave única impedem gravação concorrente duplicada.
- (−) Perde-se a trilha de auditoria das negociações anteriores, o que contrasta com o objetivo de rastreabilidade da ERS (seção 1). Inferido.
- (−) `created_at` passa a significar "último lançamento", e não "criação".

## Referências

- `server/application/authorizeItems.ts`, `server/domain/conflict.ts`, `server/infra/reptecRepository.ts`
- `sql/migrations/001_create_sacp_schema.sql`
- RN-012 em [regras-negocio.md](../../02-requisitos/regras-negocio.md)
