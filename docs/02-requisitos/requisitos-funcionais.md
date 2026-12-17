# Requisitos funcionais

| Informação | Valor |
|---|---|
| Documento | Requisitos funcionais |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.1 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-15 |
| Responsável | Pendente de validação |
| Classificação | Interno |

## Sumário

- [1. Objetivo e convenções](#1-objetivo-e-convenções)
- [2. Tabela-resumo](#2-tabela-resumo)
- [3. Especificação detalhada](#3-especificação-detalhada)
  - [RF-001 Login](#rf-001--login-com-credenciais-cigam-e-sessão-própria-do-sacp)
  - [RF-002 Controle de acesso por perfil](#rf-002--controle-de-acesso-por-perfil-a-partir-do-cadastro-central)
  - [RF-003 Logout e expiração](#rf-003--encerrar-sessão-logout-e-expiração-de-sessão)
  - [RF-004 Pesquisar pedidos](#rf-004--pesquisar-pedidos)
  - [RF-005 Detalhar pedido e itens](#rf-005--detalhar-o-pedido-e-os-itens-elegíveis)
  - [RF-006 Percentual por item](#rf-006--informar-percentual-por-item)
  - [RF-007 Percentual coletivo](#rf-007--aplicar-percentual-coletivo)
  - [RF-008 Confirmação com reautenticação](#rf-008--confirmar-a-autorização-com-reautenticação-da-senha-cigam)
  - [RF-009 Gravar autorizações](#rf-009--gravar-autorizações-por-item)
  - [RF-010 Substituir autorização vigente](#rf-010--substituir-autorização-vigente-com-confirmação-explícita)
  - [RF-011 Exibir autorizações vigentes](#rf-011--exibir-autorizações-vigentes-do-pedido-e-dos-itens)
  - [RF-012 Relatório de comissões](#rf-012--relatório-de-comissões-com-filtros)
  - [RF-013 Exportar XLSX](#rf-013--exportar-o-relatório-em-xlsx)
  - [RF-014 Listar usuários](#rf-014--listar-buscar-e-ordenar-usuários-do-sacp)
  - [RF-015 Cadastrar usuário](#rf-015--cadastrar-usuário-a-partir-do-cadastro-de-usuários-do-cigam)
  - [RF-016 Alterar acesso de usuário](#rf-016--alterar-acesso-de-usuário)
  - [RF-017 Health check](#rf-017--verificação-de-saúde-da-api)
  - [RF-018 Histórico e acompanhamento no Cigam](#rf-018--registrar-histórico-e-acompanhamento-do-item-no-cigam)
  - [RF-019 Link público da comissão](#rf-019--link-público-da-comissão-sem-login)
- [4. Planejado (não implementado)](#4-planejado-não-implementado)
- [5. Divergências em relação à ERS v1.0](#5-divergências-em-relação-à-ers-v10)

## 1. Objetivo e convenções

Este documento descreve os requisitos funcionais (RF) do SACP **como implementados** no código, com evidência. A baseline de negócio é a Especificação de Requisitos de Software (ERS) v1.0, em [ers-v1.md](ers-v1.md); onde o código evoluiu além dela, o comportamento real é o descrito aqui e a diferença está registrada na [seção 5](#5-divergências-em-relação-à-ers-v10).

Documentos relacionados (não duplicados aqui):

- regras de negócio (RN): [regras-negocio.md](regras-negocio.md);
- requisitos não funcionais (RNF): [requisitos-nao-funcionais.md](requisitos-nao-funcionais.md);
- histórias de usuário e casos de uso (UC): [historias-usuario.md](historias-usuario.md);
- fluxos: [../03-processos-design/processos.md](../03-processos-design/processos.md);
- telas: [../03-processos-design/interfaces.md](../03-processos-design/interfaces.md);
- contrato da API: [../04-arquitetura/api.md](../04-arquitetura/api.md).

Convenções:

- **Prioridade:** a da ERS quando há correspondência (etapa 1 da ERS = MVP, Produto Mínimo Viável); "A validar" quando a ERS não define.
- **Status:** Confirmado (comportamento verificado no código) | Inferido | Pendente de validação | Planejado | Não implementado.
- **Erros da API:** todo erro responde JSON `{ "error": "<mensagem>", "code": "<código>" }` (`server/http/errorHandler.ts`, `createErrorHandler`). O código HTTP vem de `STATUS_BY_CODE`: `VALIDATION` 400, `UNAUTHENTICATED` 401, `FORBIDDEN` 403, `NOT_FOUND` 404, `CONFLICT` 409, `UPSTREAM` 502, `UNAVAILABLE` 503. Sem código público específico, valem os padrões de `DEFAULT_PUBLIC_CODE` (`VALIDATION_ERROR`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `REPLACEMENT_REQUIRED`, `UPSTREAM_ERROR`, `SERVICE_UNAVAILABLE`).
- **Erros comuns a todas as rotas autenticadas** (não repetidos em cada RF): `401 SESSION_REQUIRED` "Autenticação necessária." (sem sessão válida); `401 SESSION_REQUIRED` com `reason: ACCESS_REVOKED` ou `ACCESS_CHANGED` (ver RF-002); `503` "Cadastro de acesso indisponível. Tente novamente em instantes." (cadastro central ilegível); `400 VALIDATION_ERROR` "Corpo da requisição inválido." (JSON inválido); `413 PAYLOAD_TOO_LARGE` "Corpo da requisição muito grande." (acima de 64 KB); `500 INTERNAL_ERROR` "Erro interno do servidor.".
- **Mensagens genéricas do frontend** quando a API não devolve `error`: 400 "Dados inválidos. Revise as informações e tente novamente."; 429 "Muitas tentativas. Aguarde um instante e tente novamente."; 503 "Serviço temporariamente indisponível. Tente novamente em instantes."; demais "Não foi possível concluir a operação." (`src/lib/api.ts`, `FALLBACK_MESSAGES`).
- Exemplos usam dados fictícios (pedido `123456`, login `USUARIO.EXEMPLO`).

## 2. Tabela-resumo

| ID | Nome | Descrição | Prioridade | Status | Evidência |
|---|---|---|---|---|---|
| RF-001 | Login com credenciais Cigam | Autentica na API de login do Cigam e emite sessão própria do SACP em cookie assinado | Alta — MVP (ERS RF001) | Confirmado | `server/application/login.ts`; `server/http/routes.ts` (`POST /auth/login`); `server/infra/session.ts`; `src/screens/LoginScreen.tsx` |
| RF-002 | Controle de acesso por perfil | Perfil lido do cadastro central (`dbo.ACESSO_vw_SACP`); sem acesso liberado, login bloqueado; revalidação durante a sessão | Alta — MVP (ERS RF002) | Confirmado | `server/application/access.ts`; `server/http/middlewares.ts`; `src/App.tsx`; `src/lib/roles.ts` |
| RF-003 | Logout e expiração de sessão | Encerra a sessão (revogação e limpeza do cookie); sessão expira pelo TTL; interface volta ao login | A validar | Confirmado | `server/http/routes.ts` (`POST /auth/logout`); `server/infra/session.ts`; `src/context/AuthContext.tsx` |
| RF-004 | Pesquisar pedidos | Administrador: semana corrente por padrão, período escolhido, filtros por número, representante e cliente; Autorizador: só busca pelo número completo (RN-028); paginação na tela | Alta — MVP (ERS RF006); filtros e período além da ERS: A validar | Confirmado | `server/application/listOrders.ts`; `server/infra/cigamRepository.ts` (`listOrders`); `src/screens/OrderSearchScreen.tsx` |
| RF-005 | Detalhar pedido e itens elegíveis | Dados do pedido e itens elegíveis (linha, descrição, código, especificador, quantidade, total do item) | Alta — MVP (ERS RF012, RF014–RF018) | Confirmado | `server/application/getOrderItems.ts`; `server/infra/cigamRepository.ts` (`listEligibleItems`); `src/screens/OrderDetailScreen.tsx`; `src/components/ItemCard.tsx` |
| RF-006 | Informar percentual por item | Campo de comissão acordada (%) por item selecionado | Alta — MVP (ERS RF020, RF023, RF026) | Confirmado | `src/components/ItemCard.tsx`; `src/lib/percent.ts`; `server/domain/percent.ts` |
| RF-007 | Aplicar percentual coletivo | Percentual geral aplicado aos selecionados ou, sem seleção, a todos | Alta — MVP (ERS RF024, RF025) | Confirmado | `src/screens/OrderDetailScreen.tsx` (`applyGeneralPercent`) |
| RF-008 | Confirmar com reautenticação Cigam | Modal de confirmação exige a senha Cigam; servidor reautentica, confere identidade e relê o acesso | A validar (ERS RF005 e pendência "Segurança") | Confirmado | `src/components/ConfirmAuthorizationModal.tsx`; `server/application/authorizeItems.ts` |
| RF-009 | Gravar autorizações por item | Um registro por item em `sacp.authorizations`; gravação coletiva em transação única | Alta — MVP (ERS RF027–RF030) | Confirmado | `server/application/authorizeItems.ts`; `server/infra/reptecRepository.ts` (`transaction`, `save`) |
| RF-010 | Substituir autorização vigente (409) | Item já autorizado gera `409`; substituição só com confirmação explícita | A validar (decisão "Resolvida" na ERS §13) | Confirmado | `server/domain/conflict.ts`; `server/application/authorizeItems.ts`; `src/screens/OrderDetailScreen.tsx` |
| RF-011 | Exibir autorizações vigentes | Selo "Autorizado" por item, detalhe expansível e resumo "Autorizações atuais" | MVP (etapa 1: "acompanhamento por item") — Inferido | Confirmado | `server/application/getOrderItems.ts`; `src/components/ItemCard.tsx`; `src/components/AuthorizationSummary.tsx` |
| RF-012 | Relatório de comissões | Itens com comissão > 0% por período de lançamento (Brasília), representante e cliente | Futura na ERS (etapa 2, RF032–RF039); implementado antes | Confirmado | `server/application/commissionReport.ts`; `server/infra/reptecRepository.ts` (`COMMISSION_REPORT_SQL`); `src/screens/ReportScreen.tsx` |
| RF-013 | Exportar relatório em XLSX | Mesmo relatório como planilha XLSX gerada no servidor; bloqueada quando limitado | A validar | Confirmado | `server/http/routes.ts` (`/reports/commissions.xlsx`); `server/infra/xlsx.ts`; `src/lib/report.ts` (`saveFile`) |
| RF-014 | Listar, buscar e ordenar usuários | Lista de usuários do SACP com busca por nome/login e ordenação | A validar | Confirmado | `server/application/adminUsers.ts` (`listAdminUsers`, `listAdminProfiles`); `src/screens/UsersScreen.tsx`; `src/lib/adminUsers.ts` |
| RF-015 | Cadastrar usuário a partir do Cigam | Escolha do usuário no `GEUSUARI`, perfil e observação; tratamento de homônimos | A validar | Confirmado | `server/application/adminUsers.ts` (`createAdminUser`, `searchCigamUsers`); `server/infra/cigamUserDirectory.ts`; `src/components/UserFormModal.tsx`; `src/components/CigamUserPicker.tsx` |
| RF-016 | Alterar acesso de usuário | Trocar perfil, ativar/desativar e registrar observação | A validar | Confirmado | `server/application/adminUsers.ts` (`updateAdminUser`); `sql/migrations/003_acesso_gestao_usuarios.sql`; `src/components/UserEditModal.tsx` |
| RF-017 | Health check da API | `GET /api/health` testa REPTEC e CIGAM | A validar | Confirmado | `server/http/routes.ts` (`/health`); `server/infra/db.ts` (`healthCheck`) |
| RF-018 | Histórico e acompanhamento no Cigam | Com `ERP_FOLLOWUP_ENABLED=true`, cada confirmação gera um evento no histórico (`sacp.authorization_events`) e uma linha na fila (`sacp.erp_followups`); um worker grava o acompanhamento do item em `dbo.GEACOMP` do Cigam, com novas tentativas | A validar (ERS RF033 e campo "Acompanhamento", §10) | Confirmado no código; desligado por padrão; gravação real na GEACOMP não testada | `server/application/authorizeItems.ts`; `server/infra/reptecRepository.ts` (`recordEvent`); `server/application/erpFollowupWorker.ts`; `server/infra/followupQueueRepository.ts`; `server/infra/cigamFollowupWriter.ts`; `server/domain/followup.ts` |
| RF-019 | Link público da comissão | Página sem login (`/comissao/#<token>`) que mostra só a linha autorizada daquele link; `POST /api/public/commission-view` | A validar (decisão do negócio de 2026-12-14) | Confirmado no código; desligado por padrão | `server/application/publicCommissionView.ts`; `server/application/linkToken.ts`; `server/http/routes.ts`; `comissao/index.html`; `src/public/main.tsx`; `src/screens/PublicCommissionScreen.tsx` |

## 3. Especificação detalhada

### RF-001 — Login com credenciais Cigam e sessão própria do SACP

- **Objetivo:** identificar o usuário pelas credenciais do ERP Cigam, sem que o SACP armazene senhas, e abrir uma sessão própria.
- **Atores:** qualquer usuário (Consulta, Autorizador, Administrador); API de login do Cigam (sistema externo).
- **Pré-condições:** `CIGAM_LOGIN_URL` configurada; cadastro central legível no REPTEC.
- **Entradas:** `NomeUsuario` (nome de usuário Cigam, sem "@") e `Senha`.
- **Processamento** (`server/application/login.ts`, `server/http/routes.ts`):
  1. Confere a origem da requisição (`createCheckOrigin`).
  2. Verifica os limites de tentativas (RN-027) antes de chamar o Cigam.
  3. Rejeita campos ausentes e valores com "@" (RN-021) sem chamar o Cigam.
  4. Chama a API de login do Cigam (`server/infra/cigamAuthClient.ts`); só considera sucesso com HTTP 2xx, `success` verdadeiro e `data[0]` objeto.
  5. Usa o `LoginUsuario` devolvido pelo Cigam (nunca o texto digitado) como chave do cadastro central e resolve o perfil (RF-002).
  6. Emite cookie `sacp_session` assinado com HMAC-SHA256, `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age` igual ao TTL e `Secure` quando configurado.
- **Saídas:** `200` com `{ "user": { "id", "name", "tipoAcesso", "role" } }` e cabeçalho `Set-Cookie`.
- **Fluxo principal:** usuário informa usuário e senha → "Entrando…" → API valida no Cigam e no cadastro → sessão emitida → interface abre a seção inicial do perfil (RF-002).
- **Fluxos alternativos:**
  - A1. Sessão já existente ao abrir a aplicação: `GET /api/auth/me` devolve o usuário e a tela de login não aparece (`src/context/AuthContext.tsx`).
  - A2. Usuário digita ou cola "@" no campo Usuário: o valor não é aceito e o campo mostra "Use seu nome de usuário Cigam. O login não aceita e-mail." (`src/screens/LoginScreen.tsx`).
- **Exceções:**

| Situação | HTTP / `code` | Mensagem |
|---|---|---|
| Campos ausentes | 400 `VALIDATION_ERROR` | "Informe NomeUsuario e Senha." |
| Valor com "@" | 400 `VALIDATION_ERROR` | "Use seu nome de usuário Cigam. O login não aceita e-mail." |
| Senha ou usuário inválidos no Cigam | 401 `INVALID_CREDENTIALS` | "Credenciais inválidas." |
| Resposta do Cigam sem login/identificação válidos | 401 `UNAUTHENTICATED` | "Resposta de autenticação Cigam inválida." |
| Sem cadastro, acesso inativo ou perfil desconhecido | 403 `ACCESS_DENIED` | "Seu usuário não tem acesso ao SACP. Procure o administrador do sistema." |
| Origem diferente da esperada | 403 `ORIGIN_NOT_ALLOWED` | "Origem da requisição não permitida." |
| Limite de tentativas atingido | 429 `RATE_LIMITED` + `Retry-After` | "Muitas tentativas. Tente novamente em alguns minutos." |
| Falha de rede ou timeout com o Cigam | 502 `UPSTREAM_ERROR` | "Não foi possível conectar à API de autenticação Cigam." |
| Resposta do Cigam não JSON, inválida ou acima de 64 KB | 502 `UPSTREAM_ERROR` | "A API Cigam retornou uma resposta inválida." |
| `CIGAM_LOGIN_URL` ausente | 503 `SERVICE_UNAVAILABLE` | "Autenticação Cigam não configurada. Contate o administrador." |
| Cadastro central ilegível | 503 `SERVICE_UNAVAILABLE` | "Cadastro de acesso indisponível. Tente novamente em instantes." |

- **Pós-condições:** sessão válida pelo TTL (`SESSION_TTL_SECONDS`, padrão 28.800 s); evento `login.success` registrado (falhas: `login.failure`, `login.access_denied`, `login.rate_limited`, com hash curto do usuário digitado, nunca o texto).
- **RN relacionadas:** RN-010, RN-013, RN-014, RN-021, RN-027.
- **Critérios de aceitação:**
  - Dado credenciais Cigam válidas e acesso liberado, quando o usuário entra, então a sessão é criada e a resposta não contém senha.
  - Dado credenciais válidas sem cadastro no SACP, quando o usuário entra, então recebe `403 ACCESS_DENIED` e nenhuma sessão é criada.
  - Dado um valor com "@", então o Cigam não é chamado.
- **Evidências:** `server/application/login.ts`; `server/infra/cigamAuthClient.ts`; `server/infra/session.ts`; `server/http/routes.ts`; `src/screens/LoginScreen.tsx`; testes `server/application/login.test.ts`, `server/infra/cigamAuthClient.test.ts`, `server/infra/session.test.ts`.

### RF-002 — Controle de acesso por perfil a partir do cadastro central

- **Objetivo:** liberar funcionalidades conforme o perfil do usuário no cadastro central de permissões do REPTEC.
- **Atores:** todos os perfis; cadastro central (`dbo.ACESSO_vw_SACP`).
- **Pré-condições:** usuário autenticado no Cigam (RF-001).
- **Entradas:** login devolvido pelo Cigam (maiúsculas, sem espaços nas pontas — `accessLoginKey`).
- **Processamento:**
  1. **No login:** lê `Login`, `Perfil`, `Nivel`, `AcessoLiberado` e `AcessoAlteradoEm` da visão. Só libera com linha encontrada, `AcessoLiberado = 1` e perfil conhecido (`Administrador`, `Autorizador`, `Consulta`, grafia exata). Caso contrário, `403 ACCESS_DENIED`. Erro de banco: `503` (falha fechada).
  2. **A cada requisição autenticada:** relê o acesso com cache por login de até 60 s (`createRoleChecker`). Acesso revogado: sessão revogada, cookie limpo e `401`. Acesso alterado depois da emissão da sessão (com 30 s de tolerância): sessão descartada e `401`. Perfil alterado sem invalidar a sessão: a requisição já usa o perfil atual.
  3. **Por rota:** `orderReader` (pesquisa e itens), `authorizer` (gravação) e `adminOnly` (gestão de usuários).
  4. **Na interface:** abas e conteúdo conforme o perfil (`src/App.tsx`, `src/lib/roles.ts`).
- **Saídas — matriz de acesso:**

| Funcionalidade | Consulta | Autorizador | Administrador |
|---|---|---|---|
| Pesquisa de pedidos e itens (RF-004, RF-005) | Não | Sim | Sim |
| Informar e confirmar comissão (RF-006 a RF-010) | Não | Sim | Sim |
| Relatório e XLSX (RF-012, RF-013) | Sim | Sim | Sim |
| Gestão de usuários (RF-014 a RF-016) | Não | Não | Sim |

  O link público da comissão (RF-019) não usa sessão nem perfil: abre para quem tiver o link, com a chave `ERP_FOLLOWUP_ENABLED` ligada.

- **Fluxo principal:** login → perfil resolvido → interface mostra a seção inicial (Consulta: Relatório, sem abas; demais: Pedidos, com abas).
- **Fluxos alternativos:** A1. Administrador altera o perfil de um usuário conectado: na próxima requisição desse usuário a sessão é descartada (`ACCESS_CHANGED`) e ele precisa entrar de novo.
- **Exceções:**

| Situação | HTTP / `code` | Mensagem |
|---|---|---|
| Acesso revogado durante a sessão | 401 `SESSION_REQUIRED`, `reason: ACCESS_REVOKED` | "Seu usuário não tem acesso ao SACP. Procure o administrador do sistema." |
| Acesso alterado após a emissão da sessão | 401 `SESSION_REQUIRED`, `reason: ACCESS_CHANGED` | "Seu acesso ao SACP foi alterado. Entre novamente." |
| Consulta acessa pedidos/itens | 403 `FORBIDDEN` | "O perfil Consulta tem acesso apenas ao relatório de comissões." |
| Perfil sem permissão grava autorização | 403 `FORBIDDEN` | "Apenas autorizadores e administradores podem registrar autorizações." |
| Não administrador acessa `/api/admin/*` | 403 `FORBIDDEN` | "Apenas administradores do SACP podem gerenciar usuários." |

- **Pós-condições:** a interface exibe a mensagem de revogação/alteração na tela de login (`sessionNotice`).
- **RN relacionadas:** RN-013, RN-014, RN-015, RN-022.
- **Critérios de aceitação:**
  - Dado um usuário com perfil Consulta, quando chama `GET /api/orders`, então recebe `403`.
  - Dado um usuário desativado no cadastro durante a sessão, quando faz qualquer requisição após o fim do cache, então recebe `401` e a interface volta ao login com a mensagem de acesso.
- **Evidências:** `server/application/access.ts`; `server/infra/accessRepository.ts`; `server/http/middlewares.ts` (`createAuth`, `orderReader`, `authorizer`, `adminOnly`); `src/App.tsx`; `src/lib/roles.ts`; `src/lib/api.ts` (`failure`); testes `server/application/access.test.ts`, `server/http/app.test.ts`.

### RF-003 — Encerrar sessão (logout) e expiração de sessão

- **Objetivo:** permitir sair do SACP e limitar a validade da sessão.
- **Atores:** todos os perfis.
- **Pré-condições:** nenhuma para o logout (a rota não exige sessão válida).
- **Entradas:** cookie `sacp_session` (se houver).
- **Processamento:** `POST /api/auth/logout` confere a origem, revoga o identificador da sessão (`jti`) numa lista em memória até a expiração e devolve cookie vazio com `Max-Age=0`. A sessão também deixa de valer quando `exp` passa (TTL).
- **Saídas:** `204` sem corpo.
- **Fluxo principal:** botão "Sair" no cabeçalho → logout → tela de login (mesmo se a chamada falhar, a interface limpa o usuário — `signOut` com `finally`).
- **Fluxos alternativos:** A1. Sessão expirada: qualquer chamada autenticada recebe `401 SESSION_REQUIRED`; a interface volta ao login com "Sua sessão expirou. Entre novamente.". A2. Outro usuário entra na mesma aba: a navegação volta à seção inicial, sem o pedido do usuário anterior (`src/App.tsx`, controle `owner`).
- **Exceções:** 403 `ORIGIN_NOT_ALLOWED` "Origem da requisição não permitida." (origem inválida).
- **Pós-condições:** cookie removido no navegador; `jti` recusado até expirar. A lista de revogação é por instância e não sobrevive a reinício (ver RNF-018).
- **RN relacionadas:** RN-022.
- **Critérios de aceitação:** Dado um usuário conectado, quando clica em "Sair", então a próxima chamada com o cookie anterior recebe `401`.
- **Evidências:** `server/http/routes.ts`; `server/infra/session.ts` (`revoke`, `clearCookie`); `src/context/AuthContext.tsx`; `src/App.tsx`.

### RF-004 — Pesquisar pedidos

- **Objetivo:** localizar pedidos de venda do Cigam com itens elegíveis.
- **Atores:** Autorizador, Administrador.
- **Pré-condições:** sessão válida com perfil Autorizador ou Administrador.
- **Diferença por perfil (RN-028):** o Administrador usa a lista da semana, o período e todos os filtros. O Autorizador só pesquisa pelo número completo do pedido (igualdade, não trecho): a tela mostra apenas o campo Pedido, não lista nada antes da busca e a API exige `number` (os demais parâmetros são ignorados).
- **Entradas (query de `GET /api/orders`):**

| Parâmetro | Tipo | Obrigatório | Regra |
|---|---|---|---|
| `number` | texto | Não (Sim para o Autorizador) | Até 20 caracteres; busca por trecho do número (`LIKE %valor%`); para o Autorizador, número completo (igualdade) |
| `representative` | texto | Não | Até 100 caracteres; trecho do código ou do nome |
| `client` | texto | Não | Até 100 caracteres; trecho do código ou do nome |
| `from`, `to` | data `AAAA-MM-DD` | Não (juntos) | Entre 2000 e 2100; `from` ≤ `to`; no máximo 366 dias; ignorados quando há `number` |

- **Processamento:** aplica RN-001, RN-002, RN-004, RN-005, RN-006 e RN-025 (o teste de item elegível considera só a linha principal do item na `FAITEMPE`, `Sequencia_dia = 0`; ver RN-003 e RF-005); leitura sem esperar bloqueios (RN-026) e com repetição em deadlock; ordena por data do pedido e número, decrescentes.
- **Saídas:** `{ orders[], allDates, limited, weekStart, today, from, to }`; cada pedido traz `id`, `number`, `customer_code`, `customer`, `order_date`, `total`, `representative_code`, `representative_name`.
- **Fluxo principal:** ao abrir, a tela consulta a semana corrente e preenche as datas com o período aplicado pelo servidor → usuário ajusta filtros → "Buscar" → lista de cartões (número, total, cliente, representante, emissão) com 10 por página → "Detalhar".
- **Fluxos alternativos:**
  - A1. Com número preenchido, o período fica desabilitado com a nota "Com número, a busca vale para qualquer data.".
  - A2. "Limpar" volta aos filtros vazios e à semana corrente.
  - A3. Resultado acima do limite: aviso "Mostrando os N pedidos mais recentes." e orientação para refinar.
  - A4. Ao voltar do detalhe, filtros, página e resultado são mantidos (a tela permanece montada).
  - A5. Autorizador: a tela abre com o aviso "Pesquise um pedido" e só o campo Pedido; "Buscar" sem número mostra "Informe o número do pedido."; "Limpar" apaga o número e o resultado, sem nova consulta.
- **Exceções:**

| Situação | Origem | Mensagem |
|---|---|---|
| Período incompleto (tela) | Frontend | "Informe a data inicial e a data final." |
| Data inicial maior que a final | Frontend / 400 | "A data inicial deve ser igual ou anterior à data final." |
| Período acima de 366 dias | Frontend / 400 | "O período pode ter no máximo 366 dias." |
| Data fora do formato | 400 `VALIDATION_ERROR` | "Informe a data inicial no formato AAAA-MM-DD." (ou "final") |
| Ano fora de 2000–2100 | 400 `VALIDATION_ERROR` | "A data inicial deve estar entre 2000 e 2100." (ou "final") |
| Autorizador sem número | Frontend / 400 `VALIDATION_ERROR` | "Informe o número do pedido." |
| Filtro longo | 400 `VALIDATION_ERROR` | "O filtro de número deve ter no máximo 20 caracteres." (idem representante e cliente, 100) |
| Nenhum pedido | Tela | "Nenhum pedido encontrado" / "Verifique os filtros ou tente novamente depois." |
| Falha da consulta | Tela | Mensagem da API com botão "Tentar novamente" |

- **Pós-condições:** nenhuma alteração de dados.
- **RN relacionadas:** RN-001, RN-002, RN-003, RN-004, RN-005, RN-006, RN-016, RN-025, RN-026, RN-028.
- **Critérios de aceitação:** ver HU-AUT-01 em [historias-usuario.md](historias-usuario.md).
- **Evidências:** `server/application/listOrders.ts`; `server/domain/roles.ts` (`canBrowseOrders`); `server/application/period.ts`; `server/infra/cigamRepository.ts`; `src/screens/OrderSearchScreen.tsx`; `src/lib/pagination.ts`; `src/lib/report.ts` (`periodError`).

### RF-005 — Detalhar o pedido e os itens elegíveis

- **Objetivo:** apresentar os dados do pedido e os itens que podem receber comissão.
- **Atores:** Autorizador, Administrador.
- **Pré-condições:** pedido escolhido na pesquisa (RF-004).
- **Entradas:** número do pedido (`GET /api/orders/:id/items`), letras e dígitos, até 20 caracteres.
- **Processamento:** lê do Cigam os itens elegíveis do pedido (RN-003, RN-005, RN-006) ordenados pela sequência e anexa a autorização vigente de cada item lida do REPTEC (RF-011).
- **Saídas:** lista de itens com `id` (`pedido:sequência`), `line_number`, `material_code`, `description`, `specification`, `quantity`, `unit_price`, `total`, representante e `authorizations[]`.
- **Fluxo principal:** tela "Pedido #123456" com "Dados do pedido" (cliente, representante, total do pedido, emissão — vindos da pesquisa) e "Itens do pedido (N)": linha, descrição, código, especificador, quantidade e total do item.
- **Fluxos alternativos:** A1. "Nova consulta" volta à pesquisa.
- **Exceções:**

| Situação | Origem | Mensagem |
|---|---|---|
| Número inválido | 400 `VALIDATION_ERROR` | "Número do pedido inválido." |
| Pedido sem itens elegíveis, inexistente ou excluído | `200 []` → Tela | "Sem itens elegíveis" / "Este pedido não possui itens elegíveis para autorização." |
| Falha ao carregar | Tela | Mensagem da API com "Tentar novamente" |

- **Pós-condições:** nenhuma alteração de dados.
- **RN relacionadas:** RN-003, RN-005, RN-006, RN-007, RN-016, RN-026.
- **Critérios de aceitação:** Dado um pedido com itens de controles elegíveis e não elegíveis, quando detalhado, então só os elegíveis aparecem.
- **Evidências:** `server/application/getOrderItems.ts`; `server/infra/cigamRepository.ts` (`listEligibleItems`); `src/screens/OrderDetailScreen.tsx`; `src/components/ItemCard.tsx`.
- **Observação:** o preço unitário é devolvido pela API, mas não é exibido na tela.
- **Correção de 2026-12-15 (itens repetidos):** a `FAITEMPE` guarda mais de uma linha por item (`Sequencia_dia` 0, 1…). Antes, o item aparecia repetido no detalhe e a confirmação desses itens falhava com "Um ou mais itens não existem ou não estão elegíveis no CIGAM.". Agora a lista de pedidos, os itens e a confirmação leem só a linha `Sequencia_dia = 0` (`ELIGIBLE_ITEM_SQL` em `server/infra/cigamRepository.ts`; teste `server/infra/cigamRepository.test.ts`). Que a linha 0 é a principal foi deduzido dos dados: Pendente de validação com o suporte do ERP.

### RF-006 — Informar percentual por item

- **Objetivo:** registrar a comissão acordada/final de cada item.
- **Atores:** Autorizador, Administrador.
- **Pré-condições:** itens carregados (RF-005).
- **Entradas:** caixa de seleção do item e campo "Comissão acordada (%)" (texto, teclado decimal; só aceita dígitos, vírgula e ponto).
- **Processamento:** ao acionar "Autorizar comissões", cada item **selecionado** é validado por `parsePercent` (0 a 100, até 2 casas, vírgula ou ponto). Percentual digitado em item não selecionado não é enviado.
- **Saídas:** lista pendente de itens e percentuais que abre a confirmação (RF-008).
- **Fluxo principal:** selecionar itens → informar percentuais (podem ser diferentes) → "Autorizar comissões".
- **Exceções:**

| Situação | Mensagem (tela) |
|---|---|
| Nenhum item selecionado | "Selecione ao menos um item e informe o percentual para autorizar." |
| Percentual vazio | No campo: "Percentual inválido: informe o percentual." |
| Formato inválido (texto, milhar, mais de 2 casas) | "Percentual inválido: use um número entre 0 e 100, com até duas casas decimais." |
| Acima de 100 | "Percentual inválido: o percentual deve estar entre 0 e 100." |
| Resumo no rodapé | "Corrija os percentuais antes de autorizar:" e "Linha X: <motivo>"; o foco vai ao primeiro campo inválido |

- **Pós-condições:** nada é gravado nesta etapa.
- **RN relacionadas:** RN-008, RN-009.
- **Critérios de aceitação:** Dado o valor "2,555", então o item é recusado na tela; dado "0", então é aceito.
- **Evidências:** `src/components/ItemCard.tsx`; `src/screens/OrderDetailScreen.tsx` (`openConfirm`); `src/lib/percent.ts`; teste `src/lib/percent.test.ts`.

### RF-007 — Aplicar percentual coletivo

- **Objetivo:** reduzir digitação ao aplicar o mesmo percentual a vários itens.
- **Atores:** Autorizador, Administrador.
- **Pré-condições:** itens carregados.
- **Entradas:** campo "Comissão acordada para os itens (%)" (placeholder "Ex.: 0,5") e caixa "Selecionar todos".
- **Processamento:** valida o percentual geral; aplica-o aos itens selecionados; sem seleção, aplica a todos os itens e os seleciona. O valor substitui o percentual individual já digitado nesses itens.
- **Saídas:** campos individuais preenchidos; botão com rótulo "Aplicar aos selecionados" ou "Aplicar a todos".
- **Fluxo principal:** informar percentual geral → "Aplicar a todos" → ajustar itens específicos, se preciso → "Autorizar comissões".
- **Exceções:** "Percentual geral inválido: <motivo>." no próprio campo.
- **Pós-condições:** nada é gravado nesta etapa; a gravação gera um registro por item (RF-009).
- **RN relacionadas:** RN-009, RN-011.
- **Critérios de aceitação:** Dado nenhum item selecionado e percentual "0,5", quando aplica, então todos os itens ficam selecionados com 0,5.
- **Evidências:** `src/screens/OrderDetailScreen.tsx` (`applyGeneralPercent`, `toggleAll`).

### RF-008 — Confirmar a autorização com reautenticação da senha Cigam

- **Objetivo:** garantir que quem confirma é o usuário conectado, no momento da gravação.
- **Atores:** Autorizador, Administrador; API de login do Cigam; cadastro central.
- **Pré-condições:** percentuais válidos (RF-006/RF-007).
- **Entradas:** senha Cigam no modal "Confirmar autorização"; corpo `POST /api/authorizations` = `{ entries: [{ orderNumber, lineSequence, percent }], confirmationPassword, confirmReplacement }`.
- **Processamento** (`server/application/authorizeItems.ts`), nesta ordem:
  1. Origem, sessão e perfil (`checkOrigin`, `auth`, `authorizer`) e limites de tentativas (RN-027).
  2. Validação das entradas (RN-020) e presença da senha.
  3. Reautenticação no Cigam com o login da sessão.
  4. Conferência da identidade: `Codigo` devolvido pelo Cigam igual ao `id` da sessão.
  5. Releitura do cadastro central **sem cache** (RN-015).
  6. Revalidação da elegibilidade no Cigam (RN-019), seguida da gravação (RF-009).
- **Saídas:** ver RF-009 e RF-010.
- **Fluxo principal:** modal lista "Linha", descrição e percentual → usuário digita a senha → "Confirmar" ("Validando…") → resultado.
- **Fluxos alternativos:** A1. "Cancelar", "Fechar" ou Esc fecham o modal sem gravar (bloqueados durante o envio). A2. Conflito: o modal passa a "Confirmar substituição" (RF-010).
- **Exceções:**

| Situação | HTTP / `code` | Mensagem |
|---|---|---|
| Senha não informada | 400 `VALIDATION_ERROR` | "Digite sua senha Cigam para liberar a comissão." |
| Senha incorreta | 401 `INVALID_CONFIRMATION_PASSWORD` | "Senha Cigam inválida. A comissão não foi liberada." |
| Cigam devolve outro usuário | 401 `IDENTITY_MISMATCH` | "A autenticação não corresponde ao usuário conectado." |
| Perfil rebaixado para Consulta após o login | 403 `FORBIDDEN` | "Este usuário não possui permissão para liberar comissões." |
| Acesso removido/inativo na releitura | 403 `ACCESS_DENIED` | "Seu usuário não tem acesso ao SACP. Procure o administrador do sistema." |
| Limite de tentativas | 429 `RATE_LIMITED` | "Muitas tentativas. Tente novamente em alguns minutos." |
| Cigam indisponível | 502 `UPSTREAM_ERROR` / 503 | Mensagens do RF-001 |

  Os erros aparecem dentro do modal (alerta "danger"); a senha é limpa a cada envio e o foco volta ao campo.
- **Pós-condições:** a senha não é armazenada nem registrada em log (RN-010).
- **RN relacionadas:** RN-010, RN-015, RN-019, RN-020, RN-027.
- **Critérios de aceitação:** Dado senha incorreta, então nada é gravado e o modal permanece aberto com a mensagem.
- **Evidências:** `src/components/ConfirmAuthorizationModal.tsx`; `src/screens/OrderDetailScreen.tsx` (`handleConfirm`); `server/application/authorizeItems.ts`; `server/http/routes.ts`; testes `server/application/authorizeItems.test.ts`, `server/http/app.test.ts`.

### RF-009 — Gravar autorizações por item

- **Objetivo:** registrar no REPTEC a comissão acordada/final por item.
- **Atores:** Autorizador, Administrador; banco REPTEC; banco CIGAM (leitura).
- **Pré-condições:** RF-008 concluído com sucesso até a releitura do acesso.
- **Entradas:** itens de um único pedido (1 a 500) com percentual.
- **Processamento:**
  1. Lê no Cigam, com leitura confirmada, os itens pedidos (só a linha principal do item, `Sequencia_dia = 0`; ver RF-005); se algum não existir ou não for elegível (inclusive cliente 101 ou prefixo `CT`), recusa a solicitação inteira.
  2. Abre transação `SERIALIZABLE` no REPTEC e lê com `UPDLOCK, HOLDLOCK` as autorizações existentes.
  3. Havendo existentes sem `confirmReplacement`, responde `409` e desfaz a transação (RF-010).
  4. Grava cada item (`INSERT` para novo, `UPDATE` para substituição) com o retrato dos dados do pedido/item e o responsável (RN-023).
  5. Com `ERP_FOLLOWUP_ENABLED=true`, grava também, na mesma transação, o evento do histórico e a linha da fila de envio ao Cigam de cada item (RF-018).
  6. Confirma a transação; qualquer erro desfaz tudo.
- **Saídas:** `201` com `{ "created": n, "replaced": m }`; evento `authorization.saved`.
- **Fluxo principal:** confirmação → gravação → mensagem "{n} autorização(ões) criada(s) e {m} substituída(s) no REPTEC." → seleção e campos limpos → itens recarregados em segundo plano.
- **Fluxos alternativos:** A1. Recarga falha: "Autorização gravada, mas não foi possível atualizar a lista. Tente recarregar." com botão "Recarregar".
- **Exceções:**

| Situação | HTTP / `code` | Mensagem |
|---|---|---|
| `entries` vazio ou acima de 500 | 400 `VALIDATION_ERROR` | "entries deve conter de 1 a 500 itens." |
| Pedidos diferentes, percentual inválido, campos ausentes | 400 `VALIDATION_ERROR` | "Informe itens de um único pedido e percentuais de 0 a 100 com até duas casas decimais." |
| Número do pedido inválido | 400 `VALIDATION_ERROR` | "Número do pedido inválido." |
| Sequência inválida | 400 `VALIDATION_ERROR` | "Sequência do item inválida." |
| Sequência repetida | 400 `VALIDATION_ERROR` | "O pedido contém sequências duplicadas na solicitação." |
| Item inexistente ou inelegível | 400 `VALIDATION_ERROR` | "Um ou mais itens não existem ou não estão elegíveis no CIGAM." |
| Falha de banco | 500 `INTERNAL_ERROR` | "Erro interno do servidor." (Inferido: erro do driver não convertido em `AppError`) |

- **Pós-condições:** um registro por item em `sacp.authorizations` (chave única `order_number` + `item_sequence`). Nada é escrito no Cigam durante a requisição. Com `ERP_FOLLOWUP_ENABLED=true`, há também um evento por item em `sacp.authorization_events` e uma linha em `sacp.erp_followups`, e o acompanhamento é gravado no Cigam depois, pelo worker (RF-018).
- **RN relacionadas:** RN-007, RN-009, RN-011, RN-016, RN-019, RN-020, RN-023.
- **Critérios de aceitação:** Dado 4 itens confirmados coletivamente, então existem 4 registros, um por item; dado um item inelegível no lote, então nenhum é gravado.
- **Evidências:** `server/application/authorizeItems.ts`; `server/infra/reptecRepository.ts`; `server/infra/cigamRepository.ts` (`findEligibleItems`, `ELIGIBLE_ITEM_SQL`); `sql/migrations/001_create_sacp_schema.sql`; `sql/migrations/004_acompanhamento_cigam.sql`.

### RF-010 — Substituir autorização vigente com confirmação explícita

- **Objetivo:** impedir sobrescrita acidental de uma comissão já registrada.
- **Atores:** Autorizador, Administrador.
- **Pré-condições:** ao menos um item enviado já possui autorização vigente.
- **Entradas:** autorizações vigentes já carregadas na tela (RF-011); senha Cigam, digitada uma única vez; `confirmReplacement: true`.
- **Processamento:** ao abrir o modal, a tela identifica os itens que já têm autorização vigente e mostra primeiro o aviso, sem pedir senha. Depois de "Continuar", a senha é pedida uma vez e o envio já leva `confirmReplacement: true`; o servidor refaz todo o fluxo do RF-008 e atualiza os itens existentes. Sem `confirmReplacement: true`, o servidor continua respondendo `409 REPLACEMENT_REQUIRED` com `{ error, code, replacements: [{ orderNumber, lineSequence, previousPercent, requestedPercent }] }` e nada é gravado (nem os itens novos do lote).
- **Saídas:** `201` com `replaced` > 0.
- **Fluxo principal:** modal "Confirmar substituição" com o texto "Pedido #123456 — N item(ns) a autorizar, M já com comissão autorizada:", o alerta "Este pedido já possui comissão autorizada" / "Ao continuar, o percentual atual dos itens indicados será substituído pelo novo percentual." e os itens com "Atual: x%" e "Novo: y%" (itens novos só com o percentual) → "Continuar" → senha → "Substituir autorização". O aviso abaixo da senha diz "A confirmação gravará o novo percentual no REPTEC, substituindo a autorização atual dos itens indicados." e vale com ou sem o acompanhamento ligado.
- **Fluxos alternativos:** A1. Cancelar no aviso ou na senha: nada é gravado. A2. Outro usuário autorizou o item depois que a tela foi carregada: o envio sem `confirmReplacement` recebe `409`, o modal volta ao aviso com a mensagem "Outro usuário autorizou um ou mais itens enquanto você editava. Confira os percentuais e confirme novamente." e a senha é pedida de novo.
- **Exceções:** mensagem do `409`: "Este pedido já possui autorização para um ou mais itens."; demais como RF-008/RF-009.
- **Pós-condições:** o registro é sobrescrito (percentual, responsável, retrato dos dados e `created_at`). Com a chave `ERP_FOLLOWUP_ENABLED` desligada (padrão), o valor anterior não é mantido; ligada, a confirmação fica em `sacp.authorization_events` com o percentual anterior, e o acompanhamento no Cigam traz "alterada de X% para Y%" (RN-012, RF-018).
- **RN relacionadas:** RN-012, RN-023.
- **Critérios de aceitação:** ver HU-AUT-05 em [historias-usuario.md](historias-usuario.md).
- **Evidências:** `server/domain/conflict.ts`; `server/application/authorizeItems.ts`; `server/infra/reptecRepository.ts` (`save`, modo `update`); `src/screens/OrderDetailScreen.tsx`; `src/components/ConfirmAuthorizationModal.tsx`.
- **Observação:** o modal de substituição lista todos os itens da solicitação; só os que já tinham comissão mostram "Atual" e "Novo" — `src/screens/OrderDetailScreen.tsx` (MUD-15).

### RF-011 — Exibir autorizações vigentes do pedido e dos itens

- **Objetivo:** mostrar quais itens já têm comissão registrada.
- **Atores:** Autorizador, Administrador.
- **Pré-condições:** detalhe do pedido carregado.
- **Entradas:** `authorizations[]` de cada item (`sacp.authorizations` pelo número do pedido).
- **Processamento:** associa as autorizações aos itens pela sequência.
- **Saídas:** no cartão do item, selo "Autorizado" (botão expansível com `aria-expanded`) que mostra "x% — responsável" e "Atualizada em dd/mm/aaaa hh:mm"; abaixo da lista, a seção "Autorizações atuais" com linha, descrição e percentual.
- **Exceções:** nenhuma específica (sem autorizações, a seção não aparece).
- **Pós-condições:** nenhuma.
- **RN relacionadas:** RN-007, RN-012.
- **Critérios de aceitação:** Dado um item autorizado, quando o pedido é aberto, então o selo e o percentual vigente aparecem.
- **Evidências:** `server/application/getOrderItems.ts`; `server/infra/reptecRepository.ts` (`listAuthorizations`); `src/components/ItemCard.tsx`; `src/components/AuthorizationSummary.tsx`.
- **Observação:** a hora em "Atualizada em" usa o fuso do navegador (`formatDateTime` sem `timeZone`), enquanto o relatório usa a hora de Brasília — Pendente de validação se a diferença é aceitável.

### RF-012 — Relatório de comissões com filtros

- **Objetivo:** permitir à equipe de apuração e aos gestores consultar as comissões lançadas.
- **Atores:** Consulta, Administrador. O Autorizador não acessa (403 `FORBIDDEN`; RN-028).
- **Pré-condições:** sessão válida; requisição do mesmo site (`Sec-Fetch-Site` diferente de `cross-site`).
- **Entradas (query de `GET /api/reports/commissions`):**

| Parâmetro | Tipo | Obrigatório | Regra |
|---|---|---|---|
| `from`, `to` | data `AAAA-MM-DD` | Sim | Data de lançamento, hora de Brasília; ≤ 366 dias; 2000–2100 |
| `representative` | texto | Não | Até 100 caracteres; trecho do código ou nome |
| `client` | texto | Não | Até 100 caracteres; trecho do código ou nome |

- **Processamento:** RN-017 e RN-023; até 5.001 linhas lidas para detectar o limite; ordenação por data do pedido (decrescente), número do pedido e sequência.
- **Saídas:** `{ rows[], limited, from, to }`; cada linha com pedido, linha, data do pedido, cliente, representante, material, especificador, descrição, quantidade, total do item, percentual, responsável e `authorized_at` (UTC).
- **Fluxo principal:** ao abrir, o relatório é gerado do dia 1º do mês até hoje (Brasília) → filtros → "Gerar relatório" ("Gerando…") → título "N item(ns) em M pedido(s)", período e cartões (10 por página) com "Lançada por <responsável> em dd/mm/aaaa hh:mm".
- **Fluxos alternativos:** A1. Mais de 5.000 itens: alerta "O período tem mais itens que o limite do relatório; só os primeiros N aparecem e a exportação fica bloqueada. Reduza o período ou use os filtros.".
- **Exceções:**

| Situação | Origem | Mensagem |
|---|---|---|
| Datas ausentes ou inválidas | Tela / 400 | "Informe a data inicial e a data final." e mensagens de período do RF-004 |
| Filtro longo | 400 `VALIDATION_ERROR` | "O filtro de representante deve ter no máximo 100 caracteres." (idem cliente) |
| Requisição de outro site | 403 `ORIGIN_NOT_ALLOWED` | "Origem da requisição não permitida." |
| Limite de consultas | 429 `RATE_LIMITED` | "Muitas tentativas. Tente novamente em alguns minutos." |
| Falha do banco | 503 `SERVICE_UNAVAILABLE` | "Relatório indisponível no momento. Tente novamente em instantes." |
| Sem resultados | Tela | "Nenhuma comissão lançada" / "Não há itens com comissão no período e filtros informados." |

- **Pós-condições:** nenhuma alteração de dados.
- **RN relacionadas:** RN-006, RN-014, RN-017, RN-023, RN-025, RN-027.
- **Critérios de aceitação:** ver HU-CON-01 em [historias-usuario.md](historias-usuario.md).
- **Evidências:** `server/application/commissionReport.ts`; `server/infra/reptecRepository.ts`; `server/http/routes.ts`; `src/screens/ReportScreen.tsx`; `src/lib/report.ts`; testes `server/application/commissionReport.test.ts`, `src/lib/report.test.ts`.

### RF-013 — Exportar o relatório em XLSX

- **Objetivo:** entregar o relatório em planilha para a apuração.
- **Atores:** Consulta, Administrador. O Autorizador não acessa (403 `FORBIDDEN`; RN-028).
- **Pré-condições:** relatório gerado com linhas e não limitado.
- **Entradas:** os mesmos filtros do **último relatório gerado** (não os editados depois).
- **Processamento:** `GET /api/reports/commissions.xlsx` refaz a consulta; se passar de 5.000 linhas, recusa; senão monta a planilha "Comissões" com 15 colunas (Pedido, Linha, Data do pedido, Cód. cliente, Cliente, Cód. representante, Representante, Código do material, Especificador, Descrição, Quantidade, Total do item (R$), Comissão (%), Autorizado por, Autorizado em), datas `dd/mm/aaaa` e data/hora na hora de Brasília. Textos são gravados como texto (nunca como fórmula).
- **Saídas:** arquivo `comissoes_<from>_a_<to>.xlsx` (`Content-Disposition: attachment`); evento `report.exported`.
- **Fluxo principal:** "Exportar XLSX" ("Exportando…") → download pelo navegador.
- **Exceções:**

| Situação | Origem | Mensagem |
|---|---|---|
| Sem linhas, carregando ou limitado | Tela | Botão desabilitado |
| Acima de 5.000 linhas | 400 `VALIDATION_ERROR` | "O relatório passou de 5.000 itens. Reduza o período ou use os filtros para exportar." |
| Falha | Tela | Mensagem da API acima dos resultados |

- **Pós-condições:** nenhuma alteração de dados.
- **RN relacionadas:** RN-017.
- **Critérios de aceitação:** Dado relatório limitado, então a exportação não é possível nem pela tela nem pela API.
- **Evidências:** `server/http/routes.ts`; `server/application/commissionReport.ts` (`REPORT_COLUMNS`, `commissionReportSheet`, `commissionReportFileName`); `server/infra/xlsx.ts`; `src/screens/ReportScreen.tsx`; teste `server/infra/xlsx.test.ts`.
- **Observação:** abertura no Microsoft Excel é Pendente de validação (o arquivo foi validado com a biblioteca openpyxl).

### RF-014 — Listar, buscar e ordenar usuários do SACP

- **Objetivo:** dar ao Administrador visão de quem acessa o SACP.
- **Atores:** Administrador.
- **Pré-condições:** perfil de nível mais alto ativo (RN-018).
- **Entradas:** busca (texto, sem diferenciar maiúsculas e acentos) e ordenação: "Nome (A–Z)", "Nome (Z–A)", "Perfil (maior nível)", "Ativos primeiro".
- **Processamento:** `GET /api/admin/users` (procedure `ACESSO_sp_ListarUsuarios`) e `GET /api/admin/profiles` (procedure `ACESSO_sp_ListarPerfis`, com `grantable` = nível ≤ nível do ator, lido sem cache). Busca e ordenação ocorrem no navegador.
- **Saídas:** cartões com iniciais, nome, login, selos "Você", "Ativo"/"Inativo", perfil e "Pessoa inativa"; contador "N usuário(s) cadastrado(s)/encontrado(s)".
- **Fluxo principal:** aba "Usuários" → lista → busca/ordenação → "Editar" em cartões editáveis.
- **Fluxos alternativos:** cartão não editável explica "Você não pode alterar seu próprio usuário." ou "Perfil acima do seu nível: somente quem tem nível igual ou maior pode alterá-lo.".
- **Exceções:** lista vazia: "Nenhum usuário cadastrado"; busca sem resultado: "Nenhum usuário encontrado" com "Limpar busca"; erro: mensagem com "Tentar novamente"; 403 da procedure (`52005`): "Apenas administradores do SACP podem gerenciar usuários."; 503: "Cadastro de acesso indisponível. Tente novamente em instantes.".
- **Pós-condições:** nenhuma; negações são registradas em `admin.denied`.
- **RN relacionadas:** RN-018.
- **Critérios de aceitação:** ver HU-ADM-01.
- **Evidências:** `server/http/adminRoutes.ts`; `server/application/adminUsers.ts`; `server/infra/accessAdminRepository.ts`; `src/screens/UsersScreen.tsx`; `src/lib/adminUsers.ts`; testes `server/application/adminUsers.test.ts`, `src/lib/adminUsers.test.ts`.

### RF-015 — Cadastrar usuário a partir do cadastro de usuários do Cigam

- **Objetivo:** liberar acesso ao SACP para um usuário existente no Cigam.
- **Atores:** Administrador; Cigam (`GEUSUARI`, leitura); cadastro central.
- **Pré-condições:** RN-018; existir perfil concedível ("Novo usuário" fica desabilitado sem ele).
- **Entradas:**

| Campo | Tipo | Obrigatório | Regra |
|---|---|---|---|
| Usuário do Cigam | combobox de busca | Sim | 2 a 60 caracteres; até 20 resultados; escolha obrigatória na lista |
| Nome completo | texto | Sim | 3 a 200 caracteres; pré-preenchido com o nome do Cigam |
| Perfil | lista | Sim | Somente perfis concedíveis |
| Observação | texto longo | Não | Até 500 caracteres |

- **Processamento:** busca `GET /api/admin/cigam-users?q=` (só código, login e nome; marca `registered` e `validLogin`); `POST /api/admin/users` valida o corpo, confere o login no `GEUSUARI` com leitura confirmada (RN-024) e chama `ACESSO_sp_CadastrarUsuario`. Em homônimo, devolve `409 PERSON_CONFIRMATION_REQUIRED` com `candidates`.
- **Saídas:** `201` com `{ user }`; mensagem "Usuário {nome} ({login}) cadastrado com sucesso."; evento `admin.user_created`; cache de acesso do login descartado.
- **Fluxo principal:** "Novo usuário" → buscar e escolher usuário → revisar nome, perfil e observação → "Cadastrar usuário" ("Cadastrando…").
- **Fluxos alternativos:**
  - A1. Homônimo: modal "É a mesma pessoa?" lista candidatos (projetos e login no SACP, se houver) com "Sim, é esta pessoa" (envia `personId`), "É outra pessoa com o mesmo nome" (envia `createNewPerson: true`) ou "Voltar e corrigir os dados".
  - A2. "Trocar" limpa o usuário escolhido.
  - A3. Nome com 30 caracteres ou mais: dica "O Cigam guarda só 30 caracteres; complete o nome se estiver cortado.".
- **Exceções:**

| Situação | HTTP / `code` | Mensagem |
|---|---|---|
| Busca com menos de 2 ou mais de 60 caracteres | 400 `VALIDATION_ERROR` | "Informe ao menos 2 letras do login ou do nome." |
| Usuário já no SACP / login fora do padrão | Tela | Opção desabilitada: "Já cadastrado no SACP" / "Login fora do padrão; não pode ser cadastrado" |
| Corpo inválido | 400 `VALIDATION_ERROR` | "Dados inválidos. Revise as informações." |
| Login inexistente no Cigam | 400 `CIGAM_USER_NOT_FOUND` | "Login não encontrado no Cigam. Escolha o usuário na busca." |
| Cigam indisponível | 503 `SERVICE_UNAVAILABLE` | "Cigam indisponível. Tente novamente em instantes." |
| Perfil inexistente ou inativo | 400 `INVALID_PROFILE` | "Perfil inexistente ou inativo." |
| Pessoa inexistente ou inativa | 400 `INVALID_PERSON` | "Pessoa inexistente ou inativa." |
| Perfil acima do nível do ator | 403 `LEVEL_NOT_ALLOWED` | "Você só pode conceder perfis de nível igual ou menor que o seu." |
| Login já cadastrado | 409 `LOGIN_EXISTS` | "Este login já está cadastrado no SACP." |
| Pessoa já com login no SACP | 409 `PERSON_ALREADY_IN_PROJECT` | "Esta pessoa já tem um login no SACP." |
| Corrida de gravação | 409 `ALREADY_REGISTERED` | "Este login ou esta pessoa já está cadastrado no SACP." |
| Homônimo | 409 `PERSON_CONFIRMATION_REQUIRED` | "Já existe uma pessoa com esse nome. Confirme se é a mesma pessoa." |
| Limite de buscas | 429 `RATE_LIMITED` | "Muitas tentativas. Tente novamente em alguns minutos." |
| Validação na tela | Tela | "Escolha o usuário do Cigam na busca."; "Informe o nome completo (ao menos 3 letras)."; "O nome pode ter no máximo 200 caracteres."; "Escolha um perfil." |

- **Pós-condições:** usuário e, se nova, pessoa gravados no cadastro central, com registro em `ACESSO_Historico`.
- **RN relacionadas:** RN-018, RN-024, RN-027.
- **Critérios de aceitação:** ver HU-ADM-02.
- **Evidências:** `server/application/adminUsers.ts`; `server/infra/cigamUserDirectory.ts`; `server/infra/accessAdminRepository.ts` (`PROCEDURE_ERRORS`); `sql/migrations/003_acesso_gestao_usuarios.sql`; `src/components/UserFormModal.tsx`; `src/components/CigamUserPicker.tsx`; `src/lib/cigamUsers.ts`.
- **Observação:** a rota `GET /api/admin/people` existe e está protegida, mas não é chamada pela interface atual (os candidatos chegam no `409`).

### RF-016 — Alterar acesso de usuário

- **Objetivo:** trocar perfil, desativar ou reativar um usuário.
- **Atores:** Administrador.
- **Pré-condições:** RN-018; usuário-alvo editável (não é o próprio ator e tem nível ≤ ao do ator).
- **Entradas:**

| Campo | Tipo | Obrigatório | Regra |
|---|---|---|---|
| Perfil | lista | Não* | Somente concedíveis; o atual, se indisponível, aparece como "(indisponível)" |
| Usuário ativo | caixa de seleção | Não* | — |
| Motivo da alteração | texto longo | Não | Até 500 caracteres; substitui a observação atual e vai para o histórico |

  \* Ao menos perfil ou situação deve mudar ("Salvar alterações" fica desabilitado sem mudança).
- **Processamento:** a interface envia só o que mudou (`PATCH /api/admin/users/:login`); desativação ou redução de perfil exigem confirmação na tela; a procedure `ACESSO_sp_AlterarUsuario` aplica as regras de RN-018.
- **Saídas:** `200` com `{ user }`; "Acesso de {nome} atualizado com sucesso."; evento `admin.user_updated`; cache de acesso do alvo descartado (a sessão do alvo é invalidada por RN-022).
- **Fluxo principal:** "Editar" → ajustar → "Salvar alterações" → (se desativar/reduzir) "Confirmar alteração" com resumo ("desativar o usuário: ele perderá o acesso ao SACP"; "reduzir o perfil de X para Y").
- **Exceções:**

| Situação | HTTP / `code` | Mensagem |
|---|---|---|
| Corpo inválido ou sem mudança informada | 400 `VALIDATION_ERROR` | "Dados inválidos. Revise as informações." |
| Nada a alterar (procedure) | 400 `VALIDATION_ERROR` | "Informe o novo perfil ou a situação." |
| Alterar o próprio acesso | 403 `SELF_CHANGE_NOT_ALLOWED` | "Você não pode alterar o seu próprio acesso." |
| Alvo com nível maior | 403 `LEVEL_NOT_ALLOWED` | "Você não pode alterar um usuário de nível maior que o seu." |
| Perfil acima do nível | 403 `LEVEL_NOT_ALLOWED` | "Você só pode conceder perfis de nível igual ou menor que o seu." |
| Usuário inexistente | 404 `USER_NOT_FOUND` | "Usuário não encontrado no SACP." |
| Mesmo perfil e situação | 409 `NO_CHANGE` | "O usuário já está com esse perfil e situação." |
| Último administrador ativo | 409 `LAST_ADMIN` | "O SACP precisa de pelo menos um administrador ativo." |

- **Pós-condições:** alteração gravada com autor e data (UTC) e registrada em `ACESSO_Historico`.
- **RN relacionadas:** RN-018, RN-022.
- **Critérios de aceitação:** ver HU-ADM-03.
- **Evidências:** `server/application/adminUsers.ts` (`updateAdminUser`, `parseChanges`); `server/http/adminRoutes.ts`; `sql/migrations/003_acesso_gestao_usuarios.sql` (`ACESSO_sp_AlterarUsuario`); `src/components/UserEditModal.tsx`; `src/lib/adminUsers.ts` (`classifyEdit`).

### RF-017 — Verificação de saúde da API

- **Objetivo:** permitir verificar se a API alcança os dois bancos.
- **Atores:** TI / monitoramento (sem sessão).
- **Pré-condições:** nenhuma.
- **Entradas:** `GET /api/health`.
- **Processamento:** executa `SELECT 1` no REPTEC e no CIGAM em paralelo.
- **Saídas:** `200 { "status": "ok", "databases": { "reptec": "ok", "cigam": "ok" } }` ou `503 { "status": "degraded", ... }` com `unavailable` no banco com falha.
- **Exceções:** nenhuma além do `503` descrito.
- **Pós-condições:** nenhuma.
- **RN relacionadas:** —.
- **Critérios de aceitação:** Dado o CIGAM indisponível, então a resposta é `503` com `cigam: "unavailable"`.
- **Evidências:** `server/http/routes.ts`; `server/infra/db.ts`. O monitoramento que consome esta rota é tratado em [../07-infraestrutura-implantacao/monitoramento.md](../07-infraestrutura-implantacao/monitoramento.md).

### RF-018 — Registrar histórico e acompanhamento do item no Cigam

- **Objetivo:** guardar cada confirmação de comissão como histórico e deixar o registro visível no Cigam, no acompanhamento do item do pedido (ERS RF033 e campo "Acompanhamento", §10).
- **Atores:** Autorizador, Administrador (ao confirmar); worker de envio dentro da API; banco REPTEC; banco CIGAM (`dbo.GEACOMP`, escrita).
- **Pré-condições:** `ERP_FOLLOWUP_ENABLED=true` (padrão `false`) e `PUBLIC_LINK_BASE_URL` válido (em produção, `https` e `TRUST_PROXY` configurado; sem isso a API não inicia); migração `004_acompanhamento_cigam.sql` aplicada no REPTEC; usuário de banco do SACP no Cigam com `INSERT` em `dbo.GEACOMP`.
- **Entradas:** cada item gravado pelo RF-009 (retrato dos dados, percentual, percentual anterior quando há substituição, código e nome de quem confirmou e data/hora).
- **Processamento:**
  1. **Na confirmação** (mesma transação do RF-009): para cada item, gera um token de link de 256 bits, grava um evento imutável em `sacp.authorization_events` (retrato, percentual, percentual anterior, responsável, data e o SHA-256 do token) e uma linha na fila `sacp.erp_followups`. Se algo falhar, nada é gravado.
  2. **Depois da confirmação** (worker em `server/application/erpFollowupWorker.ts`, iniciado em `server/index.ts`): a cada `ERP_FOLLOWUP_INTERVAL_MS` (padrão 60 s), reserva um lote de até 5 pendências por 5 minutos e grava o acompanhamento do item em `dbo.GEACOMP` com `Tipo_acompanham = 'I'`, o assunto ("SACP - Comissão 2,50% autorizada" ou "SACP - Comissão alterada de 1,50% para 2,50%"), o histórico e o link (RF-019).
  3. **Duplicidade:** o `INSERT` só acontece se não existir acompanhamento do mesmo cliente, pedido, item, tipo e link (`IF NOT EXISTS`).
  4. **Falhas:** erro no Cigam gera nova tentativa depois de 1 min, 5 min, 15 min, 1 h e depois a cada 6 h, até 20 tentativas (cerca de 4 dias), e então `status = 'failed'`; dado que não cabe no Cigam (por exemplo, código de usuário com mais de 3 caracteres) falha na hora, sem tentar gravar.
- **Saídas:** acompanhamento no Cigam; `status = 'sent'` na fila. A resposta da confirmação (RF-009) não muda.
- **Fluxo principal:** usuário confirma a comissão (RF-008/RF-009) → evento e fila gravados → em até cerca de um intervalo, o acompanhamento aparece no item do pedido no Cigam.
- **Fluxos alternativos:**
  - A1. Cigam indisponível: a comissão fica salva no REPTEC e o envio é repetido conforme o passo 4.
  - A2. Reenvio de um item que falhou ou revogação de links: feitos por SQL no REPTEC (SSMS), conforme [acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md), seções 5 e 6. A aplicação não tem tela para isso.
  - A3. Chave desligada: nada é gravado no histórico nem na fila; vale a substituição sem histórico (RN-012).
- **Exceções:** não há mensagem ao usuário. Os erros ficam nos logs `erp_followup.retry`, `erp_followup.gave_up`, `erp_followup.invalid`, `erp_followup.queue_update_failed` e `erp_followup.batch_failed`, só com códigos de erro, sem dados do pedido nem o link.
- **Pós-condições:** é a única escrita do SACP no Cigam (RN-016). O histórico em `sacp.authorization_events` não é alterado pela aplicação.
- **RN relacionadas:** RN-011, RN-012, RN-016, RN-023.
- **Critérios de aceitação:**
  - Dada a chave ligada, quando um item é confirmado, então existem um evento e uma linha na fila gravados na mesma transação da autorização.
  - Dado o Cigam indisponível, quando o worker tenta gravar, então a pendência volta para nova tentativa e, depois de 20 tentativas, fica como falha definitiva.
  - Dada a chave desligada, então nenhuma linha é gravada em `sacp.authorization_events` nem em `sacp.erp_followups`.
- **Evidências:** `server/application/authorizeItems.ts`; `server/infra/reptecRepository.ts` (`recordEvent`); `server/application/erpFollowupWorker.ts`; `server/infra/followupQueueRepository.ts`; `server/infra/cigamFollowupWriter.ts`; `server/domain/followup.ts`; `server/config/env.ts`; `sql/migrations/004_acompanhamento_cigam.sql`; testes `server/domain/followup.test.ts`, `server/application/erpFollowupWorker.test.ts`, `server/application/authorizeItems.test.ts`, `server/config/env.test.ts`.
- **Situação:** implementado e desligado por padrão. Foi configurado só em teste local, apontando para o banco de homologação do Cigam; a gravação real na `GEACOMP` **não foi conferida**. Ligar em produção depende da validação com o suporte do ERP (`Campo26`/`Campo39` e a trigger de CRM da `GEACOMP`), da permissão de `INSERT` pelo DBA e da publicação do domínio público. Desenho completo em [acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md).

### RF-019 — Link público da comissão (sem login)

- **Objetivo:** permitir que quem lê o acompanhamento no Cigam abra os detalhes da linha autorizada sem entrar no SACP.
- **Atores:** qualquer pessoa com o link (sem sessão); a decisão do negócio (2026-12-14) é que quem chega ao link já passou pelo controle de acesso do Cigam.
- **Pré-condições:** `ERP_FOLLOWUP_ENABLED=true`; evento gravado pelo RF-018; página `/comissao/` publicada no domínio público.
- **Entradas:** link `https://<domínio público>/comissao/#<token>`. O token fica no fragmento (`#`), que o navegador não envia ao servidor; a página manda o token no corpo de `POST /api/public/commission-view` (`{ "token": "<token>" }`).
- **Processamento:** valida o formato do token, calcula o SHA-256 e busca o evento pelo hash (o banco não guarda o token); recusa link revogado; informa se a comissão foi substituída depois (`supersededAt`). Limites por IP: 30 tokens inválidos e 300 consultas a cada 15 minutos. Respostas com `Cache-Control: no-store`, `Referrer-Policy: no-referrer` e `X-Robots-Tag: noindex`. O token não vai para o log.
- **Saídas:** `200` com só a linha do token, como foi confirmada: pedido, item, data do pedido, cliente, representante, material, especificador, descrição, quantidade, total do item, percentual, percentual anterior, nome de quem lançou, data da confirmação e `supersededAt`. O código do usuário que confirmou não é exposto.
- **Fluxo principal:** usuário clica no link no acompanhamento do Cigam → "Carregando a comissão…" → card com "Pedido #…", "Emissão", selo do percentual ("Comissão autorizada"), cliente e representante, item, "Quantidade", "Total do item", "Percentual anterior" (quando houver) e "Lançada por … em …".
- **Fluxos alternativos:** A1. Comissão substituída depois: aviso "Comissão substituída" com a data da alteração; o card continua com a comissão daquela vez.
- **Exceções:**

| Situação | HTTP / `code` | Mensagem |
|---|---|---|
| Token malformado, inexistente ou revogado | 404 `NOT_FOUND` | "Link inválido ou indisponível." (a tela mostra "Link inválido ou indisponível" e orienta abrir o endereço completo a partir do acompanhamento no Cigam) |
| Chave `ERP_FOLLOWUP_ENABLED` desligada | 404 `NOT_FOUND` | A mesma mensagem, sem consultar o banco |
| Limite por IP | 429 `RATE_LIMITED` + `Retry-After` | "Muitas tentativas. Tente novamente em alguns minutos." (tela: "Muitas consultas em pouco tempo. Aguarde alguns minutos e tente novamente.") |
| Outra falha | Tela | "Não foi possível carregar a comissão" / "Serviço temporariamente indisponível. Tente novamente em instantes." com "Tentar novamente" |

- **Pós-condições:** nenhuma alteração de dados; consultas negadas são registradas em `public_link.not_found` e `public_link.rate_limited` (sem o token).
- **RN relacionadas:** RN-012, RN-016, RN-023.
- **Critérios de aceitação:**
  - Dado um link válido, então a página mostra só a linha daquele link.
  - Dado um token inválido, inexistente ou revogado, ou a chave desligada, então a resposta é o mesmo `404` genérico.
  - Dada uma comissão substituída depois do link, então a página mostra o aviso "Comissão substituída" e a comissão daquela vez.
- **Evidências:** `server/application/publicCommissionView.ts`; `server/application/linkToken.ts`; `server/http/routes.ts` (`/public/commission-view`); `server/infra/reptecRepository.ts` (`findPublicView`); `comissao/index.html`; `src/public/main.tsx`; `src/screens/PublicCommissionScreen.tsx`; testes `server/http/app.test.ts` ("link público"), `src/lib/publicCommission.test.ts`. Tela em [../03-processos-design/interfaces.md](../03-processos-design/interfaces.md), seção 10; contrato em [../04-arquitetura/api.md](../04-arquitetura/api.md), seção 6.5.
- **Situação:** implementado e desligado por padrão. A página foi redesenhada em 2026-12-15 e validada no navegador em 320, 360, 375, 412 px e desktop, com dados fictícios. Domínio público e HTTPS: Pendentes de validação. O link não expira; só é revogado por SQL. Riscos da rota pública em [../01-gestao/riscos.md](../01-gestao/riscos.md).

## 4. Planejado (não implementado)

As linhas de RF033 e do campo "Acompanhamento" ficam nesta tabela para registro: desde 2026-12-15 elas estão implementadas (RF-018 e RF-019), mas desligadas por padrão.

| Origem na ERS | Descrição | Status |
|---|---|---|
| Etapa 3 — RF040 | Relacionar itens autorizados às notas fiscais | Planejado |
| Etapa 3 — RF041 | Exibir informações de liquidações | Planejado |
| Etapa 3 — RF042 | Relatório integrado de pedidos, itens, autorizações, NF e liquidações | Planejado |
| ERS UC007 | Consultar faturamento e liquidação | Planejado |
| ERS RF013 | Verificar relação entre total faturado e total do pedido | Não implementado (prioridade "A validar" na ERS) |
| ERS RF033 | Identificar "acompanhamentos" gerados pela aplicação no ERP | Implementado (RF-018): o acompanhamento do item é gravado em `dbo.GEACOMP` com o assunto iniciado por "SACP -". Desligado por padrão (`ERP_FOLLOWUP_ENABLED=false`); gravação real no Cigam não testada |
| ERS §10 — campo "Acompanhamento" (integração ERP) | Registro estruturado de acompanhamento integrado ao ERP | Implementado (RF-018 e RF-019), nas mesmas condições da linha anterior |
| ERS RF032 | Relatório de "pedidos com autorizações diferenciadas" | Parcialmente atendido pelo RF-012 (relatório de itens com comissão > 0%); critério de "diferenciada" Pendente de validação |

## 5. Divergências em relação à ERS v1.0

| Tema | ERS v1.0 | Implementação | Evidência |
|---|---|---|---|
| Pesquisa | RN001: exclusivamente pelo número do pedido | Semana corrente por padrão, período, representante e cliente, além do número | `server/application/listOrders.ts` |
| Controles elegíveis | §18: `20`, `17`, `15`, `16`, `25` | `20`, `15`, `16`, `17`, `25`, `30`, `50`, `21`, `55`, `56`, `35`, `40` (RN-003), lendo só a linha principal do item (`Sequencia_dia = 0`) | `server/domain/eligibility.ts`; `server/infra/cigamRepository.ts` |
| Autorizador | RF003: inicialmente uma única pessoa | Perfis do cadastro central (Autorizador e Administrador) | `server/domain/roles.ts` |
| Relatório | Etapa 2 (futura); §18 diz que permanece futuro | Implementado para todos os perfis, com XLSX | `server/application/commissionReport.ts` |
| Reautenticação | Pendente ("senha ou sessão suficiente?") | Senha Cigam exigida a cada confirmação | `server/application/authorizeItems.ts` |
| Aplicação coletiva | Pendente ("todos ou apenas selecionados?") | Selecionados; sem seleção, todos | `src/screens/OrderDetailScreen.tsx` |
| Limites do percentual | Crítica: mínimo, máximo, zero, casas | 0 a 100, zero aceito, até 2 casas | `server/domain/percent.ts` |
| Pedido inexistente (CA002) | Mensagem de "não localizado" | Pesquisa vazia: "Nenhum pedido encontrado"; detalhe vazio: "Sem itens elegíveis" | `src/screens/OrderSearchScreen.tsx`; `src/screens/OrderDetailScreen.tsx` |
| Exclusões | Não previstas | Cliente `101` e prefixo `CT` excluídos | `server/domain/eligibility.ts` |
| Gestão de usuários | Não prevista | Tela Usuários para Administrador | `src/screens/UsersScreen.tsx` |
| Escrita no Cigam | §1, §18 e RN007: nenhuma escrita no Cigam | Com `ERP_FOLLOWUP_ENABLED=true`, inclusão do acompanhamento do item em `dbo.GEACOMP` (única escrita; RF-018). Desligado por padrão | `server/infra/cigamFollowupWriter.ts` |
| Histórico do percentual | §10 e §18: substituição sem histórico | Com a chave ligada, cada confirmação fica em `sacp.authorization_events`, com o percentual anterior; sem a chave, substituição sem histórico | `server/infra/reptecRepository.ts` (`recordEvent`) |
| Link público | Não previsto | Página sem login com a linha autorizada, aberta pelo acompanhamento no Cigam (RF-019) | `server/application/publicCommissionView.ts`; `src/screens/PublicCommissionScreen.tsx` |
