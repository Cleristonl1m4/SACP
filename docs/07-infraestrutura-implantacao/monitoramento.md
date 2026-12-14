# Logs e monitoramento

| Informação | Valor |
|---|---|
| Documento | Logs e monitoramento |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.0 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-11 |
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
9. [Métricas e alertas](#9-métricas-e-alertas)
10. [Lacunas e pendências](#10-lacunas-e-pendências)

Siglas: JSON (JavaScript Object Notation), ISO 8601 (formato padrão de data e hora), UTC (Tempo Universal Coordenado), IP (Internet Protocol).

## 1. Visão geral

| Recurso | Situação | Evidência |
|---|---|---|
| Log estruturado (uma linha JSON por evento) | Implementado | `server/infra/logger.ts` |
| Identificador por requisição (`X-Request-Id`) | Implementado | `server/http/middlewares.ts` (`requestContext`) |
| Health check dos bancos | Implementado | `server/http/routes.ts` (`/health`), `server/infra/db.ts` |
| Rate limit com registro de bloqueios | Implementado | `server/app.ts`, `server/http/rateLimit.ts`, `server/http/routes.ts` |
| Auditoria do cadastro de acesso | Implementado (no banco) | `dbo.ACESSO_Historico` |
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

Códigos de erro mencionados nos eventos: ver [troubleshooting.md](../08-manuais/troubleshooting.md).

## 4. O que não é registrado

Pelo código e pelos comentários de `server/infra/logger.ts`, `server/http/routes.ts` e `server/http/errorHandler.ts`:

- senhas (login e confirmação), cookies, corpos de requisição e connection strings;
- o login digitado em falhas de login: aparece só como `userHash` (12 primeiros caracteres do SHA-256 do texto em minúsculas), porque o campo pode conter uma senha colada por engano;
- nome, observação e corpo das requisições administrativas (`admin.denied` não inclui o corpo);
- a mensagem do driver de banco em erros `AppError` 5xx: só o tipo e o código da causa, porque pode conter host e porta.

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
- `sacp.authorizations`: guarda apenas o último lançamento de cada item (responsável e `created_at`); substituições não deixam histórico no banco. O log `authorization.saved` registra a quantidade de itens criados e substituídos, sem os percentuais.

## 9. Métricas e alertas

| Item | Situação |
|---|---|
| Métricas de aplicação (latência, taxa de erro, uso de pool) | Não implementado |
| Painéis | Não implementado |
| Alertas (ex.: health 503, picos de `login.failure`, `request.failed`) | Não implementado |
| Monitoramento do SQL Server (bloqueios, deadlocks) | Pendente de validação (fora do repositório) |

Sugestões de alertas a partir dos eventos existentes são **Proposta**, sem metas definidas: health check com 503; ocorrências de `request.failed`; aumento de `login.failure`, `login.rate_limited` e `authorization.password_failure`; `config.warning` em produção.

## 10. Lacunas e pendências

- Erros de banco não tratados (por exemplo, falha do CIGAM na pesquisa de pedidos) chegam ao `request.failed` como erro 500 com a `message` original do erro. Essa mensagem pode conter detalhes internos de conexão (Inferido a partir de `server/http/errorHandler.ts` e de `server/infra/cigamRepository.ts`, que não encapsula os erros). Pendente de validação.
- Destino, retenção, rotação e acesso aos logs: Pendente de validação.
- Ausência de log para logout e para revogação de sessão por mudança de acesso.
