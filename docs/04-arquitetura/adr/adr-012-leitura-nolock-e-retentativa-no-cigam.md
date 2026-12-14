# ADR-012: Leitura NOLOCK e retentativa em deadlock no CIGAM

| Informação | Valor |
|---|---|
| Documento | ADR-012: Leitura NOLOCK e retentativa em deadlock no CIGAM |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.0 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-11 |
| Responsável | Pendente de validação |
| Classificação | Interno |

| Campo | Valor |
|---|---|
| Identificador | ADR-012 |
| Título | Leituras de exibição no CIGAM com `NOLOCK` e retentativa de leituras em deadlock (1205) e no erro 601 |
| Status | Aceita (evidenciada no código) |
| Data | Não registrada |

## Contexto

O ERP grava em `FAPEDIDO` e `FAITEMPE` enquanto o SACP lê essas tabelas. Um comentário em `server/infra/cigamRepository.ts` registra que "uma tela do Cigam deixada aberta no meio de uma alteração mantém locks em FAITEMPE por horas". Nessa situação, a tela do SACP ficava parada até o timeout.

## Problema

Como manter a pesquisa responsiva sem comprometer a correção da gravação?

## Decisão

- **Leituras com `NOLOCK`:** a listagem de pedidos e de itens e a busca em `GEUSUARI` usam `WITH (NOLOCK)`.
- **Leituras confirmadas:** a revalidação antes de gravar (`findEligibleItems`) e a conferência de login (`FIND_USER_SQL`) leem só dados confirmados.
- **Retentativas:** nos erros 1205 e 601, as leituras são repetidas até 2 vezes, com espera de 100 ms vezes o número da tentativa (`withDeadlockRetry`). As escritas nunca são repetidas.

## Alternativas

Registrada no comentário do código: leitura confirmada em todas as consultas. Era o comportamento anterior, que travava a tela.

## Justificativa

Registrada no código. O custo aceito é que um pedido em edição pode aparecer no estado ainda não gravado. Sobre as escritas, `server/infra/retry.ts` registra que "Repetir uma escrita mudaria a semântica da transação".

## Consequências

- (+) A pesquisa não fica bloqueada por locks longos do ERP e resiste a deadlocks transitórios.
- (−) A tela pode exibir dados não confirmados. A gravação revalida esses dados.
- (−) Uma falha persistente de leitura no CIGAM resulta em 500, e não em 503, porque não há tradução para `AppError`.

## Referências

- `server/infra/cigamRepository.ts`, `server/infra/cigamUserDirectory.ts`, `server/infra/retry.ts`
- [integracoes.md, seção 6](../integracoes.md#6-retentativas)
