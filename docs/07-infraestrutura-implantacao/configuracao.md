# Configuração e variáveis de ambiente

| Informação | Valor |
|---|---|
| Documento | Configuração e variáveis de ambiente |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.1 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-15 |
| Responsável | Pendente de validação |
| Classificação | Interno |

## Sumário

1. [Ambientes](#1-ambientes)
2. [Requisitos de software](#2-requisitos-de-software)
3. [Portas](#3-portas)
4. [Como a configuração é carregada](#4-como-a-configuração-é-carregada)
5. [Variáveis da API](#5-variáveis-da-api)
6. [Variáveis de banco de dados](#6-variáveis-de-banco-de-dados)
7. [Variáveis do ambiente de desenvolvimento](#7-variáveis-do-ambiente-de-desenvolvimento)
8. [Validações em produção](#8-validações-em-produção)
9. [Boas práticas](#9-boas-práticas)

Siglas: API (Application Programming Interface), LAN (Local Area Network, rede local), TLS (Transport Layer Security), CSRF (Cross-Site Request Forgery), HMAC (Hash-based Message Authentication Code), NTP (Network Time Protocol), SO (sistema operacional).

## 1. Ambientes

| Ambiente | Como sobe | Características | Estado |
|---|---|---|---|
| Desenvolvimento | `npm run dev` (`scripts/dev.mjs`): API com `tsx watch` (`dev:api`) e frontend com Vite (`dev:web`) | `NODE_ENV` ausente = `development`; o Vite encaminha `/api` para a API; sem `SESSION_SECRET` forte, usa segredo aleatório (sessões caem ao reiniciar) | Confirmado |
| Desenvolvimento em rede local | `npm run dev:lan` | Vite escuta na rede; API só em `127.0.0.1`; `TRUST_PROXY=loopback`; `COOKIE_SECURE=false`; tráfego HTTP **sem criptografia**; uso apenas em rede interna confiável | Confirmado (README, `scripts/dev.mjs`, `vite.config.ts`) |
| Desenvolvimento com banco escolhido | `npm run dev:homolog` (CIGAM_HOMOLOG) ou `npm run dev:producao` (CIGAM) | Definem `CIGAM_DB_NAME` para a API, com precedência sobre o `.env`; combinável com `dev:lan` via `npm run dev:lan -- --cigam=homolog`; o `dev:producao` mostra um alerta de dados reais e a API registra `config.warning` | Confirmado (`scripts/dev.mjs`) |
| Homologação (servidor) | Não definido no repositório | Sem `NODE_ENV=production`, usa `CIGAM_HOMOLOG` | Pendente de validação |
| Produção | `npm run build`, `npm run build:api`, `npm run start:api` com `NODE_ENV=production`, atrás de proxy reverso com HTTPS | Validações de boot rígidas (seção 8) | Descrito no README e em [arquitetura.md](../04-arquitetura/arquitetura.md); ambiente real: Pendente de validação |

Procedimento de implantação: [implantacao.md](implantacao.md).

## 2. Requisitos de software

| Software | Versão | Estado | Evidência |
|---|---|---|---|
| Node.js | Não fixada: `package.json` não tem `engines` e não há `.nvmrc`. O código usa `fetch` e `AbortSignal.timeout` globais e o Vite 7, o que exige uma versão recente do Node (Inferido); versão homologada: Pendente de validação | Pendente de validação | `package.json`, `server/infra/cigamAuthClient.ts` |
| npm | Usado nos scripts (`npm ci`, `npm run …`); há `package-lock.json` | Confirmado | `package.json`, README |
| Microsoft SQL Server | Dois bancos (REPTEC e CIGAM); versão: Pendente de validação | Confirmado (uso) | `server/infra/db.ts` |
| Proxy reverso com HTTPS (produção) | Produto não definido | Pendente de validação | README, [arquitetura.md](../04-arquitetura/arquitetura.md) |
| Navegadores | Ver [requisitos-nao-funcionais.md](../02-requisitos/requisitos-nao-funcionais.md) | — | — |
| Sistema operacional | Windows usado no desenvolvimento (Inferido: `scripts/dev.mjs` trata `win32`, README traz regra de firewall do Windows). SO de produção: Pendente de validação | Inferido | `scripts/dev.mjs`, README |

Principais dependências de execução da API: `express`, `mssql`, `dotenv` (`package.json`, `dependencies`).

## 3. Portas

| Porta | Uso | Configurável | Evidência |
|---|---|---|---|
| 3001 | API Express (padrão) | `API_PORT` | `server/config/env.ts` |
| 5173 | Servidor de desenvolvimento Vite (padrão do Vite) | Configuração do Vite | README, `scripts/dev.mjs` |
| 1433 | SQL Server (padrão de REPTEC e CIGAM) | `*_DB_PORT` / `DB_PORT` | `server/config/env.ts` |
| 443 | HTTPS no proxy reverso de produção | Do proxy | Inferido (exigência de `https` em `APP_ORIGIN`) |

A interface de escuta da API é definida por `API_HOST` (vazia = todas as interfaces; `127.0.0.1` em `dev:lan`).

## 4. Como a configuração é carregada

- `server/index.ts` importa `dotenv/config`: as variáveis vêm do ambiente do processo e, se existir, do arquivo `.env` no diretório de trabalho (Inferido: comportamento padrão do `dotenv`).
- `loadConfig()` (`server/config/env.ts`) lê e valida tudo no início. Em produção, lança erro listando **os nomes** das variáveis com problema, nunca os valores.
- Avisos não fatais são registrados no log como `config.warning` (ver [monitoramento.md](monitoramento.md)).
- Booleanos aceitam `true/false`, `1/0`, `yes/no`, `on/off` (sem diferenciar caixa). Valor fora disso **impede o início em qualquer ambiente** ("Valor booleano inválido em …").
- O `.env.example` contém apenas placeholders. O `.env` real não é versionado (`.gitignore`) e não deve ser copiado para documentos.

## 5. Variáveis da API

Coluna "Prod." = obrigatória em produção (`NODE_ENV=production`), isto é, sem ela a API não inicia.

| Variável | Prod. | Padrão | Finalidade | Validação |
|---|---|---|---|---|
| `NODE_ENV` | Sim (`production`) | `development` | Ativa as validações de produção | Só o valor exato `production` ativa o modo produção |
| `API_PORT` | Não | `3001` | Porta da API | Convertida com `Number()`, sem outra validação |
| `API_HOST` | Não | vazio (todas as interfaces) | Interface de escuta | Espaços removidos |
| `SESSION_SECRET` | Sim | Desenvolvimento: aleatório se ausente ou < 32 caracteres (um valor com 32 ou mais caracteres, mesmo o placeholder do `.env.example`, é usado como está) | Segredo do HMAC que assina o cookie de sessão | Produção: ≥ 32 caracteres, ≥ 16 caracteres distintos, sem `replace`, `change` ou `example` |
| `SECRET_KEY` | — | — | Alternativa a `SESSION_SECRET` (usada se a primeira estiver vazia) | Mesma de `SESSION_SECRET` |
| `SESSION_TTL_SECONDS` | Não | `28800` (8 horas) | Validade da sessão e do cookie | Valor não numérico ou ≤ 0 volta ao padrão |
| `APP_ORIGIN` | Sim | — | Origem exata do frontend (esquema, host e porta), usada para validar `Origin` em POST/PATCH (proteção contra CSRF) | Normalizada para a origem; produção exige URL válida com `https`; inválida em desenvolvimento é ignorada com aviso |
| `PUBLIC_BASE_URL` | — | — | Alternativa a `APP_ORIGIN`, **só em produção** | Mesma de `APP_ORIGIN` |
| `COOKIE_SECURE` | Não | `false` | Atributo `Secure` do cookie | Booleano; com `APP_ORIGIN` `https` o cookie é sempre `Secure` |
| `SESSION_COOKIE_SECURE` | — | — | Alternativa a `COOKIE_SECURE` (só se `COOKIE_SECURE` não estiver definida) | Booleano |
| `TRUST_PROXY` | Condicional | vazio (desligado) | Saltos de proxy confiáveis para obter o IP real (rate limit) e o protocolo | Produção recusa `true`; aceita número ≥ 1, `loopback`, `linklocal`, `uniquelocal` ou lista de IPs/sub-redes CIDR. Atrás de proxy reverso, deve ser configurada ([arquitetura.md](../04-arquitetura/arquitetura.md)) |
| `CIGAM_LOGIN_URL` | Sim | — | Endpoint da API de login do Cigam | Produção exige URL válida com `https`; sem ela em desenvolvimento, aviso e login com 503 |
| `CIGAM_TIMEOUT_MS` | Não | `10000` | Tempo limite da chamada de login ao Cigam | Valor não numérico ou ≤ 0 volta ao padrão |
| `ERP_FOLLOWUP_ENABLED` | Não | `false` | Liga o histórico, o link público e o acompanhamento no Cigam ([acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md)) | Booleano |
| `PUBLIC_LINK_BASE_URL` | Com a chave ligada | — | Endereço público onde `/comissao/` é publicado | Ligada: a API não inicia sem URL válida (qualquer ambiente); produção exige `https` |
| `ERP_FOLLOWUP_INTERVAL_MS` | Não | `60000` | Intervalo entre lotes de envio ao Cigam | Abaixo de 5000 ou inválido volta ao padrão |
| `ERP_FOLLOWUP_CAMPO26` | Não | `' '` | Valor de `GEACOMP.Campo26` | Exatamente 1 caractere (com a chave ligada) |
| `ERP_FOLLOWUP_CAMPO39` | Não | `false` | Valor de `GEACOMP.Campo39` | Booleano |

As antigas `CIGAM_AUTORIZADOR_TIPOS` e `CIGAM_AUTORIZADOR_CODIGOS` não são mais lidas: as permissões vêm do cadastro central no REPTEC (README).

## 6. Variáveis de banco de dados

Cada banco aceita variáveis com prefixo próprio (`REPTEC_DB_*`, `CIGAM_DB_*`) e herda das genéricas (`DB_*`) quando a específica está vazia. Nenhuma variável de banco é validada no boot: um erro de conexão aparece na primeira consulta e em `GET /api/health`.

| Configuração | REPTEC (ordem de precedência) | CIGAM (ordem de precedência) | Padrão |
|---|---|---|---|
| Host | `REPTEC_DB_HOST` → `DB_SERVER` → `DB_HOST` | `CIGAM_DB_HOST` → `DB_SERVER` → `DB_HOST` | REPTEC: `localhost`; CIGAM: nenhum (erro na primeira consulta) |
| Banco | `REPTEC_DB_NAME` → `DB_DATABASE` → `DB_NAME` | `CIGAM_DB_NAME` | `REPTEC` / `CIGAM` em produção (`NODE_ENV=production`) e `CIGAM_HOMOLOG` nos demais ambientes |
| Usuário | `REPTEC_DB_USER` → `DB_USER` | `CIGAM_DB_USER` → `DB_USER` | — |
| Senha | `REPTEC_DB_PASSWORD` → `DB_PASSWORD` | `CIGAM_DB_PASSWORD` → `DB_PASSWORD` | — |
| Porta | `REPTEC_DB_PORT` → `DB_PORT` | `CIGAM_DB_PORT` → `DB_PORT` | `1433` |
| TLS | `REPTEC_DB_ENCRYPT` → `DB_ENCRYPT` | `CIGAM_DB_ENCRYPT` → `DB_ENCRYPT` | `true` |
| Confiar no certificado | `REPTEC_DB_TRUST_SERVER_CERTIFICATE` → `DB_TRUST_SERVER_CERTIFICATE` | `CIGAM_DB_TRUST_SERVER_CERTIFICATE` → `DB_TRUST_SERVER_CERTIFICATE` | `false` |
| Tamanho do pool | `DB_POOL_MAX` | `DB_POOL_MAX` | `10` |

Observações:
- O `CIGAM` **não** herda `DB_NAME`/`DB_DATABASE`: sem `CIGAM_DB_NAME`, usa `CIGAM` em produção e `CIGAM_HOMOLOG` em homologação, testes e desenvolvimento.
- **Ambientes:** produção usa os bancos `REPTEC` e `CIGAM`; homologação/testes usa `REPTEC` e `CIGAM_HOMOLOG`, com o mesmo servidor, usuário e senha (só muda o nome do banco).
- Na subida, a API registra `db.config` com o ambiente e os nomes dos bancos (`reptec`, `cigam`, `cigamWrite`), sem host nem credenciais.
- Se a leitura ou a gravação do Cigam apontar para o banco do outro ambiente (`CIGAM` fora de produção, ou `CIGAM_HOMOLOG` em produção), a API sobe com **aviso** (`config.warning`).
- Em produção, `encrypt=false` ou `trustServerCertificate=true` geram **aviso** (`config.warning`), não erro.
- Para o CIGAM, usar usuário SQL só com `SELECT` nas tabelas lidas e, se o acompanhamento for ligado, `INSERT` em `dbo.GEACOMP` ([acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md)). O usuário atual tem mais permissão que isso na `GEACOMP` (Pendente de validação com o DBA).
- **Escrita no CIGAM** (só o acompanhamento, com `ERP_FOLLOWUP_ENABLED`):
  - por padrão, a gravação usa a mesma conexão e o mesmo usuário do Cigam, que então precisa de `INSERT` em `dbo.GEACOMP`;
  - `CIGAM_WRITE_DB_HOST`, `CIGAM_WRITE_DB_NAME`, `CIGAM_WRITE_DB_USER`, `CIGAM_WRITE_DB_PASSWORD` e `CIGAM_WRITE_DB_PORT` são opcionais e trocam só essa conexão (ex.: outro usuário); fora de produção a gravação já herda `CIGAM_HOMOLOG`; o pool dela tem no máximo 2 conexões;
  - `CIGAM_WRITE_DB_USER` sem `CIGAM_WRITE_DB_PASSWORD` é recusado;
  - em produção, com a chave ligada, a API não inicia sem `TRUST_PROXY`.
- Detalhes dos pools: [banco-dados.md](../04-arquitetura/banco-dados.md#2-conexões-e-pools).

## 7. Variáveis do ambiente de desenvolvimento

Lidas pelo Vite (`vite.config.ts`) ou pelo script `scripts/dev.mjs`; não afetam a API em produção.

| Variável | Padrão | Finalidade | Evidência |
|---|---|---|---|
| `API_PROXY_TARGET` | `http://localhost:3001` (em `dev:lan`: `http://127.0.0.1:<API_PORT>`) | Destino do proxy `/api` do Vite | `vite.config.ts`, `scripts/dev.mjs` |
| `SACP_LAN` | Definida como `1` pelo `dev:lan` | Faz o Vite escutar na rede e repassar `X-Forwarded-For` | `scripts/dev.mjs`, `vite.config.ts` |
| `SACP_ALLOWED_HOSTS` | vazio | Nomes de host adicionais aceitos pelo Vite em `dev:lan` (separados por vírgula); o nome do computador já é aceito | `vite.config.ts`, README |
| `NO_COLOR` / `FORCE_COLOR` | — | Cores na saída do `npm run dev` | `scripts/dev.mjs` |

Valores forçados pelo `npm run dev:lan` (quando não definidos antes): `API_HOST=127.0.0.1`, `TRUST_PROXY=loopback`; `COOKIE_SECURE=false` sempre. Nesse modo, não defina `APP_ORIGIN`: sem ela, a API aceita a origem pela qual cada computador acessou (README).

## 8. Validações em produção

Com `NODE_ENV=production`, a API **não inicia** e registra a mensagem "Configuração inválida para produção. Ajuste: …" se (`server/config/env.ts`, `loadConfig`):

- `SESSION_SECRET`/`SECRET_KEY` for fraco (seção 5);
- `APP_ORIGIN`/`PUBLIC_BASE_URL` faltar, for inválida ou não usar `https`;
- `CIGAM_LOGIN_URL` faltar, for inválida ou não usar `https`;
- `TRUST_PROXY` for `true` ou valor fora dos formatos aceitos.

Em qualquer ambiente, um booleano inválido impede o início.

Diagnóstico de falhas de configuração: [troubleshooting.md](../08-manuais/troubleshooting.md).

## 9. Boas práticas

- Gerar `SESSION_SECRET` aleatório e guardá-lo fora do repositório. Trocar o segredo invalida todas as sessões abertas (Inferido: as assinaturas HMAC deixam de conferir).
- Manter os relógios do servidor da aplicação e do banco REPTEC sincronizados (NTP): sessões emitidas mais de 30 s antes da última mudança de acesso são descartadas (README; `server/http/middlewares.ts`).
- Configurar `TRUST_PROXY` com o número exato de saltos e fazer o proxy **sobrescrever** o `X-Forwarded-For` ([arquitetura.md](../04-arquitetura/arquitetura.md)).
- Habilitar TLS nos bancos (`*_DB_ENCRYPT=true`, `*_DB_TRUST_SERVER_CERTIFICATE=false`).
- Onde e como os segredos de produção são guardados (cofre, variáveis do serviço): Pendente de validação.

Aspectos de segurança da configuração: [seguranca.md](../05-seguranca/seguranca.md).
