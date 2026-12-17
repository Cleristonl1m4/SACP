# Troubleshooting

| Informação | Valor |
|---|---|
| Documento | Troubleshooting (diagnóstico de problemas) |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.1 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-15 |
| Responsável | Pendente de validação |
| Classificação | Interno |

## Sumário

1. [Como investigar](#1-como-investigar)
2. [Início da API e configuração](#2-início-da-api-e-configuração)
3. [Login e sessão](#3-login-e-sessão)
4. [Pesquisa de pedidos e itens](#4-pesquisa-de-pedidos-e-itens)
5. [Confirmação de comissão](#5-confirmação-de-comissão)
6. [Gestão de usuários](#6-gestão-de-usuários)
7. [Relatório de comissões](#7-relatório-de-comissões)
8. [Bancos de dados e health check](#8-bancos-de-dados-e-health-check)
9. [Rede local, portas e firewall](#9-rede-local-portas-e-firewall)
10. [Erros genéricos da API](#10-erros-genéricos-da-api)
11. [Acompanhamento no Cigam e link público](#11-acompanhamento-no-cigam-e-link-público)

Siglas: API (Application Programming Interface), HTTP/HTTPS (protocolo web sem e com criptografia), LAN (rede local), TLS (Transport Layer Security), NTP (Network Time Protocol), XLSX (planilha do Excel).

## 1. Como investigar

1. Anote a mensagem exibida, o horário e a ação feita.
2. Nas ferramentas do navegador, veja o status HTTP, o campo `code` (e `reason`, se houver) da resposta JSON e o cabeçalho `X-Request-Id`.
3. Procure o `requestId` no log da API ([monitoramento.md](../07-infraestrutura-implantacao/monitoramento.md)).
4. Consulte a seção correspondente abaixo.

Toda resposta de erro da API tem o formato `{ "error": "<mensagem>", "code": "<CÓDIGO>" }` (`server/http/errorHandler.ts`). Quando o servidor não envia mensagem, o frontend usa uma mensagem padrão para 400, 429 e 503 (`src/lib/api.ts`).

## 2. Início da API e configuração

| Sintoma | Causa provável | Diagnóstico e ação | Evidência |
|---|---|---|---|
| A API não inicia e mostra "Configuração inválida para produção. Ajuste: …" | Com `NODE_ENV=production`, falta ou é inválido: `SESSION_SECRET` forte, `APP_ORIGIN`/`PUBLIC_BASE_URL` com `https`, `CIGAM_LOGIN_URL` com `https`, ou `TRUST_PROXY=true` | A mensagem lista os nomes das variáveis. Corrigir conforme [configuracao.md](../07-infraestrutura-implantacao/configuracao.md#8-validações-em-produção) | `server/config/env.ts` |
| A API não inicia e mostra "Valor booleano inválido em …" | Variável booleana com valor fora de `true/false`, `1/0`, `yes/no`, `on/off` | Corrigir a variável citada (vale em qualquer ambiente) | `server/config/env.ts` (`envBoolean`) |
| Log `config.warning` "SESSION_SECRET ausente ou curto" (desenvolvimento) | Segredo ausente ou com menos de 32 caracteres | A API usa um segredo aleatório e as sessões caem a cada reinício. Definir `SESSION_SECRET` | `server/config/env.ts` |
| Log `config.warning` "CIGAM_LOGIN_URL não configurada" | Variável ausente em desenvolvimento | O login responderá 503. Definir a variável | `server/config/env.ts` |
| Log `config.warning` sobre `encrypt=false` ou `trustServerCertificate=true` | TLS dos bancos desligado ou sem validação de certificado em produção | Ajustar `*_DB_ENCRYPT=true` e `*_DB_TRUST_SERVER_CERTIFICATE=false` | `server/config/env.ts` |
| A API não inicia e mostra "Configuração inválida do acompanhamento no Cigam. Ajuste: …" | Com `ERP_FOLLOWUP_ENABLED=true`, configuração incompleta (vale em qualquer ambiente) | Ver [seção 11.4](#114-a-api-não-inicia-por-configuração-do-acompanhamento) | `server/config/env.ts` |
| A API encerra logo ao iniciar com erro de endereço em uso (`EADDRINUSE`) | Outro processo já usa a porta (padrão 3001) | No Windows: `Get-NetTCPConnection -LocalPort 3001` para achar o processo. Encerrar o processo antigo ou mudar `API_PORT` (e `API_PROXY_TARGET` no desenvolvimento). Inferido: `server/index.ts` não trata esse erro | `server/index.ts` |

## 3. Login e sessão

| Status / `code` | Mensagem | Causa | Ação | Evidência |
|---|---|---|---|---|
| 400 `VALIDATION_ERROR` | "Informe NomeUsuario e Senha." | Campos vazios | Preencher usuário e senha | `server/application/login.ts` |
| 400 `VALIDATION_ERROR` | "Use seu nome de usuário Cigam. O login não aceita e-mail." | Usuário digitado como e-mail | Usar o login do Cigam | `server/domain/validation.ts` |
| 401 `INVALID_CREDENTIALS` | "Credenciais inválidas." | Usuário ou senha recusados pela API do Cigam | Conferir a senha no Cigam. Log `login.failure` | `server/application/login.ts` |
| 401 `UNAUTHENTICATED` | "Resposta de autenticação Cigam inválida." | O Cigam devolveu login fora do padrão (`A-Z a-z 0-9 . _ -`) ou sem identificação | Verificar o cadastro do usuário no Cigam (TI) | `server/application/login.ts` |
| 403 `ACCESS_DENIED` | "Seu usuário não tem acesso ao SACP. Procure o administrador do sistema." | Senha certa, mas login fora do cadastro, inativo (pessoa, usuário, perfil ou projeto) ou com perfil desconhecido | Roteiro em [CADASTRO_DE_PERMISSOES.md](../CADASTRO_DE_PERMISSOES.md), seção 4.5. Log `login.access_denied` | `server/application/access.ts` |
| 429 `RATE_LIMITED` | "Muitas tentativas. Tente novamente em alguns minutos." | 5 falhas de senha por IP e usuário, 30 por IP, ou 30 recusas de acesso por IP e usuário, em 15 minutos | Aguardar o tempo do cabeçalho `Retry-After`. Log `login.rate_limited`. Muitos usuários bloqueados juntos atrás de proxy: conferir `TRUST_PROXY` | `server/http/routes.ts`, `server/app.ts` |
| 403 `ORIGIN_NOT_ALLOWED` | "Origem da requisição não permitida." | O cabeçalho `Origin` não é igual a `APP_ORIGIN` (esquema, host e porta) ou, sem `APP_ORIGIN`, ao endereço acessado | Acessar pelo endereço oficial; conferir `APP_ORIGIN` e se o proxy preserva o `Host`. Em `dev:lan`, não definir `APP_ORIGIN` | `server/http/middlewares.ts` (`createCheckOrigin`) |
| 503 `SERVICE_UNAVAILABLE` | "Autenticação Cigam não configurada. Contate o administrador." | `CIGAM_LOGIN_URL` vazia | Configurar a variável | `server/infra/cigamAuthClient.ts` |
| 502 `UPSTREAM_ERROR` | "Não foi possível conectar à API de autenticação Cigam." | Rede, tempo limite (`CIGAM_TIMEOUT_MS`, padrão 10 s) ou redirecionamento (recusado por segurança) | Testar a conectividade do servidor da API com a API de login do Cigam. Log `request.failed` com status 502 | `server/infra/cigamAuthClient.ts` |
| 502 `UPSTREAM_ERROR` | "A API Cigam retornou uma resposta inválida." | Resposta não JSON, maior que 64 KB ou malformada | Verificar a URL configurada e a API do Cigam | `server/infra/cigamAuthClient.ts` |
| 503 `SERVICE_UNAVAILABLE` | "Cadastro de acesso indisponível. Tente novamente em instantes." | REPTEC fora do ar, sem permissão, visão `ACESSO_vw_SACP` ausente ou **migration 003 não aplicada** (falta a coluna `AcessoAlteradoEm`) | `GET /api/health`; rodar `003_verificar_acesso_gestao_usuarios.sql`; log `request.failed` | `server/infra/accessRepository.ts`, README |

### 3.1 "Sua sessão expirou. Entre novamente."

O frontend mostra essa mensagem quando uma chamada recebe `401` com `code: "SESSION_REQUIRED"` sem motivo específico (`src/lib/api.ts`, `src/context/AuthContext.tsx`). A API responde assim quando não há cookie válido ("Autenticação necessária.", `server/http/middlewares.ts`). Causas:

| Causa | Como reconhecer | Ação |
|---|---|---|
| Sessão vencida | Mais de `SESSION_TTL_SECONDS` (padrão 8 horas) desde o login | Entrar de novo |
| Logout em outra aba | — | Entrar de novo |
| API reiniciada sem `SESSION_SECRET` fixo (desenvolvimento) | Aviso `config.warning` no início | Definir `SESSION_SECRET` |
| `SESSION_SECRET` trocado | Todos os usuários afetados ao mesmo tempo | Esperado; entrar de novo |
| **Cookie `Secure` em acesso HTTP fora do `localhost`** | Acontece logo após um login bem-sucedido, no primeiro clique, para quem acessa pelo IP ou nome da máquina via HTTP. O navegador descarta cookies `Secure` em HTTP | Em desenvolvimento na rede, usar `npm run dev:lan` (força `COOKIE_SECURE=false`). Não definir `APP_ORIGIN` com `https` nem `COOKIE_SECURE=true` em acesso HTTP. Em produção, usar HTTPS (README, `scripts/dev.mjs`) |

### 3.2 Sessão encerrada por mudança de acesso

| Resposta | Mensagem exibida | Causa | Ação |
|---|---|---|---|
| 401 `SESSION_REQUIRED`, `reason: ACCESS_CHANGED` | "Seu acesso ao SACP foi alterado. Entre novamente." | O acesso foi alterado depois da emissão da sessão (troca de perfil, desativação, reativação) | Entrar de novo. Se ocorrer sem mudança real, verificar a sincronia dos relógios da API e do REPTEC (tolerância de 30 s; NTP) |
| 401 `SESSION_REQUIRED`, `reason: ACCESS_REVOKED` | "Seu usuário não tem acesso ao SACP. Procure o administrador do sistema." | Acesso revogado durante a sessão (efeito em até 60 s) | Verificar o cadastro na tela Usuários |

Evidência: `server/http/middlewares.ts` (`createAuth`), `server/application/access.ts`.

## 4. Pesquisa de pedidos e itens

| Sintoma | Causa | Ação | Evidência |
|---|---|---|---|
| 403 "O perfil Consulta tem acesso apenas ao relatório de comissões." | Usuário com perfil Consulta | Comportamento esperado; mudar o perfil, se for o caso | `server/http/middlewares.ts` (`orderReader`) |
| Pedido não aparece na lista | Fora do período (padrão: semana corrente); sem item com `Controle` elegível; cliente `101`; número com prefixo `CT`; material inexistente em `ESMATERI`; limite atingido | Buscar pelo número (ignora o período); conferir as regras RN-001 a RN-006 em [regras-negocio.md](../02-requisitos/regras-negocio.md) | `server/infra/cigamRepository.ts`, `server/domain/eligibility.ts` |
| Autorizador não vê pedidos, os filtros de período, representante e cliente, nem o relatório | Comportamento esperado (RN-028) | Digitar o número completo do pedido; lista, filtros e relatório são do Administrador |
| Autorizador não encontra o pedido digitando parte do número | A busca do Autorizador é pelo número completo | Digitar o número inteiro |
| Aviso de lista limitada | Mais de 1.000 pedidos no período, ou mais de 100 na busca por número | Reduzir o período ou usar filtros | `server/domain/eligibility.ts` |
| 400 com mensagem sobre datas ("formato AAAA-MM-DD", "entre 2000 e 2100", "data inicial…", "no máximo 366 dias") | Período inválido | Corrigir o período | `server/application/period.ts` |
| 400 "O filtro de … deve ter no máximo … caracteres." | Filtro longo demais | Encurtar o filtro | `server/application/listOrders.ts` |
| 400 "Número do pedido inválido." | Número fora do formato aceito | Conferir o número | `server/application/getOrderItems.ts` |
| Pedido exibido com dados que depois mudam | A listagem lê com `NOLOCK` e pode mostrar uma alteração ainda não gravada no Cigam | Comportamento aceito; a confirmação relê dados gravados | `server/infra/cigamRepository.ts` |
| Item aparece repetido no pedido | Linhas adicionais do mesmo item na `FAITEMPE` (`Sequencia_dia` 1, 2…). Corrigido em 2026-12-15 | Ver seção 11.6 | `server/infra/cigamRepository.ts` (`ELIGIBLE_ITEM_SQL`) |
| 500 "Erro interno do servidor." na pesquisa | Falha de acesso ao CIGAM (esses erros não são convertidos em 503) | Verificar `GET /api/health` e o log `request.failed` (Inferido pelo código) | `server/infra/cigamRepository.ts`, `server/http/errorHandler.ts` |

## 5. Confirmação de comissão

| Status / `code` | Mensagem | Causa | Ação | Evidência |
|---|---|---|---|---|
| 400 `VALIDATION_ERROR` | "Digite sua senha Cigam para liberar a comissão." | Senha de confirmação vazia | Informar a senha | `server/application/authorizeItems.ts` |
| 400 `VALIDATION_ERROR` | "Informe itens de um único pedido e percentuais de 0 a 100 com até duas casas decimais." / "entries deve conter de 1 a 500 itens." | Percentual ou seleção inválidos | Corrigir os valores | `server/application/authorizeItems.ts` |
| 401 `INVALID_CONFIRMATION_PASSWORD` | "Senha Cigam inválida. A comissão não foi liberada." | Senha incorreta | Redigitar. Após 5 falhas por usuário (ou 30 por IP) em 15 minutos, 429. Log `authorization.password_failure` | `server/application/authorizeItems.ts` |
| 401 `IDENTITY_MISMATCH` | "A autenticação não corresponde ao usuário conectado." | O Cigam autenticou outro usuário | Sair e entrar com o próprio usuário | `server/application/authorizeItems.ts` |
| 403 `FORBIDDEN` | "Este usuário não possui permissão para liberar comissões." | Perfil rebaixado ou acesso revogado após o login | Verificar o cadastro | `server/application/authorizeItems.ts` |
| 403 `FORBIDDEN` | "Apenas autorizadores e administradores podem registrar autorizações." | Perfil Consulta | Comportamento esperado | `server/http/middlewares.ts` |
| 400 `VALIDATION_ERROR` | "Um ou mais itens não existem ou não estão elegíveis no CIGAM." | O item mudou no Cigam, deixou de ser elegível ou é de pedido excluído. Até 2026-12-15, também acontecia com itens que tinham mais de uma linha na `FAITEMPE` (corrigido; ver seção 11.6) | Reabrir o pedido e conferir | `server/application/authorizeItems.ts` |
| 409 `REPLACEMENT_REQUIRED` | "Este pedido já possui autorização para um ou mais itens." | Outro usuário autorizou o item depois que a tela foi carregada (a tela já avisa antes da senha nos demais casos) | Conferir o aviso que reaparece no modal e confirmar a substituição com a senha | `server/application/authorizeItems.ts` |
| 502 `UPSTREAM_ERROR` | Mensagens de conexão com a API Cigam | API de login do Cigam indisponível | Ver seção 3 | `server/infra/cigamAuthClient.ts` |
| 500 `INTERNAL_ERROR` | "Erro interno do servidor." | Falha no CIGAM ou no REPTEC durante a gravação, inclusive deadlock ou tempo limite (por exemplo, um registro do pedido travado por uma tela do Cigam aberta). Nada é gravado: a transação é desfeita | Tentar de novo; persistindo, ver log `request.failed` e bloqueios no SQL Server (Inferido pelo código) | `server/infra/reptecRepository.ts`, `server/infra/cigamRepository.ts` |

## 6. Gestão de usuários

Mensagens vindas das procedures (números 52001–52017) e da aplicação (`server/infra/accessAdminRepository.ts`, `server/application/adminUsers.ts`). Regras completas: [CADASTRO_DE_PERMISSOES.md](../CADASTRO_DE_PERMISSOES.md), seção 4.2.

| Status / `code` | Situação | Ação |
|---|---|---|
| 403 `FORBIDDEN` "Apenas administradores do SACP podem gerenciar usuários." | Quem pede não é administrador ativo (inclusive quando a aplicação ou a procedure 52005 recusa) | Verificar o próprio perfil |
| 403 `LEVEL_NOT_ALLOWED` | Perfil ou alvo com nível acima do seu (52006, 52013) | Pedir a quem tem nível suficiente |
| 403 `SELF_CHANGE_NOT_ALLOWED` | Tentativa de alterar o próprio acesso (52011) | Pedir a outro administrador |
| 409 `LAST_ADMIN` | Desativar ou rebaixar o último administrador ativo (52015) | Promover outro administrador antes |
| 409 `LOGIN_EXISTS`, `PERSON_ALREADY_IN_PROJECT`, `ALREADY_REGISTERED` | Login ou pessoa já cadastrados (52007, 52009, erros 2627/2601) | Localizar o usuário existente e alterá-lo |
| 409 `PERSON_CONFIRMATION_REQUIRED` | Homônimo no cadastro central (52016) | Responder na tela se é a mesma pessoa |
| 409 `NO_CHANGE` | Usuário já com esse perfil e situação (52014) | Nada a fazer |
| 404 `USER_NOT_FOUND` | Login não cadastrado no SACP (52012) | Conferir o login |
| 400 `CIGAM_USER_NOT_FOUND` "Login não encontrado no Cigam. Escolha o usuário na busca." | Login inexistente em `GEUSUARI` | Escolher o usuário pela busca |
| 400 `INVALID_PROFILE` / `INVALID_PERSON` | Perfil ou pessoa inexistente ou inativa (52004, 52008) | Recarregar a tela |
| 400 `VALIDATION_ERROR` "Informe ao menos 2 letras do login ou do nome." / "Informe ao menos 3 letras do nome." / "Dados inválidos. Revise as informações." | Busca curta ou dados fora do formato | Corrigir a entrada |
| 429 `RATE_LIMITED` | Mais de 60 buscas de pessoas ou de usuários do Cigam em 15 minutos | Aguardar `Retry-After` |
| 503 "Cadastro de acesso indisponível. Tente novamente em instantes." | REPTEC indisponível, procedures ausentes (migration 003) ou erro não mapeado | `GET /api/health`; `003_verificar_acesso_gestao_usuarios.sql`; log `request.failed` |
| 503 "Cigam indisponível. Tente novamente em instantes." | CIGAM inacessível na busca ou conferência do login | `GET /api/health` |
| Tela Usuários recusa todos os administradores | Foi criado um perfil com nível maior que o do Administrador | DBA: rever `dbo.ACESSO_Perfil` ([CADASTRO_DE_PERMISSOES.md](../CADASTRO_DE_PERMISSOES.md), seção 4.2) |

Toda negação administrativa gera `admin.denied` no log, com `publicCode`.

## 7. Relatório de comissões

| Status / `code` | Mensagem | Causa | Ação | Evidência |
|---|---|---|---|---|
| 400 `VALIDATION_ERROR` | "O relatório passou de 5.000 itens. Reduza o período ou use os filtros para exportar." | Exportação XLSX com mais de 5.000 linhas (a planilha nunca sai incompleta) | Reduzir o período ou filtrar | `server/http/routes.ts`, `server/application/commissionReport.ts` |
| 400 `VALIDATION_ERROR` | Mensagens de período ou de tamanho de filtro | Período inválido ou acima de 366 dias | Corrigir os filtros | `server/application/period.ts` |
| 403 `ORIGIN_NOT_ALLOWED` | "Origem da requisição não permitida." | Requisição disparada por outro site (`Sec-Fetch-Site: cross-site`), como um link externo para o download | Abrir o relatório pela própria aplicação | `server/http/middlewares.ts` (`sameSiteOnly`) |
| 429 `RATE_LIMITED` | "Muitas tentativas…" | Mais de 60 consultas ao relatório (tela e XLSX) por usuário em 15 minutos | Aguardar `Retry-After`. Log `report.rate_limited` | `server/app.ts`, `server/http/routes.ts` |
| 503 `SERVICE_UNAVAILABLE` | "Relatório indisponível no momento. Tente novamente em instantes." | Falha ao consultar o REPTEC | `GET /api/health`; log `request.failed` | `server/infra/reptecRepository.ts` |
| Item autorizado não aparece | Comissão de 0%; data de lançamento fora do período (o filtro usa a data do **último** lançamento, hora de Brasília); pedido com prefixo `CT` | Ajustar o período | RN-017 em [regras-negocio.md](../02-requisitos/regras-negocio.md) |

## 8. Bancos de dados e health check

| Sintoma | Causa | Ação |
|---|---|---|
| `GET /api/health` responde 503 com `reptec: unavailable` | REPTEC inacessível, credenciais erradas, TLS ou certificado recusado | Conferir `REPTEC_DB_*`/`DB_*`, rede e porta 1433, e as opções de TLS ([configuracao.md](../07-infraestrutura-implantacao/configuracao.md#6-variáveis-de-banco-de-dados)) |
| `GET /api/health` responde 503 com `cigam: unavailable` | CIGAM inacessível ou sem host configurado (`CIGAM_DB_HOST`/`DB_HOST`/`DB_SERVER`) | Conferir `CIGAM_DB_*` |
| Health 200, mas login com 503 "Cadastro de acesso indisponível" | Bancos acessíveis, mas visão ou coluna ausente (migrations 002/003) ou sem permissão | Rodar os scripts `*_verificar_*` ([implantacao.md](../07-infraestrutura-implantacao/implantacao.md#5-aplicação-das-migrations)) |
| Listagem lenta ou parada | Bloqueios no Cigam; a listagem já usa `NOLOCK` | Verificar bloqueios no SQL Server (DBA) |
| Erros 1205 (deadlock) ou 601 | Concorrência com o ERP | Leituras são repetidas automaticamente até 2 vezes; gravações não ([banco-dados.md](../04-arquitetura/banco-dados.md#10-concorrência-e-transações)) |

## 9. Rede local, portas e firewall

Válido para `npm run dev:lan` (desenvolvimento em rede local, HTTP sem criptografia; README).

| Sintoma | Causa | Ação |
|---|---|---|
| Outros computadores não abrem `http://<ip-da-máquina>:5173` | Firewall do Windows bloqueando a porta 5173 | Criar a regra de entrada descrita no README (PowerShell como administrador) |
| Acesso pelo nome do computador recusado pelo Vite | O nome não está entre os hosts permitidos | Usar o IP, o nome do computador (ou `<nome>.local`) ou incluir o nome em `SACP_ALLOWED_HOSTS` (`vite.config.ts`) |
| Endereço diferente de 5173 | Porta ocupada; o Vite pode usar outra porta (Inferido: comportamento padrão do Vite) | Usar o endereço `Network` exibido pelo Vite ou liberar a porta; a regra de firewall cobre só a 5173 |
| Login funciona, mas o primeiro clique mostra "Sua sessão expirou" | Cookie `Secure` em HTTP | Ver seção 3.1 |
| 403 `ORIGIN_NOT_ALLOWED` no login pela rede | `APP_ORIGIN` definida no `.env` | Remover `APP_ORIGIN` nesse modo |
| Todos os computadores bloqueados juntos após falhas de login | Sem `X-Forwarded-For`/`TRUST_PROXY`, todos chegam à API com o mesmo IP | Usar `npm run dev:lan` (define `TRUST_PROXY=loopback` e o Vite repassa o IP real) |
| API inacessível de outros computadores | Esperado: em `dev:lan` a API escuta só em `127.0.0.1` e é alcançada pelo proxy do Vite | Acessar sempre pela porta do Vite |

## 10. Erros genéricos da API

| Status / `code` | Mensagem | Causa | Ação |
|---|---|---|---|
| 413 `PAYLOAD_TOO_LARGE` | "Corpo da requisição muito grande." | Corpo JSON acima de 64 KB | Reduzir a seleção | 
| 400 `VALIDATION_ERROR` | "Corpo da requisição inválido." | JSON malformado | Verificar o cliente |
| 500 `INTERNAL_ERROR` | "Erro interno do servidor." | Erro não previsto | Procurar o `requestId` no log `request.failed` |

Evidência: `server/http/errorHandler.ts`, `server/app.ts` (`express.json({ limit: '64kb' })`).

## 11. Acompanhamento no Cigam e link público

Desenho, SQL de reenvio e revogação e configuração: [acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md). Procedimentos do administrador: [manual-administrador.md](manual-administrador.md#9-acompanhamento-no-cigam-e-link-público). Em 2026-12-15, o acompanhamento está **desligado por padrão** e a gravação real na `GEACOMP` ainda não foi conferida.

### 11.1 O acompanhamento não aparece no Cigam

| Causa | Como reconhecer | Ação |
|---|---|---|
| Chave desligada | Sem o evento `erp_followup.enabled` no log da subida; nenhuma linha nova em `sacp.erp_followups` | Esperado enquanto o recurso não for homologado. Para ligar, ver o manual do administrador, seção 9.1 |
| API não reiniciada depois de mudar a configuração | `.env` com `ERP_FOLLOWUP_ENABLED=true`, mas sem `erp_followup.enabled` no log desde a mudança | Reiniciar a API: a chave só é lida na subida |
| Envio ainda não chegou à vez | Linha `pending` com `next_attempt_at` no futuro | Aguardar o próximo lote (`ERP_FOLLOWUP_INTERVAL_MS`, padrão 60 s) ou a próxima tentativa (1 min, 5 min, 15 min, 1 h e depois 6 h) |
| Erro no Cigam (conexão, tempo, permissão, trigger) | Linha `pending` com `attempts` > 0 e `last_error`; log `erp_followup.retry` | Corrigir a causa pelo código em `last_error` (por exemplo, permissão de `INSERT` em `dbo.GEACOMP`). O envio continua sozinho |
| Falha definitiva | Linha `failed`; log `erp_followup.gave_up` (20 tentativas) ou `erp_followup.invalid` (dado que não cabe no Cigam, por exemplo `INVALID_USER_CODE`) | Corrigir a causa e reenviar com o SQL da seção 5 de [acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md). Dado inválido falha de novo no reenvio |
| Lote inteiro falhando | Log `erp_followup.batch_failed` ou `erp_followup.queue_update_failed` | Verificar o acesso ao REPTEC (`GET /api/health`) e a migração 004 |

Consultas de conferência no REPTEC (somente leitura):

```sql
SELECT status, COUNT(*) AS itens FROM sacp.erp_followups GROUP BY status;

SELECT f.status, f.attempts, f.next_attempt_at, f.last_error, e.order_number, e.item_sequence, e.confirmed_at
FROM sacp.erp_followups f
JOIN sacp.authorization_events e ON e.id = f.event_id
WHERE e.order_number = '<pedido>';
```

Os logs `erp_followup.*` trazem só códigos de erro, sem dados do pedido nem o link.

### 11.2 "Link inválido ou indisponível"

A API responde o mesmo `404` `NOT_FOUND` ("Link inválido ou indisponível.") em todos estes casos, de propósito (`server/http/routes.ts`):

| Causa | Ação |
|---|---|
| Endereço incompleto (o token, depois de `#`, foi cortado ao copiar) | Abrir o link de novo a partir do acompanhamento no Cigam, com o endereço completo |
| Link revogado (`link_revoked_at` preenchido) | Esperado. Conferir em `sacp.authorization_events` |
| Acompanhamento desligado | Com `ERP_FOLLOWUP_ENABLED=false`, todos os links respondem 404, sem consultar o banco |
| Token inexistente (link de outro ambiente, por exemplo, homologação × produção) | Conferir se o link foi gerado pelo mesmo ambiente e banco REPTEC |

### 11.3 Erro 429 no link

| Status / `code` | Mensagem | Causa | Ação |
|---|---|---|---|
| 429 `RATE_LIMITED` | Página: "Não foi possível carregar a comissão" / "Muitas consultas em pouco tempo…" | Mais de 30 tokens inválidos ou mais de 300 consultas do mesmo IP em 15 minutos | Aguardar o tempo de `Retry-After`. Log `public_link.rate_limited`. Muitos usuários bloqueados juntos: conferir `TRUST_PROXY` e se o proxy repassa o IP real (`X-Forwarded-For`); sem isso, todos chegam com o mesmo IP |

### 11.4 A API não inicia por configuração do acompanhamento

Mensagem: "Configuração inválida do acompanhamento no Cigam. Ajuste: …", seguida dos itens abaixo. Só ocorre com `ERP_FOLLOWUP_ENABLED=true` (`server/config/env.ts`).

| Item da mensagem | Causa | Ação |
|---|---|---|
| `PUBLIC_LINK_BASE_URL (URL válida) com ERP_FOLLOWUP_ENABLED=true` | Endereço público ausente ou inválido | Definir o endereço onde `/comissao/` é publicado |
| `PUBLIC_LINK_BASE_URL deve usar https em produção` | `http` com `NODE_ENV=production` | Usar `https` |
| `TRUST_PROXY (a página pública fica atrás do proxy reverso)` | Produção sem `TRUST_PROXY` | Definir o número de saltos do proxy, `loopback` ou sub-redes ([configuracao.md](../07-infraestrutura-implantacao/configuracao.md)) |
| `ERP_FOLLOWUP_CAMPO26 deve ter exatamente 1 caractere` | Valor com mais de 1 caractere | Corrigir (vazio volta ao padrão, um espaço). O valor correto depende do suporte do ERP |
| `CIGAM_WRITE_DB_PASSWORD (obrigatória com CIGAM_WRITE_DB_USER)` | Usuário próprio de gravação sem senha própria | Definir a senha desse usuário ou remover `CIGAM_WRITE_DB_USER` para usar a conexão do Cigam |

### 11.5 Itens na confirmação

Com o acompanhamento ligado, a confirmação grava também o histórico e a fila na mesma transação. Uma falha nessa gravação aparece como os demais erros de gravação (500, seção 5), e nada é gravado (Inferido pelo código). Uma falha do Cigam no envio **não** afeta a confirmação: a comissão fica salva e o envio tenta de novo depois.

### 11.6 Item repetido ou "Um ou mais itens não existem ou não estão elegíveis no CIGAM."

**Corrigido em 2026-12-15.** A `FAITEMPE` guarda mais de uma linha por item (`Sequencia_dia` 0, 1…). O SACP mostrava o item repetido e a confirmação desses itens falhava com essa mensagem. Agora a lista de pedidos, os itens e a confirmação leem só a linha `Sequencia_dia = 0` (`ELIGIBLE_ITEM_SQL` em `server/infra/cigamRepository.ts`).

- Se um item ainda aparecer repetido, confira se a API em execução tem a correção (versão implantada e reinício).
- Se a mensagem continuar para um item que aparece uma vez, a causa é outra: item alterado no Cigam, fora dos controles elegíveis ou de pedido excluído (seção 5).
- Que a linha `0` é a principal foi deduzido dos dados: Pendente de validação com o suporte do ERP.
