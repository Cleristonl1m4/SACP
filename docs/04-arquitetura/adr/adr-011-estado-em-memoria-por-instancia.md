# ADR-011: Estado de sessão, rate limit e cache em memória por instância

| Informação | Valor |
|---|---|
| Documento | ADR-011: Estado de sessão, rate limit e cache em memória por instância |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.0 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-11 |
| Responsável | Pendente de validação |
| Classificação | Interno |

| Campo | Valor |
|---|---|
| Identificador | ADR-011 |
| Título | Revogação de sessão, rate limit e cache de papel mantidos em memória, por instância |
| Status | Aceita (evidenciada no código e documentada como limitação no README) |
| Data | Não registrada |

## Contexto

O SACP precisa revogar sessões no logout, limitar as tentativas de senha e evitar consultar o cadastro de acesso a cada requisição.

## Problema

Onde guardar esse estado volátil?

## Decisão

Os três estados ficam na memória do processo, sem armazenamento compartilhado:

- **revogação de sessão:** `Map` de `jti`, em `server/infra/session.ts`;
- **rate limit:** `RateLimiter`, com janela deslizante, teto de 10.000 chaves e limpeza a cada 60 s;
- **cache de papel:** TTL de 60 s e limpeza ao passar de 5.000 entradas, em `server/application/access.ts`.

## Alternativas

Registrada no README, para várias réplicas: "use afinidade de sessão ou um armazenamento compartilhado". Não foi implementada.

## Justificativa

Não registrada: Pendente de validação. Inferido: a implantação prevê instância única, e a decisão evita depender de infraestrutura adicional.

## Consequências

- (+) A solução é simples e não exige Redis nem banco para o estado efêmero.
- (−) Um reinício perde as revogações: o cookie de uma sessão encerrada volta a valer até o `exp`, se ainda não tiver expirado. O reinício também zera os limites.
- (−) Com várias réplicas, os limites se multiplicam pelo número de instâncias. Uma mudança de acesso feita em outra instância leva até 60 s para valer.

## Referências

- `server/infra/session.ts`, `server/http/rateLimit.ts`, `server/application/access.ts`, `server/app.ts`
- `README.md` (seção "Segurança")
