# ADR-014: Proteção contra CSRF por verificação de origem

| Informação | Valor |
|---|---|
| Documento | ADR-014: Proteção contra CSRF por verificação de origem |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.0 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-11 |
| Responsável | Pendente de validação |
| Classificação | Interno |

| Campo | Valor |
|---|---|
| Identificador | ADR-014 |
| Título | Proteção contra CSRF (Cross-Site Request Forgery) por `Origin` obrigatório, `SameSite=Lax` e `Sec-Fetch-Site`, sem token anti-CSRF |
| Status | Aceita (evidenciada no código) |
| Data | Não registrada |

## Contexto

A sessão usa cookie ([ADR-003](adr-003-sessao-propria-em-cookie-assinado-hmac.md)), que o navegador envia automaticamente. As operações que alteram estado e o download do relatório precisam de proteção contra requisições disparadas por outros sites.

## Problema

Como impedir que outro site use a sessão do usuário?

## Decisão

- O cookie usa `SameSite=Lax`.
- `POST` e `PATCH` exigem o cabeçalho `Origin`, verificado por `createCheckOrigin`. Ele deve ser igual a `APP_ORIGIN` ou, se `APP_ORIGIN` não estiver definida, a `protocolo://Host`.
- Os `GET` do relatório recusam `Sec-Fetch-Site: cross-site` (`sameSiteOnly`).
- Em produção, `APP_ORIGIN` é obrigatória e deve usar `https`.

## Alternativas

Não registradas.

## Justificativa

A justificativa está registrada no código e no README:

- o README define `APP_ORIGIN` como a "origem exata do frontend, usada para validar POSTs contra CSRF";
- o comentário de `sameSiteOnly` cita o risco de "um link externo que abriria o download do relatório na sessão do usuário".

## Consequências

- (+) Não há estado extra nem token a gerenciar no frontend.
- (−) Navegadores antigos que não enviam `Sec-Fetch-Site` passam pela verificação do relatório.
- (−) Sem `APP_ORIGIN` (em desenvolvimento e no `dev:lan`), a origem esperada é derivada do `Host` da própria requisição.

## Referências

- `server/http/middlewares.ts`, `server/config/env.ts`
- [seguranca.md](../../05-seguranca/seguranca.md)
