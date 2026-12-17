# Segurança da aplicação

| Informação | Valor |
|---|---|
| Documento | Segurança da aplicação |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.1 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-15 |
| Responsável | Pendente de validação |
| Classificação | Interno |

## Sumário

1. [Objetivo e escopo](#1-objetivo-e-escopo)
2. [Legenda de classificação](#2-legenda-de-classificação)
3. [Visão geral dos controles](#3-visão-geral-dos-controles)
4. [Autenticação](#4-autenticação)
5. [Sessão](#5-sessão)
6. [Autorização](#6-autorização)
7. [CSRF e origem das requisições](#7-csrf-e-origem-das-requisições)
8. [Validação de entradas](#8-validação-de-entradas)
9. [SQL injection](#9-sql-injection)
10. [XSS e injeção em planilhas](#10-xss-e-injeção-em-planilhas)
11. [CORS](#11-cors)
12. [Rate limiting](#12-rate-limiting)
13. [Headers de segurança](#13-headers-de-segurança)
14. [Segredos e configuração](#14-segredos-e-configuração)
15. [Logs e auditoria](#15-logs-e-auditoria)
16. [Menor privilégio no banco de dados](#16-menor-privilégio-no-banco-de-dados)
17. [Proteção de dados pessoais (LGPD)](#17-proteção-de-dados-pessoais-lgpd)
18. [Link público da comissão e acompanhamento no Cigam](#18-link-público-da-comissão-e-acompanhamento-no-cigam)
19. [Ambiente de desenvolvimento na rede local](#19-ambiente-de-desenvolvimento-na-rede-local)
20. [Recomendações](#20-recomendações)
21. [Documentos relacionados](#21-documentos-relacionados)

## 1. Objetivo e escopo

Descrever os controles de segurança existentes no SACP, com a evidência no código, e classificar o grau de implementação de cada um. O documento cobre a API Express (`server/`), o frontend React (`src/`) e os scripts SQL (`sql/`).

Siglas usadas:

- **API**: Application Programming Interface.
- **HMAC**: Hash-based Message Authentication Code.
- **CSRF**: Cross-Site Request Forgery.
- **XSS**: Cross-Site Scripting.
- **CORS**: Cross-Origin Resource Sharing.
- **CSP**: Content Security Policy.
- **HSTS**: HTTP Strict Transport Security.
- **TTL**: Time To Live (tempo de validade).
- **LGPD**: Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018).
- **OWASP ASVS**: Open Web Application Security Project, Application Security Verification Standard.

Fora do escopo:

- Infraestrutura de produção (proxy reverso, TLS, firewall e servidores): não há artefatos de infraestrutura no repositório. Ver [implantação](../07-infraestrutura-implantacao/implantacao.md).
- Segurança interna do Cigam (ERP) e da sua API de login.

Os achados detalhados, com evidência de linha e cenários, ficam em relatório restrito, fora do controle de versão (pasta `docs/05-seguranca/restrito/`, ignorada pelo `.gitignore`). Este documento não reproduz detalhes exploráveis.

Este documento **não** declara conformidade com a LGPD, com o OWASP ASVS nem com qualquer norma. As referências servem apenas para organizar a análise.

## 2. Legenda de classificação

| Classificação | Significado |
|---|---|
| Implementado | Controle presente no código, com evidência, e coberto por teste automatizado ou por leitura direta do código |
| Parcialmente implementado | Controle presente, mas com limitação conhecida ou dependente de configuração externa |
| Não identificado | Controle não encontrado no repositório; pode existir na infraestrutura (Pendente de validação) |

## 3. Visão geral dos controles

| Área | Controle | Classificação | Evidência |
|---|---|---|---|
| Autenticação | Login delegado à API de login do Cigam | Implementado | `server/application/login.ts`, `server/infra/cigamAuthClient.ts` |
| Autenticação | Reautenticação da senha Cigam antes de gravar autorização | Implementado | `server/application/authorizeItems.ts` (`authorizeItems`) |
| Autenticação | Senha nunca armazenada | Implementado | `server/application/login.ts`, `server/application/authorizeItems.ts` (senha só repassada ao Cigam) |
| Sessão | Cookie assinado com HMAC-SHA256 e comparação em tempo constante | Implementado | `server/infra/session.ts` (`createSessionManager`) |
| Sessão | Flags `HttpOnly` e `SameSite=Lax` | Implementado | `server/infra/session.ts` |
| Sessão | Flag `Secure` | Parcialmente implementado | `server/infra/session.ts`, `server/config/env.ts` (depende de `APP_ORIGIN` https ou `COOKIE_SECURE`) |
| Sessão | Expiração absoluta (TTL) | Implementado | `server/config/env.ts` (`SESSION_TTL_SECONDS`, padrão 28.800 s) |
| Sessão | Expiração por inatividade | Não identificado | — |
| Sessão | Revogação no logout | Parcialmente implementado | `server/infra/session.ts` (lista em memória, por instância) |
| Autorização | Perfis vindos do cadastro central, falha fechada | Implementado | `server/application/access.ts`, `server/domain/roles.ts` |
| Autorização | Revalidação do acesso a cada requisição autenticada | Implementado | `server/http/middlewares.ts` (`createAuth`), cache de 60 s em `createRoleChecker` |
| Autorização | Releitura do acesso, sem cache, na confirmação da autorização | Implementado | `server/application/authorizeItems.ts` |
| Autorização | Regras de administração aplicadas no banco | Implementado | `sql/migrations/003_acesso_gestao_usuarios.sql` (procedures `ACESSO_sp_*`) |
| CSRF | Verificação de `Origin` nas rotas de escrita | Implementado | `server/http/middlewares.ts` (`createCheckOrigin`) |
| CSRF | Recusa de `Sec-Fetch-Site: cross-site` no relatório | Implementado | `server/http/middlewares.ts` (`sameSiteOnly`) |
| Entradas | Validação de formato, tamanho e tipo | Implementado | `server/domain/validation.ts`, `server/domain/percent.ts`, `server/application/period.ts`, `server/application/adminUsers.ts` |
| Entradas | Limite de corpo JSON (64 KB) | Implementado | `server/app.ts` (`express.json({ limit: '64kb' })`) |
| SQL | Consultas parametrizadas | Implementado | `server/infra/*Repository.ts`, `server/infra/cigamUserDirectory.ts` |
| SQL | Escape de curingas em `LIKE` | Implementado | `server/domain/validation.ts` (`escapeLike`) |
| XSS | Renderização pelo React, sem HTML bruto | Implementado | `src/` (nenhum uso de `dangerouslySetInnerHTML` ou `innerHTML` encontrado) |
| XSS | Planilha XLSX com texto em `inlineStr`, sem fórmulas | Implementado | `server/infra/xlsx.ts` |
| CORS | Sem liberação de origens cruzadas | Implementado | `server/app.ts` (nenhum middleware CORS) |
| Rate limiting | Limitadores por IP, usuário e ator | Parcialmente implementado | `server/app.ts`, `server/http/rateLimit.ts` (em memória, por instância; pesquisa de pedidos sem limitador) |
| Headers | Headers de segurança na API | Implementado | `server/http/middlewares.ts` (`securityHeaders`) |
| Headers | Headers de segurança do frontend (CSP, HSTS) | Não identificado | Dependem do proxy reverso (Pendente de validação) |
| Segredos | Validação de configuração em produção | Parcialmente implementado | `server/config/env.ts` (`loadConfig`; depende de `NODE_ENV=production`) |
| Logs | Log estruturado sem senha, cookie ou corpo | Implementado | `server/infra/logger.ts`, `server/http/routes.ts` |
| Auditoria | Histórico de mudanças de acesso | Implementado | `dbo.ACESSO_Historico` (`sql/migrations/002*`, `003*`) |
| Auditoria | Histórico de autorizações de comissão | Parcialmente implementado | Com `ERP_FOLLOWUP_ENABLED=true`, `sacp.authorization_events` guarda cada confirmação (imutável, com o percentual anterior); com a chave desligada (padrão), `sacp.authorizations` guarda só o estado vigente e a trilha fica apenas em log. `server/application/authorizeItems.ts`, `sql/migrations/004_acompanhamento_cigam.sql` |
| Link público | Rota sem login com token de 256 bits, hash no banco, revogação, 404 genérico e limites por IP | Parcialmente implementado | `server/application/linkToken.ts`, `server/application/publicCommissionView.ts`, `server/http/routes.ts`. Depende de proxy, `TRUST_PROXY` e HTTPS (seção 18) |
| Banco | Usuário de banco com menor privilégio | Pendente de validação | `README.md` (seção "Banco REPTEC e migrations"), `sql/migrations/002_acesso_usuario_sistema.sql`. No Cigam, o usuário tem `CONTROL` em `dbo.GEACOMP` (seção 16) |
| Banco | Conexão criptografada | Parcialmente implementado | `server/config/env.ts` (`encrypt=true` por padrão; só aviso se desligado em produção) |
| LGPD | Mapeamento de dados pessoais | Parcialmente implementado | Seção 17 (inventário inicial; base legal Pendente de validação) |

## 4. Autenticação

**Classificação:** Implementado.

- O SACP não mantém senhas. O login envia `NomeUsuario` e `Senha` à API de login do Cigam (`CIGAM_LOGIN_URL`) e, se aceito, emite sessão própria. Evidência: `server/application/login.ts` (`login`), `server/infra/cigamAuthClient.ts` (`createCigamAuthClient`).
- Valores com `@` são recusados antes de chamar o Cigam: o login aceita só o nome de usuário Cigam. Evidência: `server/domain/validation.ts` (`looksLikeEmail`).
- A identidade usada no cadastro de acesso é o `LoginUsuario` devolvido pelo Cigam, validado por expressão regular, e não o texto digitado. Evidência: `server/application/login.ts`, `server/domain/validation.ts` (`isValidCigamLogin`).
- Cliente HTTP do Cigam:
  - `redirect: 'error'`, para não reenviar credenciais a outro destino;
  - timeout configurável (`CIGAM_TIMEOUT_MS`, padrão 10.000 ms);
  - exige `Content-Type` JSON e limita o corpo da resposta a 64 KB;
  - mensagens de erro genéricas, sem detalhes do serviço externo.
  - Evidência: `server/infra/cigamAuthClient.ts`.
- Em produção, `CIGAM_LOGIN_URL` precisa usar `https`. Evidência: `server/config/env.ts` (`loadConfig`).
- **Reautenticação:** ao confirmar uma autorização, a senha Cigam é pedida de novo e conferida no Cigam; o código do usuário devolvido precisa ser igual ao da sessão (`IDENTITY_MISMATCH` caso contrário). Evidência: `server/application/authorizeItems.ts`.
- Não há segundo fator de autenticação no SACP (Não identificado). A política de senha e de bloqueio de conta é a do Cigam (Pendente de validação).

## 5. Sessão

**Classificação:** Implementado, com limitações (revogação e `Secure` parcialmente implementados).

| Aspecto | Comportamento | Evidência |
|---|---|---|
| Formato | Cookie `sacp_session` com payload JSON em base64url mais assinatura HMAC-SHA256 | `server/infra/session.ts` |
| Verificação | `timingSafeEqual` na assinatura; validação do formato do payload (`parseSession`) | `server/infra/session.ts` |
| Identificador | `jti` aleatório de 16 bytes por login | `server/infra/session.ts` (`issue`) |
| Flags | `Path=/; HttpOnly; SameSite=Lax`; `Secure` quando configurado | `server/infra/session.ts` |
| `Secure` | Ativo se `COOKIE_SECURE`/`SESSION_COOKIE_SECURE` verdadeiro **ou** se `APP_ORIGIN` usar `https` | `server/config/env.ts` |
| TTL | Expiração absoluta; `SESSION_TTL_SECONDS`, padrão 28.800 s (8 h) | `server/config/env.ts` |
| Inatividade | Sem expiração por inatividade | Não identificado |
| Logout | Revoga o `jti` até o `exp` e limpa o cookie | `server/http/routes.ts` (`/auth/logout`), `server/infra/session.ts` (`revoke`) |
| Revogação | Lista em memória, por instância: não sobrevive a reinício nem é compartilhada entre réplicas | `server/infra/session.ts` (comentário de `createSessionManager`) |
| Mudança de acesso | Sessão emitida antes da última mudança no cadastro (tolerância de 30 s) é descartada (`ACCESS_CHANGED`) | `server/http/middlewares.ts` (`createAuth`) |
| Conteúdo | O payload é assinado, mas não cifrado: contém código, nome, login, tipo de acesso e perfil do próprio usuário | `server/infra/session.ts`, `server/domain/types.ts` |

O frontend não guarda sessão nem dados em `localStorage`/`sessionStorage` (nenhum uso encontrado em `src/`) e usa `credentials: 'same-origin'` (`src/lib/api.ts`).

## 6. Autorização

**Classificação:** Implementado.

### 6.1 Perfis

| Perfil no cadastro | Papel na aplicação | Acesso | Evidência |
|---|---|---|---|
| Consulta | `consulta` | Somente relatório de comissões | `server/domain/roles.ts`, `server/http/middlewares.ts` (`orderReader`) |
| Autorizador | `autorizador` | Busca pelo número completo, itens e autorização; sem relatório | `server/domain/roles.ts` (`canAuthorize`, `canBrowseOrders`, `canViewReport`) |
| Administrador | `administrador` | O mesmo do Autorizador, mais gestão de usuários | `server/http/middlewares.ts` (`adminOnly`), `server/http/adminRoutes.ts` |

Perfil desconhecido, inativo ou ausente resulta em recusa (falha fechada). Evidência: `server/application/access.ts` (`resolveAccess`), `server/domain/roles.ts` (`roleFromProfile`, com `Object.hasOwn`). Regras: [RN-013 e RN-014](../02-requisitos/regras-negocio.md).

### 6.2 Middlewares e rotas

| Rota | Proteções | Evidência |
|---|---|---|
| `GET /api/health` | Nenhuma (pública) | `server/http/routes.ts` |
| `POST /api/public/commission-view` | **Sem sessão e sem `checkOrigin`**, por desenho. Token no corpo, limites por IP, 404 genérico; com `ERP_FOLLOWUP_ENABLED=false`, 404 sem consultar o banco (seção 18) | `server/http/routes.ts` |
| `POST /api/auth/login` | `checkOrigin`, rate limit | `server/http/routes.ts` |
| `GET /api/auth/me` | `auth` | `server/http/routes.ts` |
| `POST /api/auth/logout` | `checkOrigin` | `server/http/routes.ts` |
| `GET /api/orders`, `GET /api/orders/:id/items` | `auth`, `orderReader` | `server/http/routes.ts` |
| `GET /api/reports/commissions` e `.xlsx` | `sameSiteOnly`, `auth`, limite por usuário | `server/http/routes.ts` |
| `POST /api/authorizations` | `checkOrigin`, `auth`, `authorizer`, rate limit, reautenticação | `server/http/routes.ts` |
| `GET /api/admin/users`, `/profiles` | `auth`, `adminOnly` (via `guard`) | `server/http/adminRoutes.ts` |
| `GET /api/admin/people`, `/cigam-users` | `auth`, `adminOnly`, limite por ator | `server/http/adminRoutes.ts` |
| `POST /api/admin/users`, `PATCH /api/admin/users/:login` | `checkOrigin`, `auth`, `adminOnly` | `server/http/adminRoutes.ts` |

Contrato completo da API: [api.md](../04-arquitetura/api.md).

### 6.3 Revalidação do acesso

- A cada requisição autenticada, o middleware `createAuth` relê o perfil no cadastro central, com cache de 60 s por login (`createRoleChecker`). Acesso revogado encerra a sessão (401 `ACCESS_REVOKED`); perfil alterado vale na própria requisição. Erro ao ler o cadastro faz a requisição falhar (não há liberação por padrão). Evidência: `server/http/middlewares.ts`, `server/application/access.ts`.
- Alterações feitas pela tela de usuários invalidam o cache do login alvo (`forget`). Evidência: `server/http/adminRoutes.ts`.
- Na confirmação de autorização, o perfil é relido sem cache: revogado ou rebaixado impede a gravação ([RN-015](../02-requisitos/regras-negocio.md)). Evidência: `server/application/authorizeItems.ts`.
- Na gestão de usuários, a autorização definitiva é feita pelas procedures no banco (ator administrador ativo, nível do perfil, proibição de alterar o próprio acesso, proteção do último administrador). O ator vem sempre da sessão, nunca do corpo. Evidência: `server/http/adminRoutes.ts` (comentário de `createAdminRouter`), `sql/migrations/003_acesso_gestao_usuarios.sql`. Regra: [RN-018](../02-requisitos/regras-negocio.md).

## 7. CSRF e origem das requisições

**Classificação:** Implementado.

- Rotas de escrita (`login`, `logout`, `authorizations`, `POST`/`PATCH` de `/admin/users`) exigem o cabeçalho `Origin` igual a `APP_ORIGIN`; sem `APP_ORIGIN`, a origem esperada é montada a partir do protocolo e do `Host` da requisição (uso em desenvolvimento). Evidência: `server/http/middlewares.ts` (`createCheckOrigin`).
- Em produção, `APP_ORIGIN` (ou `PUBLIC_BASE_URL`) é obrigatória e precisa usar `https`. Evidência: `server/config/env.ts`.
- As rotas do relatório recusam `Sec-Fetch-Site: cross-site`, para impedir que um link externo dispare o download na sessão do usuário. Navegadores que não enviam o cabeçalho não são bloqueados por essa regra. Evidência: `server/http/middlewares.ts` (`sameSiteOnly`).
- Defesa complementar: cookie `SameSite=Lax` e corpo aceito somente como JSON (`express.json`). Não há token anti-CSRF (a proteção é por origem).

## 8. Validação de entradas

**Classificação:** Implementado.

| Entrada | Regra | Evidência |
|---|---|---|
| Número do pedido | Letras e dígitos, até 20 caracteres | `server/domain/validation.ts` (`isValidOrderNumber`) |
| Sequência do item | Dígitos com decimal opcional, até 40 caracteres | `server/domain/validation.ts` (`isValidLineSequence`) |
| Percentual | Número finito de 0 a 100, até 2 casas decimais | `server/domain/percent.ts` (`isValidPercent`) |
| Lote de autorização | 1 a 500 itens, um único pedido, sem sequência duplicada | `server/application/authorizeItems.ts` (`parseEntries`) |
| Filtros de pesquisa | Número até 20, representante e cliente até 100 caracteres | `server/domain/validation.ts` (`FILTER_LIMITS`), `server/application/listOrders.ts` |
| Período | Datas `AAAA-MM-DD` válidas, anos 2000 a 2100, início ≤ fim, até 366 dias | `server/application/period.ts` |
| Login Cigam | Letras, números, ponto, hífen e sublinhado, até 100 caracteres | `server/domain/validation.ts` (`isValidCigamLogin`) |
| Gestão de usuários | Tipos e tamanhos de login, nome, perfil, `personId`, observação | `server/application/adminUsers.ts`; revalidado nas procedures |
| Query string | Só valores `string` são aceitos; outros tipos viram vazio | `server/http/routes.ts` (`queryString`) |
| Corpo JSON | Até 64 KB; JSON inválido responde 400 e corpo grande, 413 | `server/app.ts`, `server/http/errorHandler.ts` |

A elegibilidade dos itens é revalidada no Cigam antes de gravar, inclusive as exclusões do cliente 101 e do prefixo `CT` ([RN-003, RN-005, RN-006](../02-requisitos/regras-negocio.md)). Evidência: `server/application/authorizeItems.ts`.

## 9. SQL injection

**Classificação:** Implementado.

- Todos os valores vindos do cliente são passados como parâmetros tipados do `mssql` (`request.input(...)`). Evidência: `server/infra/cigamRepository.ts`, `server/infra/reptecRepository.ts`, `server/infra/accessRepository.ts`, `server/infra/accessAdminRepository.ts`, `server/infra/cigamUserDirectory.ts`.
- Listas de sequências viram parâmetros numerados (`@sequence0`, `@sequence1`...), nunca texto concatenado. Evidência: `bindSequences` em `server/infra/reptecRepository.ts` e trecho equivalente em `server/infra/cigamRepository.ts`.
- Os trechos interpolados no SQL são constantes internas (controles elegíveis, cliente e prefixos excluídos, limites numéricos), sinalizadas em comentário no código. Evidência: `server/infra/cigamRepository.ts`, `server/infra/reptecRepository.ts`.
- Buscas com `LIKE` escapam `%`, `_`, `[` e a barra e usam `ESCAPE N'\'`. Evidência: `server/domain/validation.ts` (`escapeLike`).
- As procedures de gestão de usuários usam `QUOTENAME` ao montar o `GRANT` dinâmico. Evidência: `sql/migrations/003_acesso_gestao_usuarios.sql`.

## 10. XSS e injeção em planilhas

**Classificação:** Implementado.

- O frontend usa React, que escapa o conteúdo renderizado. Não foi encontrado `dangerouslySetInnerHTML`, `innerHTML` nem `eval` em `src/`.
- A API responde apenas JSON (e o arquivo XLSX), com CSP `default-src 'none'` e `X-Content-Type-Options: nosniff`. Evidência: `server/http/middlewares.ts` (`securityHeaders`).
- A planilha XLSX é gerada sem biblioteca externa: textos vão como `inlineStr` (um texto iniciado por `=` permanece texto, sem virar fórmula), com escape de XML e remoção de caracteres de controle. Evidência: `server/infra/xlsx.ts`, teste `server/infra/xlsx.test.ts`.
- Os headers do HTML do frontend (CSP da página) não são definidos pela aplicação: dependem do servidor que publica o `dist/` (Não identificado; ver seção 13).

## 11. CORS

**Classificação:** Implementado (por ausência de liberação).

Não há middleware CORS nem cabeçalho `Access-Control-Allow-Origin` na API (`server/app.ts`). O navegador aplica a política de mesma origem. Em desenvolvimento, o Vite encaminha `/api` ao Express por proxy (`vite.config.ts`), e o frontend chama a API na mesma origem (`src/lib/api.ts`, `credentials: 'same-origin'`). Em produção, a orientação documentada é servir frontend e API no mesmo domínio por proxy reverso (`README.md`, seção "Executar localmente").

## 12. Rate limiting

**Classificação:** Parcialmente implementado.

Todos os limitadores usam janela deslizante de 15 minutos, em memória e por instância. O IPv6 é agrupado por prefixo /64, o IPv4 mapeado em IPv6 é normalizado e há um teto de 10.000 chaves por limitador, com limpeza periódica a cada 60 s. Evidência: `server/app.ts` (`WINDOW_MS`, `limiters`), `server/http/rateLimit.ts`.

| Limitador | Máximo na janela | Chave | O que conta | Evidência |
|---|---|---|---|---|
| `loginIpFailures` | 30 | IP | Falhas de credencial no login | `server/app.ts`, `server/http/routes.ts` |
| `loginFailures` | 5 | IP + hash do usuário digitado | Falhas de credencial; sucesso zera a chave | idem |
| `loginDeniedIp` | 30 | IP + hash do usuário digitado | Senha correta sem acesso ao SACP (`ACCESS_DENIED`) | idem |
| `confirmUserFailures` | 5 | Código do usuário | Senha de confirmação inválida ou falha do serviço Cigam; sucesso zera | idem |
| `confirmIpFailures` | 30 | IP | Idem, em `POST /api/authorizations` | idem |
| `adminPeople` | 60 | Login do ator | Cada busca em `GET /api/admin/people` | `server/http/adminRoutes.ts` |
| `adminCigamUsers` | 60 | Login do ator | Cada busca em `GET /api/admin/cigam-users` | idem |
| `reports` | 60 | Código do usuário | Cada consulta ou exportação do relatório | `server/http/routes.ts` |
| `publicLinks` | 300 | IP | Cada consulta em `POST /api/public/commission-view` | `server/app.ts`, `server/http/routes.ts` |
| `publicLinkFailures` | 30 | IP | Token malformado, inexistente ou revogado (404) na mesma rota | idem |

- Nas rotas de login e confirmação, a tentativa é reservada antes da chamada assíncrona, de modo que requisições paralelas não ultrapassem o limite; resultados que não são falha devolvem a reserva. Evidência: `server/http/routes.ts` (`withReservation`).
- A resposta de bloqueio é 429 `RATE_LIMITED` com `Retry-After`.
- O IP do cliente depende de `TRUST_PROXY`; em produção, `true` é recusado. Evidência: `server/config/env.ts` (`isSafeTrustProxy`).

Limitações:

- Os contadores não são compartilhados entre réplicas e zeram ao reiniciar o processo.
- As rotas de pesquisa de pedidos e itens não têm limitador próprio (Não identificado).

## 13. Headers de segurança

**Classificação:** Implementado na API; Não identificado no frontend.

Não há `helmet` nas dependências (`package.json`). Os headers são definidos manualmente em `securityHeaders` (`server/http/middlewares.ts`), aplicado a todas as respostas da API:

| Header | Valor |
|---|---|
| `X-Content-Type-Options` | `nosniff` |
| `X-Frame-Options` | `DENY` |
| `Referrer-Policy` | `no-referrer` |
| `Content-Security-Policy` | `default-src 'none'; frame-ancestors 'none'` |
| `Cache-Control` | `no-store` (rotas `/api`) |
| `X-Request-Id` | UUID por requisição (`requestContext`) |

O header `X-Powered-By` é desligado (`app.disable('x-powered-by')` em `server/app.ts`).

Não identificados na aplicação:

- `Strict-Transport-Security` (HSTS);
- CSP da página HTML do frontend.

A documentação existente atribui ambos ao proxy reverso que serve o `dist/` (`docs/04-arquitetura/arquitetura.md`, seção "Limitações conhecidas"; `README.md`). A configuração desse proxy é Pendente de validação.

## 14. Segredos e configuração

**Classificação:** Parcialmente implementado.

- Segredos e conexões ficam em variáveis de ambiente (`.env`, fora do controle de versão pelo `.gitignore`); `.env.example` traz apenas placeholders. Lista de variáveis: [configuração](../07-infraestrutura-implantacao/configuracao.md).
- `loadConfig` (`server/config/env.ts`) recusa a inicialização **em produção** (`NODE_ENV=production`) quando:
  - `SESSION_SECRET` é fraco: menos de 32 caracteres, texto de placeholder (`replace`, `change`, `example`) ou menos de 16 caracteres distintos;
  - `APP_ORIGIN`/`PUBLIC_BASE_URL` falta, é inválida ou não usa `https`;
  - `CIGAM_LOGIN_URL` falta ou não usa `https`;
  - `TRUST_PROXY=true`;
  - com `ERP_FOLLOWUP_ENABLED=true`: `TRUST_PROXY` ausente ou `PUBLIC_LINK_BASE_URL` sem `https`.
- Com `ERP_FOLLOWUP_ENABLED=true`, a inicialização também é recusada **em qualquer ambiente** se `PUBLIC_LINK_BASE_URL` faltar ou for inválida, se `ERP_FOLLOWUP_CAMPO26` não tiver 1 caractere ou se `CIGAM_WRITE_DB_USER` vier sem `CIGAM_WRITE_DB_PASSWORD` (seção 18.3).
- As mensagens de erro de configuração listam nomes de variáveis, nunca valores.
- Fora de produção, um segredo ausente ou com menos de 32 caracteres é substituído por um aleatório, com aviso. Um segredo com 32 caracteres ou mais é aceito sem aviso, mesmo que seja o placeholder do `.env.example`.
- O controle depende de o ambiente definir `NODE_ENV=production`; o script `start:api` não define essa variável (`package.json`). Garantir isso no ambiente é Pendente de validação.
- Conexão com o SQL Server: `encrypt=true` e `trustServerCertificate=false` por padrão; em produção, valores inseguros geram apenas aviso. Evidência: `server/config/env.ts` (`dbSettings`).
- Erros 5xx registram só o tipo e o código da causa, para não expor host e porta do banco. Evidência: `server/http/errorHandler.ts`. Esse cuidado não cobre todos os caminhos de erro (detalhe no relatório restrito).

## 15. Logs e auditoria

**Classificação:** Parcialmente implementado.

### 15.1 Log de aplicação

Log estruturado em JSON, uma linha por evento, em `stdout`/`stderr` (`server/infra/logger.ts`). O logger não registra senhas, cookies, corpos de requisição nem connection strings, por convenção dos chamadores. O usuário digitado em falhas de login aparece só como hash curto (`userHash`).

| Evento | Nível | Campos principais | Evidência |
|---|---|---|---|
| `login.success` | info | `requestId`, `user` (login), `ip` | `server/http/routes.ts` |
| `login.failure`, `login.access_denied`, `login.rate_limited` | warn | `requestId`, `userHash`, `ip` | idem |
| `authorization.saved` | info | `requestId`, `user`, `order`, `created`, `replaced` | idem |
| `authorization.password_failure`, `authorization.rate_limited` | warn | `requestId`, `user`, `ip` | idem |
| `report.exported` | info | `requestId`, `user`, `from`, `to`, `rows`, `limited` | idem |
| `report.rate_limited` | warn | `requestId`, `user` | idem |
| `admin.user_created`, `admin.user_updated` | info | `requestId`, `actor`, `target` | `server/http/adminRoutes.ts` |
| `admin.denied` | warn | `requestId`, `actor`, `route`, `target`, `publicCode` | idem |
| `request.failed` | error | `requestId`, `status`, `code`, `message`, `cause` | `server/http/errorHandler.ts` |
| `config.warning`, `server.listening` | warn, info | mensagem, porta | `server/index.ts` |
| `public_link.not_found`, `public_link.rate_limited` | warn | `requestId`, `ip` (nunca o token) | `server/http/routes.ts` |
| `erp_followup.enabled`, `erp_followup.sent`, `erp_followup.retry`, `erp_followup.gave_up`, `erp_followup.invalid`, `erp_followup.queue_update_failed`, `erp_followup.batch_failed` | info, warn, error | `eventId`, `order`, `item`, `attempt`, `code` (só o código do erro); nunca o link | `server/application/erpFollowupWorker.ts`, `server/index.ts`. Significado em [monitoramento](../07-infraestrutura-implantacao/monitoramento.md) |

Retenção, rotação, centralização e proteção dos logs não são tratadas pela aplicação (Pendente de validação). Ver [monitoramento](../07-infraestrutura-implantacao/monitoramento.md).

### 15.2 Quem autorizou o quê

- A tabela `sacp.authorizations` registra, por item, o percentual vigente, o responsável (`responsible_user_id`, `responsible_name`) e a data (`created_at`, UTC). Evidência: `sql/migrations/001_create_sacp_schema.sql`, `server/infra/reptecRepository.ts`.
- Na substituição, o registro é atualizado: percentual, responsável e `created_at` anteriores são sobrescritos ([RN-012](../02-requisitos/regras-negocio.md)). O log `authorization.saved` registra usuário, pedido e quantidades, mas não os percentuais.
- Com `ERP_FOLLOWUP_ENABLED=true`, cada confirmação também gera um evento imutável em `sacp.authorization_events` (retrato da linha, percentual, percentual anterior, quem confirmou e quando), na mesma transação. A aplicação nunca altera esse histórico; a revogação do link é feita pelo SSMS. Com a chave desligada (padrão), não há histórico de autorizações. Decisão: [ADR-015](../04-arquitetura/adr/adr-015-acompanhamento-no-cigam-com-outbox-e-link-publico.md).
- Mudanças de acesso (cadastro e alteração de usuários) são registradas em `dbo.ACESSO_Historico` pelas procedures. Evidência: `sql/migrations/002_acesso_usuario_sistema.sql`, `sql/migrations/003_acesso_gestao_usuarios.sql`.

## 16. Menor privilégio no banco de dados

**Classificação:** Pendente de validação.

- A conexão CIGAM é usada pelo código para consultas `SELECT` em `FAPEDIDO`, `GEEMPRES`, `FAITEMPE`, `ESMATERI` e `GEUSUARI`, conforme [RN-016](../02-requisitos/regras-negocio.md). A única escrita é o `INSERT` do acompanhamento em `dbo.GEACOMP`, só com `ERP_FOLLOWUP_ENABLED=true`, pela mesma conexão e pelo mesmo usuário (salvo `CIGAM_WRITE_DB_*`). Evidência: `server/infra/cigamRepository.ts`, `server/infra/cigamUserDirectory.ts`, `server/infra/cigamFollowupWriter.ts`.
- **Permissão excessiva no Cigam:** em 2026-12-15, a consulta `fn_my_permissions` mostrou que o usuário de banco do SACP tem `CONTROL` na `dbo.GEACOMP`, em produção e em homologação. O necessário é `SELECT` nas tabelas lidas e `INSERT` na `GEACOMP`, sem papéis amplos como `db_datawriter` ou `db_owner`. Como a mesma credencial faz todas as consultas do SACP ao Cigam, um vazamento dela permitiria alterar ou apagar acompanhamentos. Redução da permissão: Pendente de validação com o DBA.
- A leitura de usuários do Cigam seleciona apenas código, usuário e nome, nunca senha. Evidência: `server/infra/cigamUserDirectory.ts`, teste correspondente.
- O `README.md` e o cabeçalho de `sql/migrations/002_acesso_usuario_sistema.sql` recomendam que o usuário de banco do SACP receba apenas `SELECT` na visão `dbo.ACESSO_vw_SACP`, `EXECUTE` nas procedures `dbo.ACESSO_sp_*` e acesso a `sacp.authorizations`. A migration 003 concede `EXECUTE` às procedures para o usuário informado.
- Se os usuários de banco efetivamente configurados seguem essa recomendação é Pendente de validação (responsável: DBA).

## 17. Proteção de dados pessoais (LGPD)

**Classificação:** Parcialmente implementado (inventário inicial). A base legal, a retenção e os responsáveis são Pendentes de validação. Este documento não declara conformidade com a LGPD.

### 17.1 Dados pessoais tratados

| Dado | Titular | Origem | Onde fica | Evidência |
|---|---|---|---|---|
| Código, nome, login e tipo de acesso do usuário | Usuários do SACP | API de login do Cigam | Cookie de sessão (assinado, não cifrado) | `server/infra/session.ts`, `server/domain/roles.ts` |
| Senha Cigam | Usuários do SACP | Digitada na tela | Somente em trânsito, repassada ao Cigam; não armazenada nem registrada em log | `server/application/login.ts`, `server/application/authorizeItems.ts` |
| Código e nome do responsável pela autorização | Usuários autorizadores | Sessão | `sacp.authorizations` (`responsible_user_id`, `responsible_name`); com a chave ligada, também `sacp.authorization_events`. O nome aparece no link público ("Lançada por") e no `Historico` da `GEACOMP`; o código não é exposto no link | `server/infra/reptecRepository.ts`, `server/application/publicCommissionView.ts` |
| Código e nome do cliente | Clientes do pedido; podem incluir pessoas físicas (Pendente de validação) | CIGAM (`GEEMPRES`) | `sacp.authorizations`; telas e XLSX | `server/infra/cigamRepository.ts`, `server/infra/reptecRepository.ts` |
| Código e nome do representante | Representantes comerciais; podem ser pessoas físicas (Pendente de validação) | CIGAM (`GEEMPRES`) | `sacp.authorizations`; telas e XLSX | idem |
| Percentual de comissão por item | Vinculado ao representante | Usuário autorizador | `sacp.authorizations` | idem |
| Nome completo, login, perfil e observação | Pessoas com acesso aos sistemas | Tela de usuários | `dbo.ACESSO_Pessoa`, `dbo.ACESSO_Usuario`, `dbo.ACESSO_Historico` | `sql/migrations/002*`, `003*` |
| Código, usuário e nome | Usuários do Cigam | CIGAM (`GEUSUARI`) | Apenas consultado na busca de usuários | `server/infra/cigamUserDirectory.ts` |
| Endereço IP e login | Usuários do SACP | Requisição | Log de aplicação | `server/http/routes.ts` |

### 17.2 Controles existentes

- Acesso restrito por perfil ([RN-014](../02-requisitos/regras-negocio.md)); gestão de usuários só para Administrador.
- Minimização na leitura de `GEUSUARI` (sem colunas de senha).
- Logs sem senha, cookie ou corpo de requisição.
- O campo de observação da gestão de usuários não é enviado ao log de negações (`admin.denied`). Evidência: `server/http/adminRoutes.ts`.
- `Cache-Control: no-store` nas respostas da API.

### 17.3 Pendências de validação

- Base legal do tratamento para cada categoria de dado.
- Se o perfil Consulta deve ver o nome do responsável e todos os representantes no relatório.
- Prazo de retenção de `sacp.authorizations`, `dbo.ACESSO_Historico` e dos logs.
- Atendimento aos direitos dos titulares (acesso, correção, eliminação).
- Existência de clientes ou representantes pessoas físicas na base.

## 18. Link público da comissão e acompanhamento no Cigam

**Classificação:** Parcialmente implementado (controles no código; publicação externa, proxy e permissões dependem de configuração externa). Só existe com `ERP_FOLLOWUP_ENABLED=true`, que é `false` por padrão. Desenho completo: [acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md). Decisão: [ADR-015](../04-arquitetura/adr/adr-015-acompanhamento-no-cigam-com-outbox-e-link-publico.md).

### 18.1 Rota pública sem login

A página `/comissao/` e a rota `POST /api/public/commission-view` não exigem login: pela decisão do negócio de 2026-12-14, quem chega ao link já passou pelo controle de acesso do Cigam. Quem tiver o link, porém, vê a linha sem nenhum outro controle.

| Ameaça | Mitigação | Evidência |
|---|---|---|
| Exposição de dados comerciais (cliente, representante, material, valor, percentual e nome de quem lançou) a quem obtiver o link | Cada link mostra **só a sua linha**; o código do usuário que confirmou (`responsible_user_id`) não é devolvido; revogação individual ou geral | `server/application/publicCommissionView.ts` (`toPublicView`) |
| Adivinhação ou varredura de tokens | Token de 256 bits; 30 tokens inválidos e 300 consultas por IP a cada 15 min; limite de requisições na borda (proxy) | `server/application/linkToken.ts`, `server/app.ts` |
| Descobrir se um token existe ou foi revogado | Mesmo `404` "Link inválido ou indisponível." para token malformado, inexistente ou revogado | `server/application/publicCommissionView.ts` |
| Vazamento do token por URL, `Referer`, cache ou indexação | Token no fragmento (`#`), enviado no corpo do `POST`; `Referrer-Policy: no-referrer`, `Cache-Control: no-store`, `X-Robots-Tag: noindex` | `server/http/routes.ts`, `server/http/middlewares.ts` (`securityHeaders`), `src/screens/PublicCommissionScreen.tsx` |
| Exposição das demais rotas da API para fora da rede | Proxy num vhost próprio, que libera só `/comissao/`, seus `/assets/` e `POST /api/public/commission-view`; o resto continua só na rede interna | [acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md), seção 8. Configuração: Pendente de validação |
| Bloqueio de leitores legítimos por um atacante | Limite de falhas separado do teto de uso; controle principal de volume no proxy | `server/http/routes.ts` |
| Emergência (vazamento em massa) | Desligar `ERP_FOLLOWUP_ENABLED` faz a rota responder 404 sem consultar o banco; revogação geral por SQL | `server/http/routes.ts`, [acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md), seção 6 |

**Risco residual:**

- O link completo fica em claro no Cigam (`GEACOMP.Historico` e `GEACOMP.Sharepoint`) e, até o envio, na fila `sacp.erp_followups` do REPTEC (depois de 20 tentativas sem sucesso, permanece na fila para reenvio manual). Quem lê essas tabelas fora da tela do Cigam vê links válidos. Quem tem esse acesso: Pendente de validação (DBA / suporte do ERP).
- O link não expira; só deixa de valer por revogação.
- A trigger `GDI_GEACOMP_BIDM_FA_ACOMPANHAMENTO_CRM` sincroniza a `GEACOMP` com o CRM: se o link sai do Cigam por esse caminho é Pendente de validação com o suporte do ERP.
- Os limites por IP ficam em memória, por instância (seção 12).

### 18.2 Gestão do token

| Aspecto | Comportamento | Evidência |
|---|---|---|
| Geração | 32 bytes aleatórios (256 bits) de `randomBytes`, em base64url, um por confirmação | `server/application/linkToken.ts` (`newLinkToken`) |
| Armazenamento | Só o SHA-256 do token (`link_token_hash`, único) em `sacp.authorization_events`. O link em claro fica apenas na fila até o envio e no Cigam | `linkToken.ts` (`hashLinkToken`), `server/infra/followupQueueRepository.ts` (`markSent` apaga o link) |
| Transporte | No fragmento da URL (`/comissao/#<token>`), que o navegador não envia ao servidor; a página manda o token no corpo do `POST` | `src/screens/PublicCommissionScreen.tsx`, `server/http/routes.ts` |
| Validação | Formato conferido antes da consulta; a busca é pelo hash | `publicCommissionView.ts` (`isLinkToken`) |
| Revogação | `link_revoked_at` em `sacp.authorization_events`, pelo SSMS (individual ou de todos); a aplicação não altera o histórico | [acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md), seção 6 |
| Log | O token e o link nunca vão para o log. Os eventos `public_link.*` registram só `requestId` e `ip`; os `erp_followup.*`, só identificadores do evento e do item e o código do erro | `server/http/routes.ts`, `server/application/erpFollowupWorker.ts` |

### 18.3 Configuração exigida com a chave ligada

- **`TRUST_PROXY`** é obrigatório em produção com `ERP_FOLLOWUP_ENABLED=true`: sem ele, a API não inicia, porque os limites por IP dependem do IP real do cliente. O proxy deve sobrescrever o `X-Forwarded-For`.
- **`PUBLIC_LINK_BASE_URL`** é obrigatório com a chave ligada, em qualquer ambiente, e precisa usar `https` em produção; caso contrário, a API não inicia. HSTS no proxy.
- `CIGAM_WRITE_DB_USER` sem `CIGAM_WRITE_DB_PASSWORD` é recusado, para não herdar a senha de outro usuário.
- Evidência: `server/config/env.ts` (`loadConfig`). Variáveis: [configuração](../07-infraestrutura-implantacao/configuracao.md).

### 18.4 Escrita no Cigam

- Só `INSERT` em `dbo.GEACOMP`, parametrizado, protegido por `IF NOT EXISTS` (mesmo cliente, pedido, item, tipo e link). Evidência: `server/infra/cigamFollowupWriter.ts`.
- Os textos vindos do ERP ficam numa linha só e são cortados para caber nas colunas. Evidência: `server/domain/followup.ts`.
- A permissão efetiva do usuário na `GEACOMP` (`CONTROL`) é maior que a necessária (seção 16).
- A gravação real na `GEACOMP` não foi testada: Pendente de validação.

## 19. Ambiente de desenvolvimento na rede local

`npm run dev:lan` libera o acesso pela rede local apenas em modo de desenvolvimento: tráfego HTTP sem criptografia, inclusive da senha Cigam, e cookie sem `Secure` (Confirmado; documentado no `README.md`). A API escuta só em `127.0.0.1` e recebe as requisições pelo proxy do Vite, com `TRUST_PROXY=loopback`; o Vite aceita, por nome, apenas os hosts listados. Evidência: `scripts/dev.mjs`, `vite.config.ts`. Esse modo não é adequado para uso permanente.

## 20. Recomendações

Recomendações em alto nível, sem prioridade nem prazo definidos (Pendente de validação):

1. Garantir no ambiente de produção a configuração exigida pela validação de inicialização, inclusive `NODE_ENV=production`, e tornar mais rígida a verificação de segredo também fora de produção.
2. Publicar o frontend atrás de proxy com TLS, HSTS e CSP da página, e restringir o acesso ao health check.
3. Avaliar armazenamento compartilhado para revogação de sessão e rate limiting caso haja mais de uma instância, e considerar expiração por inatividade.
4. Avaliar limite de uso também nas rotas de pesquisa de pedidos e itens, que consultam o ERP.
5. Avaliar trilha de auditoria das autorizações de comissão que preserve os valores substituídos, alinhada à [RN-012](../02-requisitos/regras-negocio.md) e às necessidades da Equipe de apuração.
6. Confirmar com o DBA o uso de usuários de banco com menor privilégio para REPTEC e CIGAM.
7. Revisar o tratamento de erros não mapeados para que nenhuma mensagem de infraestrutura chegue aos logs.
8. Definir política de retenção e proteção dos logs e dos dados persistidos, e concluir a avaliação de LGPD com a área responsável.
9. Incluir verificação periódica de vulnerabilidades em dependências no fluxo de qualidade ([estratégia de testes](../06-qualidade-testes/estrategia-testes.md)).
10. Revisar dados de teste para usar apenas identificadores fictícios.
11. Antes de ligar `ERP_FOLLOWUP_ENABLED` em produção: reduzir a permissão do usuário do Cigam na `GEACOMP` a `INSERT`, publicar `/comissao/` num vhost próprio com HTTPS, HSTS e limite na borda, e confirmar com o DBA e o suporte do ERP quem lê a `GEACOMP` fora da tela do Cigam e o efeito da trigger de CRM.

## 21. Documentos relacionados

- [Arquitetura](../04-arquitetura/arquitetura.md)
- [API](../04-arquitetura/api.md)
- [Banco de dados](../04-arquitetura/banco-dados.md)
- [Integrações](../04-arquitetura/integracoes.md)
- [Acompanhamento no Cigam e link público](../04-arquitetura/acompanhamento-cigam.md)
- [Requisitos não funcionais](../02-requisitos/requisitos-nao-funcionais.md)
- [Regras de negócio](../02-requisitos/regras-negocio.md)
- [Configuração](../07-infraestrutura-implantacao/configuracao.md)
- [Monitoramento](../07-infraestrutura-implantacao/monitoramento.md)
- [Estratégia de testes](../06-qualidade-testes/estrategia-testes.md)
- [Cadastro de permissões](../CADASTRO_DE_PERMISSOES.md)
