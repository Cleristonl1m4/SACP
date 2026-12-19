# Regras de negócio

| Informação | Valor |
|---|---|
| Documento | Regras de negócio |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.1 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-15 |
| Responsável | Pendente de validação |
| Classificação | Interno |

## Sumário

- [1. Objetivo e convenções](#1-objetivo-e-convenções)
- [2. Regras comerciais](#2-regras-comerciais)
- [3. Validações técnicas](#3-validações-técnicas)
- [4. Restrições de infraestrutura](#4-restrições-de-infraestrutura)
- [5. Detalhamento das regras](#5-detalhamento-das-regras)
- [6. Correspondência com as RN da ERS v1.0](#6-correspondência-com-as-rn-da-ers-v10)
- [7. Pendências de validação](#7-pendências-de-validação)

## 1. Objetivo e convenções

Este documento consolida as regras de negócio (RN) do SACP como aplicadas pelo código, pelos scripts SQL e pelas procedures do banco. Os requisitos funcionais (RF) que as aplicam estão em [requisitos-funcionais.md](requisitos-funcionais.md); a ERS (Especificação de Requisitos de Software) v1.0 está em [ers-v1.md](ers-v1.md).

- **Origem:** arquivo e símbolo onde a regra é aplicada (ou o documento de onde veio).
- **Status:** Confirmado | Inferido | Pendente de validação | Planejado | Não implementado.
- RN-001 a RN-018 seguem o catálogo provisório do projeto. RN-019 a RN-028 foram acrescentadas por este documento para regras encontradas no código e ainda não catalogadas.
- Uma regra pode aparecer em mais de uma categoria; ela é listada na categoria predominante.

## 2. Regras comerciais

| ID | Regra | Descrição | Origem | Status |
|---|---|---|---|---|
| RN-001 | Período padrão e limites da pesquisa | Sem filtros, a pesquisa lista pedidos de segunda-feira da semana corrente até hoje; período escolhido de até 366 dias; no máximo 1.000 pedidos (os mais recentes) | `server/infra/cigamRepository.ts` (`listOrders`); `server/domain/eligibility.ts` (`ORDER_PERIOD_LIMIT`); `server/application/period.ts` (`MAX_PERIOD_DAYS`) | Confirmado |
| RN-002 | Busca por número ignora o período | Com número informado, a busca vale para qualquer data (até hoje) e traz no máximo 100 pedidos (os mais recentes) | `server/application/listOrders.ts`; `server/infra/cigamRepository.ts`; `server/domain/eligibility.ts` (`ORDER_SEARCH_LIMIT`) | Confirmado |
| RN-003 | Itens elegíveis por controle | Só são apresentados e autorizados itens com `FAITEMPE.Controle` em {20, 15, 16, 17, 25, 30, 50, 21, 55, 56, 35, 40} e material existente em `ESMATERI`. De cada item, lê-se só a linha principal (`FAITEMPE.Sequencia_dia = 0`): a FAITEMPE guarda linhas adicionais da mesma `Sequencia` (`Sequencia_dia` 1, 2…), que duplicavam o item | `server/domain/eligibility.ts` (`ELIGIBLE_CONTROLS`); `server/infra/cigamRepository.ts` (`ELIGIBLE_ITEM_SQL`) | Confirmado (o significado de cada controle, e a linha `Sequencia_dia = 0` como principal, são Pendentes de validação com o suporte do ERP) |
| RN-004 | Pedido só com item elegível | Pedido sem itens, ou só com itens de outros controles, não aparece na pesquisa | `server/infra/cigamRepository.ts` (`HAS_ELIGIBLE_ITEM_SQL`) | Confirmado |
| RN-005 | Cliente 101 excluído | Pedidos com `FAPEDIDO.Cd_cliente` = 101 não aparecem, não têm itens exibidos e não podem ser autorizados | `server/domain/eligibility.ts` (`EXCLUDED_CUSTOMER_CODES`); `server/infra/cigamRepository.ts`; `server/application/authorizeItems.ts` | Confirmado (motivo Pendente de validação) |
| RN-006 | Prefixo `CT` excluído | Pedidos cujo número começa com `CT` ficam fora da pesquisa, dos itens, do relatório e da autorização | `server/domain/eligibility.ts` (`EXCLUDED_ORDER_PREFIXES`); `server/infra/cigamRepository.ts`; `server/infra/reptecRepository.ts` (`COMMISSION_REPORT_SQL`); `server/application/authorizeItems.ts` | Confirmado (motivo Pendente de validação) |
| RN-007 | Chave do item | A autorização é identificada por `Cd_pedido` + `Sequencia`; há no máximo uma autorização vigente por item | `sql/migrations/001_create_sacp_schema.sql` (`UQ_authorizations_order_item`); `server/application/getOrderItems.ts` | Confirmado |
| RN-008 | Percentual é a comissão final | O valor informado é a comissão acordada/final do item, não um acréscimo; o SACP não consulta comissão anterior do ERP | ERS §5.1; `src/screens/OrderDetailScreen.tsx` (rótulo "Comissão acordada (%)") | Confirmado |
| RN-011 | Registro por item; coletiva em transação | Cada item gera um registro; a confirmação de vários itens é gravada numa transação única (tudo ou nada) | `server/application/authorizeItems.ts`; `server/infra/reptecRepository.ts` (`transaction`) | Confirmado |
| RN-012 | Substituição só com confirmação | Item já autorizado exige confirmação explícita; a substituição sobrescreve percentual, responsável, retrato dos dados e data em `sacp.authorizations`. Com `ERP_FOLLOWUP_ENABLED=true`, cada confirmação (inclusive o percentual anterior) fica também em `sacp.authorization_events`; sem a chave, o valor anterior não é mantido | `server/application/authorizeItems.ts`; `server/infra/reptecRepository.ts` (`save`, modo `update`) | Confirmado |
| RN-014 | Perfis e permissões | Consulta: só relatório (e XLSX). Autorizador: pesquisa só pelo número completo do pedido, itens e autorização, sem relatório (RN-028). Administrador: lista e todos os filtros de pedidos, itens, autorização, relatório e gestão de usuários | `server/domain/roles.ts`; `server/http/middlewares.ts`; `src/lib/roles.ts`; `docs/CADASTRO_DE_PERMISSOES.md` §3 | Confirmado |
| RN-016 | Escrita no Cigam só no acompanhamento | O SACP lê o Cigam (pedidos, itens, usuários) e grava no REPTEC. A única escrita no Cigam é a inclusão do acompanhamento do item em `dbo.GEACOMP`, com `ERP_FOLLOWUP_ENABLED=true` ([acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md)) | `server/application/ports.ts` (`CigamRepository`, `CigamUserDirectory`, `CigamFollowupWriter`); `server/infra/cigamRepository.ts`; `server/infra/cigamUserDirectory.ts`; `server/infra/cigamFollowupWriter.ts` | Confirmado (o usuário de banco do Cigam tem mais privilégio que o necessário: ver [banco-dados.md](../04-arquitetura/banco-dados.md), seção 11) |
| RN-017 | Regras do relatório | Só comissão > 0%; um registro por item (último lançamento); filtro pela data de lançamento na hora de Brasília; padrão do dia 1º do mês até hoje; ≤ 366 dias; ≤ 5.000 linhas; XLSX bloqueado quando limitado | `server/application/commissionReport.ts`; `server/infra/reptecRepository.ts`; `server/http/routes.ts`; `src/lib/report.ts` (`defaultReportFilters`) | Confirmado |
| RN-018 | Gestão de usuários | Só administrador ativo do perfil de nível mais alto gerencia; concede e altera apenas até o próprio nível; não altera quem tem nível maior; não altera o próprio acesso; o projeto nunca fica sem administrador ativo; homônimo exige confirmação; login único no projeto e uma pessoa por projeto; tudo vai para `ACESSO_Historico`; não há exclusão (desativar em vez de apagar) | `sql/migrations/003_acesso_gestao_usuarios.sql`; `server/application/adminUsers.ts`; `server/infra/accessAdminRepository.ts`; `docs/CADASTRO_DE_PERMISSOES.md` §4.2 | Confirmado |
| RN-028 | Restrições do Autorizador | (a) Pesquisa: o Autorizador não vê a lista de pedidos da semana nem de um período e não usa os filtros de período, representante e cliente; a tela mostra só o campo Pedido e nada é listado antes da busca. A busca é pelo **número completo** (igualdade, não trecho), para que um trecho como "3" não liste os pedidos recentes. Na API, `GET /api/orders` sem número responde 400 "Informe o número do pedido." e os demais filtros são ignorados. (b) Relatório: o Autorizador não acessa o relatório de comissões nem o XLSX; a aba some e a API responde 403. A lista, os filtros e o relatório ficam com o Administrador (o relatório também com o Consulta) | `server/domain/roles.ts` (`canBrowseOrders`, `canViewReport`); `server/application/listOrders.ts` (`numberOnly`); `server/infra/cigamRepository.ts` (`exactNumber`); `server/http/middlewares.ts` (`reportReader`); `server/http/routes.ts`; `src/lib/roles.ts`; `src/App.tsx`; `src/screens/OrderSearchScreen.tsx` | Confirmado (decisão do gestor do produto em 2026-12-14) |
| RN-023 | Retrato dos dados na autorização | Ao gravar, o SACP copia do Cigam cliente, representante, data e total do pedido, material, descrição, especificador, quantidade, preço e total do item, além do responsável (código e nome Cigam) e da data/hora UTC; o relatório usa esse retrato, sem reler o Cigam | `server/infra/reptecRepository.ts` (`save`, `COMMISSION_REPORT_SQL`); `sql/migrations/001_create_sacp_schema.sql` | Confirmado |

## 3. Validações técnicas

| ID | Regra | Descrição | Origem | Status |
|---|---|---|---|---|
| RN-009 | Faixa do percentual | Número finito entre 0 e 100, inclusive, com no máximo 2 casas decimais; na tela aceita vírgula ou ponto e recusa separador de milhar | `server/domain/percent.ts` (`isValidPercent`); `src/lib/percent.ts` (`parsePercent`); `sql/migrations/001_create_sacp_schema.sql` (`CK_authorizations_percentage`, `decimal(5,2)`) | Confirmado |
| RN-010 | Reautenticação obrigatória; senha nunca armazenada | Toda confirmação exige a senha Cigam, verificada na API do Cigam com o login da sessão e a mesma identidade (`Codigo`); a senha não é gravada em sessão, banco ou log | `server/application/authorizeItems.ts`; `server/infra/session.ts` (payload sem senha); `server/infra/logger.ts`; `src/components/ConfirmAuthorizationModal.tsx` (limpa o campo a cada envio) | Confirmado |
| RN-013 | Acesso pelo cadastro central, falha fechada | Perfil lido de `dbo.ACESSO_vw_SACP` pelo login devolvido pelo Cigam; libera só com linha, `AcessoLiberado = 1` e perfil conhecido; ausente, inativo, desconhecido ou erro de leitura bloqueia | `server/application/access.ts` (`resolveAccess`); `server/infra/accessRepository.ts`; `server/domain/roles.ts` (`roleFromProfile`) | Confirmado |
| RN-015 | Acesso relido na confirmação | Na gravação de comissão o cadastro é lido de novo, sem cache: acesso revogado ou rebaixado após o login impede a gravação | `server/application/authorizeItems.ts` (`resolveRole(deps.access, ...)`) | Confirmado |
| RN-019 | Elegibilidade revalidada na confirmação | Antes de gravar, os itens são relidos no Cigam com leitura confirmada; se algum não existir, não for elegível ou pertencer a pedido excluído, toda a solicitação é recusada | `server/application/authorizeItems.ts`; `server/infra/cigamRepository.ts` (`findEligibleItems`, sem `NOLOCK`) | Confirmado |
| RN-020 | Composição da solicitação de autorização | Uma solicitação contém de 1 a 500 itens, todos do mesmo pedido, sem sequência repetida; número do pedido com letras e dígitos (até 20); sequência numérica com parte decimal opcional (até 40) | `server/application/authorizeItems.ts` (`parseEntries`); `server/domain/validation.ts` | Confirmado |
| RN-021 | Login somente com usuário Cigam | O campo de login recusa qualquer valor com "@" (e-mail) antes de chamar o Cigam; a chave de acesso é o `LoginUsuario` devolvido pelo Cigam, em maiúsculas e sem espaços nas pontas, com letras, números, ponto, hífen e sublinhado (até 100) | `server/application/login.ts`; `server/domain/validation.ts` (`looksLikeEmail`, `isValidCigamLogin`); `server/domain/roles.ts` (`accessLoginKey`); `src/screens/LoginScreen.tsx` | Confirmado |
| RN-022 | Revalidação do acesso durante a sessão | A cada requisição autenticada o acesso é relido (cache de até 60 s por login); acesso revogado encerra a sessão; sessão emitida antes de `AcessoAlteradoEm` (tolerância de 30 s) é descartada; após alteração pela tela Usuários o cache do alvo é descartado na hora | `server/application/access.ts` (`createRoleChecker`); `server/http/middlewares.ts` (`createAuth`, `CLOCK_SKEW_MS`); `server/http/adminRoutes.ts` (`checkRole.forget`) | Confirmado |
| RN-024 | Cadastro exige usuário existente no Cigam | O login a cadastrar precisa existir no `GEUSUARI` (conferido com leitura confirmada, sem equivalência de acento); com o Cigam indisponível o cadastro não é feito; usuários já cadastrados ou com login fora do padrão não podem ser escolhidos | `server/application/adminUsers.ts` (`createAdminUser`, `searchCigamUsers`); `server/infra/cigamUserDirectory.ts` (`FIND_USER_SQL`); `src/lib/cigamUsers.ts` (`disabledReason`) | Confirmado |
| RN-025 | Limites de filtros e datas | Filtro de número até 20 caracteres; representante e cliente até 100; datas `AAAA-MM-DD` válidas entre 2000 e 2100, inicial ≤ final; curingas do `LIKE` tratados como texto | `server/domain/validation.ts` (`FILTER_LIMITS`, `escapeLike`); `server/application/period.ts`; `server/application/listOrders.ts`; `server/application/commissionReport.ts` | Confirmado |

## 4. Restrições de infraestrutura

| ID | Regra | Descrição | Origem | Status |
|---|---|---|---|---|
| RN-026 | Leitura sem bloqueio para exibição | Pesquisa e itens do pedido leem o Cigam com `NOLOCK` (podem mostrar pedido em edição ainda não gravado); a confirmação lê só dados gravados; leituras repetem até 2 vezes em deadlock (1205) ou erro 601 | `server/infra/cigamRepository.ts` (`NOLOCK`, `withDeadlockRetry`); `server/infra/retry.ts` | Confirmado |
| RN-027 | Limites de tentativas | Janela de 15 min: login — 30 falhas por IP, 5 por IP + usuário, 30 negações de acesso por IP + usuário; senha de confirmação — 5 falhas por usuário e 30 por IP; buscas de administração — 60 por ator; relatório (tela e XLSX) — 60 por usuário. Acima do limite: `429` com `Retry-After`. Os contadores ficam em memória, por instância | `server/app.ts` (`WINDOW_MS`, `limiters`); `server/http/routes.ts`; `server/http/adminRoutes.ts`; `server/http/rateLimit.ts` | Confirmado |

## 5. Detalhamento das regras

### RN-001 e RN-002 — Período e limites da pesquisa

- A segunda-feira e o "hoje" são calculados pelo relógio do servidor SQL do CIGAM (`GETDATE()`), não pelo navegador.
- O limite é detectado buscando um pedido a mais (`TOP (limite + 1)`); quando ultrapassado, a resposta traz `limited: true` e a tela avisa.
- A busca por número é por trecho (`LIKE %valor%`), não por igualdade: "1234" encontra "123456". Com número, o filtro de data só limita a pedidos até hoje (`Dt_pedido < amanhã`).
- Se apenas uma das datas for enviada à API, a validação falha (ambas são exigidas juntas); a tela só envia o período quando as duas estão preenchidas.

### RN-003 — Itens elegíveis

- A ERS registrou os controles `20`, `17`, `15`, `16` e `25`; o código inclui também `30` e `50` e, desde 2026-12-14, `21`, `55`, `56`, `35` e `40`. A inclusão é Confirmada no código; a justificativa de negócio é Pendente de validação.
- A ERS pede excluir itens cancelados (RN004 da ERS). A implementação não tem regra explícita de "cancelado": a exclusão acontece pelo filtro de controle. Que os controles fora da lista correspondem a itens cancelados é **Inferido** e Pendente de validação.

### RN-012 e RN-023 — Substituição e retrato

- A substituição atualiza o registro existente; por isso o relatório mostra o último lançamento, com responsável e data da substituição.
- Com o acompanhamento ligado, o link público de uma confirmação substituída continua mostrando a comissão daquela vez, com o aviso "Comissão substituída".
- Itens autorizados com 0% ficam gravados e aparecem no detalhe do pedido como "Autorizado", mas não entram no relatório (RN-017).

### RN-014 — Perfis

| Perfil | Nível no cadastro | Telas |
|---|---|---|
| Consulta | 10 | Relatório |
| Autorizador | 20 | Pedidos (busca pelo número completo, detalhe, autorização); sem Relatório |
| Administrador | 30 | Pedidos, Relatório e Usuários |

Níveis conforme `sql/migrations/002_acesso_usuario_sistema.sql` e `docs/CADASTRO_DE_PERMISSOES.md` §3. A grafia do perfil precisa ser exata (`roleFromProfile`).

### RN-018 — Gestão de usuários (códigos da procedure)

| Regra | Nº do erro | Resposta da API |
|---|---|---|
| Só administrador ativo de nível máximo | 52005 | 403 "Apenas administradores do SACP podem gerenciar usuários." |
| Perfil concedido ≤ nível do ator | 52006 | 403 `LEVEL_NOT_ALLOWED` |
| Alvo com nível > ator | 52013 | 403 `LEVEL_NOT_ALLOWED` |
| Não altera o próprio acesso | 52011 | 403 `SELF_CHANGE_NOT_ALLOWED` |
| Último administrador ativo | 52015 | 409 `LAST_ADMIN` |
| Login já cadastrado | 52007 | 409 `LOGIN_EXISTS` |
| Pessoa já tem login no projeto | 52009 | 409 `PERSON_ALREADY_IN_PROJECT` |
| Homônimo sem confirmação | 52016 | 409 `PERSON_CONFIRMATION_REQUIRED` (com candidatos) |
| Sem mudança | 52014 | 409 `NO_CHANGE` |
| Nada informado para alterar | 52010 | 400 |
| Usuário inexistente | 52012 | 404 `USER_NOT_FOUND` |
| Perfil inexistente ou inativo | 52004 | 400 `INVALID_PROFILE` |
| Pessoa inexistente ou inativa | 52008 | 400 `INVALID_PERSON` |
| Login fora do padrão | 52001 | 400 |
| Nome ausente / curto | 52002 / 52017 | 400 |

Outras regras da gestão:

- O ator (`@ConcedidoPor`) é sempre o login da sessão, nunca um valor do corpo (`server/http/adminRoutes.ts`, `actorOf`).
- Login e nome são gravados em maiúsculas; a migração 003 impõe login em maiúsculas por `CHECK`.
- A observação informada na alteração substitui a atual (`ISNULL(@Observacao, [Observacao])`) e vai para o histórico; observação vazia mantém a atual.
- Na tela, desativar ou reduzir o perfil exige confirmação adicional (`src/lib/adminUsers.ts`, `classifyEdit`).
- A regra do último administrador (52015) é defensiva: como o ator precisa ser administrador ativo e não pode alterar a si mesmo, ele próprio conta como outro administrador ativo; pela aplicação, a situação é **Inferida** como inalcançável em condições normais (pode ocorrer, por exemplo, com alterações diretas no banco).

## 6. Correspondência com as RN da ERS v1.0

| RN da ERS | Texto na ERS | Situação | RN atual | Evidência |
|---|---|---|---|---|
| RN001 | Pesquisa exclusivamente pelo número do pedido | **Superada** — pesquisa também por semana corrente, período, representante e cliente | RN-001, RN-002 | `server/application/listOrders.ts`; `server/infra/cigamRepository.ts` |
| RN002 | Autorização vinculada ao item | **Mantida** | RN-007 | `sql/migrations/001_create_sacp_schema.sql` |
| RN003 | Aplicação coletiva gera registros individuais | **Mantida** (acrescida de transação única) | RN-011 | `server/application/authorizeItems.ts` |
| RN004 | Itens cancelados não recebem autorização | **Alterada** — implementada por lista de controles elegíveis; equivalência com "cancelado" é Inferida | RN-003 | `server/domain/eligibility.ts` |
| RN005 | Itens podem ter percentuais distintos | **Mantida** | RN-009 (validação por item) | `src/screens/OrderDetailScreen.tsx`; `server/application/authorizeItems.ts` |
| RN006 | Somente usuários autorizados registram comissões | **Mantida e detalhada** — perfis Autorizador e Administrador, cadastro central, reautenticação e releitura do acesso | RN-010, RN-013, RN-014, RN-015 | `server/http/middlewares.ts` (`authorizer`); `server/application/authorizeItems.ts` |
| RN007 | Não gravar nem alterar dados no Cigam | **Mantida** | RN-016 | `server/application/ports.ts` |
| RN008 | Não reprocessar comissões | **Mantida** — não há cálculo nem reprocessamento de comissão no código (Inferido pela ausência) | RN-008 | Ausência de rotina de cálculo em `server/` |
| RN009 | Gravar no REPTEC com chave do pedido e sequência | **Mantida** | RN-007 | `sql/migrations/001_create_sacp_schema.sql` |
| RN010 | Não gravar na capa durante o MVP | **Mantida** — só há gravação por item | RN-011 | `server/infra/reptecRepository.ts` |
| RN011 | Comissão não é desconto comercial | **Mantida** (conceitual; o sistema não trata descontos) | RN-008 | ERS §5; ausência de desconto no código |
| RN012 | Alteração efetiva permanece manual | **Mantida** — o SACP só registra; a alteração no ERP continua manual (Inferido: o processo manual está fora do sistema) | RN-016 | `server/application/ports.ts` |
| RN013 | Registro serve como evidência da negociação | **Mantida com ressalva** — o registro identifica responsável e data, mas a substituição apaga o valor anterior | RN-012, RN-023 | `server/infra/reptecRepository.ts` |
| RN014 | Autorização inicial independe de NF ou liquidação | **Mantida** — não há consulta a NF ou liquidação (etapa 3 Planejada) | — | Ausência de integração no código |

Decisões da ERS §13 refletidas nas RN atuais:

| Pendência na ERS | Decisão implementada | RN |
|---|---|---|
| Limites do percentual (Crítica) | 0 a 100, zero aceito, até 2 casas | RN-009 |
| Autorizações repetidas (Resolvida) | Avisar (`409`) e substituir com confirmação | RN-012 |
| Segurança: reautenticação ou sessão (Pendente) | Reautenticação com senha a cada confirmação | RN-010 |
| Aplicação coletiva (Pendente) | Aos selecionados; sem seleção, a todos; sobrescreve os individuais | ver RF-007 |
| Totais, situação e momento (Pendentes) | Sem regra específica no código: usa `Total_pedido` e `Vl_total_item_l` como estão no Cigam | Pendente de validação |

## 7. Pendências de validação

| Tema | Questão | Regra |
|---|---|---|
| Controles 30 e 50 | Confirmar a inclusão e o significado dos controles elegíveis | RN-003 |
| Itens cancelados | Confirmar que nenhum controle elegível representa item cancelado | RN-003 |
| Cliente 101 e prefixo `CT` | Registrar o motivo de negócio das exclusões | RN-005, RN-006 |
| Histórico de substituições | Confirmar se perder o valor anterior é aceitável como evidência | RN-012 |
| Visibilidade no relatório | Se o perfil Consulta deve ver o nome do responsável e todos os representantes | RN-017 |
| Autorização com 0% | Confirmar que 0% é uma autorização válida e que deve ficar fora do relatório | RN-009, RN-017 |
| Fuso da semana corrente | A semana usa o relógio do servidor SQL do CIGAM; o relatório usa a hora de Brasília | RN-001, RN-017 |
