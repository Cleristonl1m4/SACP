# Logs e monitoramento

| Informação | Valor |
|---|---|
| Documento | Logs e monitoramento |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.1 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-15 |
| Responsável | Pendente de validação |
| Classificação | Interno |

## Sumário

1. [Visão geral](#1-visão-geral)
2. [Formato do log](#2-formato-do-log)
3. [Catálogo de eventos](#3-catálogo-de-eventos)
4. [O que não é registrado](#4-o-que-não-é-registrado)
5. [Correlação de requisições](#5-correlação-de-requisições)
6. [Health check](#6-health-check)
7. [Rate limit](#7-rate-limit)
8. [Auditoria no banco](#8-auditoria-no-banco)
9. [Acompanhamento no Cigam e link público](#9-acompanhamento-no-cigam-e-link-público)
10. [Métricas e alertas](#10-métricas-e-alertas)
11. [Lacunas e pendências](#11-lacunas-e-pendências)

Siglas: JSON (JavaScript Object Notation), ISO 8601 (formato padrão de data e hora), UTC (Tempo Universal Coordenado), IP (Internet Protocol).

## 1. Visão geral

| Recurso | Situação | Evidência |
|---|---|---|
| Log estruturado (uma linha JSON por evento) | Implementado | `server/infra/logger.ts` |
| Identificador por requisição (`X-Request-Id`) | Implementado | `server/http/middlewares.ts` (`requestContext`) |
| Health check dos bancos | Implementado | `server/http/routes.ts` (`/health`), `server/infra/db.ts` |
| Rate limit com registro de bloqueios | Implementado | `server/app.ts`, `server/http/rateLimit.ts`, `server/http/routes.ts` |
| Auditoria do cadastro de acesso | Implementado (no banco) | `dbo.ACESSO_Historico` |
| Fila e eventos do acompanhamento no Cigam | Implementado, só com `ERP_FOLLOWUP_ENABLED=true` (padrão `false`) | `sacp.erp_followups`, `server/application/erpFollowupWorker.ts` (seção 9) |
| Coleta centralizada, retenção e rotação de logs | Pendente de validação | — |
| Métricas, painéis e alertas | Não implementado | — |

## 2. Formato do log

`createJsonLogger` (`server/infra/logger.ts`) escreve uma linha JSON por evento:

- nível `info` → saída padrão (`console.log`);
- níveis `warn` e `error` → saída de erro (`console.error`).

Campos comuns:

| Campo | Descrição |
|---|---|
| `ts` | Data e hora em ISO 8601, UTC |
| `level` | `info`, `warn` ou `error` |
| `event` | Nome do evento (seção 3) |
| demais | Campos próprios do evento |

Exemplo ilustrativo (valores fictícios):

```json
{"ts":"2026-12-11T12:00:00.000Z","level":"info","event":"authorization.saved","requestId":"00000000-0000-0000-0000-000000000000","user":"USUARIO.EXEMPLO","order":"123456","created":2,"replaced":0}
```

A API não grava arquivos de log: o destino das saídas depende de como o processo é executado (serviço, redirecionamento), o que é Pendente de validação.

## 3. Catálogo de eventos

Levantamento por busca de `logger.info|warn|error` no código de `server/` (sem testes).

| Evento | Nível | Quando | Campos | Origem |
|---|---|---|---|---|
| `server.listening` | info | API pronta para receber requisições | `port`, `host` (`todas` se sem `API_HOST`) | `server/index.ts` |
| `config.warning` | warn | Aviso de configuração no início (ex.: segredo de sessão aleatório em desenvolvimento, `CIGAM_LOGIN_URL` ausente, TLS de banco desligado em produção) | `message` | `server/index.ts` |
| `login.success` | info | Login concluído | `requestId`, `user` (login Cigam), `ip` | `server/http/routes.ts` |
| `login.failure` | warn | Credenciais inválidas (`INVALID_CREDENTIALS`) | `requestId`, `userHash`, `ip` | `server/http/routes.ts` |
| `login.access_denied` | warn | Senha Cigam correta, mas sem acesso ao SACP (`ACCESS_DENIED`) | `requestId`, `userHash`, `ip` | `server/http/routes.ts` |
| `login.rate_limited` | warn | Login bloqueado por excesso de tentativas | `requestId`, `userHash`, `ip` | `server/http/routes.ts` |
| `authorization.saved` | info | Autorizações gravadas | `requestId`, `user`, `order`, `created`, `replaced` | `server/http/routes.ts` |
| `authorization.password_failure` | warn | Senha de confirmação inválida ou falha da API do Cigam na confirmação | `requestId`, `user`, `ip` | `server/http/routes.ts` |
| `authorization.rate_limited` | warn | Confirmação bloqueada por excesso de tentativas | `requestId`, `user`, `ip` | `server/http/routes.ts` |
| `report.exported` | info | XLSX do relatório gerado | `requestId`, `user`, `from`, `to`, `rows`, `limited` | `server/http/routes.ts` |
| `report.rate_limited` | warn | Relatório bloqueado por excesso de consultas | `requestId`, `user` | `server/http/routes.ts` |
| `admin.user_created` | info | Usuário cadastrado pela tela Usuários | `requestId`, `actor`, `target` | `server/http/adminRoutes.ts` |
| `admin.user_updated` | info | Usuário alterado pela tela Usuários | `requestId`, `actor`, `target` | `server/http/adminRoutes.ts` |
| `admin.denied` | warn | Ação administrativa negada: papel insuficiente, regra de negócio (4xx) ou limite de buscas | `requestId`, `actor`, `route`, `target` (quando houver), `publicCode` | `server/http/adminRoutes.ts` |
| `request.failed` | error | Erro com status ≥ 500: `AppError` 502/503 ou erro inesperado (500) | `requestId`, `status`, `code` (se `AppError`), `message`, `cause` (só `nome:código` da causa, se houver) | `server/http/errorHandler.ts` |
| `public_link.not_found` | warn | Link público com token malformado, inexistente ou revogado (404) | `requestId`, `ip` | `server/http/routes.ts` |
| `public_link.rate_limited` | warn | Consulta do link público bloqueada pelos limites por IP | `requestId`, `ip` | `server/http/routes.ts` |
| `erp_followup.*` | info, warn, error | Envio do acompanhamento ao Cigam (só com a chave ligada) | Ver a seção 9.1 | `server/application/erpFollowupWorker.ts`, `server/index.ts` |

Códigos de erro mencionados nos eventos: ver [troubleshooting.md](../08-manuais/troubleshooting.md).

## 4. O que não é registrado

Pelo código e pelos comentários de `server/infra/logger.ts`, `server/http/routes.ts` e `server/http/errorHandler.ts`:

- senhas (login e confirmação), cookies, corpos de requisição e connection strings;
- o login digitado em falhas de login: aparece só como `userHash` (12 primeiros caracteres do SHA-256 do texto em minúsculas), porque o campo pode conter uma senha colada por engano;
- nome, observação e corpo das requisições administrativas (`admin.denied` não inclui o corpo);
- a mensagem do driver de banco em erros `AppError` 5xx: só o tipo e o código da causa, porque pode conter host e porta;
- o token e o link público da comissão: nem os eventos `public_link.*` nem os `erp_followup.*` os incluem, e os erros do envio ao Cigam registram só o código (`nome:código`), nunca a mensagem do driver.

Eventos **sem** registro na aplicação (Confirmado pela ausência de chamadas ao logger):
- logout;
- encerramento de sessão por acesso revogado ou alterado (`ACCESS_REVOKED`, `ACCESS_CHANGED`);
- pesquisa de pedidos, abertura de itens e consulta do relatório na tela (só a exportação XLSX é registrada);
- chamadas ao health check;
- 409 de substituição pendente e demais erros 4xx fora da área administrativa.

Dados pessoais presentes nos logs: login Cigam (`user`, `actor`, `target`) e endereço IP (`ip`). Retenção e acesso aos logs: Pendente de validação ([seguranca.md](../05-seguranca/seguranca.md)).

## 5. Correlação de requisições

Cada requisição recebe um UUID aleatório em `req.requestId`, devolvido no cabeçalho de resposta `X-Request-Id` e incluído nos eventos de log. Para investigar um erro relatado, obter o `X-Request-Id` da resposta (ferramentas do navegador) e procurar o mesmo `requestId` nos logs.

## 6. Health check

`GET /api/health` (público, sem sessão; `server/http/routes.ts`):

| Situação | Status | Corpo |
|---|---|---|
| REPTEC e CIGAM respondem a `SELECT 1` | 200 | `{"status":"ok","databases":{"reptec":"ok","cigam":"ok"}}` |
| Algum banco indisponível ou não configurado | 503 | `{"status":"degraded","databases":{...}}`, com `ok` ou `unavailable` para `reptec` e para `cigam` |

Limitações:
- não verifica a API de login do Cigam, a visão `dbo.ACESSO_vw_SACP` nem as procedures;
- não registra log; a falha de conexão não aparece no log por esta rota;
- é público e revela o estado dos bancos: restringir no proxy ([implantacao.md](implantacao.md#2-topologia-de-produção)).

Uso por monitor externo (frequência, alertas): Pendente de validação.

## 7. Rate limit

Limitadores em memória, por instância, com janela deslizante de 15 minutos (`server/app.ts`, `server/http/rateLimit.ts`). Ao atingir o limite, a API responde `429` com `code: "RATE_LIMITED"` e cabeçalho `Retry-After` (segundos).

| Limitador | Máximo na janela | Chave | O que conta | Onde observar |
|---|---|---|---|---|
| `loginIpFailures` | 30 | IP | Falhas `INVALID_CREDENTIALS` | `login.rate_limited` |
| `loginFailures` | 5 | IP + hash do usuário digitado | Falhas `INVALID_CREDENTIALS` (sucesso zera) | `login.rate_limited` |
| `loginDeniedIp` | 30 | IP + hash do usuário digitado | Recusas `ACCESS_DENIED` | `login.rate_limited` |
| `confirmUserFailures` | 5 | Usuário | Senha de confirmação inválida ou falha `UPSTREAM` (sucesso zera) | `authorization.rate_limited` |
| `confirmIpFailures` | 30 | IP | Idem, por IP | `authorization.rate_limited` |
| `reports` | 60 | Usuário | Toda consulta ao relatório (tela e XLSX) | `report.rate_limited` |
| `adminPeople` | 60 | Administrador | Buscas de pessoas | `admin.denied` com `publicCode: RATE_LIMITED` |
| `adminCigamUsers` | 60 | Administrador | Buscas de usuários do Cigam | `admin.denied` com `publicCode: RATE_LIMITED` |

Observações:
- IPv6 é agrupado por prefixo /64; há teto de 10.000 chaves por limitador; limpeza periódica a cada 60 s.
- O IP real só é correto com `TRUST_PROXY` configurado atrás de proxy ([configuracao.md](configuracao.md)).
- Os contadores não são expostos por endpoint nem persistidos: reiniciar a API os zera, e com várias instâncias cada uma tem os seus.

## 8. Auditoria no banco

- `dbo.ACESSO_Historico`: toda mudança no cadastro de acesso feita pelas procedures ou pelos scripts (ações `criar_pessoa`, `criar_usuario`, `alterar_perfil`, `ativar_usuario`, `desativar_usuario`, `criar_projeto`, `migracao`), com autor e data UTC. Consultas úteis: [CADASTRO_DE_PERMISSOES.md](../CADASTRO_DE_PERMISSOES.md), seção 4.4.
- `sacp.authorizations`: guarda apenas o último lançamento de cada item (responsável e `created_at`). O log `authorization.saved` registra a quantidade de itens criados e substituídos, sem os percentuais.
- `sacp.authorization_events`: com `ERP_FOLLOWUP_ENABLED=true`, guarda cada confirmação (inclusive as substituídas e o percentual anterior), com `confirmed_at` e, se o link foi revogado, `link_revoked_at`. Com a chave desligada (padrão), as substituições não deixam histórico no banco.

## 9. Acompanhamento no Cigam e link público

Só se aplica com `ERP_FOLLOWUP_ENABLED=true` (padrão `false`). Desenho, reenvio e revogação: [acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md).

### 9.1 Eventos `erp_followup.*`

Campos comuns aos eventos por item: `eventId` (id do evento em `sacp.authorization_events`), `order` (número do pedido), `item` (sequência do item) e `attempt` (número da tentativa). `code` é só o código curto do erro (`nome:código`, até 60 caracteres), o mesmo gravado em `sacp.erp_followups.last_error`. Nenhum evento inclui o link, o cliente, o valor ou o percentual.

| Evento | Nível | Significado | O que fazer |
|---|---|---|---|
| `erp_followup.enabled` | info | A API subiu com a chave ligada e iniciou o worker; traz `intervalMs` | Conferir que a chave deveria estar ligada nesse ambiente |
| `erp_followup.sent` | info | Acompanhamento gravado na `GEACOMP` (`outcome: inserted`) ou já existente com o mesmo link (`outcome: already_exists`); a linha da fila fica `sent` e o link é apagado dela | Nada. Muitos `already_exists` indicam reenvios depois de falhas sem resposta |
| `erp_followup.retry` | warn | Erro ao gravar no Cigam (conexão, tempo, permissão, trigger); nova tentativa agendada (1 min, 5 min, 15 min, 1 h e depois a cada 6 h) | Ocorrências isoladas: nada. Repetidas: verificar a conexão com o Cigam, a permissão `INSERT` em `dbo.GEACOMP` e o `code` |
| `erp_followup.gave_up` | error | 20 tentativas sem sucesso; a linha fica `failed` e o link permanece na fila | Corrigir a causa pelo `code` e reenviar pelo SQL de [acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md), seção 5 |
| `erp_followup.invalid` | error | Dado que não cabe no Cigam (`code`: `INVALID_USER_CODE`, código do usuário com mais de 3 caracteres; `INVALID_CUSTOMER_CODE`, cliente com mais de 6; `INVALID_ORDER_NUMBER`, pedido com mais de 12; `INVALID_ITEM_SEQUENCE`, sequência não inteira; `INVALID_DATA`, outro dado inválido); a linha fica `failed` na hora, sem tentativa, e o link é apagado da fila | Analisar o caso pelo `code`. Não há reenvio automático: o link não está mais na fila |
| `erp_followup.queue_update_failed` | error | O envio (ou a decisão) aconteceu, mas a atualização da fila no REPTEC falhou; traz `eventId` e `code` | Verificar o REPTEC. O item volta sozinho quando a reserva de 5 min vencer; se já estava no Cigam, a verificação pelo link evita duplicar |
| `erp_followup.batch_failed` | error | Falha ao reservar ou ler o lote no REPTEC; traz só `code` | Verificar a conexão com o REPTEC e a migração 004. O worker tenta de novo no próximo ciclo |

Os eventos `public_link.not_found` e `public_link.rate_limited` (seção 3) mostram o uso indevido do link público. Picos desses eventos podem indicar varredura de tokens: verificar o limite na borda (proxy) e, em vazamento, revogar os links ([acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md), seção 6).

### 9.2 Consultas da fila

Rodar no REPTEC, pelo SSMS, com um usuário de leitura. As consultas não leem a coluna `link`, que pode conter links válidos.

Contagem por situação:

```sql
SELECT status, COUNT(*) AS itens, MIN(created_at) AS mais_antigo_utc
FROM sacp.erp_followups
GROUP BY status;
```

Pendentes atrasados (deveriam ter sido enviados há mais de 1 hora) e itens reservados no momento:

```sql
SELECT event_id, attempts, next_attempt_at, locked_until, last_error
FROM sacp.erp_followups
WHERE status = 'pending'
  AND (next_attempt_at < DATEADD(hour, -1, SYSUTCDATETIME()) OR locked_until > SYSUTCDATETIME())
ORDER BY next_attempt_at;
```

Falhas definitivas, com o pedido e o item:

```sql
SELECT f.event_id, e.order_number, e.item_sequence, f.attempts, f.last_error, f.created_at
FROM sacp.erp_followups AS f
INNER JOIN sacp.authorization_events AS e ON e.id = f.event_id
WHERE f.status = 'failed'
ORDER BY f.created_at DESC;
```

Erros mais frequentes nas tentativas em andamento e nas falhas:

```sql
SELECT last_error, status, COUNT(*) AS itens
FROM sacp.erp_followups
WHERE last_error IS NOT NULL
GROUP BY last_error, status
ORDER BY itens DESC;
```

Os horários da fila estão em UTC (`SYSUTCDATETIME()`). Reenvio de um item `failed`: [acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md), seção 5.

## 10. Métricas e alertas

| Item | Situação |
|---|---|
| Métricas de aplicação (latência, taxa de erro, uso de pool) | Não implementado |
| Painéis | Não implementado |
| Alertas (ex.: health 503, picos de `login.failure`, `request.failed`) | Não implementado |
| Monitoramento do SQL Server (bloqueios, deadlocks) | Pendente de validação (fora do repositório) |

Sugestões de alertas a partir dos eventos existentes são **Proposta**, sem metas definidas: health check com 503; ocorrências de `request.failed`; aumento de `login.failure`, `login.rate_limited` e `authorization.password_failure`; `config.warning` em produção; com a chave ligada, qualquer `erp_followup.gave_up`, `erp_followup.invalid`, `erp_followup.queue_update_failed` ou `erp_followup.batch_failed`, sequência de `erp_followup.retry`, itens `pending` atrasados (seção 9.2) e picos de `public_link.not_found` ou `public_link.rate_limited`.

## 11. Lacunas e pendências

- Erros de banco não tratados (por exemplo, falha do CIGAM na pesquisa de pedidos) chegam ao `request.failed` como erro 500 com a `message` original do erro. Essa mensagem pode conter detalhes internos de conexão (Inferido a partir de `server/http/errorHandler.ts` e de `server/infra/cigamRepository.ts`, que não encapsula os erros). Pendente de validação.
- Destino, retenção, rotação e acesso aos logs: Pendente de validação.
- Ausência de log para logout e para revogação de sessão por mudança de acesso.
- O health check não verifica o worker do acompanhamento nem a fila: atrasos só aparecem pelos eventos `erp_followup.*` e pelas consultas da seção 9.2.
