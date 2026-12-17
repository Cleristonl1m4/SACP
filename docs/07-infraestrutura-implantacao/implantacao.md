# Instalação, implantação, rollback e backup

| Informação | Valor |
|---|---|
| Documento | Instalação, implantação, rollback e backup |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.1 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-15 |
| Responsável | Pendente de validação |
| Classificação | Interno |

## Sumário

1. [Escopo e situação atual](#1-escopo-e-situação-atual)
2. [Topologia de produção](#2-topologia-de-produção)
3. [Pré-requisitos](#3-pré-requisitos)
4. [Instalação e build](#4-instalação-e-build)
5. [Aplicação das migrations](#5-aplicação-das-migrations)
6. [Execução em produção](#6-execução-em-produção)
7. [Verificações pós-implantação](#7-verificações-pós-implantação)
8. [Rollback](#8-rollback)
9. [Backup e recuperação](#9-backup-e-recuperação)
10. [Containers e CI/CD](#10-containers-e-cicd)
11. [Checklist de implantação](#11-checklist-de-implantação)

Siglas: CI/CD (Continuous Integration / Continuous Delivery), CSP (Content Security Policy), HSTS (HTTP Strict Transport Security), DBA (Database Administrator), SSMS (SQL Server Management Studio), NTP (Network Time Protocol).

## 1. Escopo e situação atual

Este documento descreve como instalar, publicar e desfazer uma versão do SACP com base no que existe no repositório (README, [arquitetura.md](../04-arquitetura/arquitetura.md), `package.json`, `sql/`).

| Item | Situação |
|---|---|
| Ambiente de produção, servidor, proxy reverso e gerenciador de processo | Pendente de validação (não definidos no repositório) |
| Ambiente de homologação | Pendente de validação |
| Automação de deploy, containers e pipeline | Não implementado |
| Controle de versão de schema | Não implementado (migrations manuais) |
| Versão publicada | `package.json` mantém `0.0.0`; o repositório tem um único commit e nenhum remoto ou tag. Versionamento de releases: Pendente de validação |

Este documento não autoriza nenhuma execução: deploy e migrations dependem do processo e da autorização da equipe.

## 2. Topologia de produção

Recomendação existente no README e em [arquitetura.md](../04-arquitetura/arquitetura.md); a implantação real é Pendente de validação.

```mermaid
flowchart LR
    U["Navegador do usuário"] -- "HTTPS" --> P["Proxy reverso (mesmo domínio)"]
    P -- "arquivos estáticos de dist/" --> S["Frontend compilado"]
    P -- "/api" --> A["API Node.js (dist-server/index.js)"]
    A -- "mssql (TLS)" --> R[("REPTEC")]
    A -- "mssql (TLS), leitura; escrita só na GEACOMP com ERP_FOLLOWUP_ENABLED" --> C[("CIGAM")]
    A -- "HTTPS" --> L["API de login do Cigam"]
```

Pontos registrados:
- A API **não** serve os arquivos do frontend (`server/app.ts` só monta `/api`): o proxy serve o `dist/` e encaminha `/api` para a API, no **mesmo domínio**.
- O proxy deve aplicar CSP, HSTS e `frame-ancestors 'none'` às páginas do frontend; a API envia apenas os cabeçalhos próprios de JSON (`server/http/middlewares.ts`, `securityHeaders`).
- Não usar `vite preview` em produção.
- O proxy deve **sobrescrever** o `X-Forwarded-For`, e a API deve ter `TRUST_PROXY` com o número de saltos (ex.: `1`).
- Restringir `GET /api/health` no proxy, porque é público e revela o estado dos bancos.
- Link público da comissão (com `ERP_FOLLOWUP_ENABLED`): fora da rede, publicar **apenas** `/comissao/`, `/assets/` e `/api/public/*`, com HTTPS, no endereço de `PUBLIC_LINK_BASE_URL`. As demais rotas da API continuam só na rede interna ([acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md#8-implantação)).
- Rate limit e revogação de sessão ficam em memória por instância: com mais de uma instância, usar afinidade de sessão ou armazenamento compartilhado (README, seção "Segurança").

## 3. Pré-requisitos

- Node.js e npm instalados (versão: Pendente de validação; ver [configuracao.md](configuracao.md#2-requisitos-de-software)).
- Acesso de rede do servidor da API aos dois SQL Server e à API de login do Cigam.
- Usuário SQL do REPTEC (leitura e escrita nos objetos do SACP) e, no CIGAM, usuário SQL só com `SELECT` nas tabelas lidas e, com o acompanhamento ligado, `INSERT` em `dbo.GEACOMP`.
- Variáveis de ambiente de produção definidas fora do repositório ([configuracao.md](configuracao.md)).
- Certificado HTTPS no proxy reverso.
- Relógios do servidor da API e do REPTEC sincronizados por NTP (tolerância de 30 s; README).
- Migrations 001, 002 e 003 aplicadas no REPTEC **antes** de publicar o código (seção 5).

## 4. Instalação e build

Executar na raiz do projeto (README, `package.json`):

```sh
npm ci              # instala exatamente as versões do package-lock.json
npm run build       # vite build -> dist/ (frontend)
npm run build:api   # tsc -p tsconfig.server.build.json -> dist-server/ (API, sem testes)
```

- `npm run build` faz só o build do Vite, sem verificação de tipos. O comando `npm run check` executa typecheck do frontend e da API, lint, testes e build; recomenda-se rodá-lo antes de gerar a versão (resultado registrado em [estrategia-testes.md](../06-qualidade-testes/estrategia-testes.md)).
- `dist/` e `dist-server/` não são versionados (`.gitignore`).
- Artefatos a publicar: `dist/` (servido pelo proxy), `dist-server/`, `package.json`, `package-lock.json` e as dependências de execução (`node_modules` com `express`, `mssql`, `dotenv`). A forma de empacotar e transferir é Pendente de validação.

## 5. Aplicação das migrations

Responsável: DBA ou responsável autorizado (Pendente de validação). Ferramenta: SSMS conectado ao banco **REPTEC**. **Nunca executar no CIGAM.** Detalhes de cada script: [banco-dados.md](../04-arquitetura/banco-dados.md#12-migrations).

| Passo | Ação | Script |
|---|---|---|
| 1 | Fazer e testar backup do REPTEC | Procedimento: Pendente de validação |
| 2 | Criar schema e tabela de autorizações (reexecução segura) | `sql/migrations/001_create_sacp_schema.sql` |
| 3 | Criar o cadastro central de permissões | `sql/migrations/002_acesso_usuario_sistema.sql` (arquivo inteiro, F5, sem transação aberta) |
| 4 | Verificar a 002: todas as linhas com `Situacao = 'OK'` | `sql/migrations/002_verificar_acesso_usuario_sistema.sql` |
| 5 | Criar a gestão de usuários (opcional: preencher `@UsuarioBancoApp` para conceder `EXECUTE`) | `sql/migrations/003_acesso_gestao_usuarios.sql` |
| 6 | Verificar a 003: todas as linhas com `Situacao = 'OK'` | `sql/migrations/003_verificar_acesso_gestao_usuarios.sql` |
| 7 | Criar o histórico e a fila do acompanhamento no Cigam (necessária só para ligar `ERP_FOLLOWUP_ENABLED`; não concede permissões) | `sql/migrations/004_acompanhamento_cigam.sql` |
| 8 | Verificar a 004: todas as linhas com `Situacao = 'OK'` | `sql/migrations/004_verificar_acompanhamento_cigam.sql` |
| 9 | Só então publicar o código | Seção 6 |

Comportamento esperado:
- Sucesso: "Commands completed successfully". Em erro, a 002 e a 003 não alteram nada (transação única).
- A 002 e a 003 recusam uma segunda execução (objetos já existentes): isso é esperado em ambiente já migrado.
- Quais migrations já foram aplicadas em cada ambiente: Pendente de validação (conferir com os scripts de verificação).

## 6. Execução em produção

```sh
# com NODE_ENV=production e as demais variáveis definidas no ambiente do processo
npm run start:api   # node dist-server/index.js
```

- A API registra `server.listening` com a porta e a interface ao iniciar ([monitoramento.md](monitoramento.md)).
- Se a configuração for inválida, o processo termina com "Configuração inválida para produção. Ajuste: …" ([troubleshooting.md](../08-manuais/troubleshooting.md)).
- O arquivo `.env` só é lido se estiver no diretório de trabalho do processo (Inferido: `dotenv/config`). Em produção, prefira variáveis do serviço.
- Execução como serviço do SO, reinício automático e coleta de logs: Pendente de validação (não há configuração no repositório).

## 7. Verificações pós-implantação

| Verificação | Como | Resultado esperado |
|---|---|---|
| Processo no ar | Log `server.listening` | Linha JSON com `port` e `host` |
| Avisos de configuração | Logs `config.warning` | Nenhum aviso em produção (ex.: TLS de banco desligado) |
| Saúde dos bancos | `GET /api/health` (pelo proxy restrito ou localmente) | `200` com `{"status":"ok","databases":{"reptec":"ok","cigam":"ok"}}`; `503` com `"status":"degraded"` indica qual banco falhou |
| Login | Entrar com um usuário cadastrado no SACP | Acesso à tela do perfil; log `login.success` |
| Cadastro de acesso (migration 003) | Login bem-sucedido | Sem a 003, o login responde 503 "Cadastro de acesso indisponível" |
| Cabeçalhos do frontend | Inspecionar a resposta do proxy | CSP, HSTS e `frame-ancestors 'none'` presentes |
| Cookie | Inspecionar o `Set-Cookie` do login | `HttpOnly`, `SameSite=Lax` e `Secure` (com `APP_ORIGIN` `https`) |

O health check testa só os bancos (`SELECT 1`): não verifica a API de login do Cigam, a existência da visão `ACESSO_vw_SACP` nem as procedures.

## 8. Rollback

### 8.1 Aplicação

- Republicar os artefatos (`dist/`, `dist-server/`) da versão anterior e reiniciar a API.
- Como não há tags, remoto ou pipeline, a origem da versão anterior (cópia dos artefatos, commit) é Pendente de validação.
- Reiniciar a API limpa a lista de sessões revogadas e os contadores de rate limit (em memória). Com o mesmo `SESSION_SECRET`, as sessões válidas continuam válidas.

### 8.2 Banco de dados

A ordem é obrigatória: **primeiro voltar o código**, depois reverter o banco (cabeçalhos dos scripts de reversão).

| Reverter | Script | Efeito | Confirmação exigida |
|---|---|---|---|
| 003 | `sql/migrations/003_reverter_acesso_gestao_usuarios.sql` | Remove procedures, função e CHECK de login em maiúsculas; volta a visão ao formato da 002. **Não apaga** usuários, pessoas, perfis nem histórico. A tela de Usuários deixa de funcionar | `@Confirmacao = 'REVERTER-003'` |
| 002 | `sql/migrations/002_reverter_acesso_usuario_sistema.sql` | **Destrutivo**: apaga a visão e as cinco tabelas `ACESSO_*` com todo o conteúdo. Com código que lê a visão no ar, ninguém entra (falha fechada). Recusa se houver outro projeto no cadastro ou objetos dependentes | `@Confirmacao = 'APAGAR-ACESSO'`; exportar as tabelas antes |
| 001 | Não identificado | Não há script; remover `sacp.authorizations` apagaria todas as autorizações | — |

Cada reversão roda em transação única e recusa execução com transação externa aberta.

## 9. Backup e recuperação

| Item | Situação |
|---|---|
| Backup do REPTEC (política, frequência, retenção, local) | Pendente de validação: nada no repositório |
| Teste periódico de restauração | Pendente de validação |
| Backup antes de migrations e reversões | Exigido nos cabeçalhos da `002` e da reversão da `002` |
| Objetivos de tempo e ponto de recuperação | Pendente de validação |
| Backup do CIGAM | Fora do escopo do SACP |
| Configuração da aplicação (variáveis, segredos) | Pendente de validação |

O SACP não guarda histórico de percentuais substituídos (RN-012): sem backup, um valor sobrescrito não pode ser recuperado. A trilha de mudanças de acesso fica em `dbo.ACESSO_Historico` ([banco-dados.md](../04-arquitetura/banco-dados.md)).

## 10. Containers e CI/CD

| Item | Situação |
|---|---|
| Dockerfile, compose ou outro container | Não implementado |
| Pipeline de integração ou entrega | Não implementado |
| Pasta `.github/modernize/` | Ferramenta local de terceiros, não é pipeline |
| Infraestrutura como código | Não implementado |

## 11. Checklist de implantação

1. Rodar `npm run check` e registrar o resultado.
2. Backup testado do REPTEC.
3. Aplicar e verificar as migrations pendentes (seção 5).
4. Conferir as variáveis de produção ([configuracao.md](configuracao.md)).
5. `npm ci`, `npm run build`, `npm run build:api`.
6. Publicar `dist/` no proxy e `dist-server/` no servidor da API.
7. Iniciar a API com `NODE_ENV=production`.
8. Executar as verificações da seção 7.
9. Em falha: rollback da aplicação (8.1) e, se necessário, do banco (8.2), nessa ordem.
