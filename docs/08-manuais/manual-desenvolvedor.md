# Manual do desenvolvedor

| Informação | Valor |
|---|---|
| Documento | Manual do desenvolvedor |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.1 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-15 |
| Responsável | Pendente de validação |
| Classificação | Interno |

## Sumário

1. [Objetivo](#1-objetivo)
2. [Preparação do ambiente](#2-preparação-do-ambiente)
3. [Scripts disponíveis](#3-scripts-disponíveis)
4. [Organização do código](#4-organização-do-código)
5. [Convenções observadas](#5-convenções-observadas)
6. [Como criar uma funcionalidade](#6-como-criar-uma-funcionalidade)
7. [Branches e commits](#7-branches-e-commits)
8. [Revisão de código](#8-revisão-de-código)
9. [Depuração](#9-depuração)
10. [Manutenção](#10-manutenção)
11. [Documentos relacionados](#11-documentos-relacionados)

## 1. Objetivo

Orientar quem vai desenvolver ou manter o SACP: preparar o ambiente, entender a organização do código, seguir as convenções do projeto e validar alterações. O fluxo de alteração e o checklist de revisão estão nas seções 6 a 8 deste manual (o antigo `CONTRIBUTING.md` foi removido do repositório).

Siglas: **API** (Application Programming Interface), **ERP** (Enterprise Resource Planning, aqui o Cigam), **LAN** (Local Area Network), **XLSX** (planilha do Microsoft Excel no formato Office Open XML).

## 2. Preparação do ambiente

### 2.1 Pré-requisitos

- Node.js e npm. O repositório não fixa versão (não há `engines` no `package.json`, nem `.nvmrc`); a última verificação registrada usou Node.js v22.19.0 e npm 10.9.3 ([resultados de testes](../06-qualidade-testes/resultados-testes.md)).
- Acesso de rede aos bancos SQL Server REPTEC e CIGAM e à API de login do Cigam, apenas para executar a aplicação com dados reais. Os testes automatizados não precisam de nenhum deles.

### 2.2 Instalação

```sh
npm install
```

### 2.3 Variáveis de ambiente

1. Copie `.env.example` para `.env` na raiz do projeto.
2. Preencha os valores com dados fornecidos pela TI. Não reutilize os placeholders do exemplo, principalmente `SESSION_SECRET`.
3. Nunca versione o `.env` (já ignorado pelo `.gitignore`) e nunca copie valores reais para documentação, código, testes ou commits.

A descrição de cada variável está em [configuração](../07-infraestrutura-implantacao/configuracao.md). A leitura e a validação ficam em `server/config/env.ts` (`loadConfig`). Fora de produção, a API inicia mesmo sem `CIGAM_LOGIN_URL` (o login responde 503) e gera segredo de sessão aleatório quando ele está ausente ou curto.

### 2.4 Primeira execução

```sh
npm run dev
```

Sobe a API (porta `API_PORT`, padrão 3001) e o Vite (porta 5173). O Vite encaminha `/api` para a API (`vite.config.ts`). O endpoint `GET /api/health` informa o estado das conexões com REPTEC e CIGAM.

As migrations do banco REPTEC são aplicadas pelo DBA ou responsável, não pela aplicação. Ver [banco de dados](../04-arquitetura/banco-dados.md) e [implantação](../07-infraestrutura-implantacao/implantacao.md).

## 3. Scripts disponíveis

Fonte: `package.json`.

| Script | Comando | Uso |
|---|---|---|
| `dev` | `node scripts/dev.mjs` | API e frontend juntos, com saída prefixada por `[api]` e `[web]`; se um processo cai, o outro é encerrado |
| `dev:lan` | `node scripts/dev.mjs --lan` | Igual ao `dev`, liberando o acesso de outros computadores da rede local. Somente desenvolvimento: HTTP sem criptografia e cookie sem `Secure` (ver `README.md`) |
| `dev:homolog` | `node scripts/dev.mjs --cigam=homolog` | Igual ao `dev`, com o Cigam em `CIGAM_HOMOLOG` |
| `dev:producao` | `node scripts/dev.mjs --cigam=producao` | Igual ao `dev`, com o Cigam em `CIGAM` (produção, dados reais) |
| `dev:api` | `tsx watch server/index.ts` | Somente a API, com recarga automática |
| `dev:web` | `vite` | Somente o frontend |
| `test` | `vitest run` | Todos os testes, uma vez |
| `test:watch` | `vitest` | Testes em modo observação |
| `typecheck` | `tsc --noEmit -p tsconfig.app.json` | Tipos do frontend |
| `typecheck:api` | `tsc --noEmit -p tsconfig.server.json` | Tipos da API |
| `lint` | `eslint .` | Análise estática |
| `check` | `typecheck`, `typecheck:api`, `lint`, `test` e `build` | Verificação completa antes de entregar uma alteração |
| `build` | `vite build` | Build do frontend em `dist/` |
| `build:api` | `tsc -p tsconfig.server.build.json` | Compila a API para `dist-server/` (sem testes) |
| `start:api` | `node dist-server/index.js` | Executa a API compilada |
| `preview` | `vite preview` | Pré-visualização local do build; não usar em produção (`docs/04-arquitetura/arquitetura.md`) |

## 4. Organização do código

Visão completa, diagramas e decisões: [arquitetura](../04-arquitetura/arquitetura.md) e [ADRs](../04-arquitetura/adr/README.md).

### 4.1 API (`server/`)

| Pasta | Responsabilidade | Exemplos |
|---|---|---|
| `server/domain` | Regras puras, sem dependência de banco ou HTTP | `eligibility.ts`, `percent.ts`, `roles.ts`, `validation.ts`, `conflict.ts`, `types.ts` |
| `server/application` | Casos de uso e portas (interfaces) | `login.ts`, `authorizeItems.ts`, `listOrders.ts`, `commissionReport.ts`, `adminUsers.ts`, `ports.ts`, `errors.ts` |
| `server/infra` | Implementações das portas: SQL Server (`mssql`), cliente de login do Cigam, sessão HMAC, logger JSON, XLSX, repetição em deadlock | `cigamRepository.ts`, `reptecRepository.ts`, `session.ts`, `logger.ts`, `xlsx.ts` |
| `server/http` | Rotas Express, middlewares, rate limit e tratamento de erros | `routes.ts`, `adminRoutes.ts`, `middlewares.ts`, `rateLimit.ts`, `errorHandler.ts` |
| `server/config` | Leitura e validação das variáveis de ambiente | `env.ts` |
| `server/test` | Dublês em memória para os testes | `fakes.ts` |
| `server/app.ts` | Monta a aplicação Express a partir das dependências (`createApp`) | — |
| `server/index.ts` | Ponto de entrada: carrega a configuração, cria as dependências reais e inicia o servidor | — |

Dependências apontam para dentro: `http` usa `application`; `application` usa `domain` e as portas de `ports.ts`; `infra` implementa as portas. A ligação concreta é feita em `server/index.ts`.

Arquivos do acompanhamento no Cigam e do link público (desenho em [acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md), seção 2):

| Peça | Arquivo |
|---|---|
| Textos, data e hora de Brasília, limites das colunas da `GEACOMP` | `server/domain/followup.ts` (teste: `followup.test.ts`) |
| Token do link (gerar, calcular o hash e validar) | `server/application/linkToken.ts` |
| Histórico, link e fila na transação da autorização | `server/application/authorizeItems.ts`; `server/infra/reptecRepository.ts` (`recordEvent`) |
| Envio ao Cigam em lotes, novas tentativas e falha definitiva | `server/application/erpFollowupWorker.ts` (teste: `erpFollowupWorker.test.ts`), iniciado em `server/index.ts` só com a chave ligada |
| Fila (reserva do lote) | `server/infra/followupQueueRepository.ts` |
| `INSERT` na `GEACOMP` (única escrita no Cigam) | `server/infra/cigamFollowupWriter.ts` |
| Rota pública `POST /api/public/commission-view` | `server/http/routes.ts`; `server/application/publicCommissionView.ts` |
| Configuração (`ERP_FOLLOWUP_*`, `PUBLIC_LINK_BASE_URL`, `CIGAM_WRITE_DB_*`) | `server/config/env.ts` |
| Filtro da linha principal do item (`Sequencia_dia = 0`) | `ELIGIBLE_ITEM_SQL` em `server/infra/cigamRepository.ts` (teste: `cigamRepository.test.ts`) |

### 4.2 Frontend (`src/`)

| Pasta | Responsabilidade |
|---|---|
| `src/screens` | Telas: `LoginScreen`, `OrderSearchScreen`, `OrderDetailScreen`, `ReportScreen`, `UsersScreen` |
| `src/components` | Componentes de tela (modais, cartões de item, seleção de usuário Cigam) |
| `src/components/ui` | Componentes visuais reutilizáveis (`Button`, `Card`, `Alert`, `Field`, `Pagination` etc.), exportados por `index.ts` |
| `src/context` | Estado de autenticação (`AuthContext`, `useAuth`) |
| `src/lib` | Funções puras e cliente HTTP (`api.ts`), com testes ao lado |
| `src/App.tsx` | Shell e navegação: abas no desktop, barra inferior no celular |
| `src/public/main.tsx`, `src/screens/PublicCommissionScreen.tsx`, `src/lib/publicCommission.ts` | Página pública do link da comissão, sem login e sem o restante do SACP |

O alias `@/` aponta para `src/` (`vite.config.ts`). Descrição das telas: [interfaces](../03-processos-design/interfaces.md).

### 4.2.1 Duas páginas de entrada no Vite

O build gera duas páginas (`build.rollupOptions.input` em `vite.config.ts`):

- `main`: `index.html` na raiz, o SACP;
- `comissao`: `comissao/index.html`, que carrega `src/public/main.tsx` e gera `dist/comissao/index.html` e um pacote JavaScript próprio (`dist/assets/comissao-*.js`).

A página `/comissao/` é a única que pode ser publicada fora da rede; por isso não importa a navegação, o contexto de autenticação nem as telas do SACP. Ao alterá-la, mantenha essa separação. Layout e estados: [interfaces](../03-processos-design/interfaces.md), seção 10.

### 4.2.2 Testar a página pública localmente

Não há modo de demonstração com dados fictícios. Formas de testar:

- **Estado de link inválido:** com o acompanhamento desligado (padrão), rode `npm run dev` e abra `http://localhost:5173/comissao/#qualquer-coisa`. A API responde 404 e a página mostra "Link inválido ou indisponível".
- **Layout com dados:** sem banco, é preciso simular a resposta de `POST /api/public/commission-view` no navegador (por exemplo, com a substituição de respostas das ferramentas do desenvolvedor), sempre com dados fictícios. Os campos da resposta estão em [api.md](../04-arquitetura/api.md), seção 6.5. Confira 320, 360, 375 e 412 px e o desktop.
- **Fluxo completo:** ligue `ERP_FOLLOWUP_ENABLED=true` e defina `PUBLIC_LINK_BASE_URL=http://localhost:5173` no `.env` (fora de produção, `http` é aceito), reinicie e confirme um item. **Atenção:** com a chave ligada, o envio grava de verdade o acompanhamento na `GEACOMP` do banco do Cigam em uso. Use só `npm run dev:homolog` (`CIGAM_HOMOLOG`), nunca `npm run dev:producao`, e combine o teste com a equipe, porque a gravação em homologação ainda não foi conferida. O link fica no histórico do acompanhamento no Cigam; o banco do SACP guarda só o hash do token.

Os testes automatizados (`server/http/app.test.ts`, bloco "link público", e `src/lib/publicCommission.test.ts`) cobrem a rota e a leitura do token sem banco.

### 4.3 Banco de dados (`sql/`)

- `sql/migrations/`: scripts numerados (`001`, `002`, `003`), cada um com scripts de verificação (`*_verificar_*`) e de reversão (`*_reverter_*`) quando existentes.
- `sql/acesso/novo_projeto.sql`: modelo para cadastrar outro projeto no cadastro central de permissões ([CADASTRO_DE_PERMISSOES.md](../CADASTRO_DE_PERMISSOES.md)).

## 5. Convenções observadas

Convenções inferidas do código atual (não há guia de estilo formal no repositório):

- **Idioma:** identificadores em inglês (`authorizeItems`, `listOrders`); mensagens ao usuário, comentários e nomes de testes em português do Brasil. Nomes de tabelas e colunas do Cigam são mantidos como no ERP.
- **Erros:** casos de uso lançam `AppError` (`server/application/errors.ts`) com um tipo (`VALIDATION`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `UPSTREAM`, `UNAVAILABLE`) e, quando necessário, um código público estável (`publicCode`). O `errorHandler` traduz para status HTTP e corpo JSON `{ error, code }`.
- **Imports na API:** caminhos relativos com extensão `.js` (Node ESM), exigido pela compilação `NodeNext` em `tsconfig.server.build.json`.
- **Injeção de dependências:** casos de uso recebem um objeto `deps` com as portas; `createApp(deps)` recebe todas as dependências, o que permite testar com fakes.
- **Relógio injetável:** componentes sensíveis a tempo aceitam `now` (sessão, rate limit, cache de perfil).
- **SQL:** sempre com parâmetros (`request.input`); `LIKE` com `escapeLike` e `ESCAPE N'\'`; só constantes internas podem ser interpoladas, com comentário indicando isso.
- **Logs:** use o `Logger` injetado com nome de evento no formato `area.acao` (por exemplo, `authorization.saved`) e campos estruturados. Nunca registre senha, cookie, corpo de requisição ou connection string.
- **Testes:** arquivo `*.test.ts` ao lado do código; dublês da API em `server/test/fakes.ts`; nenhum teste acessa banco ou serviço externo; dados de teste devem ser fictícios.
- **Frontend:** componentes funcionais com hooks; estilos com Tailwind; lógica testável extraída para `src/lib`. Toda mudança de interface deve funcionar em celulares (320 a 412 px) sem rolagem horizontal e com alvos de toque de pelo menos 44 px (ver [requisitos não funcionais](../02-requisitos/requisitos-nao-funcionais.md)).

## 6. Como criar uma funcionalidade

Sequência recomendada, seguindo as camadas existentes:

```mermaid
flowchart LR
  A["1. Regra no domínio"] --> B["2. Porta em ports.ts"]
  B --> C["3. Caso de uso"]
  C --> D["4. Implementação em infra"]
  D --> E["5. Rota e middlewares"]
  E --> F["6. Testes"]
  F --> G["7. Tela e src/lib"]
  G --> H["8. npm run check"]
```

1. **Domínio:** se houver regra pura (validação, cálculo, elegibilidade), crie ou altere uma função em `server/domain/` e teste em `server/domain/domain.test.ts` ou em arquivo próprio.
2. **Porta:** declare em `server/application/ports.ts` a interface de que o caso de uso precisa (por exemplo, um método novo em `ReptecRepository`).
3. **Caso de uso:** crie a função em `server/application/`, recebendo `deps` e a entrada bruta (`unknown`); valide a entrada e lance `AppError` nos casos esperados.
4. **Infraestrutura:** implemente a porta em `server/infra/` com SQL parametrizado; trate erros do driver sem repassar a mensagem ao cliente. Atualize o fake correspondente em `server/test/fakes.ts`.
5. **Rota:** registre em `server/http/routes.ts` (ou `adminRoutes.ts`) com os middlewares adequados: `auth` para sessão; `orderReader`, `authorizer` ou `adminOnly` para perfil; `checkOrigin` em escritas; rate limit quando a operação for cara ou sensível. Se a rota precisar de nova dependência, inclua-a em `AppDeps` (`server/app.ts`) e em `server/index.ts`.
6. **Testes:** teste unitário do caso de uso com fakes e teste HTTP em `server/http/app.test.ts` (status, código público, permissões).
7. **Tela:** adicione a chamada em `src/lib/api.ts`, a lógica pura em `src/lib` (com teste) e a interface em `src/screens` ou `src/components`, reutilizando `src/components/ui`.
8. **Validação:** execute `npm run check` e verifique a tela nas larguras móveis e no desktop.
9. **Documentação:** atualize os documentos afetados (API, requisitos, casos de teste), seguindo o [padrão de documentação](../10-governanca-documental/padrao-documentacao.md).

Mudanças de schema exigem nova migration numerada em `sql/migrations/`, com scripts de verificação e reversão, e aplicação pelo DBA.

## 7. Branches e commits

- O repositório tem um único commit inicial, com mensagem no padrão Conventional Commits (`chore: initial snapshot of SACP MVP`). Não há estratégia de branches, remoto Git nem pipeline de integração contínua definidos.
- **Recomendação (Pendente de validação):**
  - adotar Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`), seguindo o idioma já usado no histórico;
  - trabalhar em branches curtas a partir de `main` (por exemplo, `feat/relatorio-filtro-cliente`), integradas após revisão;
  - nunca incluir `.env`, credenciais, hosts ou dados reais em commits.

## 8. Revisão de código

Não há processo de revisão formalizado no repositório (Pendente de validação). Pontos de verificação sugeridos, coerentes com o código atual:

- `npm run check` executado sem erros.
- Regras de negócio e permissões preservadas ([regras de negócio](../02-requisitos/regras-negocio.md)).
- SQL parametrizado, sem concatenação de entrada do usuário.
- Novas rotas com autenticação, perfil e verificação de origem adequados.
- Mensagens de erro sem detalhes de infraestrutura; logs sem dados sensíveis.
- Testes novos ou atualizados para o comportamento alterado.
- Interface verificada em celular e desktop.
- Documentação atualizada.

Alterações em autenticação, autorização, dados pessoais, schema ou integrações devem ter revisão de segurança ([segurança](../05-seguranca/seguranca.md)).

## 9. Depuração

- **Logs da API:** uma linha JSON por evento em `stdout`/`stderr` (`server/infra/logger.ts`), com `ts`, `level`, `event` e campos do evento. Lista de eventos em [segurança](../05-seguranca/seguranca.md#15-logs-e-auditoria) e [monitoramento](../07-infraestrutura-implantacao/monitoramento.md).
- **Correlação:** toda resposta da API traz `X-Request-Id`; o mesmo `requestId` aparece nos logs da requisição. Use o valor visto nas ferramentas do navegador para localizar o evento no log.
- **Avisos de configuração:** na inicialização, a API registra `config.warning` para configurações ausentes ou inseguras fora de produção.
- **Erros 5xx:** o evento `request.failed` traz o tipo de erro e o código da causa.
- **Sem banco disponível:** não há modo de demonstração com dados fictícios na aplicação. Os fakes de `server/test/fakes.ts` são usados apenas pelos testes; para investigar um caso de uso sem banco, escreva ou execute um teste com esses fakes (`npx vitest run <arquivo>` ou `npm run test:watch`).
- **Problemas comuns:** ver [troubleshooting](troubleshooting.md).

## 10. Manutenção

- **Dependências:** antes de adicionar uma dependência, verifique se o projeto já resolve o problema (por exemplo, a planilha XLSX é gerada sem biblioteca externa em `server/infra/xlsx.ts`). Após atualizar dependências, execute `npm run check`.
- **Regras de elegibilidade:** controles elegíveis, cliente e prefixos excluídos são constantes em `server/domain/eligibility.ts` e são usadas tanto no SQL quanto nas validações. Alterações exigem validação com o Gestor comercial.
- **Limites:** limites de pedidos da pesquisa (`ORDER_SEARCH_LIMIT`, `ORDER_PERIOD_LIMIT`) estão em `server/domain/eligibility.ts`; limites de período, linhas e rate limit estão em `server/application/period.ts`, `server/application/commissionReport.ts`, `server/domain/validation.ts` e `server/app.ts`.
- **Permissões:** perfis e usuários ficam no cadastro central do REPTEC; a tela de usuários do SACP e os scripts de `sql/acesso/` são as vias de alteração ([manual do administrador](manual-administrador.md)).
- **Pendências técnicas conhecidas:** ver [arquitetura](../04-arquitetura/arquitetura.md) e [pendências de validação](../10-governanca-documental/pendencias-validacao.md).

## 11. Documentos relacionados

- [Padrão de documentação](../10-governanca-documental/padrao-documentacao.md)
- [Arquitetura](../04-arquitetura/arquitetura.md)
- [Acompanhamento no Cigam e link público](../04-arquitetura/acompanhamento-cigam.md)
- [API](../04-arquitetura/api.md)
- [Banco de dados](../04-arquitetura/banco-dados.md)
- [Configuração](../07-infraestrutura-implantacao/configuracao.md)
- [Estratégia de testes](../06-qualidade-testes/estrategia-testes.md)
- [Segurança](../05-seguranca/seguranca.md)
- [Troubleshooting](troubleshooting.md)
