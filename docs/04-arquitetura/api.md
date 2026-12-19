# API do SACP

| Informação | Valor |
|---|---|
| Documento | API do SACP |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.1 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-15 |
| Responsável | Pendente de validação |
| Classificação | Interno |

Contrato HTTP da API (Application Programming Interface) do SACP, extraído de `server/http/routes.ts`, `server/http/adminRoutes.ts`, `server/http/middlewares.ts` e dos casos de uso em `server/application/`. A especificação OpenAPI 3.0.3 equivalente está em [openapi.yaml](openapi.yaml). Todos os exemplos são fictícios.

## Sumário

1. [Convenções gerais](#1-convenções-gerais)
2. [Autenticação, autorização e proteção de origem](#2-autenticação-autorização-e-proteção-de-origem)
3. [Tabela de endpoints](#3-tabela-de-endpoints)
4. [Rate limit](#4-rate-limit)
5. [Catálogo de códigos de erro](#5-catálogo-de-códigos-de-erro)
6. [Endpoints públicos e de sessão](#6-endpoints-públicos-e-de-sessão)
7. [Pedidos e itens](#7-pedidos-e-itens)
8. [Autorizações](#8-autorizações)
9. [Relatório de comissões](#9-relatório-de-comissões)
10. [Gestão de usuários (`/api/admin`)](#10-gestão-de-usuários-apiadmin)
11. [Limitações conhecidas do contrato](#11-limitações-conhecidas-do-contrato)

## 1. Convenções gerais

| Item | Valor | Evidência |
|---|---|---|
| Prefixo | `/api` (em desenvolvimento, o Vite faz proxy de `/api` para a API) | `server/app.ts`, `vite.config.ts` |
| Formato | JSON (`application/json`), exceto o XLSX do relatório | `server/app.ts` (`express.json`) |
| Limite de corpo | 64 KB. Acima disso: 413 `PAYLOAD_TOO_LARGE`. | `server/app.ts`, `server/http/errorHandler.ts` |
| JSON malformado | 400 `VALIDATION_ERROR` ("Corpo da requisição inválido.") | `server/http/errorHandler.ts` |
| Erro | `{ "error": "<mensagem>", "code": "<CODIGO>" }`, com propriedades extras em alguns casos (`replacements`, `candidates`, `reason`) | `server/http/errorHandler.ts` |
| Cabeçalhos de resposta | `X-Request-Id` (UUID), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`, `Cache-Control: no-store` | `server/http/middlewares.ts` |
| Datas | `AAAA-MM-DD` nos filtros. Os instantes vão em ISO 8601 UTC (por exemplo, `authorized_at`). | `server/application/period.ts`, `commissionReport.ts` |
| Mensagens | Português do Brasil | Código |

## 2. Autenticação, autorização e proteção de origem

### 2.1 Sessão

- O login cria o cookie `sacp_session` com `Path=/; HttpOnly; SameSite=Lax; Max-Age=<SESSION_TTL_SECONDS>` e acrescenta `Secure` quando `COOKIE_SECURE` está ativo ou quando `APP_ORIGIN` usa `https`. Evidência: `server/infra/session.ts`, `server/config/env.ts`.
- O valor do cookie é `<payload base64url>.<assinatura HMAC-SHA256 base64url>`.
- O middleware `createAuth` (`server/http/middlewares.ts`) roda nas rotas autenticadas e faz três verificações:
  1. sem cookie válido (assinatura, formato, expiração ou revogação), responde 401 `SESSION_REQUIRED`;
  2. relê o papel no cadastro central, com cache de 60 s por login. Se não houver acesso liberado, responde 401 `SESSION_REQUIRED` com `reason: "ACCESS_REVOKED"`, revoga a sessão e limpa o cookie;
  3. se o acesso foi alterado (`AcessoAlteradoEm`) depois da emissão da sessão, com tolerância de 30 s, responde 401 `SESSION_REQUIRED` com `reason: "ACCESS_CHANGED"`, revoga a sessão e limpa o cookie.
- Se o perfil mudou, a requisição usa o papel atual.
- Se o cadastro estiver indisponível, responde 503 `SERVICE_UNAVAILABLE`.

### 2.2 Perfis

| Perfil (cadastro) | Papel na API | Pode |
|---|---|---|
| Consulta | `consulta` | Relatório de comissões e XLSX; `GET /api/auth/me` |
| Autorizador | `autorizador` | Busca de pedido pelo número completo, itens e autorização; sem relatório |
| Administrador | `administrador` | Tudo do Autorizador + `/api/admin/*` |

Evidência: `server/domain/roles.ts` (`canAuthorize`), `server/http/middlewares.ts` (`orderReader`, `authorizer`, `adminOnly`). Regras: RN-013 e RN-014 em [regras-negocio.md](../02-requisitos/regras-negocio.md).

### 2.3 Proteção de origem (CSRF — Cross-Site Request Forgery)

| Middleware | Onde | Regra | Resposta |
|---|---|---|---|
| `createCheckOrigin` | `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/authorizations`, `POST /api/admin/users`, `PATCH /api/admin/users/:login` | O cabeçalho `Origin` é obrigatório e deve ser igual a `APP_ORIGIN`. Sem `APP_ORIGIN`, deve ser igual a `<protocolo>://<Host>` da própria requisição. | 403 `ORIGIN_NOT_ALLOWED` |
| `sameSiteOnly` | `GET /api/reports/commissions` e `.xlsx` | Recusa `Sec-Fetch-Site: cross-site`. Navegadores que não enviam o cabeçalho passam. | 403 `ORIGIN_NOT_ALLOWED` |

## 3. Tabela de endpoints

| Método | Rota | Autenticação | Perfil | Origem | Rate limit |
|---|---|---|---|---|---|
| GET | `/api/health` | Não | Público | — | Não |
| POST | `/api/public/commission-view` | Não (token do link) | Público | — | Sim (uso, por IP) |
| POST | `/api/auth/login` | Não | Usuário Cigam com cadastro liberado no SACP | `Origin` | Sim (falhas) |
| GET | `/api/auth/me` | Cookie | Todos | — | Não |
| POST | `/api/auth/logout` | Opcional | Todos | `Origin` | Não |
| GET | `/api/orders` | Cookie | Autorizador, Administrador | — | Não |
| GET | `/api/orders/{id}/items` | Cookie | Autorizador, Administrador | — | Não |
| POST | `/api/authorizations` | Cookie + senha Cigam | Autorizador, Administrador | `Origin` | Sim (falhas) |
| GET | `/api/reports/commissions` | Cookie | Consulta, Administrador | `Sec-Fetch-Site` | Sim (uso) |
| GET | `/api/reports/commissions.xlsx` | Cookie | Consulta, Administrador | `Sec-Fetch-Site` | Sim (uso, compartilhado) |
| GET | `/api/admin/users` | Cookie | Administrador | — | Não |
| GET | `/api/admin/profiles` | Cookie | Administrador | — | Não |
| GET | `/api/admin/people` | Cookie | Administrador | — | Sim (uso) |
| GET | `/api/admin/cigam-users` | Cookie | Administrador | — | Sim (uso) |
| POST | `/api/admin/users` | Cookie | Administrador | `Origin` | Não |
| PATCH | `/api/admin/users/{login}` | Cookie | Administrador | `Origin` | Não |

Ordem dos middlewares por rota (Confirmado em `server/http/routes.ts` e `adminRoutes.ts`):

- `POST /api/auth/login`: `checkOrigin` -> checagem do limite -> handler.
- `POST /api/authorizations`: `checkOrigin` -> `auth` -> `authorizer` -> checagem do limite -> handler.
- Relatórios: `sameSiteOnly` -> `auth` -> `reportQuota` -> handler.
- Admin, leitura: `auth` -> `guard` (`adminOnly` + auditoria) -> cota, quando houver -> handler.
- Admin, escrita: `checkOrigin` -> `auth` -> `guard` -> handler.

## 4. Rate limit

Todos os limitadores usam janela deslizante de 15 minutos, ficam em memória **por instância** e respondem 429 `RATE_LIMITED` com o cabeçalho `Retry-After` (em segundos). A mensagem é "Muitas tentativas. Tente novamente em alguns minutos.". Evidência: `server/app.ts` (`WINDOW_MS`, `limiters`), `server/http/rateLimit.ts`.

| Limitador | Máximo | Chave | O que conta | Endpoint |
|---|---|---|---|---|
| `loginIpFailures` | 30 | IP | Só `INVALID_CREDENTIALS` | Login |
| `loginFailures` | 5 | IP + hash do usuário digitado | Só `INVALID_CREDENTIALS`. Zera no sucesso. | Login |
| `loginDeniedIp` | 30 | IP + hash do usuário digitado | Só `ACCESS_DENIED` (senha certa, sem cadastro) | Login |
| `confirmUserFailures` | 5 | `id` (Codigo Cigam) do usuário da sessão | `INVALID_CONFIRMATION_PASSWORD` e falhas `UPSTREAM` (502). Zera no sucesso. | `POST /api/authorizations` |
| `confirmIpFailures` | 30 | IP | Igual ao anterior | `POST /api/authorizations` |
| `reports` | 60 | `id` do usuário | Toda requisição | Relatório JSON e XLSX (cota compartilhada) |
| `adminPeople` | 60 | Login do administrador | Toda requisição | `GET /api/admin/people` |
| `adminCigamUsers` | 60 | Login do administrador | Toda requisição | `GET /api/admin/cigam-users` |
| `publicLinks` | 300 | IP | Toda requisição | `POST /api/public/commission-view` |
| `publicLinkFailures` | 30 | IP | Só token inválido, inexistente ou revogado (404) | `POST /api/public/commission-view` |

Nos limitadores de falha, a tentativa é **reservada antes** da chamada externa e devolvida se o resultado não for uma falha contabilizada (`withReservation`). Isso impede que requisições paralelas ultrapassem o limite. O IP vem de `req.ip`, que depende de `TRUST_PROXY`. O IPv6 é agrupado por /64.

## 5. Catálogo de códigos de erro

| HTTP | `code` | Quando | Endpoints |
|---|---|---|---|
| 400 | `VALIDATION_ERROR` | Entrada inválida ou JSON malformado | Todos com entrada |
| 400 | `CIGAM_USER_NOT_FOUND` | Login inexistente no `GEUSUARI` | `POST /api/admin/users` |
| 400 | `INVALID_PROFILE` | Perfil inexistente ou inativo (procedure 52004) | `POST`/`PATCH /api/admin/users` |
| 400 | `INVALID_PERSON` | Pessoa inexistente ou inativa (procedure 52008) | `POST /api/admin/users` |
| 401 | `SESSION_REQUIRED` | Sessão ausente, expirada, revogada, acesso revogado (`reason: ACCESS_REVOKED`) ou alterado (`reason: ACCESS_CHANGED`) | Rotas autenticadas |
| 401 | `INVALID_CREDENTIALS` | Cigam recusou usuário e senha | Login |
| 401 | `UNAUTHENTICATED` | Resposta do Cigam sem `LoginUsuario`, `Codigo` ou `NomeUsuario` válidos | Login |
| 401 | `INVALID_CONFIRMATION_PASSWORD` | Senha de confirmação recusada pelo Cigam | `POST /api/authorizations` |
| 401 | `IDENTITY_MISMATCH` | O `Codigo` reautenticado difere do usuário da sessão | `POST /api/authorizations` |
| 403 | `ORIGIN_NOT_ALLOWED` | `Origin` ausente ou diferente; `Sec-Fetch-Site: cross-site` | Ver seção 2.3 |
| 403 | `ACCESS_DENIED` | Sem cadastro liberado no SACP (login), ou acesso revogado na releitura da confirmação | Login, `POST /api/authorizations` |
| 403 | `FORBIDDEN` | Perfil insuficiente | Pedidos, autorizações, admin |
| 403 | `LEVEL_NOT_ALLOWED` | Conceder ou alterar perfil de nível maior que o do ator (52006, 52013) | Admin, escrita |
| 403 | `SELF_CHANGE_NOT_ALLOWED` | Alterar o próprio acesso (52011) | `PATCH /api/admin/users/{login}` |
| 404 | `USER_NOT_FOUND` | Login não cadastrado no SACP (52012) | `PATCH /api/admin/users/{login}` |
| 409 | `REPLACEMENT_REQUIRED` | Há autorização vigente e `confirmReplacement` não é `true` | `POST /api/authorizations` |
| 409 | `LOGIN_EXISTS` | Login já cadastrado (52007) | `POST /api/admin/users` |
| 409 | `PERSON_ALREADY_IN_PROJECT` | A pessoa já tem login no SACP (52009) | `POST /api/admin/users` |
| 409 | `PERSON_CONFIRMATION_REQUIRED` | Homônimo no cadastro (52016). Inclui `candidates`. | `POST /api/admin/users` |
| 409 | `ALREADY_REGISTERED` | Violação de unicidade em corrida (2627/2601) | `POST /api/admin/users` |
| 409 | `NO_CHANGE` | Perfil e situação já iguais (52014) | `PATCH /api/admin/users/{login}` |
| 409 | `LAST_ADMIN` | Deixaria o SACP sem administrador ativo (52015) | `PATCH /api/admin/users/{login}` |
| 413 | `PAYLOAD_TOO_LARGE` | Corpo acima de 64 KB | Rotas com corpo |
| 429 | `RATE_LIMITED` | Limite atingido (ver seção 4) | Ver seção 4 |
| 502 | `UPSTREAM_ERROR` | API do Cigam inacessível, com timeout, resposta que não é JSON, acima de 64 KB ou malformada | Login, `POST /api/authorizations` |
| 503 | `SERVICE_UNAVAILABLE` | `CIGAM_LOGIN_URL` ausente; cadastro de acesso, relatório ou `GEUSUARI` indisponíveis | Vários |
| 500 | `INTERNAL_ERROR` | Erro inesperado, inclusive falhas de banco não traduzidas em pedidos, itens e gravação | Vários |

Os códigos 52xxx são erros lançados pelas procedures `dbo.ACESSO_sp_*` e traduzidos em `server/infra/accessAdminRepository.ts` (`PROCEDURE_ERRORS`). A mensagem do banco nunca é repassada ao cliente.

## 6. Endpoints públicos e de sessão

### 6.1 `GET /api/health`

| Campo | Valor |
|---|---|
| Descrição | Verifica a conexão com REPTEC e CIGAM (`SELECT 1 AS healthy`, em paralelo) |
| Autenticação / perfil | Nenhuma (público) |
| Requisito | RF-017 |
| Dependências | Pools REPTEC e CIGAM (`server/infra/db.ts`, `healthCheck`) |
| Efeitos colaterais | Pode abrir os pools na primeira chamada |

Resposta 200:

```json
{ "status": "ok", "databases": { "reptec": "ok", "cigam": "ok" } }
```

Resposta 503 (algum banco indisponível):

```json
{ "status": "degraded", "databases": { "reptec": "ok", "cigam": "unavailable" } }
```

Observação: o endpoint é público e revela o estado de cada banco. O `README.md` recomenda restringi-lo no proxy.

### 6.2 `POST /api/auth/login`

| Campo | Valor |
|---|---|
| Descrição | Autentica na API de login do Cigam, resolve o perfil no cadastro central e emite o cookie de sessão |
| Autenticação | Nenhuma. Exige o cabeçalho `Origin` (seção 2.3). |
| Requisitos e regras | RF-001, RF-002; RN-013, RN-014 |
| Dependências | API de login do Cigam ([integracoes.md](integracoes.md)); `dbo.ACESSO_vw_SACP` (REPTEC) |
| Efeitos colaterais | `Set-Cookie: sacp_session=…`; grava o papel no cache (`checkRole.remember`); logs `login.success`, `login.failure`, `login.access_denied` e `login.rate_limited` |
| Rate limit | `loginIpFailures`, `loginFailures`, `loginDeniedIp` (seção 4) |

Corpo:

| Campo | Tipo | Obrigatório | Validação |
|---|---|---|---|
| `NomeUsuario` | string | Sim | Não vazio após `trim`. Sem `@`: e-mail é recusado com 400 "Use seu nome de usuário Cigam. O login não aceita e-mail." |
| `Senha` | string | Sim | Não vazia |

O `LoginUsuario` devolvido pelo Cigam é a chave de busca no cadastro, nunca o texto digitado. Ele precisa casar com `^[A-Za-z0-9._-]{1,100}$` (`isValidCigamLogin`).

Exemplo de requisição:

```http
POST /api/auth/login HTTP/1.1
Origin: https://sacp.exemplo.interno
Content-Type: application/json

{ "NomeUsuario": "USUARIO.EXEMPLO", "Senha": "<senha>" }
```

Resposta 200:

```http
HTTP/1.1 200 OK
Set-Cookie: sacp_session=<payload>.<assinatura>; Path=/; HttpOnly; SameSite=Lax; Max-Age=28800; Secure

{ "user": { "id": "1234", "name": "USUARIO EXEMPLO", "tipoAcesso": "Ambos", "role": "autorizador" } }
```

O `loginUsuario` não é devolvido (`publicUser`).

| HTTP | `code` | Situação |
|---|---|---|
| 200 | — | Sucesso |
| 400 | `VALIDATION_ERROR` | Campos ausentes ou e-mail |
| 401 | `INVALID_CREDENTIALS` | Senha ou usuário recusados pelo Cigam |
| 401 | `UNAUTHENTICATED` | Resposta do Cigam sem identificação válida |
| 403 | `ORIGIN_NOT_ALLOWED` | `Origin` ausente ou diferente |
| 403 | `ACCESS_DENIED` | Sem cadastro liberado no SACP (pessoa, usuário, perfil ou projeto inativo, ou perfil desconhecido) |
| 429 | `RATE_LIMITED` | Limite atingido |
| 502 | `UPSTREAM_ERROR` | Falha na API do Cigam |
| 503 | `SERVICE_UNAVAILABLE` | `CIGAM_LOGIN_URL` não configurada ou cadastro de acesso ilegível (falha fechada) |

### 6.3 `GET /api/auth/me`

| Campo | Valor |
|---|---|
| Descrição | Devolve o usuário da sessão, com o papel atual |
| Autenticação / perfil | Cookie; todos os perfis |
| Requisito | RF-001, RF-003 |

Resposta 200: `{ "user": { "id": "1234", "name": "USUARIO EXEMPLO", "tipoAcesso": "Ambos", "role": "consulta" } }`.

Erros: 401 `SESSION_REQUIRED` (com `reason`, quando aplicável) e 503 `SERVICE_UNAVAILABLE`.

### 6.4 `POST /api/auth/logout`

| Campo | Valor |
|---|---|
| Descrição | Revoga o `jti` da sessão atual, se válida, e limpa o cookie |
| Autenticação | Opcional (sem sessão, apenas limpa o cookie). Exige `Origin`. |
| Requisito | RF-003 |
| Efeitos colaterais | Inclui o `jti` na lista de revogação em memória até o `exp`; `Set-Cookie: sacp_session=; …; Max-Age=0` |

Resposta 204 sem corpo. Erro: 403 `ORIGIN_NOT_ALLOWED`.

### 6.5 `POST /api/public/commission-view`

| Campo | Valor |
|---|---|
| Descrição | Linha autorizada do link público do acompanhamento no Cigam, **sem login** |
| Autenticação | Nenhuma: o token do link (43 caracteres base64url) vai no corpo, `{"token":"…"}` |
| Disponível | Com `ERP_FOLLOWUP_ENABLED=true` e a migração 004 aplicada |
| Rate limit | Por IP a cada 15 minutos: 30 tokens inválidos (`publicLinkFailures`) e 300 consultas no total (`publicLinks`) |
| Chave desligada | `ERP_FOLLOWUP_ENABLED=false`: mesmo 404, sem consultar o banco |
| Cabeçalhos | `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex, nofollow` |
| Log | `public_link.not_found` e `public_link.rate_limited`, com IP e sem o token |

Resposta 200:

```json
{
  "orderNumber": "123456", "itemSequence": "2", "orderDate": "2026-12-10",
  "customerCode": "000024", "customerName": "…", "representativeCode": "…", "representativeName": "…",
  "materialCode": "000123", "specification": null, "materialDescription": "…",
  "quantity": 1, "itemTotal": 1234.56, "percent": 2.5, "previousPercent": 1.5,
  "responsibleName": "…", "confirmedAt": "2026-12-14T15:18:12.000Z",
  "supersededAt": null
}
```

Erros: 404 `NOT_FOUND` "Link inválido ou indisponível." para token malformado, inexistente ou revogado (mesma resposta nos três casos); 429 `RATE_LIMITED`. Detalhes: [acompanhamento-cigam.md](acompanhamento-cigam.md).

## 7. Pedidos e itens

### 7.1 `GET /api/orders`

| Campo | Valor |
|---|---|
| Descrição | Pesquisa de pedidos com ao menos um item elegível |
| Perfil | Autorizador, Administrador (`orderReader`). Consulta recebe 403 `FORBIDDEN`. O Autorizador só busca pelo número completo (igualdade, não trecho): sem `number` recebe 400 `VALIDATION_ERROR` "Informe o número do pedido.", e `representative`, `client`, `from` e `to` são ignorados (`canBrowseOrders`). |
| Requisitos e regras | RF-004; RN-001, RN-002, RN-003, RN-004, RN-005, RN-006, RN-028 |
| Dependências | CIGAM: `FAPEDIDO`, `GEEMPRES`, `FAITEMPE`, `ESMATERI` (com `NOLOCK` e retentativa em deadlock) |
| Efeitos colaterais | Nenhum |

Parâmetros de query:

| Parâmetro | Tipo | Validação | Comportamento |
|---|---|---|---|
| `number` | string | Até 20 caracteres | Trecho do `Cd_pedido` (`LIKE`). Se informado, ignora o período e busca em qualquer data, com no máximo 100 pedidos (`ORDER_SEARCH_LIMIT`). |
| `representative` | string | Até 100 | Trecho do código ou do nome do representante |
| `client` | string | Até 100 | Trecho do código ou do nome do cliente |
| `from`, `to` | `AAAA-MM-DD` | Datas válidas entre 2000 e 2100, `from` ≤ `to`, período de até 366 dias, os dois obrigatórios se algum for informado | Período escolhido, com no máximo 1.000 pedidos (`ORDER_PERIOD_LIMIT`). Sem os dois: semana corrente (segunda-feira até hoje, pelo relógio do servidor CIGAM). |

Exemplo: `GET /api/orders?client=Exemplo&from=2026-12-01&to=2026-12-11`

Resposta 200:

```json
{
  "orders": [
    {
      "id": "123456",
      "number": "123456",
      "customer_code": "2001",
      "customer": "CLIENTE EXEMPLO LTDA",
      "order_date": "2026-12-10",
      "total": 15000.5,
      "representative_code": "3001",
      "representative_name": "REPRESENTANTE EXEMPLO"
    }
  ],
  "allDates": false,
  "limited": false,
  "weekStart": "2026-12-07",
  "today": "2026-12-11",
  "from": "2026-12-01",
  "to": "2026-12-11"
}
```

Os pedidos vêm ordenados por data decrescente e número decrescente. `limited: true` indica que havia mais pedidos que o limite.

Erros: 400 `VALIDATION_ERROR` (filtro longo, data inválida, período invertido ou acima de 366 dias), 401, 403 `FORBIDDEN`, 503 (cadastro), 500 (falha do CIGAM, sem tradução, ver a seção 11).

### 7.2 `GET /api/orders/{id}/items`

| Campo | Valor |
|---|---|
| Descrição | Itens elegíveis do pedido e as autorizações vigentes de cada item |
| Perfil | Autorizador, Administrador |
| Requisitos e regras | RF-005, RF-011; RN-003, RN-005, RN-006, RN-007 |
| Dependências | CIGAM (itens, com `NOLOCK`); REPTEC (`sacp.authorizations`) |

Parâmetro de rota: `id`, com `^[A-Za-z0-9]+$` e até 20 caracteres. Fora disso: 400 "Número do pedido inválido.".

Resposta 200. É uma lista, vazia se o pedido não existir, se não tiver item elegível, se for do cliente 101 ou se tiver prefixo `CT`:

```json
[
  {
    "order_id": "123456",
    "line_number": "1",
    "material_code": "MAT-001",
    "description": "MATERIAL EXEMPLO",
    "specification": "ESP1",
    "quantity": 10,
    "unit_price": 150.25,
    "total": 1502.5,
    "representative_code": "3001",
    "representative_name": "REPRESENTANTE EXEMPLO",
    "id": "123456:1",
    "status": "ativo",
    "authorizations": [
      {
        "id": "00000000-0000-0000-0000-000000000001",
        "order_number": "123456",
        "item_sequence": "1",
        "representative_code": "3001",
        "representative_name": "REPRESENTANTE EXEMPLO",
        "authorized_percentage": 2.5,
        "responsible_user_id": "1234",
        "responsible_name": "USUARIO EXEMPLO",
        "created_at": "2026-12-10T14:30:00.000Z",
        "order_item_id": "123456:1"
      }
    ]
  }
]
```

Observação: um pedido inexistente devolve 200 com lista vazia, não 404.

## 8. Autorizações

### 8.1 `POST /api/authorizations`

| Campo | Valor |
|---|---|
| Descrição | Grava ou substitui a comissão acordada/final de itens de **um** pedido, após reautenticar a senha Cigam |
| Autenticação | Cookie + `Origin` + `confirmationPassword` |
| Perfil | Autorizador, Administrador (`authorizer`). O cadastro é relido sem cache na própria operação. |
| Requisitos e regras | RF-006 a RF-010; RN-003, RN-005, RN-006, RN-007, RN-008, RN-009, RN-010, RN-011, RN-012, RN-015, RN-016 |
| Dependências | API de login do Cigam; `dbo.ACESSO_vw_SACP`; CIGAM (revalidação, sem `NOLOCK`); REPTEC (transação) |
| Efeitos colaterais | `INSERT` ou `UPDATE` em `sacp.authorizations` numa transação `SERIALIZABLE`. No `UPDATE`, o percentual, o responsável, os dados do pedido e do item e `created_at` são sobrescritos, sem histórico. Logs `authorization.saved`, `authorization.password_failure` e `authorization.rate_limited`. |
| Rate limit | `confirmUserFailures` (5 por usuário), `confirmIpFailures` (30 por IP) |

Corpo:

| Campo | Tipo | Obrigatório | Validação |
|---|---|---|---|
| `entries` | array | Sim | De 1 a 500 itens, todos do mesmo `orderNumber`, sem `lineSequence` repetida |
| `entries[].orderNumber` | string | Sim | `^[A-Za-z0-9]+$`, até 20 |
| `entries[].lineSequence` | string | Sim | `^\d+(\.\d+)?$`, até 40 |
| `entries[].percent` | number | Sim | Finito, de 0 a 100, até 2 casas decimais |
| `confirmationPassword` | string | Sim | Não vazia. Não é armazenada nem registrada em log. |
| `confirmReplacement` | boolean | Não | Só `true` autoriza a substituição. Qualquer outro valor equivale a `false`. |

Ordem de processamento (`server/application/authorizeItems.ts`):

1. validação do corpo;
2. reautenticação no Cigam com o `loginUsuario` da sessão;
3. comparação do `Codigo` devolvido com o `id` da sessão;
4. releitura do papel;
5. revalidação dos itens no CIGAM. Todos devem existir, ser elegíveis e estar fora do cliente 101 e do prefixo `CT`;
6. transação: leitura com `UPDLOCK, HOLDLOCK`, 409 ou gravação.

Exemplo de requisição:

```json
{
  "entries": [
    { "orderNumber": "123456", "lineSequence": "1", "percent": 2.5 },
    { "orderNumber": "123456", "lineSequence": "2", "percent": 2.5 }
  ],
  "confirmationPassword": "<senha-cigam>",
  "confirmReplacement": false
}
```

Resposta 201:

```json
{ "created": 1, "replaced": 1 }
```

Resposta 409 (autorização vigente sem confirmação):

```json
{
  "error": "Este pedido já possui autorização para um ou mais itens.",
  "replacements": [
    { "orderNumber": "123456", "lineSequence": "1", "previousPercent": 2, "requestedPercent": 2.5 }
  ],
  "code": "REPLACEMENT_REQUIRED"
}
```

O frontend repete a requisição com `confirmReplacement: true` e uma nova senha digitada (`README.md`, seção "API do SACP").

| HTTP | `code` | Situação |
|---|---|---|
| 201 | — | Gravado (`created` = inseridos, `replaced` = substituídos) |
| 400 | `VALIDATION_ERROR` | Corpo inválido; item inexistente ou inelegível no CIGAM |
| 401 | `SESSION_REQUIRED` | Sessão |
| 401 | `INVALID_CONFIRMATION_PASSWORD` | Senha recusada |
| 401 | `IDENTITY_MISMATCH` | Outro usuário reautenticado |
| 403 | `ORIGIN_NOT_ALLOWED` | `Origin` |
| 403 | `FORBIDDEN` | Perfil Consulta (middleware) ou rebaixado (releitura) |
| 403 | `ACCESS_DENIED` | Cadastro revogado na releitura |
| 409 | `REPLACEMENT_REQUIRED` | Substituição sem confirmação |
| 429 | `RATE_LIMITED` | Limite de falhas |
| 502 | `UPSTREAM_ERROR` | Falha na API do Cigam (conta no limite) |
| 503 | `SERVICE_UNAVAILABLE` | Login Cigam não configurado; cadastro indisponível |
| 500 | `INTERNAL_ERROR` | Falha não traduzida do CIGAM ou do REPTEC (a transação sofre rollback) |

## 9. Relatório de comissões

### 9.1 `GET /api/reports/commissions`

| Campo | Valor |
|---|---|
| Descrição | Itens com comissão vigente maior que 0% lançada no período |
| Perfil | Consulta e Administrador (`reportReader`; é a única tela do Consulta). O Autorizador recebe 403 `FORBIDDEN` "O perfil Autorizador não tem acesso ao relatório de comissões." (RN-028); vale também para o `.xlsx`. |
| Requisitos e regras | RF-012; RN-006, RN-017 |
| Dependências | REPTEC (`sacp.authorizations`), sem acesso ao CIGAM |
| Rate limit | `reports`: 60 requisições por usuário a cada 15 min, compartilhadas com o XLSX |

Parâmetros de query:

| Parâmetro | Obrigatório | Validação | Uso |
|---|---|---|---|
| `from`, `to` | Sim | `AAAA-MM-DD`, de 2000 a 2100, `from` ≤ `to`, até 366 dias | Data de lançamento (`created_at`) em hora de Brasília (`-03:00`), convertida para o intervalo UTC `[from 00:00, to+1 00:00)` |
| `representative` | Não | Até 100 | Trecho do código ou do nome |
| `client` | Não | Até 100 | Trecho do código ou do nome |

O padrão "do dia 1º do mês até hoje" é preenchido pelo frontend (`src/lib/report.ts`). A API exige `from` e `to`.

Resposta 200:

```json
{
  "rows": [
    {
      "order_number": "123456",
      "item_sequence": "1",
      "order_date": "2026-12-10",
      "customer_code": "2001",
      "customer_name": "CLIENTE EXEMPLO LTDA",
      "representative_code": "3001",
      "representative_name": "REPRESENTANTE EXEMPLO",
      "material_code": "MAT-001",
      "specification": "ESP1",
      "material_description": "MATERIAL EXEMPLO",
      "quantity": 10,
      "item_total": 1502.5,
      "authorized_percentage": 2.5,
      "responsible_name": "USUARIO EXEMPLO",
      "authorized_at": "2026-12-10T14:30:00.000Z"
    }
  ],
  "limited": false,
  "from": "2026-12-01",
  "to": "2026-12-11"
}
```

O resultado tem no máximo 5.000 linhas (`REPORT_ROW_LIMIT`), e `limited: true` indica que havia mais. A ordenação é por data do pedido decrescente, número decrescente e sequência.

Erros: 400 `VALIDATION_ERROR`, 401, 403 `ORIGIN_NOT_ALLOWED`, 429 `RATE_LIMITED`, 503 `SERVICE_UNAVAILABLE` ("Relatório indisponível no momento…").

### 9.2 `GET /api/reports/commissions.xlsx`

| Campo | Valor |
|---|---|
| Descrição | O mesmo relatório como planilha XLSX (uma aba "Comissões", 15 colunas) |
| Perfil / regras | Todos; RF-013; RN-017 |
| Parâmetros | Iguais aos de 9.1 |
| Efeitos colaterais | Log `report.exported` (usuário, período, linhas) |

Resposta 200:

- `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`
- `Content-Disposition: attachment; filename="comissoes_<from>_a_<to>.xlsx"`

As colunas são, nesta ordem: Pedido, Linha, Data do pedido, Cód. cliente, Cliente, Cód. representante, Representante, Código do material, Especificador, Descrição, Quantidade, Total do item (R$), Comissão (%), Autorizado por, Autorizado em (hora de Brasília). Evidência: `server/application/commissionReport.ts` (`REPORT_COLUMNS`).

Quando o relatório passa de 5.000 linhas, a resposta é 400 `VALIDATION_ERROR`, e a planilha nunca sai incompleta. Os demais erros são iguais aos de 9.1.

## 10. Gestão de usuários (`/api/admin`)

Regras comuns (`server/http/adminRoutes.ts`):

- exigem sessão e o papel `administrador`. Os demais perfis recebem 403 `FORBIDDEN`, registrado em `admin.denied`;
- o ator é **sempre** o login da sessão, em maiúsculas, nunca o corpo;
- a autorização definitiva é a das procedures `dbo.ACESSO_sp_*`, que releem o cadastro sem cache;
- negações (4xx de `AppError`) são auditadas em `admin.denied`, sem corpo, nome ou observação;
- depois de criar ou alterar um usuário, o cache de papel do alvo é invalidado (`checkRole.forget`);
- regras: RF-014 a RF-016; RN-013, RN-018. Modelo do cadastro: [CADASTRO_DE_PERMISSOES.md](../CADASTRO_DE_PERMISSOES.md).

Objeto `AdminUser` (resposta):

```json
{
  "login": "USUARIO.EXEMPLO",
  "name": "USUARIO EXEMPLO DA SILVA",
  "personId": 10,
  "profile": "Autorizador",
  "level": 20,
  "active": true,
  "personActive": true,
  "granted": true,
  "note": "Chamado 0001",
  "createdBy": "ADMIN.EXEMPLO",
  "createdAt": "2026-12-01T12:00:00.000Z",
  "updatedBy": null,
  "updatedAt": null,
  "isSelf": false
}
```

### 10.1 `GET /api/admin/users`

Lista os usuários do SACP (`ACESSO_sp_ListarUsuarios`). Resposta 200: `{ "users": [AdminUser, …] }`. Erros: 401, 403, 503.

### 10.2 `GET /api/admin/profiles`

Lista os perfis do projeto (`ACESSO_sp_ListarPerfis`) em ordem crescente de nível. `grantable` é `true` quando o nível do perfil é menor ou igual ao do ator, lido sem cache em `ACESSO_vw_SACP`.

```json
{ "profiles": [ { "name": "Consulta", "level": 10, "description": "Somente relatório", "grantable": true } ] }
```

### 10.3 `GET /api/admin/people?name=`

| Campo | Valor |
|---|---|
| Descrição | Busca pessoas do cadastro central por nome (`ACESSO_sp_BuscarPessoas`) |
| Validação | `name` de 3 a 200 caracteres, após `trim` |
| Rate limit | `adminPeople`: 60 por ator a cada 15 min |

Resposta 200: `{ "people": [ { "personId": 10, "name": "PESSOA EXEMPLO", "active": true, "loginInProject": null, "projects": ["OUTRO"] } ] }`.

### 10.4 `GET /api/admin/cigam-users?q=`

| Campo | Valor |
|---|---|
| Descrição | Busca até 20 usuários do Cigam (`GEUSUARI`) por login ou nome, sem diferenciar caixa nem acento. O login exato vem primeiro. |
| Validação | `q` de 2 a 60 caracteres |
| Dependências | CIGAM `GEUSUARI` (só `Cd_usuario`, `Usuario` e `Nome`); REPTEC (lista de cadastrados) |
| Rate limit | `adminCigamUsers`: 60 por ator a cada 15 min |

Resposta 200: `{ "users": [ { "code": "55", "login": "USUARIO.EXEMPLO", "name": "USUARIO EXEMPLO", "registered": false, "validLogin": true } ] }`.

Erros: 400 (`q` curto ou longo), 401, 403, 429, 503 ("Cigam indisponível…").

### 10.5 `POST /api/admin/users`

| Campo | Tipo | Obrigatório | Validação |
|---|---|---|---|
| `login` | string | Sim | `^[A-Za-z0-9._-]{1,100}$`, normalizado para maiúsculas. Deve existir no `GEUSUARI` com o mesmo login. |
| `profile` | string | Sim | De 1 a 30 caracteres |
| `name` | string ou null | Sim, quando não há `personId` | De 3 a 200 caracteres |
| `personId` | inteiro ou null | Não | De 1 a 2.147.483.647. Não pode ser combinado com `createNewPerson: true`. |
| `createNewPerson` | boolean | Não | Cria outra pessoa mesmo que exista um homônimo |
| `note` | string ou null | Não | Até 500 caracteres |

Exemplo:

```json
{ "login": "USUARIO.EXEMPLO", "name": "USUARIO EXEMPLO DA SILVA", "profile": "Autorizador", "note": "Chamado 0001" }
```

Resposta 201: `{ "user": AdminUser }`. Efeitos: `ACESSO_sp_CadastrarUsuario` (grava em `ACESSO_*` e no histórico) e o log `admin.user_created`.

Resposta 409 de homônimo:

```json
{
  "candidates": [ { "personId": 10, "name": "USUARIO EXEMPLO DA SILVA", "active": true, "loginInProject": null, "projects": ["OUTRO"] } ],
  "error": "Já existe uma pessoa com esse nome. Confirme se é a mesma pessoa.",
  "code": "PERSON_CONFIRMATION_REQUIRED"
}
```

Erros: 400 (`VALIDATION_ERROR`, `CIGAM_USER_NOT_FOUND`, `INVALID_PROFILE`, `INVALID_PERSON`), 401, 403 (`ORIGIN_NOT_ALLOWED`, `FORBIDDEN`, `LEVEL_NOT_ALLOWED`), 409 (`LOGIN_EXISTS`, `PERSON_ALREADY_IN_PROJECT`, `PERSON_CONFIRMATION_REQUIRED`, `ALREADY_REGISTERED`), 503 (Cigam ou cadastro indisponível: falha fechada).

### 10.6 `PATCH /api/admin/users/{login}`

| Campo | Tipo | Obrigatório | Validação |
|---|---|---|---|
| `login` (rota) | string | Sim | `^[A-Za-z0-9._-]{1,100}$`, normalizado para maiúsculas |
| `profile` | string | `profile` ou `active` é obrigatório | De 1 a 30 caracteres |
| `active` | boolean | `profile` ou `active` é obrigatório | — |
| `note` | string ou null | Não | Até 500 caracteres |

Exemplo: `PATCH /api/admin/users/USUARIO.EXEMPLO` com `{ "active": false, "note": "Chamado 0002" }`.

Resposta 200: `{ "user": AdminUser }`. Efeitos: `ACESSO_sp_AlterarUsuario`, `checkRole.forget` e o log `admin.user_updated`. As sessões do alvo emitidas antes da mudança passam a receber 401 `ACCESS_CHANGED`.

Erros: 400 (`VALIDATION_ERROR`, `INVALID_PROFILE`), 401, 403 (`ORIGIN_NOT_ALLOWED`, `FORBIDDEN`, `LEVEL_NOT_ALLOWED`, `SELF_CHANGE_NOT_ALLOWED`), 404 `USER_NOT_FOUND`, 409 (`NO_CHANGE`, `LAST_ADMIN`), 503.

## 11. Limitações conhecidas do contrato

| Item | Estado | Evidência |
|---|---|---|
| Falhas de banco em pedidos, itens e gravação de autorizações não são traduzidas e respondem 500 `INTERNAL_ERROR`, em vez de 503 | Confirmado | `server/infra/cigamRepository.ts`, `server/infra/reptecRepository.ts` |
| Rotas inexistentes sob `/api` não têm resposta JSON padronizada | Inferido | `server/app.ts` (sem handler 404) |
| Uma resposta de erro HTTP do Cigam com JSON válido é tratada como credencial inválida (401), não como 502 | Confirmado | `server/infra/cigamAuthClient.ts` |
| `POST /api/auth/logout` responde 204, mas o cliente tipa `{ success: boolean }` | Confirmado | `src/lib/api.ts` |
| Não há versionamento da API: sem prefixo de versão nem cabeçalho | Confirmado | `server/app.ts` |
| Rate limit e revogação em memória, por instância | Confirmado | `server/http/rateLimit.ts`, `server/infra/session.ts` |
