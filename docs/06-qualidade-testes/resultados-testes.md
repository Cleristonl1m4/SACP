# Resultados de testes

| Informação | Valor |
|---|---|
| Documento | Resultados de testes |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.0 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-11 |
| Responsável | Pendente de validação |
| Classificação | Interno |

## 1. Objetivo

Registrar o resultado real da execução das verificações automatizadas do SACP. Estratégia e ferramentas: [estrategia-testes.md](estrategia-testes.md). Casos: [casos-teste.md](casos-teste.md).

## 2. Execução de 2026-12-11

### 2.1 Ambiente

| Item | Valor |
|---|---|
| Data | 2026-12-11 |
| Sistema operacional | Windows 11 Pro |
| Node.js | v22.19.0 |
| npm | 10.9.3 |
| Vitest | 5.1.2 |
| Vite | 7.3.7 |
| Estado do código | Branch `main`, árvore de trabalho local na data da execução |
| Bancos e serviços externos | Não utilizados (testes com dublês em memória) |

### 2.2 Comandos executados

1. `npm run check` (encadeia `typecheck`, `typecheck:api`, `lint`, `test` e `build`).
2. `npx vitest run --reporter=json` (somente para obter os nomes dos testes usados em [casos-teste.md](casos-teste.md)).

### 2.3 Resultado de `npm run check`

Código de saída: **0** (sucesso).

| Etapa | Comando | Resultado |
|---|---|---|
| Typecheck do frontend | `tsc --noEmit -p tsconfig.app.json` | Sem erros |
| Typecheck da API | `tsc --noEmit -p tsconfig.server.json` | Sem erros |
| Lint | `eslint .` | Sem erros nem avisos |
| Testes | `vitest run` | 23 arquivos aprovados (23); 286 testes aprovados (286); duração informada de 5,20 s |
| Build do frontend | `vite build` | Concluído; 1.601 módulos transformados |

Artefatos gerados pelo build (tamanhos informados pelo Vite):

| Arquivo | Tamanho | Gzip |
|---|---|---|
| `dist/index.html` | 0,60 kB | 0,37 kB |
| `dist/assets/index-*.css` | 28,66 kB | 6,39 kB |
| `dist/assets/index-*.js` | 233,07 kB | 71,32 kB |

### 2.4 Resultado de `npx vitest run --reporter=json`

| Indicador | Valor |
|---|---|
| Testes | 286 |
| Aprovados | 286 |
| Reprovados | 0 |
| Blocos `describe` | 64 |

### 2.5 Distribuição dos testes

| Arquivo | Testes |
|---|---|
| `server/application/access.test.ts` | 7 |
| `server/application/adminUsers.test.ts` | 29 |
| `server/application/authorizeItems.test.ts` | 15 |
| `server/application/commissionReport.test.ts` | 6 |
| `server/application/login.test.ts` | 10 |
| `server/config/env.test.ts` | 11 |
| `server/domain/domain.test.ts` | 29 |
| `server/http/app.test.ts` | 52 |
| `server/http/rateLimit.test.ts` | 8 |
| `server/infra/accessAdminRepository.test.ts` | 23 |
| `server/infra/cigamAuthClient.test.ts` | 9 |
| `server/infra/cigamUserDirectory.test.ts` | 5 |
| `server/infra/retry.test.ts` | 5 |
| `server/infra/session.test.ts` | 6 |
| `server/infra/xlsx.test.ts` | 4 |
| `src/lib/adminUsers.test.ts` | 13 |
| `src/lib/cigamUsers.test.ts` | 8 |
| `src/lib/format.test.ts` | 9 |
| `src/lib/pagination.test.ts` | 8 |
| `src/lib/percent.test.ts` | 16 |
| `src/lib/report.test.ts` | 4 |
| `src/lib/roles.test.ts` | 3 |
| `src/lib/username.test.ts` | 6 |
| **Total (23 arquivos)** | **286** |

## 3. O que esta execução não cobre

- Compilação da API para produção (`npm run build:api`): não faz parte do `check` e não foi executada.
- Cobertura de código: não configurada; nenhum percentual pode ser informado.
- Auditoria de dependências (`npm audit`): não executada (depende de serviço externo).
- Testes E2E, de componentes, de desempenho e contra bancos reais: não existem (ver [estratégia de testes](estrategia-testes.md#5-o-que-não-existe)).
- Validações manuais: registradas em [casos-teste.md](casos-teste.md#7-casos-manuais), com o estado informado pela equipe; não foram repetidas nesta execução.

## 4. Histórico de execuções

| Data | Comando | Resultado | Observação |
|---|---|---|---|
| 2026-12-11 | `npm run check` | Sucesso: 23 arquivos, 286 testes aprovados; typecheck, lint e build sem erros | Primeira execução registrada nesta documentação |
