# Requisitos não funcionais

| Informação | Valor |
|---|---|
| Documento | Requisitos não funcionais |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.1 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-15 |
| Responsável | Pendente de validação |
| Classificação | Interno |

## Sumário

- [1. Objetivo e convenções](#1-objetivo-e-convenções)
- [2. Tabela-resumo](#2-tabela-resumo)
- [3. Detalhamento](#3-detalhamento)
- [4. Correspondência com os RNF da ERS v1.0](#4-correspondência-com-os-rnf-da-ers-v10)
- [5. Pendências](#5-pendências)

## 1. Objetivo e convenções

Requisitos não funcionais (RNF) do SACP, verificados no código, na configuração e nas validações registradas durante o desenvolvimento. **Não há metas numéricas de desempenho ou disponibilidade definidas pelo negócio**; os números citados abaixo são limites que existem no código (Confirmados) e não metas de nível de serviço.

- **Status:** Confirmado | Inferido | Pendente de validação | Planejado | Não implementado.
- Detalhes de segurança ficam em [../05-seguranca/seguranca.md](../05-seguranca/seguranca.md); configuração em [../07-infraestrutura-implantacao/configuracao.md](../07-infraestrutura-implantacao/configuracao.md); logs em [../07-infraestrutura-implantacao/monitoramento.md](../07-infraestrutura-implantacao/monitoramento.md); testes em [../06-qualidade-testes/estrategia-testes.md](../06-qualidade-testes/estrategia-testes.md). Este documento registra o requisito e a evidência, sem repetir esses conteúdos.

## 2. Tabela-resumo

| ID | Categoria | Requisito | Status |
|---|---|---|---|
| RNF-001 | Segurança | Autenticação delegada ao Cigam e sessão própria em cookie assinado | Confirmado |
| RNF-002 | Segurança | Proteção contra requisições de outra origem (CSRF) | Confirmado |
| RNF-003 | Segurança | Limitação de tentativas e de consultas pesadas | Confirmado |
| RNF-004 | Segurança | Cabeçalhos de segurança, limite de corpo e mensagens de erro sem detalhes internos | Confirmado |
| RNF-005 | Segurança / privacidade | Senhas nunca armazenadas nem registradas; dados mínimos do Cigam | Confirmado |
| RNF-006 | Segurança | Configuração de produção com falha cedo | Confirmado |
| RNF-007 | Usabilidade / Mobile First | Interface priorizada para celular, sem rolagem horizontal, alvos de toque ≥ 44 px | Confirmado (com ressalva) |
| RNF-008 | Acessibilidade | Semântica, foco, leitores de tela e independência de cor | Confirmado (sem auditoria formal) |
| RNF-009 | Desempenho | Limites de volume, paginação e cache para manter consultas controladas | Confirmado (sem metas) |
| RNF-010 | Disponibilidade | Verificação de saúde e degradação explícita | Confirmado (sem meta de disponibilidade) |
| RNF-011 | Confiabilidade | Repetição de leituras em deadlock, timeouts e transações | Confirmado |
| RNF-012 | Observabilidade | Logs estruturados em JSON e identificador de requisição | Confirmado |
| RNF-013 | Manutenibilidade | Arquitetura em camadas com portas, testes automatizados e verificação única | Confirmado |
| RNF-014 | Compatibilidade | Navegadores modernos; SQL Server; XLSX | Confirmado (com pendências) |
| RNF-015 | Integridade dos dados | Restrições no banco, transação serializável e retrato dos dados | Confirmado |
| RNF-016 | Portabilidade | Configuração por variáveis de ambiente, sem dependência de contêiner | Confirmado |
| RNF-017 | Recuperação de falhas | Reconexão, rollback e recuperação na interface | Confirmado |
| RNF-018 | Disponibilidade / escalabilidade | Estado em memória por instância | Confirmado (restrição) |
| RNF-019 | Rastreabilidade | Identificação do responsável e auditoria de acessos | Confirmado |
| RNF-020 | Segurança | Proteção da rota pública do link da comissão (sem login) | Confirmado no código (desligada por padrão) |
| RNF-021 | Confiabilidade | Envio ao Cigam desacoplado da confirmação, com fila, novas tentativas e sem duplicidade | Confirmado no código (desligado por padrão; não testado contra o Cigam real) |

## 3. Detalhamento

### RNF-001 — Autenticação delegada e sessão assinada

- **Descrição:** a senha é validada somente pela API de login do Cigam. O SACP emite sessão própria no cookie `sacp_session`, assinado com HMAC-SHA256 e comparado em tempo constante, com atributos `HttpOnly`, `SameSite=Lax`, `Path=/` e `Secure` quando `COOKIE_SECURE=true` ou quando a origem é `https`. Validade padrão de 28.800 s (`SESSION_TTL_SECONDS`). O conteúdo da sessão é validado ao ler (formato e perfil conhecido). A API de login é chamada com `redirect: 'error'` (nunca reenvia credenciais a outro destino).
- **Evidência:** `server/infra/session.ts`; `server/infra/cigamAuthClient.ts`; `server/config/env.ts` (`loadConfig`).
- **Status:** Confirmado.

### RNF-002 — Proteção contra requisições de outra origem

- **Descrição:** login, logout, gravação de autorização e escritas de administração exigem o cabeçalho `Origin` igual a `APP_ORIGIN` (ou ao host da requisição, quando `APP_ORIGIN` não está definido). As rotas do relatório recusam `Sec-Fetch-Site: cross-site`. Em produção, `APP_ORIGIN` é obrigatório e precisa usar `https`.
- **Evidência:** `server/http/middlewares.ts` (`createCheckOrigin`, `sameSiteOnly`); `server/http/routes.ts`; `server/http/adminRoutes.ts`; `server/config/env.ts`.
- **Status:** Confirmado. Navegadores que não enviam `Sec-Fetch-Site` não são bloqueados pela regra do relatório (comentário no código).

### RNF-003 — Limitação de tentativas

- **Descrição:** limites por janela deslizante de 15 minutos, com resposta `429` e `Retry-After` (valores em [regras-negocio.md](regras-negocio.md), RN-027). A tentativa é reservada antes da chamada assíncrona, para que requisições simultâneas não ultrapassem o limite. IPv6 é agrupado por prefixo /64. O número de chaves é limitado (10.000) e há limpeza periódica.
- **Evidência:** `server/app.ts`; `server/http/rateLimit.ts`; `server/http/routes.ts` (`withReservation`).
- **Status:** Confirmado. Contadores em memória por instância (RNF-018). Os limites por IP do link público estão em RNF-020.

### RNF-004 — Cabeçalhos, limite de corpo e erros sem detalhes internos

- **Descrição:** respostas com `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` e `Cache-Control: no-store` em `/api`; cabeçalho `X-Powered-By` desligado; corpo JSON limitado a 64 KB; resposta da API do Cigam limitada a 64 KB. Erros 5xx registram só tipo e código da causa (a mensagem do driver pode conter host e porta); mensagens das procedures nunca são repassadas ao usuário.
- **Evidência:** `server/http/middlewares.ts` (`securityHeaders`); `server/app.ts`; `server/http/errorHandler.ts`; `server/infra/accessAdminRepository.ts` (`translateAdminError`); `server/infra/cigamAuthClient.ts`.
- **Status:** Confirmado. Os cabeçalhos do frontend em produção (CSP, HSTS) dependem do proxy reverso, conforme o README — Pendente de validação no ambiente.

### RNF-005 — Senhas e dados mínimos

- **Descrição:** a senha de login e a de confirmação vão apenas ao backend e à API do Cigam; não são gravadas em sessão, banco, `localStorage` ou logs. Logs de falha usam hash curto (SHA-256, 12 caracteres) do usuário digitado. Da tabela `GEUSUARI` só são lidos código, login e nome (nunca as colunas de senha). O usuário enviado ao navegador contém só `id`, `name`, `tipoAcesso` e `role`.
- **Evidência:** `server/http/routes.ts` (`shortHash`); `server/infra/cigamUserDirectory.ts` (`SELECT_USER`); `server/domain/roles.ts` (`publicUser`); `server/infra/logger.ts`.
- **Status:** Confirmado.

### RNF-006 — Configuração de produção com falha cedo

- **Descrição:** com `NODE_ENV=production`, a API não inicia sem `SESSION_SECRET` forte (≥ 32 caracteres, sem texto de exemplo, variedade mínima de caracteres), `APP_ORIGIN` `https` válido, `CIGAM_LOGIN_URL` `https` e `TRUST_PROXY` seguro; com `ERP_FOLLOWUP_ENABLED=true`, também exige `PUBLIC_LINK_BASE_URL` válido (`https` em produção) e, em produção, `TRUST_PROXY`; `CIGAM_WRITE_DB_USER` sem `CIGAM_WRITE_DB_PASSWORD` é recusado; a mensagem lista os nomes das variáveis, nunca os valores. Avisos para bancos sem criptografia ou com certificado não verificado.
- **Evidência:** `server/config/env.ts`; `server/index.ts`; teste `server/config/env.test.ts`.
- **Status:** Confirmado.

### RNF-007 — Usabilidade e Mobile First

- **Descrição:** layout desenhado primeiro para celular: cartões empilhados, rodapé fixo de ação no detalhe do pedido, modais como "sheet" inferior no celular e diálogo centralizado no desktop, navegação por abas no topo a partir de 768 px (`md`) e barra inferior abaixo disso, áreas seguras (`env(safe-area-inset-bottom)`), alguns campos (datas da pesquisa, percentuais, ordenação de usuários) com fonte maior no celular (`text-base`; motivo Inferido: evitar zoom automático), botões e campos com altura mínima de 44 px (`min-h-11`).
- **Evidência:** `src/App.tsx`; `src/components/ui/Button.tsx`; `src/components/ui/Field.tsx`; `src/components/Modal.tsx`; `src/screens/OrderDetailScreen.tsx`.
- **Validação:** feita em navegador durante o desenvolvimento nas larguras 320, 360, 375 e 412 px e em 1280 px, sem rolagem horizontal e com alvos ≥ 44 px (Confirmado). A página pública do link da comissão (RF-019) foi validada em 2026-12-15 em 320, 360, 375, 412 px e desktop, com dados fictícios. Não testado em iOS real (Pendente de validação).
- **Status:** Confirmado com ressalva: o botão "Fechar" do modal de confirmação de autorização tem 40 px (`h-10 w-10` em `src/components/ConfirmAuthorizationModal.tsx`), abaixo de 44 px.

### RNF-008 — Acessibilidade

- **Descrição:** documento em `lang="pt-BR"`; link "Pular para o conteúdo"; foco movido ao conteúdo ao trocar de seção e ao título da lista ao trocar de página; `aria-current="page"` nas abas e na paginação; alertas com `role="alert"` (erro/aviso) ou `role="status"` (sucesso/informação); regiões `aria-live`; carregamento com `role="status"`; modais com `role="dialog"`, `aria-modal`, foco inicial, foco preso (Tab), Esc para fechar e retorno do foco ao gatilho; combobox de usuários do Cigam com `role="combobox"`, `listbox`, `aria-activedescendant` e navegação por setas; rótulos ligados aos campos e erros por `aria-describedby`/`aria-invalid`; ícones decorativos com `aria-hidden`; estados por texto além da cor ("Autorizado", "Ativo", "Inativo", "Pessoa inativa").
- **Evidência:** `index.html`; `src/App.tsx`; `src/components/ui/Alert.tsx`; `src/components/ui/LoadingState.tsx`; `src/components/ui/Field.tsx`; `src/components/ui/Pagination.tsx`; `src/components/Modal.tsx`; `src/components/ConfirmAuthorizationModal.tsx`; `src/components/CigamUserPicker.tsx`.
- **Status:** Confirmado no código. Conformidade com um nível WCAG (Web Content Accessibility Guidelines) não foi auditada — Pendente de validação.

### RNF-009 — Desempenho

- **Descrição:** não há meta mensurável (a própria ERS registra "meta mensurável a definir"). Mecanismos existentes que limitam custo: até 1.000 pedidos por período e 100 por número; período ≤ 366 dias; relatório ≤ 5.000 linhas; paginação no navegador com 10 itens por página; cache de acesso de 60 s; leitura sem bloqueio na exibição (RN-026); pool de conexões com até 10 conexões por banco (`DB_POOL_MAX`); `OPTION (RECOMPILE)` na consulta do relatório; descarte de respostas obsoletas na tela (contador de requisição).
- **Evidência:** `server/domain/eligibility.ts`; `server/application/commissionReport.ts`; `server/application/access.ts`; `server/infra/db.ts`; `server/infra/reptecRepository.ts`; `src/screens/OrderSearchScreen.tsx`.
- **Status:** Confirmado (mecanismos); metas Pendentes de validação. Índice em `sacp.authorizations(created_at)` para o filtro do relatório é pendência conhecida (Pendente de validação); hoje só existe o índice `(representative_code, order_date)`.

### RNF-010 — Disponibilidade

- **Descrição:** `GET /api/health` informa separadamente o estado do REPTEC e do CIGAM (`200` ok ou `503` degradado). Falhas do cadastro de acesso, do Cigam ou do relatório respondem `503` com mensagem orientando nova tentativa. Não há meta de disponibilidade nem redundância definida.
- **Evidência:** `server/http/routes.ts`; `server/infra/db.ts`.
- **Status:** Confirmado (mecanismo); meta Pendente de validação.

### RNF-011 — Confiabilidade

- **Descrição:** leituras no CIGAM e no cadastro central repetem até 2 vezes em deadlock (erro 1205) ou movimentação de dados com `NOLOCK` (601), com espera crescente (100 ms × tentativa); escritas nunca são repetidas. Chamada ao Cigam com timeout (`CIGAM_TIMEOUT_MS`, padrão 10.000 ms). Gravação de autorizações em transação `SERIALIZABLE` com `UPDLOCK, HOLDLOCK`; procedures de gestão com transação e travas próprias. Na interface, envio duplicado é evitado (botões desabilitados ou em "carregando" durante o envio).
- **Evidência:** `server/infra/retry.ts`; `server/infra/cigamAuthClient.ts`; `server/config/env.ts`; `server/infra/reptecRepository.ts`; `sql/migrations/003_acesso_gestao_usuarios.sql`; `src/components/ui/Button.tsx`.
- **Status:** Confirmado.

### RNF-012 — Observabilidade

- **Descrição:** log estruturado com uma linha JSON por evento (`ts`, `level`, `event` e campos), sem senhas, cookies ou corpos. Cabeçalho `X-Request-Id` em toda resposta, repetido nos logs. Eventos: `server.listening`, `config.warning`, `login.success`, `login.failure`, `login.access_denied`, `login.rate_limited`, `authorization.saved`, `authorization.password_failure`, `authorization.rate_limited`, `report.exported`, `report.rate_limited`, `admin.user_created`, `admin.user_updated`, `admin.denied`, `request.failed`; com o acompanhamento no Cigam, `erp_followup.enabled`, `erp_followup.sent`, `erp_followup.retry`, `erp_followup.gave_up`, `erp_followup.invalid`, `erp_followup.queue_update_failed` e `erp_followup.batch_failed` (só códigos de erro, sem dados do pedido nem o link), e `public_link.not_found` e `public_link.rate_limited` (sem o token).
- **Evidência:** `server/infra/logger.ts`; `server/http/middlewares.ts` (`requestContext`); `server/http/routes.ts`; `server/http/adminRoutes.ts`; `server/http/errorHandler.ts`.
- **Status:** Confirmado. Coleta, retenção e alertas: ver [../07-infraestrutura-implantacao/monitoramento.md](../07-infraestrutura-implantacao/monitoramento.md).

### RNF-013 — Manutenibilidade

- **Descrição:** API em camadas (`domain`, `application`, `infra`, `http`, `config`) com portas (interfaces) que permitem testar casos de uso com dublês; frontend com componentes de interface reutilizáveis (`src/components/ui/`) e funções puras em `src/lib/`; testes automatizados com Vitest; `npm run check` executa typecheck, lint, testes e build. Não há pipeline de integração contínua.
- **Evidência:** estrutura de `server/` e `src/`; `server/application/ports.ts`; `server/test/fakes.ts`; `package.json` (`scripts.check`).
- **Status:** Confirmado. Resultado da execução dos testes: ver [../06-qualidade-testes/estrategia-testes.md](../06-qualidade-testes/estrategia-testes.md).

### RNF-014 — Compatibilidade

- **Descrição:** frontend para navegadores modernos (React 18, unidades `dvh`, `env(safe-area-inset-*)`); API em Node.js com Express 5; bancos SQL Server (driver `mssql`); planilha no formato Office Open XML.
- **Evidência:** `package.json`; `src/App.tsx`; `server/infra/xlsx.ts`.
- **Status:** Confirmado. Pendentes de validação: abertura do XLSX no Microsoft Excel (validado com openpyxl); uso em iOS real; versão mínima do Node.js (não declarada em `package.json`).

### RNF-015 — Integridade dos dados

- **Descrição:** chave única por pedido e sequência; `CHECK` do percentual entre 0 e 100 e tipo `decimal(5,2)`; data/hora de gravação em UTC pelo banco (`SYSUTCDATETIME()`); revalidação no Cigam antes de gravar (RN-019); gravação coletiva atômica (RN-011); retrato dos dados do pedido/item na autorização (RN-023); no Cigam, só a inclusão do acompanhamento do item em `dbo.GEACOMP`, com `ERP_FOLLOWUP_ENABLED=true` (RN-016), sem alterar dados existentes; leitura só da linha principal do item na `FAITEMPE` (`Sequencia_dia = 0`, RN-003), o que evita item repetido; login em maiúsculas por `CHECK` no cadastro central. Com a chave ligada, o histórico (`sacp.authorization_events`) é gravado na mesma transação da autorização e não é alterado pela aplicação.
- **Evidência:** `sql/migrations/001_create_sacp_schema.sql`; `sql/migrations/003_acesso_gestao_usuarios.sql`; `sql/migrations/004_acompanhamento_cigam.sql`; `server/infra/reptecRepository.ts`; `server/infra/cigamRepository.ts` (`ELIGIBLE_ITEM_SQL`).
- **Status:** Confirmado. Com a chave desligada (padrão), a substituição não mantém histórico do valor anterior (RN-012). Que a linha `Sequencia_dia = 0` é a principal foi deduzido dos dados: Pendente de validação com o suporte do ERP.

### RNF-016 — Portabilidade

- **Descrição:** toda configuração por variáveis de ambiente (modelo em `.env.example`), sem valores sensíveis no código; build do frontend (`vite build`) e da API (`tsc`) independentes; sem Docker nem infraestrutura como código no repositório.
- **Evidência:** `server/config/env.ts`; `.env.example`; `package.json`.
- **Status:** Confirmado. Procedimentos em [../07-infraestrutura-implantacao/implantacao.md](../07-infraestrutura-implantacao/implantacao.md).

### RNF-017 — Recuperação de falhas

- **Descrição:** conexão com o banco é aberta sob demanda e, se falhar, descartada para nova tentativa na próxima requisição; transação desfeita em qualquer erro; na interface, erros de carga mostram "Tentar novamente", recarga após gravação que falha mostra "Recarregar" sem perder a mensagem de sucesso, e sessão expirada leva ao login com aviso.
- **Evidência:** `server/infra/db.ts` (`getPool`); `server/infra/reptecRepository.ts` (`transaction`); `src/screens/*.tsx`; `src/context/AuthContext.tsx`.
- **Status:** Confirmado. Backup e restauração do REPTEC: Pendente de validação (ver [../07-infraestrutura-implantacao/implantacao.md](../07-infraestrutura-implantacao/implantacao.md)).

### RNF-018 — Estado em memória por instância

- **Descrição:** lista de revogação de sessões (logout), contadores de tentativas e cache de acesso ficam em memória do processo. Com mais de uma instância, cada uma tem o seu estado; reiniciar a API perde revogações e contadores. Sem `SESSION_SECRET` fora de produção, a API gera um segredo aleatório e as sessões caem a cada reinício.
- **Evidência:** `server/infra/session.ts`; `server/http/rateLimit.ts`; `server/application/access.ts`; `server/config/env.ts`; README (seção Segurança).
- **Status:** Confirmado como restrição. Implantação com várias réplicas exige afinidade de sessão ou armazenamento compartilhado (Não implementado).

### RNF-019 — Rastreabilidade

- **Descrição:** cada autorização registra código e nome do responsável (identidade devolvida pelo Cigam) e data/hora UTC; logs de gravação com usuário, pedido e quantidades; alterações de acesso registradas em `ACESSO_Historico` com autor; negações na gestão de usuários registradas em `admin.denied` (sem corpo, nome ou observação).
- **Evidência:** `server/infra/reptecRepository.ts`; `server/http/routes.ts`; `server/http/adminRoutes.ts`; `sql/migrations/002_acesso_usuario_sistema.sql`; `sql/migrations/003_acesso_gestao_usuarios.sql`.
- **Status:** Confirmado. Limitação: com a chave `ERP_FOLLOWUP_ENABLED` desligada (padrão), a substituição apaga o responsável e o percentual anteriores (RN-012); ligada, cada confirmação fica em `sacp.authorization_events` e no acompanhamento do item no Cigam (RNF-021).

### RNF-020 — Proteção da rota pública do link da comissão

- **Descrição:** `POST /api/public/commission-view` e a página `/comissao/` não exigem login (RF-019). Controles: token de 256 bits no fragmento do link (não vai ao servidor nem ao `Referer`); o banco guarda só o SHA-256 do token; token malformado, inexistente ou revogado recebe o mesmo `404` genérico; com `ERP_FOLLOWUP_ENABLED=false`, a rota responde `404` sem consultar o banco (interruptor de emergência); limites por IP de 30 tokens inválidos e 300 consultas a cada 15 minutos (`429` com `Retry-After`); cabeçalhos `Cache-Control: no-store`, `Referrer-Policy: no-referrer` e `X-Robots-Tag: noindex`; a resposta não traz o código do usuário que confirmou; o token não vai para o log; revogação por SQL no REPTEC. Em produção com a chave ligada, a API não inicia sem `TRUST_PROXY` e `PUBLIC_LINK_BASE_URL` `https`.
- **Evidência:** `server/http/routes.ts` (`/public/commission-view`); `server/application/publicCommissionView.ts`; `server/application/linkToken.ts`; `server/app.ts`; `server/config/env.ts`; testes `server/http/app.test.ts` ("link público"), `server/config/env.test.ts`.
- **Status:** Confirmado no código. Riscos residuais: o link fica em claro no Cigam (`Historico` e `Sharepoint` da `GEACOMP`) e, até o envio, na fila do REPTEC, de modo que quem lê essas tabelas vê links válidos; o link não expira. Publicação externa só de `/comissao/`, dos arquivos de `/assets/` e da rota pública, com HTTPS, HSTS e limite na borda do proxy: Pendente de validação (domínio público ainda não publicado). Ver [../04-arquitetura/acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md), seções 6 e 8.

### RNF-021 — Envio ao Cigam resiliente e sem duplicidade

- **Descrição:** a confirmação não depende do Cigam estar disponível para gravar o acompanhamento: o evento e a fila (`sacp.erp_followups`) são gravados na transação da autorização, e o worker envia depois. O lote (até 5) é reservado com `UPDLOCK` e `READPAST` e prazo de 5 minutos, para que duas instâncias não enviem o mesmo item e a reserva vença se o processo cair. Novas tentativas após 1 min, 5 min, 15 min, 1 h e depois 6 h, até 20 tentativas (cerca de 4 dias); dado que não cabe no Cigam falha na hora. O `INSERT` na `GEACOMP` só acontece se ainda não existir acompanhamento do mesmo cliente, pedido, item, tipo e link (`IF NOT EXISTS`). A fila guarda só o código do erro.
- **Evidência:** `server/application/erpFollowupWorker.ts`; `server/infra/followupQueueRepository.ts`; `server/infra/cigamFollowupWriter.ts`; `server/infra/reptecRepository.ts` (`recordEvent`); testes `server/application/erpFollowupWorker.test.ts`, `server/application/authorizeItems.test.ts`.
- **Status:** Confirmado no código, com dublês; desligado por padrão. Comportamento com a trigger real da `GEACOMP` e gravação real no Cigam: não testados (Pendente de validação em homologação). Falhas definitivas não geram alerta automático: dependem da leitura dos logs (`erp_followup.gave_up`, `erp_followup.invalid`) e de reenvio manual por SQL.

## 4. Correspondência com os RNF da ERS v1.0

| RNF da ERS | Tema | Situação | RNF atual |
|---|---|---|---|
| RNF001, RNF002 | Responsividade, Mobile First | Atendido | RNF-007 |
| RNF003, RNF004, RNF005 | Usabilidade, poucas ações, organização compacta | Atendido (aplicação coletiva, seleção de todos) — avaliação de usuário Pendente de validação | RNF-007 |
| RNF006 | Diferenciar informações por cores | Atendido com paleta própria (tema escuro); difere da paleta sugerida na ERS §8.1 | RNF-008 |
| RNF007 | Descrições em múltiplas linhas | Atendido (`break-words`, `line-clamp-2`) | RNF-007 |
| RNF008, RNF015 | Permissões verificadas no backend | Atendido | RNF-001, RN-013 |
| RNF009 | Reutilizar mecanismos do ERP | Atendido (login do Cigam) | RNF-001 |
| RNF010 | Consulta rápida (meta a definir) | Mecanismos existentes; meta Pendente | RNF-009 |
| RNF011, RNF019 | Responsável e data/hora | Atendido | RNF-019 |
| RNF012 | Evolução para etapas futuras | Atendido pela arquitetura em camadas | RNF-013 |
| RNF013 | HTTPS | Exigido em produção para `APP_ORIGIN` e `CIGAM_LOGIN_URL`; modo `dev:lan` usa HTTP sem criptografia | RNF-002, RNF-006 |
| RNF014 | Validação no frontend e backend | Atendido | RN-009, RN-025 |
| RNF016 | Evitar duplicidade por múltiplos cliques | Atendido | RNF-011 |
| RNF017 | Transações na gravação coletiva | Atendido | RNF-015 |
| RNF018 | Mensagens claras | Atendido | ver [requisitos-funcionais.md](requisitos-funcionais.md) |
| RNF020 | Não depender só de cores | Atendido | RNF-008 |
| RNF021 | Não armazenar senhas | Atendido | RNF-005 |

## 5. Pendências

| Tema | Pendência | RNF |
|---|---|---|
| Metas | Definir metas de tempo de resposta e disponibilidade | RNF-009, RNF-010 |
| Índice | Índice em `sacp.authorizations(created_at)` para o relatório | RNF-009 |
| Banco | Usuário de banco com menor privilégio (hoje o README e o cadastro de permissões citam `db_owner`) | RNF-005, RNF-015 |
| Banco (Cigam) | O usuário do SACP no Cigam tem `CONTROL` na `dbo.GEACOMP` (produção e homologação, conferido em 2026-12-15); o necessário é `SELECT` nas tabelas lidas e `INSERT` na `GEACOMP`. Ajuste com o DBA | RNF-015, RNF-021 |
| Acompanhamento | Gravação real na `GEACOMP` em homologação, efeito da trigger de CRM e valores de `Campo26`/`Campo39` | RNF-021 |
| Link público | Domínio público com HTTPS, regras do proxy (só `/comissao/`, `/assets/` e a rota pública) e limite na borda; quem lê `dbo.GEACOMP` fora da tela do Cigam | RNF-020 |
| Dispositivos | Teste em iOS real | RNF-007, RNF-014 |
| Planilha | Abertura no Microsoft Excel | RNF-014 |
| Alvo de toque | Botão "Fechar" de 40 px no modal de confirmação de autorização | RNF-007 |
| Acessibilidade | Auditoria WCAG formal | RNF-008 |
| Réplicas | Estado compartilhado se houver mais de uma instância | RNF-018 |
