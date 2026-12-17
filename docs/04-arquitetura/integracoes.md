# Integrações do SACP

| Informação | Valor |
|---|---|
| Documento | Integrações do SACP |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.1 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-15 |
| Responsável | Pendente de validação |
| Classificação | Interno |

Este documento descreve os sistemas externos com que a API do SACP se comunica: a API de login do Cigam, o banco CIGAM e o banco REPTEC. O modelo de dados, o dicionário e o DER (Diagrama Entidade-Relacionamento) ficam em [banco-dados.md](banco-dados.md). As variáveis de ambiente ficam em [configuracao.md](../07-infraestrutura-implantacao/configuracao.md). Nenhum host, URL ou credencial real é citado: os valores estão em placeholders.

## Sumário

1. [Visão geral](#1-visão-geral)
2. [API de login do Cigam](#2-api-de-login-do-cigam)
3. [Banco CIGAM (leitura e inclusão do acompanhamento)](#3-banco-cigam-leitura-e-inclusão-do-acompanhamento)
4. [Cadastro de usuários do Cigam (GEUSUARI)](#4-cadastro-de-usuários-do-cigam-geusuari)
5. [Banco REPTEC (leitura e escrita)](#5-banco-reptec-leitura-e-escrita)
6. [Retentativas](#6-retentativas)
7. [Mapeamento de falhas para respostas HTTP](#7-mapeamento-de-falhas-para-respostas-http)
8. [Responsabilidades e restrições](#8-responsabilidades-e-restrições)
9. [Pendências e riscos](#9-pendências-e-riscos)

## 1. Visão geral

| Integração | Direção | Protocolo | Adaptador | Porta (interface) |
|---|---|---|---|---|
| API de login do Cigam | SACP -> Cigam | HTTP(S), `POST` JSON | `server/infra/cigamAuthClient.ts` | `CigamAuthClient` |
| Banco CIGAM: pedidos e itens | Leitura | SQL Server (TDS — Tabular Data Stream, via `mssql`) | `server/infra/cigamRepository.ts` | `CigamRepository` |
| Banco CIGAM: `GEUSUARI` | Leitura | SQL Server | `server/infra/cigamUserDirectory.ts` | `CigamUserDirectory` |
| Banco CIGAM: `GEACOMP` (acompanhamento) | Inclusão, só com `ERP_FOLLOWUP_ENABLED=true` | SQL Server | `server/infra/cigamFollowupWriter.ts` | `CigamFollowupWriter` |
| Banco REPTEC: `sacp.authorizations` | Leitura e escrita | SQL Server | `server/infra/reptecRepository.ts` | `ReptecRepository` |
| Banco REPTEC: `sacp.authorization_events` e `sacp.erp_followups` | Leitura e escrita (histórico e fila do acompanhamento) | SQL Server | `server/infra/reptecRepository.ts`, `server/infra/followupQueueRepository.ts` | `ReptecRepository`, `FollowupQueue` |
| Banco REPTEC: `dbo.ACESSO_vw_SACP` | Leitura | SQL Server | `server/infra/accessRepository.ts` | `AccessRepository` |
| Banco REPTEC: `dbo.ACESSO_sp_*` | Execução de procedures (leitura e escrita no cadastro) | SQL Server | `server/infra/accessAdminRepository.ts` | `AccessAdminRepository` |

As portas estão em `server/application/ports.ts`, e as implementações reais são instanciadas só em `server/index.ts`.

```mermaid
flowchart LR
  api["API SACP"]
  login["API de login do Cigam"]
  subgraph cigam["Banco CIGAM"]
    ped["FAPEDIDO, GEEMPRES,<br/>FAITEMPE, ESMATERI"]
    usu["GEUSUARI<br/>(Cd_usuario, Usuario, Nome)"]
    gea["GEACOMP<br/>(acompanhamento)"]
  end
  subgraph reptec["Banco REPTEC"]
    auth["sacp.authorizations"]
    evt["sacp.authorization_events,<br/>sacp.erp_followups"]
    vw["dbo.ACESSO_vw_SACP"]
    sp["dbo.ACESSO_sp_*"]
  end
  api -->|"POST NomeUsuario e Senha"| login
  api -->|"SELECT"| ped
  api -->|"SELECT"| usu
  api -->|"SELECT, INSERT, UPDATE"| auth
  api -->|"SELECT, INSERT, UPDATE"| evt
  api -->|"INSERT, com a chave ligada"| gea
  api -->|"SELECT"| vw
  api -->|"EXEC"| sp
```

## 2. API de login do Cigam

### 2.1 Finalidade

- **Login** (`POST /api/auth/login`): valida usuário e senha e obtém a identidade (`Codigo`, `LoginUsuario`, `NomeUsuario`, `TipoAcesso`).
- **Reautenticação** (`POST /api/authorizations`): valida de novo a senha do usuário da sessão antes de gravar uma comissão e confere se o `Codigo` devolvido é o mesmo da sessão.

Evidência: `server/application/login.ts`, `server/application/authorizeItems.ts`. Regras RN-010 e RN-013 em [regras-negocio.md](../02-requisitos/regras-negocio.md).

### 2.2 Contrato utilizado

| Item | Valor | Evidência |
|---|---|---|
| Endpoint | `CIGAM_LOGIN_URL` (exemplo em `.env.example`: `https://<cigam-host>/api/api/genericos/ge/login`) | `.env.example`, `server/config/env.ts` |
| Método | `POST` | `cigamAuthClient.ts` |
| Cabeçalho | `Content-Type: application/json` | `cigamAuthClient.ts` |
| Corpo enviado | `{ "NomeUsuario": "<login>", "Senha": "<senha>" }` | `cigamAuthClient.ts` |
| Autenticação do SACP perante a API | Nenhuma credencial de serviço: o SACP só repassa as credenciais do usuário | `cigamAuthClient.ts` |
| Resposta esperada | JSON com `success` (boolean) e `data` (lista); o primeiro elemento é o usuário | `cigamAuthClient.ts` |
| Campos lidos do usuário | `Codigo` (vira `id`), `NomeUsuario` (vira `name`), `LoginUsuario` (vira `loginUsuario`), `TipoAcesso` (vira `tipoAcesso`) | `server/domain/roles.ts` (`userFromCigam`) |
| Redirecionamento | Proibido (`redirect: 'error'`), para nunca reenviar credenciais a outro destino | `cigamAuthClient.ts` |
| Tamanho máximo da resposta | 64 KB, verificado pelo `content-length` e durante a leitura do stream | `cigamAuthClient.ts` (`readLimitedText`) |
| Timeout | `CIGAM_TIMEOUT_MS`, padrão 10.000 ms (`AbortSignal.timeout`) | `server/config/env.ts`, `cigamAuthClient.ts` |
| Retentativas | **Nenhuma.** A chamada é única. | `cigamAuthClient.ts` |
| Em produção | A URL é obrigatória e deve ser `https`; caso contrário, o boot falha | `server/config/env.ts` |

Exemplo fictício de resposta aceita:

```json
{
  "success": true,
  "data": [
    { "Codigo": 1234, "NomeUsuario": "USUARIO EXEMPLO", "LoginUsuario": "USUARIO.EXEMPLO", "TipoAcesso": "Ambos" }
  ]
}
```

Formato e conteúdo completos da resposta do Cigam: **Pendente de validação**. O SACP trata o formato como externo e não confiável (`CigamUser = Record<string, unknown>` em `server/domain/types.ts`).

### 2.3 Tratamento da resposta

| Situação | Tratamento | Resultado no SACP |
|---|---|---|
| `CIGAM_LOGIN_URL` ausente | `AppError('UNAVAILABLE')` | 503 `SERVICE_UNAVAILABLE` |
| Erro de rede, DNS, TLS, redirecionamento ou timeout | `AppError('UPSTREAM')` | 502 `UPSTREAM_ERROR` |
| `Content-Type` sem `application/json` | `AppError('UPSTREAM')` | 502 `UPSTREAM_ERROR` |
| Corpo acima de 64 KB, JSON inválido ou corpo que não é objeto | `AppError('UPSTREAM')` | 502 `UPSTREAM_ERROR` |
| HTTP diferente de 2xx, `success` falso ou `data` vazio | Retorna `null` (credenciais inválidas) | Login: 401 `INVALID_CREDENTIALS`. Confirmação: 401 `INVALID_CONFIRMATION_PASSWORD`. |
| `LoginUsuario` fora de `^[A-Za-z0-9._-]{1,100}$`, ou sem `Codigo` ou `NomeUsuario` | `AppError('UNAUTHENTICATED')` | 401 `UNAUTHENTICATED` |
| `Codigo` reautenticado diferente do `id` da sessão | `AppError('UNAUTHENTICATED', …, 'IDENTITY_MISMATCH')` | 401 `IDENTITY_MISMATCH` |

As mensagens de erro ao cliente são genéricas e não repassam detalhes do upstream. A senha não é armazenada nem registrada em log (`README.md`, regra 8; `server/infra/logger.ts`).

Ponto de atenção (Confirmado no código): uma resposta HTTP de erro (por exemplo, 5xx) com JSON válido é tratada como credencial inválida, e não como indisponibilidade. Ver o risco R-03 na [seção 9](#9-pendências-e-riscos).

### 2.4 Proteções relacionadas

- **Limites de tentativa:** no login e na confirmação há limites de tentativa ([api.md, seção 4](api.md#4-rate-limit)). Na confirmação, falhas `UPSTREAM` também contam no limite, o que limita o tráfego enviado ao Cigam.
- **E-mail recusado antes da chamada:** um valor com `@` no login é recusado antes de chamar o Cigam (`server/domain/validation.ts`, `looksLikeEmail`).

## 3. Banco CIGAM (leitura e inclusão do acompanhamento)

Pedidos, itens, clientes, materiais e usuários são **somente leitura**. A única escrita do SACP no CIGAM é a inclusão do acompanhamento do item em `dbo.GEACOMP`, feita só com `ERP_FOLLOWUP_ENABLED=true` (padrão `false`) e descrita na [seção 3.4](#34-gravação-do-acompanhamento-geacomp). Decisão: [ADR-015](adr/adr-015-acompanhamento-no-cigam-com-outbox-e-link-publico.md), que substitui parcialmente a [ADR-004](adr/adr-004-cigam-somente-leitura-e-gravacao-no-reptec.md).

### 3.1 Finalidade e tabelas

| Tabela | Uso | Colunas lidas (principais) |
|---|---|---|
| `FAPEDIDO` | Capa do pedido | `Cd_pedido`, `Dt_pedido`, `Total_pedido`, `Cd_cliente`, `Cd_representant` |
| `GEEMPRES` | Nome do cliente e do representante | `Cd_empresa`, `Nome_completo` |
| `FAITEMPE` | Itens | `Cd_pedido`, `Sequencia`, `Sequencia_dia`, `Cd_material`, `Cd_especif1`, `Quantidade`, `Pr_unitario`, `Vl_total_item_l`, `Controle` |
| `ESMATERI` | Descrição do material | `Cd_material`, `Descricao` |

Evidência: `server/infra/cigamRepository.ts`. Detalhes de tipos e chaves: [banco-dados.md](banco-dados.md).

### 3.2 Operações

| Operação | Uso | Isolamento | Evidência |
|---|---|---|---|
| `listOrders` | Pesquisa de pedidos (semana, período ou número) | `WITH (NOLOCK)` | `cigamRepository.ts` |
| `listEligibleItems` | Itens do pedido para exibição | `WITH (NOLOCK)` | `cigamRepository.ts` |
| `findEligibleItems` | Revalidação antes de gravar a autorização | Leitura confirmada (sem `NOLOCK`) | `cigamRepository.ts` |

- Todas as consultas são parametrizadas. Os filtros de texto usam `LIKE` com `ESCAPE` (`escapeLike`).
- Só constantes internas são interpoladas no SQL: controles elegíveis, cliente 101, prefixo `CT` e limites `TOP`.
- As três consultas leem só a linha principal do item (`Sequencia_dia = 0`, `ELIGIBLE_ITEM_SQL`): a `FAITEMPE` guarda mais de uma linha por item (`Sequencia_dia` 0, 1…), o que fazia o item aparecer repetido e a confirmação falhar (correção de 2026-12-15). Que a linha 0 é a principal foi deduzido dos dados: Pendente de validação com o suporte do ERP.
- O motivo do `NOLOCK`, registrado no código, é que uma tela do Cigam aberta no meio de uma alteração mantém locks em `FAITEMPE` por horas. O custo aceito é que pode aparecer um pedido em edição ainda não gravado.

### 3.3 Conexão

- O pool `mssql` é dedicado (`CIGAM_DB_*`, que pode herdar os valores de `DB_*`), criado na primeira utilização.
- `encrypt` e `trustServerCertificate` são configuráveis. Em produção, `encrypt=false` ou `trustServerCertificate=true` geram aviso.
- Sem `CIGAM_DB_HOST`/`DB_HOST`, a criação do pool lança um erro.
- Evidência: `server/infra/db.ts`, `server/config/env.ts`.

O README recomenda um usuário SQL somente leitura para o CIGAM. Para o acompanhamento, esse mesmo usuário precisa também de `INSERT` em `dbo.GEACOMP` (sem usuário de banco novo; decisão de 2026-12-14). Em 2026-12-15, o usuário do SACP no Cigam tinha `CONTROL` na `dbo.GEACOMP` em produção e homologação, mais que o necessário: Pendente de validação com o DBA.

### 3.4 Gravação do acompanhamento (GEACOMP)

Resumo. O desenho completo (colunas gravadas, texto do `Historico`, reenvio, revogação e implantação) está em [acompanhamento-cigam.md](acompanhamento-cigam.md).

| Item | Valor | Evidência |
|---|---|---|
| Quando | Só com `ERP_FOLLOWUP_ENABLED=true`. Fora da requisição: a confirmação grava o evento e a fila no REPTEC, e o worker envia depois | `server/application/authorizeItems.ts`, `server/index.ts` |
| Operação | `INSERT` em `dbo.GEACOMP` com `Tipo_acompanham = 'I'`, assunto, histórico e o link público (`Sharepoint`), protegido por `IF NOT EXISTS` (mesmo cliente, pedido, item, tipo e link) | `server/infra/cigamFollowupWriter.ts` (`GEACOMP_INSERT_SQL`) |
| Transação | Transação própria no Cigam, com `XACT_ABORT OFF` por causa da trigger `GDI_GEACOMP_BIDM_FA_ACOMPANHAMENTO_CRM` | `cigamFollowupWriter.ts` |
| Ciclo | A cada `ERP_FOLLOWUP_INTERVAL_MS` (padrão 60 s), lote de até 5 itens, reserva de 5 min (`UPDLOCK`, `READPAST`, `locked_until`) | `server/application/erpFollowupWorker.ts`, `server/infra/followupQueueRepository.ts` |
| Novas tentativas | Esperas de 1 min, 5 min, 15 min, 1 h e depois 6 h, até 20 tentativas (cerca de 4 dias); dado que não cabe no Cigam falha na hora (`status = 'failed'`) | `erpFollowupWorker.ts` (`RETRY_DELAYS_MS`, `MAX_ATTEMPTS`) |
| Conexão | Pool `CIGAM_WRITE`: a mesma conexão e o mesmo usuário do Cigam, salvo se `CIGAM_WRITE_DB_*` for definida | `server/infra/db.ts`, `server/config/env.ts` |
| Logs | `erp_followup.*`, só com códigos de erro e sem o link | [monitoramento.md](../07-infraestrutura-implantacao/monitoramento.md) |
| Teste contra a GEACOMP real | Não realizado | Pendente de validação |

## 4. Cadastro de usuários do Cigam (GEUSUARI)

| Item | Valor | Evidência |
|---|---|---|
| Finalidade | Escolher o usuário do Cigam ao cadastrar no SACP e conferir que o login existe antes de gravar | `server/application/adminUsers.ts` |
| Colunas lidas | **Somente** `Cd_usuario`, `Usuario` e `Nome`. As colunas de senha nunca são lidas. | `server/infra/cigamUserDirectory.ts` (`SELECT_USER`) |
| Busca | `TOP (20)`, `NOLOCK`, `COLLATE Latin1_General_CI_AI` (ignora caixa e acento), login exato primeiro | `SEARCH_USERS_SQL` |
| Conferência | `TOP (1)`, sem `NOLOCK`, `COLLATE Latin1_General_CI_AS` (ignora só a caixa) | `FIND_USER_SQL` |
| Falha | Qualquer erro vira 503 "Cigam indisponível…". O cadastro não é feito (falha fechada). | `cigamUserDirectory.ts` (`guarded`) |

## 5. Banco REPTEC (leitura e escrita)

### 5.1 Autorizações (`sacp.authorizations`)

| Operação | SQL | Evidência |
|---|---|---|
| Listar as autorizações do pedido | `SELECT … WHERE order_number = @orderNumber` | `reptecRepository.ts` (`listAuthorizations`) |
| Relatório | `SELECT TOP (@take) … WHERE created_at >= @fromUtc AND created_at < @toUtc AND authorized_percentage > 0 …`, com `OPTION (RECOMPILE)` | `COMMISSION_REPORT_SQL` |
| Gravar | Transação `SERIALIZABLE`; `SELECT … WITH (UPDLOCK, HOLDLOCK)`; `INSERT` ou `UPDATE` por item; commit ou rollback | `reptecRepository.ts` (`transaction`, `createTx`) |

Na gravação, o SACP copia para o REPTEC os dados do pedido e do item lidos no CIGAM (cliente, representante, material, quantidades e totais). Assim, o relatório não consulta o ERP. Evidência: `README.md` ("Dados consultados e persistidos"), `AuthorizationTx.save`.

### 5.2 Cadastro central de permissões (`dbo.ACESSO_*`)

| Operação | Objeto | Evidência |
|---|---|---|
| Papel do usuário (login, cada requisição com cache de 60 s, confirmação sem cache) | `SELECT TOP (1) [Login], [Nome], [Perfil], [Nivel], [AcessoLiberado], [AcessoAlteradoEm] FROM dbo.ACESSO_vw_SACP WHERE [Login] = @login` | `server/infra/accessRepository.ts` |
| Listar usuários | `dbo.ACESSO_sp_ListarUsuarios` | `server/infra/accessAdminRepository.ts` |
| Listar perfis | `dbo.ACESSO_sp_ListarPerfis` | idem |
| Buscar pessoas | `dbo.ACESSO_sp_BuscarPessoas` | idem |
| Cadastrar | `dbo.ACESSO_sp_CadastrarUsuario` | idem |
| Alterar | `dbo.ACESSO_sp_AlterarUsuario` | idem |

As regras de gestão (nível, último administrador, homônimos, auto-alteração) ficam nas procedures da migração 003. O SACP só traduz os erros 52xxx mapeados em `PROCEDURE_ERRORS`, além de 2627 e 2601, para códigos públicos ([api.md, seção 5](api.md#5-catálogo-de-códigos-de-erro)). O cadastro é compartilhado entre projetos e descrito em [CADASTRO_DE_PERMISSOES.md](../CADASTRO_DE_PERMISSOES.md).

### 5.3 Conexão

O pool é dedicado (`REPTEC_DB_*` ou `DB_*`; banco padrão `REPTEC`), criado na primeira utilização. Evidência: `server/infra/db.ts`, `server/config/env.ts`.

## 6. Retentativas

Evidência: `server/infra/retry.ts` (`withDeadlockRetry`).

| Item | Valor |
|---|---|
| Aplica-se a | Somente **leituras** SQL: `CigamRepository` (três operações), `CigamUserDirectory`, `AccessRepository` e as leituras de `AccessAdminRepository` |
| Não se aplica a | Escritas (transação de autorizações, procedures de cadastro e alteração), a `ReptecRepository` (listagem e relatório) e à API de login do Cigam |
| Erros repetidos | `1205` (vítima de deadlock) e `601` (leitura `NOLOCK` interrompida por movimentação de dados) |
| Tentativas | Até 2 repetições (3 execuções no total) |
| Espera | 100 ms × número da tentativa (100 ms, depois 200 ms) |
| Outros erros | Propagados imediatamente |

O motivo, registrado no código, é que o ERP grava nessas tabelas enquanto o SACP lê. Repetir uma escrita mudaria a semântica da transação.

## 7. Mapeamento de falhas para respostas HTTP

| Origem da falha | Tradução | HTTP / `code` |
|---|---|---|
| API de login: não configurada | `UNAVAILABLE` | 503 `SERVICE_UNAVAILABLE` |
| API de login: rede, timeout ou formato | `UPSTREAM` | 502 `UPSTREAM_ERROR` |
| API de login: recusa | `null` | 401 `INVALID_CREDENTIALS` / `INVALID_CONFIRMATION_PASSWORD` |
| `ACESSO_vw_SACP` ilegível | `UNAVAILABLE` (falha fechada) | 503 `SERVICE_UNAVAILABLE` |
| `ACESSO_sp_*`: erro conhecido | Tabela `PROCEDURE_ERRORS` | 400, 403, 404 ou 409 com código específico |
| `ACESSO_sp_*`: outro erro | `UNAVAILABLE` | 503 `SERVICE_UNAVAILABLE` |
| `GEUSUARI` | `UNAVAILABLE` | 503 `SERVICE_UNAVAILABLE` |
| Relatório (REPTEC) | `UNAVAILABLE` | 503 `SERVICE_UNAVAILABLE` |
| CIGAM (pedidos, itens, revalidação) | Sem tradução | 500 `INTERNAL_ERROR` |
| REPTEC (listar autorizações, transação de gravação) | Sem tradução; a transação sofre rollback | 500 `INTERNAL_ERROR` |
| Health check | Captura por banco | 503 `degraded` |

Nos erros traduzidos, o log `request.failed` registra só `name:code` da causa, sem a mensagem do driver (`server/http/errorHandler.ts`).

## 8. Responsabilidades e restrições

| Sistema | Responsabilidade do SACP | Restrições | Evidência |
|---|---|---|---|
| API de login do Cigam | Repassar as credenciais digitadas e interpretar a resposta | Nunca armazenar a senha nem o hash retornado. HTTPS obrigatório em produção. Sem redirecionamento. | `README.md`, `server/config/env.ts`, `cigamAuthClient.ts` |
| Banco CIGAM | Ler pedidos, itens e usuários; incluir o acompanhamento do item na `GEACOMP` com a chave ligada | Nenhuma outra escrita (RN-016). Não executar migrations no CIGAM. Ler só as colunas necessárias do `GEUSUARI`. Na `GEACOMP`, só `INSERT`, sem `UPDATE` nem `DELETE`. | `README.md`, `cigamRepository.ts`, `cigamUserDirectory.ts`, `cigamFollowupWriter.ts` |
| Banco REPTEC | Gravar autorizações, o histórico (`sacp.authorization_events`) e a fila (`sacp.erp_followups`); ler o cadastro; executar procedures de gestão | Acesso ao cadastro só pela visão `ACESSO_vw_SACP` e pelas procedures. Usuário de banco restrito (recomendação do README). | `README.md`, `accessRepository.ts`, `accessAdminRepository.ts` |
| DBA ou responsável | Aplicar as migrations 001 a 004 no REPTEC, na ordem documentada (a 004 é necessária só para ligar `ERP_FOLLOWUP_ENABLED`); conceder `INSERT` em `dbo.GEACOMP` ao usuário do SACP no Cigam | Manual, sem controle automático de versão de schema | `README.md` (Pendente de validação) |

Exemplos de variáveis (sempre placeholders): `CIGAM_LOGIN_URL=https://<cigam-host>/…`, `DB_HOST=<reptec-sql-host>`, `CIGAM_DB_HOST=<cigam-sql-host>`. Lista completa: [configuracao.md](../07-infraestrutura-implantacao/configuracao.md).

## 9. Pendências e riscos

| ID | Item | Estado |
|---|---|---|
| R-01 | Formato e garantias completos da resposta da API de login do Cigam (campos, códigos HTTP em erro, limites de taxa do lado Cigam) | Pendente de validação |
| R-02 | A API de login do Cigam não tem retentativa nem circuit breaker. Uma indisponibilidade bloqueia login e confirmação. Esse é o comportamento desejado (falha fechada), mas sem degradação controlada. | Confirmado |
| R-03 | Uma resposta de erro HTTP do Cigam com JSON é interpretada como credencial inválida: o usuário vê "Credenciais inválidas" durante uma falha do Cigam e consome tentativas do limite | Confirmado (código); impacto: Inferido |
| R-04 | Falhas de banco do CIGAM nas consultas de pedidos e itens respondem 500, não 503 | Confirmado |
| R-05 | A leitura com `NOLOCK` pode exibir dados não confirmados. A gravação revalida sem `NOLOCK`. | Confirmado (custo aceito no código) |
| R-06 | Usuário SQL do CIGAM com menor privilégio (`SELECT` nas tabelas lidas e, para o acompanhamento, só `INSERT` em `dbo.GEACOMP`; hoje tem `CONTROL` nela) e usuário do REPTEC com menor privilégio | Pendente de validação |
| R-07 | Homologação das consultas de negócio com pedidos reais de teste. Houve leituras reais em desenvolvimento, e as gravações de teste usaram transação com rollback. | Pendente de validação |
| R-08 | Gravação na `GEACOMP` não testada contra o banco real; valores de `Campo26`/`Campo39` e efeito da trigger de sincronismo com o CRM a confirmar com o suporte do ERP | Pendente de validação |
| R-09 | O link público fica em claro na `GEACOMP` (`Historico`, `Sharepoint`): quem lê essa tabela fora da tela do Cigam vê links válidos | Confirmado (desenho); quem tem acesso: Pendente de validação |
