# ADR-003: Sessão própria em cookie HttpOnly assinado com HMAC

| Informação | Valor |
|---|---|
| Documento | ADR-003: Sessão própria em cookie HttpOnly assinado com HMAC |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.0 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-11 |
| Responsável | Pendente de validação |
| Classificação | Interno |

| Campo | Valor |
|---|---|
| Identificador | ADR-003 |
| Título | Sessão própria do SACP em cookie HttpOnly assinado com HMAC-SHA256 |
| Status | Aceita (evidenciada no código e registrada na ERS, seção 18) |
| Data | Não registrada |

## Contexto

Depois da autenticação no Cigam ([ADR-002](adr-002-autenticacao-delegada-a-api-de-login-cigam.md)), o SACP precisa identificar o usuário nas requisições seguintes. Isso deve ser feito sem guardar no navegador a senha nem o hash retornado pelo Cigam.

## Problema

Como manter a sessão do usuário de forma segura e sem depender de armazenamento?

## Decisão

- **Cookie:** a sessão fica no cookie `sacp_session`, com `HttpOnly`, `SameSite=Lax` e `Path=/`. O atributo `Secure` é aplicado quando `COOKIE_SECURE` está ativo ou quando `APP_ORIGIN` usa `https`.
- **Conteúdo:** o valor é `base64url(JSON{user, jti, iat, exp})` seguido da assinatura HMAC-SHA256 com `SESSION_SECRET`. A assinatura é verificada com `timingSafeEqual`.
- **Duração:** o TTL padrão é de 28.800 s.
- **Logout:** revoga o `jti` numa lista em memória até o `exp`.
- **Produção:** um `SESSION_SECRET` fraco impede o boot.

## Alternativas

Não registradas.

## Justificativa

A ERS, seção 18, registra a sessão SACP em cookie `HttpOnly`. A escolha específica de um cookie assinado sem estado no servidor, em vez de uma sessão armazenada, não está registrada: Pendente de validação. O código registra que a revogação vale por instância (`server/infra/session.ts`).

## Consequências

- (+) A sessão não depende de banco nem de cache, e o cookie é inacessível a JavaScript.
- (+) O formato do payload é validado antes do uso.
- (−) A revogação fica em memória e vale por instância: não sobrevive a reinício nem é compartilhada entre réplicas ([ADR-011](adr-011-estado-em-memoria-por-instancia.md)).
- (−) O payload é assinado, mas não é cifrado. O conteúdo (`id`, `name`, `loginUsuario`, `tipoAcesso`, `role`) é legível por quem tiver o cookie.
- (−) Sem `SESSION_SECRET` em desenvolvimento, um segredo aleatório é gerado, e as sessões caem a cada reinício.

## Referências

- `server/infra/session.ts`, `server/config/env.ts`
- [api.md, seção 2.1](../api.md#21-sessão)
- [seguranca.md](../../05-seguranca/seguranca.md)
