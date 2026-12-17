# Arquitetura do SACP

| Informação | Valor |
|---|---|
| Documento | Arquitetura do SACP |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.1 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-15 |
| Responsável | Pendente de validação |
| Classificação | Interno |

> Este documento substitui o antigo `docs/ARQUITETURA.md`. O conteúdo correto foi preservado e reorganizado. Os trechos que o código atual contradiz foram corrigidos, e cada correção está indicada na seção [13. Divergências corrigidas em relação à versão anterior](#13-divergências-corrigidas-em-relação-à-versão-anterior).

## Sumário

1. [Visão geral](#1-visão-geral)
2. [C4 nível 1: contexto](#2-c4-nível-1-contexto)
3. [C4 nível 2: containers](#3-c4-nível-2-containers)
4. [C4 nível 3: componentes da API](#4-c4-nível-3-componentes-da-api)
5. [Camadas e regra de dependência](#5-camadas-e-regra-de-dependência)
6. [Padrões adotados](#6-padrões-adotados)
7. [Fluxo de dados por endpoint](#7-fluxo-de-dados-por-endpoint)
8. [Tratamento de erros](#8-tratamento-de-erros)
9. [Segurança operacional (resumo)](#9-segurança-operacional-resumo)
10. [Frontend](#10-frontend)
11. [Tecnologias e versões](#11-tecnologias-e-versões)
12. [Estrutura de diretórios](#12-estrutura-de-diretórios)
13. [Divergências corrigidas em relação à versão anterior](#13-divergências-corrigidas-em-relação-à-versão-anterior)
14. [Limitações, pontos críticos e dívidas técnicas](#14-limitações-pontos-críticos-e-dívidas-técnicas)
15. [Build, execução e testes (resumo)](#15-build-execução-e-testes-resumo)
16. [Documentos relacionados](#16-documentos-relacionados)

## 1. Visão geral

O SACP é uma aplicação web Mobile First. O frontend é uma SPA (Single Page Application) em React. A API é uma aplicação HTTP em Node.js com Express. O SACP:

- consulta pedidos e itens elegíveis no banco **CIGAM** (ERP — Enterprise Resource Planning). A única escrita no CIGAM é a inclusão do acompanhamento do item em `dbo.GEACOMP`, feita só com `ERP_FOLLOWUP_ENABLED=true` (desligada por padrão; ver [acompanhamento-cigam.md](acompanhamento-cigam.md) e [ADR-015](adr/adr-015-acompanhamento-no-cigam-com-outbox-e-link-publico.md));
- registra no banco **REPTEC**, próprio do SACP, a comissão acordada/final por item (`sacp.authorizations`);
- lê do REPTEC o perfil de cada usuário, no cadastro central de permissões `dbo.ACESSO_*`;
- autentica os usuários pela API HTTP de login do Cigam e mantém uma sessão própria em cookie `HttpOnly` assinado;
- com `ERP_FOLLOWUP_ENABLED=true`, grava no REPTEC o histórico de cada confirmação e uma fila de envio ao Cigam, e publica uma página sem login (`/comissao/`) que mostra a linha autorizada a quem tem o link.

Evidência: `README.md` (seção "Arquitetura"), `server/index.ts`, `server/app.ts`.

| Característica | Valor | Estado | Evidência |
|---|---|---|---|
| Estilo | Monólito modular: SPA + API única em camadas | Confirmado | `src/`, `server/` |
| Implantação da API | Processo Node.js único (`node dist-server/index.js`) | Confirmado | `package.json` (`start:api`) |
| Servir o frontend em produção | `dist/` estático por proxy reverso no mesmo domínio, sem `vite preview` | Confirmado (recomendação documentada) | `README.md` |
| Estado no servidor | Em memória por instância: revogação de sessão, rate limit e cache de papel | Confirmado | `server/infra/session.ts`, `server/http/rateLimit.ts`, `server/application/access.ts` |
| Escrita no CIGAM | Só o `INSERT` do acompanhamento em `dbo.GEACOMP`, com `ERP_FOLLOWUP_ENABLED=true` (padrão `false`). Pedidos, itens e usuários continuam só com `SELECT`. Gravação real na GEACOMP: Pendente de validação (não testada) | Confirmado (código) | `server/infra/cigamRepository.ts` (só `SELECT`), `server/infra/cigamFollowupWriter.ts` |
| Worker do acompanhamento | Ciclo dentro do processo da API (`setInterval`), iniciado só com a chave ligada | Confirmado | `server/index.ts`, `server/application/erpFollowupWorker.ts` |
| Etapa 3 da ERS (notas fiscais e liquidações) | Fora do código | Planejado | `docs/02-requisitos/ers-v1.md` (seções 2 e 4.6) |

## 2. C4 nível 1: contexto

```mermaid
flowchart TB
  consulta["Usuário perfil Consulta<br/>(relatório de comissões)"]
  autorizador["Usuário perfil Autorizador<br/>(busca por número e autorização)"]
  admin["Usuário perfil Administrador<br/>(Autorizador + gestão de usuários)"]
  leitor["Leitor do link público<br/>(sem login, a partir do acompanhamento no Cigam)"]

  sacp["SACP<br/>Sistema de Autorização de Comissões por Pedido"]

  cigamApi["API de login do Cigam<br/>(sistema externo, HTTP/JSON)"]
  cigamDb[("Banco CIGAM<br/>SQL Server do ERP: leitura e inclusão na GEACOMP")]
  reptecDb[("Banco REPTEC<br/>SQL Server próprio: sacp.* e dbo.ACESSO_*")]

  consulta -->|"navegador, HTTPS em produção"| sacp
  autorizador -->|"navegador, HTTPS em produção"| sacp
  admin -->|"navegador, HTTPS em produção"| sacp
  leitor -.->|"/comissao/ com o token no fragmento, HTTPS, só com a chave ligada"| sacp
  sacp -->|"autentica e reautentica usuário e senha"| cigamApi
  sacp -->|"lê pedidos, itens e usuários (GEUSUARI)"| cigamDb
  sacp -.->|"inclui acompanhamento (GEACOMP), só com a chave ligada"| cigamDb
  sacp -->|"grava autorizações, histórico e fila; lê e gerencia permissões"| reptecDb
```

| Elemento | Papel | Evidência |
|---|---|---|
| Perfis Consulta, Autorizador e Administrador | Usuários internos. O perfil vem do cadastro central. | `server/domain/roles.ts` (`ROLE_BY_PROFILE`), `README.md` regra 12 |
| Leitor do link público | Quem abre o link gravado no acompanhamento do Cigam. Não faz login no SACP e vê só a linha daquele link. Existe apenas com `ERP_FOLLOWUP_ENABLED=true` | `server/http/routes.ts` (`/public/commission-view`), [acompanhamento-cigam.md](acompanhamento-cigam.md) |
| API de login do Cigam | Valida usuário e senha. Não guarda estado do SACP. | `server/infra/cigamAuthClient.ts` |
| Banco CIGAM | Fonte de pedidos (`FAPEDIDO`), clientes e representantes (`GEEMPRES`), itens (`FAITEMPE`), materiais (`ESMATERI`) e usuários (`GEUSUARI`). Recebe o acompanhamento do item (`GEACOMP`) com `ERP_FOLLOWUP_ENABLED=true` | `server/infra/cigamRepository.ts`, `server/infra/cigamUserDirectory.ts`, `server/infra/cigamFollowupWriter.ts` |
| Banco REPTEC | Autorizações vigentes, histórico e fila do acompanhamento, e cadastro central de permissões | `server/infra/reptecRepository.ts`, `server/infra/accessRepository.ts`, `server/infra/accessAdminRepository.ts` |

Detalhes das integrações: [integracoes.md](integracoes.md).

## 3. C4 nível 2: containers

```mermaid
flowchart LR
  user["Navegador do usuário"]

  subgraph sacp["SACP"]
    direction LR
    spa["SPA React + TypeScript<br/>dev: servidor Vite :5173<br/>produção: dist/ estático no proxy reverso"]
    pub["Página pública /comissao/<br/>entrada separada do Vite<br/>(comissao/index.html)"]
    api["API Express 5 + TypeScript<br/>Node.js, prefixo /api<br/>dev: tsx watch :3001<br/>produção: node dist-server/index.js"]
    worker["Worker do acompanhamento<br/>no mesmo processo da API<br/>(só com a chave ligada)"]
  end
  leitor["Navegador do leitor do link"]

  cigamApi["API de login do Cigam"]
  cigamDb[("CIGAM<br/>SQL Server")]
  reptecDb[("REPTEC<br/>SQL Server")]

  user -->|"HTML, JS e CSS"| spa
  user -->|"fetch /api com cookie sacp_session"| api
  spa -.->|"dev: proxy do Vite repassa /api"| api
  api -->|"POST JSON, fetch com timeout"| cigamApi
  api -->|"mssql, pool CIGAM, leitura"| cigamDb
  api -->|"mssql, pool REPTEC, leitura e escrita"| reptecDb
  leitor -->|"HTML, JS e CSS"| pub
  leitor -->|"POST /api/public/commission-view, sem cookie"| api
  worker -->|"reserva o lote e atualiza a fila"| reptecDb
  worker -->|"mssql, pool CIGAM_WRITE, INSERT na GEACOMP"| cigamDb
```

| Container | Tecnologia | Responsabilidade | Evidência |
|---|---|---|---|
| SPA | React 18, TypeScript, Vite 7, Tailwind CSS 3 | Telas, estado de UI e chamadas a `/api` com `credentials: 'same-origin'` | `src/main.tsx`, `src/App.tsx`, `src/lib/api.ts` |
| Servidor de desenvolvimento | Vite (`dev:web`) | Serve a SPA e faz proxy de `/api` para `API_PROXY_TARGET`, padrão `http://localhost:3001` | `vite.config.ts` |
| API | Node.js, Express 5, TypeScript | Regras, autenticação, autorização, acesso a dados | `server/app.ts`, `server/index.ts` |
| Página pública | React, TypeScript (entrada `comissao` do Vite, build em `dist/comissao/`) | Mostra, sem login, a linha autorizada do token que está no fragmento (`#`) da URL | `comissao/index.html`, `src/public/main.tsx`, `src/screens/PublicCommissionScreen.tsx`, `vite.config.ts` |
| Worker do acompanhamento | Node.js, no processo da API | A cada `ERP_FOLLOWUP_INTERVAL_MS` (padrão 60 s), envia até 5 itens da fila para a GEACOMP, com novas tentativas | `server/application/erpFollowupWorker.ts`, `server/index.ts` |
| Proxy reverso de produção | Não versionado | Servir `dist/`, TLS, CSP, HSTS e `frame-ancestors 'none'`, encaminhar `/api`. Com a chave ligada, publicar externamente só `/comissao/`, seus `/assets/` e `POST /api/public/commission-view` | `README.md`, [acompanhamento-cigam.md](acompanhamento-cigam.md) (seção 8). Configuração: Pendente de validação |
| CIGAM | SQL Server | Leitura de pedidos, itens e usuários; inclusão do acompanhamento em `dbo.GEACOMP` só com `ERP_FOLLOWUP_ENABLED=true` | `server/infra/cigamRepository.ts`, `server/infra/cigamFollowupWriter.ts` |
| REPTEC | SQL Server | Escrita em `sacp.authorizations`, `sacp.authorization_events` e `sacp.erp_followups` (as duas últimas só com a chave ligada); leitura de `dbo.ACESSO_vw_SACP`; execução de `dbo.ACESSO_sp_*` | `server/infra/reptecRepository.ts`, `server/infra/followupQueueRepository.ts`, `server/infra/accessAdminRepository.ts` |

A API usa pools `mssql` independentes (`REPTEC`, `CIGAM` e, para a gravação do acompanhamento, `CIGAM_WRITE`), criados sob demanda na primeira utilização. O `CIGAM_WRITE` usa a mesma conexão e o mesmo usuário do Cigam, salvo se `CIGAM_WRITE_DB_*` for definida. Uma falha de conexão descarta a promessa, e a próxima chamada tenta de novo (`server/infra/db.ts`, `createDatabases`).

## 4. C4 nível 3: componentes da API

```mermaid
flowchart TB
  subgraph http["http"]
    mw["middlewares.ts<br/>requestContext, securityHeaders, createAuth,<br/>createCheckOrigin, sameSiteOnly, orderReader,<br/>authorizer, adminOnly"]
    routes["routes.ts<br/>createApiRouter"]
    adminRoutes["adminRoutes.ts<br/>createAdminRouter"]
    rl["rateLimit.ts<br/>RateLimiter, normalizeIp"]
    eh["errorHandler.ts<br/>createErrorHandler"]
  end

  subgraph application["application"]
    uc["Casos de uso<br/>login, currentUser, listOrders, getOrderItems,<br/>authorizeItems, getCommissionReport, adminUsers,<br/>publicCommissionView"]
    worker["erpFollowupWorker.ts<br/>startFollowupWorker, processFollowupBatch"]
    token["linkToken.ts<br/>gera, calcula o hash e valida o token"]
    access["access.ts<br/>resolveAccess, createRoleChecker"]
    ports["ports.ts<br/>interfaces (portas)"]
    errs["errors.ts<br/>AppError"]
    period["period.ts, spreadsheet.ts"]
  end

  subgraph domain["domain"]
    dom["roles, eligibility, percent, validation,<br/>conflict, followup, types"]
  end

  subgraph infra["infra"]
    authc["cigamAuthClient.ts"]
    cigamRepo["cigamRepository.ts"]
    cigamUsers["cigamUserDirectory.ts"]
    reptecRepo["reptecRepository.ts"]
    accessRepo["accessRepository.ts"]
    accessAdmin["accessAdminRepository.ts"]
    queueRepo["followupQueueRepository.ts"]
    geacomp["cigamFollowupWriter.ts"]
    session["session.ts"]
    xlsx["xlsx.ts"]
    db["db.ts, retry.ts, logger.ts"]
  end

  comp["app.ts createApp(deps)<br/>index.ts composição real"]

  comp --> routes
  routes --> mw
  routes --> adminRoutes
  routes --> rl
  routes --> uc
  routes --> xlsx
  adminRoutes --> uc
  uc --> access
  uc --> ports
  uc --> errs
  uc --> period
  uc --> dom
  uc --> token
  comp -->|"só com a chave ligada"| worker
  worker --> ports
  worker --> dom
  access --> ports
  authc -.->|"implementa"| ports
  cigamRepo -.->|"implementa"| ports
  cigamUsers -.->|"implementa"| ports
  reptecRepo -.->|"implementa"| ports
  accessRepo -.->|"implementa"| ports
  accessAdmin -.->|"implementa"| ports
  queueRepo -.->|"implementa"| ports
  geacomp -.->|"implementa"| ports
  session -.->|"implementa"| ports
  comp --> eh
```

| Componente | Responsabilidade | Evidência |
|---|---|---|
| `createApp(deps)` | Monta o Express com dependências injetadas, os limitadores, o verificador de papel e o handler de erros | `server/app.ts` |
| `index.ts` | Raiz de composição: carrega a configuração, cria logger, pools, repositórios, cliente Cigam e sessão, inicia o worker do acompanhamento (só com a chave ligada) e chama `listen` | `server/index.ts` |
| `createApiRouter` | Rotas de `/api` (health, auth, orders, reports, authorizations, public) e montagem de `/api/admin` | `server/http/routes.ts` |
| `startFollowupWorker` | Processa a fila `sacp.erp_followups` em lotes, sem sobrepor execuções, e grava na GEACOMP | `server/application/erpFollowupWorker.ts` |
| `getPublicCommissionView` | Valida o token, busca o evento pelo hash e devolve só a linha, sem o código de quem confirmou | `server/application/publicCommissionView.ts` |
| `createAdminRouter` | Rotas de gestão de usuários e auditoria `admin.denied` | `server/http/adminRoutes.ts` |
| `createRoleChecker` | Papel por login com cache de 60 s, `remember` e `forget` | `server/application/access.ts` |
| Casos de uso | Validação de entrada e orquestração das portas | `server/application/*.ts` |
| Adaptadores | SQL parametrizado, `fetch` para o Cigam, cookie HMAC, logger JSON, XLSX | `server/infra/*.ts` |

## 5. Camadas e regra de dependência

```
server/
  config/env.ts      leitura e validação das variáveis (falha cedo em produção)
  domain/            regras puras (percentual, elegibilidade, papel, validações, conflito 409, tipos)
  application/       casos de uso + portas (interfaces): login, currentUser, listOrders,
                     getOrderItems, authorizeItems, commissionReport, adminUsers, access, period,
                     publicCommissionView, linkToken, erpFollowupWorker
  infra/             db (pools mssql), CigamRepository (leitura), ReptecRepository (transação),
                     AccessRepository/AccessAdminRepository (cadastro central), CigamUserDirectory (GEUSUARI),
                     FollowupQueueRepository (fila), CigamFollowupWriter (INSERT na GEACOMP),
                     CigamAuthClient (fetch), session (cookie HMAC), logger, retry, xlsx
  http/              rotas, rotas de administração, middlewares, errorHandler, rate limit
  app.ts             createApp(deps): monta o Express com dependências injetadas
  index.ts           composição real + listen
```

**Regra de dependência:** `http` e `infra` dependem de `application`, que depende de `domain`. `domain` e `application` não importam Express nem `mssql`. Eles recebem repositórios e clientes por parâmetro, pelas interfaces de `server/application/ports.ts`. `infra` implementa as portas, e `index.ts` é o único lugar que instancia as implementações reais.

Verificação no código (Confirmado): nenhum arquivo de `server/domain` ou `server/application` importa `infra`, `http`, `config`, `express` ou `mssql`.

Exceção (Confirmado): `server/http/routes.ts` importa `buildXlsx` e `XLSX_CONTENT_TYPE` diretamente de `server/infra/xlsx.ts`, sem uma porta. O impacto é baixo, porque o gerador não tem estado nem I/O, mas a exceção está registrada como dívida na [seção 14](#14-limitações-pontos-críticos-e-dívidas-técnicas).

## 6. Padrões adotados

Somente os padrões presentes no código estão listados.

| Padrão | Onde | Evidência |
|---|---|---|
| Ports & Adapters (arquitetura hexagonal) | Interfaces em `application/ports.ts`, implementações em `infra/` | `CigamAuthClient`, `CigamRepository`, `ReptecRepository`, `AccessRepository`, `AccessAdminRepository`, `CigamUserDirectory`, `FollowupQueue`, `CigamFollowupWriter`, `SessionManager`, `Logger` |
| Injeção de dependências por parâmetro (composition root) | `createApp(deps: AppDeps)`; composição real em `index.ts`; fakes nos testes | `server/app.ts`, `server/index.ts`, `server/test/fakes.ts` |
| Repository | Acesso a dados encapsulado por banco e assunto | `server/infra/*Repository.ts`, `cigamUserDirectory.ts` |
| Unit of Work / transação explícita | `ReptecRepository.transaction(work)` com `SERIALIZABLE`, commit ou rollback | `server/infra/reptecRepository.ts` |
| Factory functions | `createX(...)` em vez de classes. Exceções: `RateLimiter` e `AppError` são classes. | `server/infra/*.ts`, `server/http/*.ts` |
| Middleware chain | Contexto, cabeçalhos, JSON, origem, sessão, papel e cota, nesta ordem | `server/app.ts`, `server/http/routes.ts` |
| Error mapping centralizado | `AppError` com `code` interno, `publicCode` e `details`, mapeado para HTTP num único handler | `server/application/errors.ts`, `server/http/errorHandler.ts` |
| Cache com invalidação por geração | `createRoleChecker`: TTL de 60 s; `forget` incrementa a geração para descartar leituras concorrentes | `server/application/access.ts` |
| Retry seletivo | Só leituras SQL, só erros 1205 (deadlock) e 601 (NOLOCK) | `server/infra/retry.ts` |
| Reserva antes do `await` | Rate limit reserva a tentativa de forma síncrona e devolve a reserva se o resultado não for uma falha contabilizada | `server/http/routes.ts` (`withReservation`) |
| Configuração com falha rápida | `loadConfig` lança erro em produção sem expor valores | `server/config/env.ts` |
| Log estruturado | Uma linha JSON por evento | `server/infra/logger.ts` |
| Outbox transacional | Evento e linha da fila gravados na mesma transação da autorização; envio ao Cigam depois, por um worker com reserva (`UPDLOCK`, `READPAST`, `locked_until`) e novas tentativas | `server/application/authorizeItems.ts`, `server/infra/followupQueueRepository.ts`, `server/application/erpFollowupWorker.ts` |

## 7. Fluxo de dados por endpoint

Contrato detalhado de cada endpoint: [api.md](api.md) e [openapi.yaml](openapi.yaml).

| Endpoint | Fluxo |
|---|---|
| `GET /api/health` | `healthCheck` (`SELECT 1 AS healthy` em REPTEC e CIGAM, em paralelo) -> 200 `ok` / 503 `degraded` |
| `POST /api/auth/login` | checkOrigin -> rate limit (checagem) -> `login`: valida corpo e recusa e-mail -> `CigamAuthClient.authenticate` -> valida `LoginUsuario` devolvido -> `resolveRole` (`AccessRepository` -> `dbo.ACESSO_vw_SACP`; sem cadastro liberado, 403 `ACCESS_DENIED`) -> `checkRole.remember` -> cookie de sessão |
| `GET /api/auth/me` | auth (cookie + revalidação do papel no cadastro) -> `currentUser` |
| `POST /api/auth/logout` | checkOrigin -> revoga o `jti`, se houver sessão válida -> limpa o cookie (204) |
| `GET /api/orders` | auth -> orderReader -> `listOrders` (tamanho dos filtros, `parsePeriod`) -> `CigamRepository.listOrders` (`NOLOCK`, `LIKE` com `ESCAPE`, `order_date` como `YYYY-MM-DD`, retry em deadlock) |
| `GET /api/orders/:id/items` | auth -> orderReader -> `getOrderItems` (valida o número) -> itens elegíveis no CIGAM -> autorizações vigentes no REPTEC |
| `GET /api/reports/commissions` | sameSiteOnly -> auth -> cota do relatório -> `getCommissionReport` (`parsePeriod`, conversão Brasília -> UTC) -> `ReptecRepository.listCommissionReport` (até 5.001 linhas) |
| `GET /api/reports/commissions.xlsx` | igual ao anterior -> recusa se `limited` -> `commissionReportSheet` -> `buildXlsx` -> anexo |
| `POST /api/authorizations` | checkOrigin -> auth -> authorizer -> rate limit de senha -> `authorizeItems`: valida as entradas -> reautentica no Cigam (mesmo `Codigo`) -> relê o cadastro sem cache (Autorizador ou Administrador) -> revalida a elegibilidade no CIGAM (sem `NOLOCK`) -> transação REPTEC (`SERIALIZABLE`, `UPDLOCK, HOLDLOCK`): 409 se houver autorização vigente sem `confirmReplacement`; caso contrário, insere ou atualiza e, com `ERP_FOLLOWUP_ENABLED=true`, grava o evento (`sacp.authorization_events`) e a linha da fila (`sacp.erp_followups`) na mesma transação |
| `POST /api/public/commission-view` | sem sessão nem `checkOrigin` -> `X-Robots-Tag: noindex` -> com a chave desligada, 404 sem consultar o banco -> limites por IP (300 consultas e 30 tokens inválidos em 15 min) -> `getPublicCommissionView`: valida o token e busca pelo SHA-256 -> 200 com a linha ou 404 genérico |
| `GET /api/admin/users`, `/profiles` | auth -> guard (adminOnly + auditoria) -> procedures `ACESSO_sp_ListarUsuarios` e `ACESSO_sp_ListarPerfis` |
| `GET /api/admin/people`, `/cigam-users` | auth -> guard -> cota por ator -> `ACESSO_sp_BuscarPessoas` ou `GEUSUARI` (CIGAM) |
| `POST /api/admin/users` | checkOrigin -> auth -> guard -> valida o corpo -> confere o login no `GEUSUARI` -> `ACESSO_sp_CadastrarUsuario` -> `checkRole.forget` |
| `PATCH /api/admin/users/:login` | checkOrigin -> auth -> guard -> valida o corpo -> `ACESSO_sp_AlterarUsuario` -> `checkRole.forget` |

No CIGAM, a única escrita é o `INSERT` do acompanhamento em `dbo.GEACOMP`, feito pelo worker, fora das requisições, e só com `ERP_FOLLOWUP_ENABLED=true`. Pedidos, itens e usuários continuam somente leitura. Todas as consultas são parametrizadas. A única interpolação no SQL são constantes internas: a lista de controles elegíveis, a de clientes excluídos (como o `101`) e a de prefixos excluídos (`CT`), em `server/domain/eligibility.ts`. A interpolação do `TOP (n)` usa as constantes `ORDER_SEARCH_LIMIT` e `ORDER_PERIOD_LIMIT`.

### 7.1 Sequência da confirmação de autorização

```mermaid
sequenceDiagram
  autonumber
  participant U as Navegador
  participant H as API http
  participant A as authorizeItems
  participant C as API login Cigam
  participant R as REPTEC
  participant G as CIGAM

  U->>H: POST /api/authorizations (cookie, Origin, corpo)
  H->>H: checkOrigin, auth, authorizer, rate limit
  H->>A: authorizeItems(user, body)
  A->>A: valida entries, senha e confirmReplacement
  A->>C: authenticate(loginUsuario, senha)
  C-->>A: usuário ou null
  A->>R: ACESSO_vw_SACP (relê o papel, sem cache)
  A->>G: findEligibleItems (leitura confirmada)
  A->>R: BEGIN TRAN SERIALIZABLE
  A->>R: SELECT ... WITH (UPDLOCK, HOLDLOCK)
  alt existe vigente e confirmReplacement = false
    A->>R: ROLLBACK
    A-->>H: AppError CONFLICT (replacements)
    H-->>U: 409 REPLACEMENT_REQUIRED
  else
    A->>R: INSERT ou UPDATE por item
    opt ERP_FOLLOWUP_ENABLED=true
      A->>R: INSERT authorization_events e erp_followups (com o link)
    end
    A->>R: COMMIT
    H-->>U: 201 created e replaced
  end
```

Regras de negócio aplicadas: [regras-negocio.md](../02-requisitos/regras-negocio.md) (RN-008 a RN-012, RN-015, RN-016).

O envio ao Cigam acontece depois do `COMMIT`, pelo worker. Os fluxos do acompanhamento e da consulta do link público estão em [processos.md](../03-processos-design/processos.md) e em [acompanhamento-cigam.md](acompanhamento-cigam.md).

## 8. Tratamento de erros

Toda resposta de erro tem o formato `{ "error": "<mensagem em português>", "code": "<CODIGO_ESTAVEL>" }`. Alguns casos acrescentam propriedades:

- o 409 de substituição inclui `replacements`;
- o 409 de homônimo inclui `candidates`;
- o 401 de sessão revogada ou alterada inclui `reason`.

O `code` é estável e serve para o frontend distinguir os casos (`src/lib/api.ts`, `failure`).

Os erros de aplicação são `AppError` (`server/application/errors.ts`), com:

- `code` interno (tipo);
- `message` (texto público);
- `details` (propriedades extras mescladas ao corpo);
- `publicCode` opcional.

`server/http/errorHandler.ts` mapeia o tipo para o status HTTP (`STATUS_BY_CODE`) e, sem `publicCode`, usa o código padrão (`DEFAULT_PUBLIC_CODE`).

| `AppError.code` | HTTP | `code` padrão |
|---|---|---|
| `VALIDATION` | 400 | `VALIDATION_ERROR` |
| `UNAUTHENTICATED` | 401 | `UNAUTHENTICATED` |
| `FORBIDDEN` | 403 | `FORBIDDEN` |
| `NOT_FOUND` | 404 | `NOT_FOUND` |
| `CONFLICT` | 409 | `REPLACEMENT_REQUIRED` |
| `UPSTREAM` | 502 | `UPSTREAM_ERROR` |
| `UNAVAILABLE` | 503 | `SERVICE_UNAVAILABLE` |

Códigos públicos emitidos pela API (lista completa por endpoint em [api.md](api.md#5-catálogo-de-códigos-de-erro)):

| Status | `code` | Origem |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Validações de caso de uso; JSON malformado (body parser) |
| 400 | `CIGAM_USER_NOT_FOUND`, `INVALID_PROFILE`, `INVALID_PERSON` | Gestão de usuários |
| 401 | `SESSION_REQUIRED` (com `reason` `ACCESS_REVOKED` ou `ACCESS_CHANGED`, quando aplicável) | Middleware `createAuth` |
| 401 | `INVALID_CREDENTIALS` | Login |
| 401 | `INVALID_CONFIRMATION_PASSWORD`, `IDENTITY_MISMATCH` | `POST /api/authorizations` |
| 401 | `UNAUTHENTICATED` | Resposta do Cigam sem login ou identificação válidos |
| 403 | `ORIGIN_NOT_ALLOWED` | `createCheckOrigin`, `sameSiteOnly` |
| 403 | `ACCESS_DENIED` | Login sem cadastro liberado; releitura do cadastro na confirmação |
| 403 | `FORBIDDEN`, `LEVEL_NOT_ALLOWED`, `SELF_CHANGE_NOT_ALLOWED` | Papel insuficiente; regras das procedures |
| 404 | `USER_NOT_FOUND` | `PATCH /api/admin/users/:login` |
| 409 | `REPLACEMENT_REQUIRED` | Autorização vigente sem confirmação |
| 409 | `LOGIN_EXISTS`, `PERSON_ALREADY_IN_PROJECT`, `NO_CHANGE`, `LAST_ADMIN`, `ALREADY_REGISTERED`, `PERSON_CONFIRMATION_REQUIRED` | Gestão de usuários |
| 413 | `PAYLOAD_TOO_LARGE` | Corpo JSON acima de 64 KB |
| 429 | `RATE_LIMITED` (com `Retry-After`) | Limitadores |
| 502 | `UPSTREAM_ERROR` | Falha de rede, de tempo ou de formato na API do Cigam |
| 503 | `SERVICE_UNAVAILABLE` | Login Cigam não configurado; cadastro de acesso, relatório ou GEUSUARI indisponíveis |
| 500 | `INTERNAL_ERROR` | Qualquer erro que não seja `AppError` |

Registro em log (Confirmado, `errorHandler.ts`):

- para `AppError` com status 500 ou maior, o log `request.failed` registra só o tipo e o código da causa (`name:code`), nunca a mensagem do driver, que pode conter host e porta;
- para erros que não são `AppError`, o log registra `error.message` (ver o risco na [seção 14](#14-limitações-pontos-críticos-e-dívidas-técnicas)).

## 9. Segurança operacional (resumo)

O dono do assunto é [seguranca.md](../05-seguranca/seguranca.md). Este resumo preserva o conteúdo da versão anterior, conferido contra o código.

- **Cabeçalhos** (`securityHeaders`): `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` e, em `/api`, `Cache-Control: no-store`. `x-powered-by` fica desligado, e toda resposta leva `X-Request-Id`.
- **Sessão:**
  - cookie `sacp_session` com `HttpOnly`, `SameSite=Lax` e `Path=/`, assinado com HMAC-SHA256 e comparado com `timingSafeEqual`;
  - o payload (`user`, `jti`, `iat`, `exp`) tem o formato validado;
  - o logout revoga o `jti` até o `exp`;
  - com `APP_ORIGIN` `https:`, o cookie é sempre `Secure`;
  - o TTL padrão é de 28.800 s (`SESSION_TTL_SECONDS`).
- **Revalidação do acesso:** a cada requisição autenticada, o papel é relido do cadastro, com cache de 60 s. Se o acesso foi revogado, a sessão é encerrada (401 `ACCESS_REVOKED`). Uma mudança no acesso posterior à emissão da sessão, com tolerância de 30 s, também encerra a sessão (401 `ACCESS_CHANGED`). Evidência: `server/http/middlewares.ts` (`createAuth`, `CLOCK_SKEW_MS`).
- **CSRF (Cross-Site Request Forgery):**
  - POST e PATCH exigem `Origin` igual a `APP_ORIGIN` (ou, sem ela, igual a `protocolo://host` da requisição);
  - os GET do relatório recusam `Sec-Fetch-Site: cross-site`.
- **Rate limit:** janela de 15 min, em memória, com teto de 10.000 chaves por limitador, IPv6 agrupado por /64 e limpeza a cada 60 s. Os valores estão em [api.md](api.md#4-rate-limit).
- **`TRUST_PROXY`:** atrás de proxy reverso, `TRUST_PROXY=1` (número de saltos) é **obrigatório**. Sem ele, todos os clientes compartilham o IP do proxy, e o limite por IP pune todos. O proxy deve **sobrescrever** (não anexar) o `X-Forwarded-For`. Em produção, `true` é recusado. Valores aceitos: número de saltos, `loopback`, `linklocal`, `uniquelocal` ou lista de IPs ou sub-redes.
- **Logs:** uma linha JSON por evento. Exemplos: `login.success`, `login.failure`, `login.access_denied`, `authorization.saved`, `report.exported`, `admin.user_created`, `admin.denied`, `request.failed`, `erp_followup.*` (envio ao Cigam) e `public_link.*` (link público). O token do link público nunca vai para o log. Os logs nunca registram senha, cookie, corpo ou connection string. Em falhas de login, o usuário digitado aparece só como hash curto (`userHash`).
- **Cliente Cigam:** `redirect: 'error'`, exige `application/json` e aceita corpo de até 64 KB.
- **Produção (`NODE_ENV=production`):** o boot falha se `SESSION_SECRET` for fraco. Fraco significa ter menos de 32 caracteres, conter `replace`, `change` ou `example`, ou ter menos de 16 caracteres distintos. O boot também falha:
  - se faltar `APP_ORIGIN`/`PUBLIC_BASE_URL`, ou se ela não for `https`;
  - se `CIGAM_LOGIN_URL` faltar ou não for `https`;
  - se `TRUST_PROXY=true`;
  - com `ERP_FOLLOWUP_ENABLED=true`, se faltar `TRUST_PROXY` ou se `PUBLIC_LINK_BASE_URL` faltar ou não for `https`.

  Booleanos inválidos falham em qualquer ambiente. `encrypt=false` ou `trustServerCertificate=true` geram aviso. `APP_ORIGIN` é normalizada com `new URL().origin`. Variáveis: [configuracao.md](../07-infraestrutura-implantacao/configuracao.md).

## 10. Frontend

| Aspecto | Implementação | Evidência |
|---|---|---|
| Entrada | `createRoot` + `StrictMode` + `App` | `src/main.tsx` |
| Entrada pública | Segunda entrada do Vite (`comissao`), sem sessão: lê o token do fragmento (`#`) e chama `POST /api/public/commission-view` | `comissao/index.html`, `src/public/main.tsx`, `src/screens/PublicCommissionScreen.tsx`, `vite.config.ts` |
| Navegação | Sem biblioteca de rotas. O estado local (`view`: `orders`, `report` ou `users`, mais `selectedOrder`) escolhe a tela. São abas no desktop (`md:`) e barra inferior fixa no celular. O perfil Consulta vê só o relatório. | `src/App.tsx` |
| Estado de autenticação | `AuthProvider` (Context API) com `user`, `loading`, `sessionNotice`, `signIn` e `signOut`. No carregamento, chama `GET /api/auth/me`. | `src/context/AuthContext.tsx`, `src/context/authState.ts`, `src/context/useAuth.ts` |
| Expiração de sessão | `setUnauthorizedHandler`: um 401 com `code: SESSION_REQUIRED` limpa o usuário e mostra o aviso. Com `reason` `ACCESS_REVOKED` ou `ACCESS_CHANGED`, mostra a mensagem do servidor. | `src/lib/api.ts`, `src/context/AuthContext.tsx` |
| Cliente HTTP | `fetch` nativo, prefixo `/api`, `credentials: 'same-origin'`, `ApiError(message, status, payload)`, mensagens de fallback para 400, 429 e 503, `requestFile` para o XLSX. Objetos `api`, `reportApi` e `adminApi`. | `src/lib/api.ts` |
| Estado de telas | `useState`/`useEffect` locais. Sem store global nem cache de dados. | `src/screens/*.tsx` |
| Componentes de UI | `Alert`, `Badge`, `Button`, `Card`, `EmptyState`, `Field`, `LoadingState`, `Spinner`, `Pagination`, `cx` | `src/components/ui/index.ts` |
| Componentes de domínio | `ItemCard`, `AuthorizationSummary`, `ConfirmAuthorizationModal`, `Modal`, `UserFormModal`, `UserEditModal`, `CigamUserPicker`, `ProfileSelect`, `NoteField` | `src/components/` |
| Regras de apresentação | Papéis, formatação, percentual, paginação, relatório, usuários | `src/lib/*.ts` (com testes `*.test.ts`) |
| Tema | Escuro, com tokens de cor (`page`, `surface`, `line`, `ink`, `accent`, `ok`, `bad`, `info`, `warn`) | `tailwind.config.js`, `index.html` (`theme-color`) |
| Alias | `@` -> `src/` | `vite.config.ts` |

As permissões no frontend (`src/lib/roles.ts`) só escondem elementos de interface. A autorização efetiva é a do backend.

Telas e fluxos: [interfaces.md](../03-processos-design/interfaces.md).

## 11. Tecnologias e versões

As versões abaixo são as **declaradas** em `package.json`, que aceitam faixas (`^`). A versão efetivamente instalada é a registrada em `package-lock.json`.

| Categoria | Tecnologia | Versão declarada | Uso |
|---|---|---|---|
| Runtime | Node.js | Não declarada (sem `engines` nem `.nvmrc`) | API e ferramentas |
| Linguagem | TypeScript | `^5.5.3` | Frontend e API |
| Frontend | React / React DOM | `^18.3.1` | SPA |
| Frontend | Vite | `^7.3.7` | Dev server, proxy e build |
| Frontend | `@vitejs/plugin-react` | `^5.1.1` | Plugin React do Vite |
| Frontend | Tailwind CSS | `^3.4.1` | Estilos |
| Frontend | PostCSS / Autoprefixer | `^8.4.35` / `^10.4.18` | Pipeline de CSS |
| Frontend | lucide-react | `^0.446.0` | Ícones |
| API | Express | `^5.3.0` | HTTP |
| API | mssql | `^12.8.4` | SQL Server (CIGAM e REPTEC) |
| API | dotenv | `^18.0.10` | Carrega o `.env` (`server/index.ts`) |
| API (dev) | tsx | `^4.23.15` | `dev:api` (watch) |
| Testes | Vitest | `^5.1.2` | Testes unitários e HTTP |
| Testes | supertest | `^7.3.2` | Testes HTTP sobre `createApp` |
| Qualidade | ESLint, `@eslint/js`, `typescript-eslint` | `^9.9.1`, `^9.9.1`, `^8.3.0` | Lint |
| Qualidade | `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh` | `^5.1.0-rc.0`, `^0.4.11` | Lint React |
| Tipos | `@types/express`, `@types/mssql`, `@types/node`, `@types/react`, `@types/react-dom`, `@types/supertest` | ver `package.json` | Tipagem |
| Banco | Microsoft SQL Server | Não declarada no repositório | CIGAM e REPTEC |

Compilação da API: `tsconfig.server.build.json`, com `module` e `moduleResolution` `NodeNext` e saída em `dist-server/`. Os imports relativos usam a extensão `.js` (ESM no Node).

## 12. Estrutura de diretórios

```
.
├── comissao/index.html        HTML da página pública do link (segunda entrada do Vite)
├── docs/                      documentação (este diretório e os demais)
├── index.html                 HTML da SPA (lang pt-BR, theme-color)
├── public/                    imagens estáticas servidas pelo Vite
├── scripts/dev.mjs            sobe API e Vite juntos; --lan ativa o modo de rede local
├── server/                    API (ver seção 5)
│   ├── application/           casos de uso, portas, AppError
│   ├── config/                env.ts
│   ├── domain/                regras puras e tipos
│   ├── http/                  rotas, middlewares, rate limit, erros
│   ├── infra/                 adaptadores (SQL, Cigam, sessão, logger, XLSX, retry)
│   ├── test/fakes.ts          fakes em memória das portas
│   ├── app.ts                 createApp(deps)
│   └── index.ts               composição real e listen
├── sql/
│   ├── migrations/            001..004 (+ scripts verificar/reverter)
│   └── acesso/novo_projeto.sql  inclusão de um projeto no cadastro central
├── src/                       SPA React
│   ├── components/            componentes de domínio
│   │   └── ui/                componentes visuais base
│   ├── context/               AuthProvider, AuthContext, useAuth
│   ├── lib/                   cliente da API, tipos e regras de apresentação (+ testes)
│   ├── public/main.tsx        entrada da página pública
│   ├── screens/               Login, OrderSearch, OrderDetail, Report, Users, PublicCommission
│   ├── App.tsx                shell e navegação
│   └── main.tsx               entrada
├── package.json / package-lock.json
├── tsconfig*.json             app, node, server e server.build
├── vite.config.ts             proxy /api, modo LAN, alias @
├── vitest.config.ts           testes em server/ e src/
├── tailwind.config.js         tokens do tema
└── eslint.config.js
```

`dist/` (build do frontend) e `dist-server/` (build da API) são artefatos ignorados pelo Git (`.gitignore`). Detalhes do banco: [banco-dados.md](banco-dados.md).

## 13. Divergências corrigidas em relação à versão anterior

| Afirmação na versão anterior (`docs/ARQUITETURA.md`) | Comportamento atual | Evidência |
|---|---|---|
| "O papel fica congelado no cookie até o `exp`… Leituras seguem liberadas até o fim da sessão mesmo se o acesso for revogado." | O papel é revalidado em toda requisição autenticada, com cache de 60 s. Acesso revogado ou alterado encerra a sessão (401 `SESSION_REQUIRED`). | `server/http/middlewares.ts` (`createAuth`), `server/application/access.ts` (`createRoleChecker`), `server/http/app.test.ts` |
| A lista de camadas e endpoints não incluía relatório nem gestão de usuários | Incluídos | `server/http/routes.ts`, `server/http/adminRoutes.ts` |
| Tabela de erros sem `ACCESS_DENIED`, `PAYLOAD_TOO_LARGE`, `UNAUTHENTICATED`, `NOT_FOUND` e os códigos de administração | Tabela completada (seção 8) | `server/http/errorHandler.ts`, `server/infra/accessAdminRepository.ts` |

## 14. Limitações, pontos críticos e dívidas técnicas

| ID | Item | Tipo | Evidência | Estado |
|---|---|---|---|---|
| DT-01 | Revogação de sessão (logout), rate limit e cache de papel ficam em memória, **por instância**. Não sobrevivem a reinício nem são compartilhados entre réplicas. Com várias réplicas, uma mudança feita direto no banco ou em outra instância vale em até 60 s. | Limitação | `server/infra/session.ts`, `server/http/rateLimit.ts`, `server/application/access.ts` | Confirmado |
| DT-02 | `package.json` com `"name": "vite-react-typescript-starter"` e `"version": "0.0.0"`: nome e versão do template inicial, sem versionamento do produto | Dívida | `package.json` | Confirmado |
| DT-03 | Ausência de CI/CD: não há workflow em `.github/workflows`. `.github/modernize/` é ferramenta local, não pipeline. Também não há Dockerfile nem remoto Git configurado. | Dívida | Estrutura do repositório | Confirmado |
| DT-04 | Versão do Node.js não declarada (sem `engines` nem `.nvmrc`) | Dívida | `package.json` | Confirmado |
| DT-05 | `GET /api/health` é público e revela o estado de cada banco. Deve ser restringido no proxy. | Ponto crítico | `server/http/routes.ts` | Confirmado |
| DT-06 | Erros de banco fora de `AppError` viram 500 `INTERNAL_ERROR`, não 503. Isso vale para `CigamRepository` (pedidos, itens, revalidação), `ReptecRepository.listAuthorizations` e a transação de gravação. O log `request.failed` desses casos registra `error.message`, que pode conter detalhes do driver. | Dívida / risco | `server/infra/cigamRepository.ts`, `server/infra/reptecRepository.ts`, `server/http/errorHandler.ts` | Confirmado (comportamento); conteúdo da mensagem: Inferido |
| DT-07 | Rotas inexistentes sob `/api` não têm handler 404 JSON e caem na resposta padrão do Express | Dívida | `server/app.ts` (sem handler 404) | Inferido |
| DT-08 | `http/routes.ts` importa `infra/xlsx.ts` diretamente, sem porta (exceção à regra de dependência) | Dívida | `server/http/routes.ts` | Confirmado |
| DT-09 | O relatório filtra por `sacp.authorizations.created_at`, mas não há índice nessa coluna. O índice existente é `(representative_code, order_date)`. | Ponto crítico (desempenho) | `server/infra/reptecRepository.ts` (`COMMISSION_REPORT_SQL`), `sql/migrations/001_create_sacp_schema.sql` | Pendente de validação |
| DT-10 | Sem controle automático de versão de schema. As migrations são aplicadas manualmente pelo DBA ou responsável. A versão atual exige a 003 aplicada antes do deploy; a 004 é necessária só para ligar `ERP_FOLLOWUP_ENABLED`. | Ponto crítico | `README.md`, `sql/migrations/` | Pendente de validação |
| DT-11 | Fuso do relatório fixo em `-03:00` (Brasília sem horário de verão desde 2019). Uma mudança legal de fuso exige alteração de código. | Limitação | `server/application/commissionReport.ts` (`REPORT_UTC_OFFSET`) | Confirmado |
| DT-12 | A semana corrente é calculada com `GETDATE()` do servidor CIGAM, e o relatório usa o relógio da aplicação. As sessões são comparadas com `AcessoAlteradoEm` do REPTEC, com tolerância de 30 s. Os relógios precisam de sincronização (NTP). | Ponto crítico | `server/infra/cigamRepository.ts`, `server/http/middlewares.ts`, `README.md` | Confirmado |
| DT-13 | A listagem de pedidos e itens usa `NOLOCK` e pode exibir dados não confirmados. Esse custo foi aceito e está documentado no código. A confirmação lê sem `NOLOCK`. | Limitação | `server/infra/cigamRepository.ts` | Confirmado |
| DT-14 | O XLSX é gerado por código próprio. Foi validado com openpyxl, mas **não** foi aberto no Microsoft Excel. | Ponto crítico | `server/infra/xlsx.ts` | Pendente de validação |
| DT-15 | O payload do cookie de sessão é assinado, mas não cifrado: base64url de `id`, `name`, `loginUsuario`, `tipoAcesso` e `role`. O conteúdo não é secreto, mas fica legível para quem tem o cookie. | Limitação | `server/infra/session.ts` | Confirmado |
| DT-16 | Sem rotas no frontend (sem URL por tela): não há link direto para um pedido, e o botão "voltar" do navegador não navega entre telas | Limitação | `src/App.tsx` | Inferido |
| DT-17 | Testes de frontend cobrem só `src/lib/*.ts`. Não há testes de componentes ou telas nem testes ponta a ponta. | Dívida | `vitest.config.ts`, `src/lib/*.test.ts` | Confirmado |
| DT-18 | `api.logout` no frontend tipa a resposta como `{ success: boolean }`, mas a API responde 204 sem corpo. É inofensivo, porque o cliente faz `catch` do `json()`. | Dívida (baixa) | `src/lib/api.ts`, `server/http/routes.ts` | Confirmado |
| DT-19 | Um `dist-server/` local desatualizado existe na cópia de trabalho: não contém `adminRoutes.js` nem os arquivos novos. É ignorado pelo Git, mas pode confundir quem rodar `start:api` sem `build:api`. | Risco operacional | Listagem de `dist-server/` | Confirmado |
| DT-20 | Usuário de banco com menor privilégio. O README recomenda só `SELECT` em `ACESSO_vw_SACP`, `EXECUTE` em `ACESSO_sp_*` e acesso a `sacp.authorizations`; a adoção nos ambientes não foi verificada. | Ponto crítico | `README.md` | Pendente de validação |
| DT-21 | Uma resposta HTTP de erro do Cigam com JSON (por exemplo, 500 com `success: false`) é tratada como credencial inválida (401), não como falha do serviço | Ponto crítico | `server/infra/cigamAuthClient.ts` (`if (!response.ok \|\| !result.success …) return null`) | Confirmado (código); impacto: Inferido |
| DT-22 | Não use `vite preview` em produção. O proxy deve servir o `dist/` com CSP, HSTS e `frame-ancestors 'none'`. A API só envia os cabeçalhos próprios de JSON. | Restrição | `README.md` | Confirmado |
| DT-23 | A gravação do acompanhamento em `dbo.GEACOMP` não foi testada contra o banco real nem com a trigger `GDI_GEACOMP_BIDM_FA_ACOMPANHAMENTO_CRM`. Os valores de `Campo26` e `Campo39` dependem do suporte do ERP. | Ponto crítico | `server/infra/cigamFollowupWriter.ts`, [acompanhamento-cigam.md](acompanhamento-cigam.md) (seção 9) | Pendente de validação |
| DT-24 | O usuário de banco do SACP no Cigam tem `CONTROL` em `dbo.GEACOMP` (conferido com `fn_my_permissions` em 2026-12-15), mais que o `INSERT` necessário | Ponto crítico (segurança) | [seguranca.md](../05-seguranca/seguranca.md) | Pendente de validação com o DBA |
| DT-25 | O worker do acompanhamento roda dentro do processo da API: com a API parada, a fila não anda (os itens continuam `pending` e são enviados depois) | Limitação | `server/index.ts` | Confirmado |

## 15. Build, execução e testes (resumo)

O dono do assunto é [implantacao.md](../07-infraestrutura-implantacao/implantacao.md) e, para testes, [estrategia-testes.md](../06-qualidade-testes/estrategia-testes.md).

```sh
npm run build:api     # tsc -p tsconfig.server.build.json -> dist-server/ (sem testes)
npm run start:api     # node dist-server/index.js (sem tsx)
npm run dev           # API (tsx watch) + Vite, saída prefixada [api]/[web]
npm run check         # typecheck (app e API), lint, testes e build
```

Os testes usam fakes em memória (`server/test/fakes.ts`) para as portas. Os casos de uso são testados diretamente. A camada HTTP é testada com `supertest` sobre `createApp(deps)`. Rate limit e sessão aceitam relógio injetável (`now`). Este documento não registra execução de testes.

## 16. Documentos relacionados

- [ADRs](adr/README.md)
- [API](api.md) e [OpenAPI](openapi.yaml)
- [Integrações](integracoes.md)
- [Acompanhamento no Cigam e link público](acompanhamento-cigam.md)
- [Banco de dados](banco-dados.md)
- [Segurança](../05-seguranca/seguranca.md)
- [Configuração](../07-infraestrutura-implantacao/configuracao.md)
- [Regras de negócio](../02-requisitos/regras-negocio.md)
- [ERS v1.0](../02-requisitos/ers-v1.md)
- [Cadastro central de permissões](../CADASTRO_DE_PERMISSOES.md)
