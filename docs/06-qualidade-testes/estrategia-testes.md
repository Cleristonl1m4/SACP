# Estratégia de testes

| Informação | Valor |
|---|---|
| Documento | Estratégia de testes |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.1 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-15 |
| Responsável | Pendente de validação |
| Classificação | Interno |

## Sumário

1. [Objetivo](#1-objetivo)
2. [Ferramentas](#2-ferramentas)
3. [Organização dos testes](#3-organização-dos-testes)
4. [Tipos de teste existentes](#4-tipos-de-teste-existentes)
5. [O que não existe](#5-o-que-não-existe)
6. [Como executar](#6-como-executar)
7. [Validações manuais realizadas](#7-validações-manuais-realizadas)
8. [Lacunas](#8-lacunas)
9. [Recomendações](#9-recomendações)
10. [Documentos relacionados](#10-documentos-relacionados)

## 1. Objetivo

Descrever como o SACP é verificado hoje: ferramentas, tipos de teste, forma de execução, validações manuais e lacunas. Os casos de teste individuais estão em [casos-teste.md](casos-teste.md) e o resultado da última execução, em [resultados-testes.md](resultados-testes.md).

Siglas: **E2E** (end-to-end, ponta a ponta), **UI** (interface de usuário), **API** (Application Programming Interface), **HTTP** (Hypertext Transfer Protocol), **CI** (integração contínua), **XLSX** (planilha do Microsoft Excel no formato Office Open XML).

## 2. Ferramentas

| Ferramenta | Uso | Evidência |
|---|---|---|
| Vitest 5 | Executor de testes unitários e de integração HTTP | `package.json` (`vitest`), `vitest.config.ts` |
| supertest | Requisições HTTP à aplicação Express em memória | `package.json` (`supertest`), `server/http/app.test.ts` |
| TypeScript (`tsc`) | Verificação de tipos do frontend e da API | `package.json` (`typecheck`, `typecheck:api`), `tsconfig.app.json`, `tsconfig.server.json` |
| ESLint 9 + typescript-eslint | Análise estática, regras de React Hooks e React Refresh | `eslint.config.js` |
| Vite 7 | Build do frontend (falha de build também é verificação) | `package.json` (`build`) |

Configuração do Vitest (`vitest.config.ts`):

- ambiente `node`;
- arquivos incluídos: `server/**/*.test.ts` e `src/**/*.test.ts`.

## 3. Organização dos testes

- Os testes ficam **ao lado do código** testado, com sufixo `.test.ts` (por exemplo, `server/application/login.ts` e `server/application/login.test.ts`).
- Os testes da API usam dublês em memória definidos em `server/test/fakes.ts` para as portas da camada de aplicação: repositórios do CIGAM e do REPTEC, cliente de login do Cigam, cadastro de acesso, gestão de usuários e diretório de usuários do Cigam. Nenhum teste conecta em banco real ou na API do Cigam.
- Os testes de infraestrutura (`server/infra/*.test.ts`) usam pools e `fetch` simulados para verificar SQL gerado, parâmetros e tratamento de erros.
- Sessão, rate limit e cache de perfil aceitam relógio injetável (`now`), o que permite testar expiração sem espera real.

Distribuição na última execução (ver [resultados-testes.md](resultados-testes.md)):

| Área | Arquivos | Testes |
|---|---|---|
| `server/domain` | 2 | 36 |
| `server/application` | 7 | 81 |
| `server/config` | 1 | 18 |
| `server/http` | 2 | 67 |
| `server/infra` | 7 | 54 |
| `src/lib` | 9 | 71 |
| **Total** | **28** | **327** |

Valores da execução de 2026-12-15. Na de 2026-12-11 eram 23 arquivos e 286 testes.

## 4. Tipos de teste existentes

| Tipo | Escopo | Exemplos de arquivos |
|---|---|---|
| Unitário de domínio | Regras puras: percentual, elegibilidade, perfis, validação de pedido e sequência, escape de `LIKE`, conflito de substituição, recusa de e-mail no login | `server/domain/domain.test.ts` |
| Unitário de aplicação | Casos de uso com fakes: login, cache de perfil, autorização de itens, relatório, gestão de usuários | `server/application/*.test.ts` |
| Unitário de configuração | Validação de variáveis de ambiente em desenvolvimento e produção | `server/config/env.test.ts` |
| Unitário de infraestrutura | Sessão HMAC, cliente de login Cigam, geração de XLSX, repetição em deadlock, SQL e mapeamento de erros dos repositórios | `server/infra/*.test.ts` |
| Integração HTTP | Aplicação Express completa (`createApp`) com fakes, via supertest: rotas, middlewares, códigos de status, cookies, headers, rate limit, auditoria de negações | `server/http/app.test.ts`, `server/http/rateLimit.test.ts` |
| Unitário de frontend (lógica) | Funções puras de `src/lib`: formatação, paginação, percentual, relatório, perfis, usuários, leitura do token do link público | `src/lib/*.test.ts` |

Mapeamento detalhado para requisitos e regras: [casos-teste.md](casos-teste.md).

### 4.1 Acompanhamento no Cigam e link público

O acompanhamento no Cigam e o link público da comissão ([acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md)) são testados com dublês, como o resto do sistema (CT-061 a CT-066 em [casos-teste.md](casos-teste.md#10-acompanhamento-no-cigam-link-público-e-itens-repetidos)):

| O que se verifica | Arquivo |
|---|---|
| Textos do assunto e do histórico, data e hora de Brasília, tamanhos das colunas da `GEACOMP`, link com o token no fragmento | `server/domain/followup.test.ts` |
| Evento, link e fila gravados na confirmação, com o percentual anterior; nada gravado com a chave desligada ou num conflito | `server/application/authorizeItems.test.ts` |
| Envio em lote: registro montado, enviado, nova tentativa com espera crescente, falha definitiva e dado inválido | `server/application/erpFollowupWorker.test.ts` |
| Variáveis `ERP_FOLLOWUP_*`, `PUBLIC_LINK_BASE_URL`, `TRUST_PROXY` e `CIGAM_WRITE_DB_*` | `server/config/env.test.ts` |
| Rota pública `POST /api/public/commission-view`: linha do token, 404 genérico, chave desligada, comissão substituída, limites por IP, token fora do log | `server/http/app.test.ts` |
| Página pública: leitura do token e chamada sem cookie | `src/lib/publicCommission.test.ts` |
| Filtro da linha principal do item (`Sequencia_dia = 0`) no SQL do Cigam | `server/infra/cigamRepository.test.ts` (CT-067) |

Nenhum teste automatizado grava na `GEACOMP`. A gravação real é verificada por um **teste manual de homologação**, ainda não executado:

1. Aplicar a migração 004 no REPTEC do ambiente de teste e conferir com o script de verificação.
2. Rodar a API fora de produção (ou com `CIGAM_DB_NAME=CIGAM_HOMOLOG`), para que leitura e gravação usem o banco de homologação do Cigam, com `ERP_FOLLOWUP_ENABLED=true` e um `PUBLIC_LINK_BASE_URL` de teste.
3. Confirmar um item e verificar que a fila (`sacp.erp_followups`) passa a `sent`.
4. Conferir o acompanhamento do item na tela do Cigam: assunto, histórico e link.
5. Abrir o link e conferir a página pública.
6. Confirmar o mesmo item com outro percentual e conferir o "alterada de X% para Y%" e o aviso "Comissão substituída" no link antigo.
7. Registrar o efeito da trigger de sincronismo com o CRM, com o suporte do ERP.

Roteiro completo em [acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md), seção 8.

## 5. O que não existe

| Item | Situação | Evidência |
|---|---|---|
| Testes E2E (navegador) | Não implementado | Nenhuma ferramenta E2E em `package.json` |
| Testes de componentes React | Não implementado | Ambiente do Vitest é `node`; não há biblioteca de testes de componentes em `package.json`; nenhum teste em `src/components` ou `src/screens` |
| Medição de cobertura | Não configurada | `vitest.config.ts` sem `coverage`; nenhum provedor de cobertura em `package.json` |
| Testes contra bancos reais automatizados | Não implementado | Fakes em `server/test/fakes.ts` |
| Testes de contrato com a API de login do Cigam | Não implementado | `server/infra/cigamAuthClient.test.ts` usa respostas simuladas |
| Testes de desempenho ou carga | Não implementado | — |
| Testes automatizados de acessibilidade | Não implementado | — |
| Auditoria de dependências no fluxo de verificação | Não implementado | Script `check` em `package.json` |
| Pipeline de CI | Não aplicável no estado atual | Não há CI/CD nem remoto Git configurado |
| Testes das migrations SQL | Não implementado | Há scripts `*_verificar_*.sql` em `sql/migrations/` para conferência manual pelo DBA |

## 6. Como executar

Pré-requisito: dependências instaladas (`npm install`). Os testes não precisam de `.env` nem de acesso a bancos.

| Comando | O que faz |
|---|---|
| `npm run check` | Executa, em sequência: `typecheck`, `typecheck:api`, `lint`, `test` e `build`. Para na primeira falha |
| `npm test` | `vitest run`: executa todos os testes uma vez |
| `npm run test:watch` | `vitest` em modo observação |
| `npm run typecheck` | `tsc --noEmit -p tsconfig.app.json` (frontend) |
| `npm run typecheck:api` | `tsc --noEmit -p tsconfig.server.json` (API e `vitest.config.ts`) |
| `npm run lint` | `eslint .` |
| `npm run build` | `vite build` (frontend) |
| `npx vitest run --reporter=verbose` | Lista o nome de cada teste |
| `npx vitest run server/http/app.test.ts` | Executa apenas um arquivo |

Observação: `npm run check` não executa `build:api` (compilação da API para `dist-server/`); os tipos da API são verificados por `typecheck:api`.

## 7. Validações manuais realizadas

Registradas durante o desenvolvimento; não há roteiro formal nem evidência anexada no repositório.

| Validação | Estado | Observação |
|---|---|---|
| Layout no navegador em 320, 360, 375 e 412 px e no desktop (1280 px), sem rolagem horizontal e com alvos de toque ≥ 44 px | Confirmado | Não testado em dispositivo iOS real |
| Arquivo XLSX gerado aberto e validado com a biblioteca openpyxl | Confirmado | Não aberto no Microsoft Excel (Pendente de validação) |
| Leituras reais nos bancos CIGAM e REPTEC em desenvolvimento | Confirmado | Sem registro de volumes no documento |
| Gravações de teste no REPTEC em transação com rollback | Confirmado | Gravações feitas dentro de transação desfeita ao final (rollback) |
| Aplicação das migrations nos ambientes | Pendente de validação | Feita pelo DBA ou responsável; sem controle automático de versão de schema |
| Funcionamento em dispositivo iOS real | Pendente de validação | — |
| Abertura do XLSX no Microsoft Excel | Pendente de validação | — |
| Página pública da comissão (`/comissao/`) em 320, 360, 375 e 412 px e no desktop, com dados fictícios | Confirmado (2026-12-15) | Sem rolagem horizontal; sem evidência anexada |
| Migração 004 aplicada no REPTEC (tabelas, índices e constraints) | Confirmado (2026-12-15) | Ambiente e data da aplicação não registrados |
| Gravação real do acompanhamento na `GEACOMP` (teste de homologação da seção 4.1) | Pendente de validação | Não executada; o acompanhamento só foi configurado em teste local |
| Item com linha repetida na `FAITEMPE` exibido uma vez e confirmado no Cigam real | Pendente de validação | Coberto só pelo texto do SQL (CT-067) |

## 8. Lacunas

1. Telas e componentes React sem teste automatizado: fluxos como percentual coletivo (RF-007), selo "Autorizado" (RF-011), navegação e responsividade dependem de verificação manual.
2. Consultas SQL de negócio no CIGAM (período padrão da semana, limites de 1.000 e 100 pedidos, existência de item elegível) são verificadas apenas pelo texto do SQL e por fakes, não contra o banco.
3. Sem medição de cobertura: não há como afirmar o percentual de código coberto.
4. Health check (RF-017) testado apenas no caminho de sucesso; o retorno 503 não tem teste.
5. Sem teste E2E do fluxo completo (login, pesquisa, autorização com reautenticação, relatório e exportação).
6. Sem verificação automatizada de compatibilidade com a API real de login do Cigam (contrato).
7. Sem testes de desempenho das consultas no ERP e no relatório.
8. Validações manuais sem roteiro nem evidência registrada.
9. A gravação na `GEACOMP` (`server/infra/cigamFollowupWriter.ts`) e a reserva do lote na fila (`server/infra/followupQueueRepository.ts`) não têm teste automatizado contra banco; dependem do teste de homologação da seção 4.1.
10. A página pública (`src/screens/PublicCommissionScreen.tsx`) não tem teste de componente: estados "Comissão substituída", "Link inválido ou indisponível" e erro dependem de verificação manual.

## 9. Recomendações

Recomendações sem prioridade, prazo ou meta numérica definidos (Pendente de validação):

- Configurar medição de cobertura no Vitest para acompanhar a evolução, sem meta definida neste documento.
- Avaliar testes de componentes para as telas com regra de interface (percentual coletivo, confirmação, substituição).
- Avaliar um conjunto pequeno de testes E2E para o fluxo principal, executados contra fakes ou ambiente de homologação.
- Criar roteiro de homologação manual com evidências, incluindo dispositivo iOS real e abertura do XLSX no Microsoft Excel.
- Executar as consultas de negócio contra uma base de homologação com dados conhecidos e registrar o resultado.
- Incluir auditoria de dependências no fluxo de verificação.
- Caso seja criado um pipeline de CI, executar `npm run check` a cada alteração.
- Executar e registrar o teste de homologação da `GEACOMP` (seção 4.1) antes de ligar o acompanhamento em produção.

## 10. Documentos relacionados

- [Casos de teste](casos-teste.md)
- [Resultados de testes](resultados-testes.md)
- [Requisitos funcionais](../02-requisitos/requisitos-funcionais.md)
- [Regras de negócio](../02-requisitos/regras-negocio.md)
- [Requisitos não funcionais](../02-requisitos/requisitos-nao-funcionais.md)
- [Matriz de rastreabilidade](../02-requisitos/matriz-rastreabilidade.md)
- [Manual do desenvolvedor](../08-manuais/manual-desenvolvedor.md)
- [Segurança](../05-seguranca/seguranca.md)
- [Acompanhamento no Cigam e link público](../04-arquitetura/acompanhamento-cigam.md)
