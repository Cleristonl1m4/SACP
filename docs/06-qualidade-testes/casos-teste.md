# Casos de teste

| Informação | Valor |
|---|---|
| Documento | Casos de teste |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.0 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-11 |
| Responsável | Pendente de validação |
| Classificação | Interno |

## Sumário

1. [Objetivo e convenções](#1-objetivo-e-convenções)
2. [Casos automatizados — domínio](#2-casos-automatizados--domínio)
3. [Casos automatizados — aplicação e configuração](#3-casos-automatizados--aplicação-e-configuração)
4. [Casos automatizados — infraestrutura](#4-casos-automatizados--infraestrutura)
5. [Casos automatizados — HTTP](#5-casos-automatizados--http)
6. [Casos automatizados — frontend (src/lib)](#6-casos-automatizados--frontend-srclib)
7. [Casos manuais](#7-casos-manuais)
8. [Requisitos e regras sem cobertura automatizada](#8-requisitos-e-regras-sem-cobertura-automatizada)
9. [Resumo por requisito](#9-resumo-por-requisito)

## 1. Objetivo e convenções

Mapear os testes automatizados existentes e as validações manuais para os requisitos funcionais (RF) e regras de negócio (RN) do catálogo. Definições: [requisitos funcionais](../02-requisitos/requisitos-funcionais.md), [regras de negócio](../02-requisitos/regras-negocio.md), [requisitos não funcionais](../02-requisitos/requisitos-nao-funcionais.md) (RNF). A matriz consolidada está em [matriz-rastreabilidade.md](../02-requisitos/matriz-rastreabilidade.md).

Convenções:

- Cada caso automatizado corresponde a um bloco `describe` (formato `arquivo › describe`). Blocos grandes foram divididos por tema; os testes (`it`) incluídos são citados no cenário.
- **Pré-condição** dos casos automatizados: dependências instaladas; dublês em memória de `server/test/fakes.ts` (sem banco real e sem API do Cigam), salvo indicação.
- **Resultado obtido** e **Status** dos casos automatizados vêm da execução de `npm run check` e `npx vitest run` em 2026-12-11 (ver [resultados-testes.md](resultados-testes.md)).
- Casos ligados apenas a RNF (segurança, confiabilidade) indicam "RNF (segurança)" ou "RNF (confiabilidade)", sem ID, até a consolidação pelo documento de requisitos não funcionais.

Status usados:

| Status | Significado |
|---|---|
| Aprovado | Executado com o resultado esperado |
| Reprovado | Executado com resultado diferente do esperado |
| Não executado | Não há teste ou validação registrada |

## 2. Casos automatizados — domínio

Arquivo: `server/domain/domain.test.ts`.

| ID | Requisito | Cenário | Pré-condição | Entrada | Resultado esperado | Resultado obtido | Status |
|---|---|---|---|---|---|---|---|
| CT-001 | RF-006, RN-009 | `domain.test.ts › percentual`: aceita e rejeita percentuais | — | 0, 100, 2.5, 99.99; 2.555, -1, 100.01, NaN, Infinity, texto, null | Aceita 0 a 100 com até 2 casas; rejeita os demais | Conforme esperado (11/11) | Aprovado |
| CT-002 | RN-003, RN-005, RN-006 | `domain.test.ts › elegibilidade`: controles elegíveis, cliente 101 e prefixo `CT` | — | Lista de controles; cliente `101` com e sem espaços; pedido `CT012345` | Controles {20, 15, 16, 17, 25, 30, 50}; cliente 101 e prefixo CT excluídos | Conforme esperado (3/3) | Aprovado |
| CT-003 | RN-013, RN-014 | `domain.test.ts › perfis do cadastro de acesso` | — | Perfis Administrador, Autorizador, Consulta; grafia diferente; nome herdado do `prototype` | Mapeamento correto; perfil desconhecido recusado; só Autorizador e Administrador autorizam; chave em maiúsculas sem espaços | Conforme esperado (4/4) | Aprovado |
| CT-004 | RF-005, RN-007 | `domain.test.ts › validação de pedido e sequência` | — | Números de pedido e sequências válidos e inválidos | Pedido alfanumérico até 20; sequência numérica até 40 | Conforme esperado (2/2) | Aprovado |
| CT-005 | RF-004, RNF (segurança) | `domain.test.ts › escapeLike` | — | Texto com `%`, `_`, `[` e barra | Curingas escapados | Conforme esperado (1/1) | Aprovado |
| CT-006 | RF-010, RN-012 | `domain.test.ts › conflito` | — | Itens já autorizados e percentuais novos | `replacements` com percentual anterior e solicitado | Conforme esperado (1/1) | Aprovado |
| CT-007 | RF-001 | `domain.test.ts › login sem e-mail` | — | Quatro valores com `@` (endereço completo, `a@b`, `@` no início e no fim); três nomes de usuário sem `@` | Valores com `@` tratados como e-mail; nomes de usuário aceitos | Conforme esperado (7/7) | Aprovado |

## 3. Casos automatizados — aplicação e configuração

| ID | Requisito | Cenário | Pré-condição | Entrada | Resultado esperado | Resultado obtido | Status |
|---|---|---|---|---|---|---|---|
| CT-008 | RF-001, RF-002, RN-013, RN-014 | `server/application/login.test.ts › login`: e-mail recusado, perfil do cadastro, credencial inválida, sem cadastro, inativo, perfil desconhecido, resposta Cigam inválida, chave = `LoginUsuario` do Cigam, falha do cadastro | Fakes de Cigam e cadastro | `NomeUsuario` e `Senha` | 400 para e-mail; 401 `INVALID_CREDENTIALS`; 403 `ACCESS_DENIED` sem cadastro, inativo ou perfil desconhecido; erro do cadastro propagado, sem login | Conforme esperado (10/10) | Aprovado |
| CT-009 | RN-013, RN-015 | `server/application/access.test.ts › createRoleChecker`: cache por login, expiração, recusa em cache, erro não guardado, `forget`, corrida com `forget`, marco `changedAt` | Relógio injetável | Logins e mudanças no cadastro | Cadastro relido após a validade ou após `forget`; erro de banco propaga | Conforme esperado (7/7) | Aprovado |
| CT-010 | RF-008, RF-009, RN-010, RN-011 | `authorizeItems.test.ts › authorizeItems` (gravação e reautenticação): grava itens novos; senha inválida; usuário diferente; Administrador também autoriza | Usuário Autorizador; itens elegíveis no fake | `entries`, `confirmationPassword` | Grava itens; 401 `INVALID_CONFIRMATION_PASSWORD`; 401 `IDENTITY_MISMATCH` | Conforme esperado (4/4) | Aprovado |
| CT-011 | RN-014, RN-015 | `authorizeItems.test.ts › authorizeItems` (releitura do cadastro): perfil Consulta; acesso revogado após o login; rebaixado para Consulta | Cadastro alterado no fake após o login | Solicitação válida | 403 sem gravar | Conforme esperado (3/3) | Aprovado |
| CT-012 | RN-003, RN-005, RN-006, RN-016 | `authorizeItems.test.ts › authorizeItems` (elegibilidade): item inelegível; cliente 101; prefixo CT | Itens no fake do CIGAM | Pedido `123456` com item inelegível; pedido do cliente 101; pedido `CT…` | 400 sem gravar | Conforme esperado (3/3) | Aprovado |
| CT-013 | RF-010, RN-012 | `authorizeItems.test.ts › authorizeItems` (substituição): existente sem confirmação; com confirmação | Autorização vigente no fake do REPTEC | `confirmReplacement` ausente ou `true` | 409 com `replacements` e sem alterar; com confirmação, substitui | Conforme esperado (2/2) | Aprovado |
| CT-014 | RF-006, RN-007, RN-009 | `authorizeItems.test.ts › authorizeItems` (validação): sequências duplicadas; pedidos misturados; percentual, pedido e sequência inválidos | — | Corpos inválidos | 400; inválidos não consultam o Cigam | Conforme esperado (3/3) | Aprovado |
| CT-015 | RF-012, RF-013, RN-006, RN-017 | `commissionReport.test.ts › commissionReport`: período em Brasília para UTC; validação de datas e filtros; mapeamento; SQL só > 0% e sem CT; limite; planilha | Fake do REPTEC | Período, filtros, linhas | Limites UTC corretos; 400 para entradas inválidas; SQL com `> 0` e exclusão CT; `limited` acima do limite; planilha com data/hora em Brasília e nome de arquivo | Conforme esperado (6/6) | Aprovado |
| CT-016 | RF-014, RN-018 | `adminUsers.test.ts › adminUsers` (listagem e perfis): lista com `isSelf`; `grantable` pelo nível do ator; busca de pessoas exige 3 letras; ignora inativas | Fake de gestão de acesso | Ator Administrador | Lista ordenada por nome e login; perfis concedíveis até o nível do ator | Conforme esperado (4/4) | Aprovado |
| CT-017 | RF-015, RN-018 | `adminUsers.test.ts › adminUsers` (cadastro): cria normalizando o login e ignorando `granted`; 16 corpos inválidos; homônimo; regras do banco; login inexistente no Cigam; login equivalente com acento; busca de usuários do Cigam | Fakes de gestão e de `GEUSUARI` | Corpos de `POST` válidos e inválidos | 201; 400 antes do banco para inválidos; 409 `PERSON_CONFIRMATION_REQUIRED`; 400 `CIGAM_USER_NOT_FOUND`; 503 se o Cigam estiver indisponível | Conforme esperado (22/22) | Aprovado |
| CT-018 | RF-016, RN-018 | `adminUsers.test.ts › adminUsers` (alteração): `PATCH` válido; não altera a si mesmo; sem mudança; inexistente; ator rebaixado perde o poder; `changedAt` atualizado | Fake de gestão | Corpos de `PATCH` | Alteração refletida no cadastro; recusas com o código correspondente | Conforme esperado (3/3) | Aprovado |
| CT-019 | RNF (segurança) | `server/config/env.test.ts › loadConfig`: produção válida; lista do que falta sem valores; https; `API_HOST`; ausência de `CIGAM_LOGIN_URL` em desenvolvimento; `TRUST_PROXY`; segredo fraco; `APP_ORIGIN`; booleano inválido; avisos de `encrypt` | — | Conjuntos de variáveis simulados | Produção recusa configuração insegura sem imprimir valores; desenvolvimento segue com avisos | Conforme esperado (11/11) | Aprovado |

## 4. Casos automatizados — infraestrutura

| ID | Requisito | Cenário | Pré-condição | Entrada | Resultado esperado | Resultado obtido | Status |
|---|---|---|---|---|---|---|---|
| CT-020 | RF-014, RF-015, RF-016, RN-018 | `accessAdminRepository.test.ts › accessAdminRepository`: parâmetros `@Projeto` e `@ConcedidoPor`; perfis e pessoas; criação e alteração; 16 códigos de erro das procedures; violação de unicidade; erro desconhecido; repetição em deadlock | Pool `mssql` simulado | Chamadas do repositório e erros simulados | Erros 52xxx mapeados para 400, 403, 404 ou 409; erro desconhecido vira `UNAVAILABLE` sem a mensagem do banco; leitura repete em deadlock, escrita não | Conforme esperado (23/23) | Aprovado |
| CT-021 | RF-001, RF-008, RN-010 | `cigamAuthClient.test.ts › CigamAuthClient`: sucesso; credencial inválida; formatos reais de sucesso e falha; resposta não JSON; corpo grande; redirecionamento; timeout; sem URL | `fetch` simulado | Respostas simuladas da API de login | Usuário ou `null`; `UPSTREAM` genérico; `UNAVAILABLE` sem URL; `redirect=error` enviado | Conforme esperado (9/9) | Aprovado |
| CT-022 | RF-015, RN-016 | `cigamUserDirectory.test.ts › cigamUserDirectory`: SQL lê só código, usuário e nome; leitura sem espera de bloqueio; escape e parâmetros; busca exata; erros | Pool simulado | Termos de busca | Sem coluna de senha nem `SELECT *`; curingas escapados; erro vira `UNAVAILABLE` | Conforme esperado (5/5) | Aprovado |
| CT-023 | RNF (confiabilidade) | `retry.test.ts › withDeadlockRetry`: reconhece deadlock; repete; desiste no limite; repete erro 601; não repete outros erros | — | Erros simulados 1205 e 601 | Repetição limitada apenas nos erros previstos | Conforme esperado (5/5) | Aprovado |
| CT-024 | RF-001, RF-003 | `session.test.ts › sessão`: assinatura válida e atributos do cookie; `Secure`; adulteração; expiração; revogação; payload malformado | Relógio injetável | Cookies válidos, adulterados, expirados e revogados | Aceita só o válido; `HttpOnly` e `SameSite=Lax`; `Secure` configurável | Conforme esperado (6/6) | Aprovado |
| CT-025 | RF-013 | `xlsx.test.ts › xlsx`: CRC32 e letras de coluna; datas seriais; escape de XML; pacote válido sem fórmulas | — | Linhas de planilha | Pacote XLSX válido; texto iniciado por `=` continua texto | Conforme esperado (4/4) | Aprovado |

## 5. Casos automatizados — HTTP

Arquivos: `server/http/app.test.ts` (supertest sobre `createApp`) e `server/http/rateLimit.test.ts`.

| ID | Requisito | Cenário | Pré-condição | Entrada | Resultado esperado | Resultado obtido | Status |
|---|---|---|---|---|---|---|---|
| CT-026 | RF-001, RF-002, RN-013 | `app.test.ts › http` (login): sem `Origin`; e-mail; sucesso com cookie `HttpOnly`; sem cadastro; Administrador; credenciais inválidas; sem `CIGAM_LOGIN_URL`; cadastro indisponível | App com fakes | `POST /api/auth/login` | 403 sem `Origin`; 400 e-mail; 200 com cookie e sem `loginUsuario` na resposta; 403 `ACCESS_DENIED` sem cookie; 401 `INVALID_CREDENTIALS`; 503 | Conforme esperado (8/8) | Aprovado |
| CT-027 | RF-001, RNF (segurança) | `app.test.ts › http` (limite no login): 30 tentativas com senha certa sem acesso; sucessos não contam; 429 após 5 falhas do mesmo IP e usuário | Relógio injetável | Tentativas repetidas | 429 com `Retry-After`; outro usuário do mesmo IP não é travado pelo limite de acesso negado | Conforme esperado (3/3) | Aprovado |
| CT-028 | RF-002, RN-013, RN-015 | `app.test.ts › http` (sessão revalidada): acesso revogado durante a sessão; perfil rebaixado; cadastro indisponível durante a sessão | Sessão ativa; cadastro alterado no fake | Requisições autenticadas | 401 `SESSION_REQUIRED` com cookie limpo; papel atual aplicado; 503 sem servir dados | Conforme esperado (3/3) | Aprovado |
| CT-029 | RF-004, RF-005, RN-001, RN-002 | `app.test.ts › http` (pedidos): sem cookie; autenticado; período válido, inválido e incompleto; busca por número ignora o período; filtro grande; pedido inválido nos itens | Sessão de Autorizador | `GET /api/orders`, `GET /api/orders/12-34/items` | 401 sem sessão; 200; período padrão da semana (fake); 400 para período inválido ou maior que 366 dias; `allDates=true` com número; 400 para filtro grande e pedido inválido | Conforme esperado (5/5) | Aprovado |
| CT-030 | RF-012, RF-013, RN-014, RN-017 | `app.test.ts › http` (perfis e relatório): Consulta sem pedidos; todos os perfis no relatório; outro site recusado; limite por usuário; falha do banco; sessão e período; exportação XLSX; exportação acima do limite | Sessões de cada perfil; linhas no fake | `GET /api/reports/commissions` e `.xlsx` | 403 para Consulta em pedidos; 403 com `Sec-Fetch-Site: cross-site`; 429 com `Retry-After`; 503 sem mensagem do driver; anexo XLSX; recusa quando limitado | Conforme esperado (7/7) | Aprovado |
| CT-031 | RF-003 | `app.test.ts › http` (logout): logout revoga a sessão | Sessão ativa | `POST /api/auth/logout` | 204; cookie anterior passa a ser recusado | Conforme esperado (1/1) | Aprovado |
| CT-032 | RF-008, RF-009, RF-010, RN-010, RN-014 | `app.test.ts › http` (autorizações): 201, senha errada e 429 após 5 falhas; `IDENTITY_MISMATCH`; 10 requisições paralelas; `IDENTITY_MISMATCH` não conta como falha; 409 `REPLACEMENT_REQUIRED`; Consulta não autoriza | Sessão de Autorizador ou Consulta | `POST /api/authorizations` | 201; 401; 429; no máximo 5 chamadas ao Cigam em paralelo; 409 com `replacements`; 403 para Consulta | Conforme esperado (6/6) | Aprovado |
| CT-033 | RNF (segurança), RF-017 | `app.test.ts › http` (robustez e headers): JSON inválido e corpo grande; headers de segurança e `X-Request-Id` em `GET /api/health` | — | Corpo malformado; corpo acima de 64 KB; `GET /api/health` | 400 e 413; headers `nosniff`, `DENY`, `no-referrer`, CSP, `no-store`, sem `x-powered-by`; health 200 | Conforme esperado (2/2) | Aprovado |
| CT-034 | RF-014, RF-015, RF-016, RN-014 | `app.test.ts › http /api/admin` (controle de acesso): sem sessão; Autorizador e Consulta; `POST`/`PATCH` sem `Origin`; auditoria `admin.denied`; cadastro indisponível | Sessões de cada perfil | Rotas `/api/admin/*` | 401; 403; 403 `ORIGIN_NOT_ALLOWED`; log sem corpo, nome ou observação; 503 | Conforme esperado (4/4) | Aprovado |
| CT-035 | RF-014, RF-015, RF-016, RN-015, RN-018 | `app.test.ts › http /api/admin` (operações): listagens; criação; homônimo; `PATCH`; desativar ou rebaixar reflete na sessão do alvo; `forget` com cache longo; conferência do login no Cigam; busca de usuários do Cigam | Sessão de Administrador | `GET`/`POST`/`PATCH` em `/api/admin/*` | 200/201; 400; 409; mudança vale na próxima requisição do alvo; 400 login inexistente; 503 Cigam indisponível | Conforme esperado (8/8) | Aprovado |
| CT-036 | RNF (segurança) | `app.test.ts › http /api/admin` (limites): 60 buscas de pessoas; 60 buscas de usuários do Cigam | Sessão de Administrador | Buscas repetidas | 429 `RATE_LIMITED` após o limite | Conforme esperado (2/2) | Aprovado |
| CT-037 | RF-003, RN-013 | `app.test.ts › http sessão x mudança de acesso`: mudança após a emissão; desativar e reativar; marco anterior ou dentro da tolerância | Marco `changedAt` no fake | Requisições com sessão existente | 401 `ACCESS_CHANGED` com cookie limpo; sessão antiga invalidada; 200 dentro da tolerância de 30 s | Conforme esperado (3/3) | Aprovado |
| CT-038 | RNF (segurança) | `rateLimit.test.ts › RateLimiter` e `› normalizeIp`: bloqueio e `Retry-After`; reset; expiração; limpeza; `release`; teto de chaves; IPv4 mapeado; IPv6 /64 | Relógio injetável | Eventos por chave; endereços IP | Comportamento de janela deslizante; normalização de IP | Conforme esperado (8/8) | Aprovado |

## 6. Casos automatizados — frontend (src/lib)

| ID | Requisito | Cenário | Pré-condição | Entrada | Resultado esperado | Resultado obtido | Status |
|---|---|---|---|---|---|---|---|
| CT-039 | RF-014 | `src/lib/adminUsers.test.ts › filterUsers` e `› sortUsers` | — | Lista de usuários; texto; critério de ordenação | Filtro sem acento e sem caixa; ordenação por nome, perfil e status; lista original preservada | Conforme esperado (6/6) | Aprovado |
| CT-040 | RF-015, RF-016, RN-018 | `src/lib/adminUsers.test.ts › login e nome` e `› perfis e edição` | — | Logins, nomes, perfis e ator | Normalização e validação; não edita a si mesmo nem nível maior; detecta redução de perfil | Conforme esperado (7/7) | Aprovado |
| CT-041 | RF-015 | `src/lib/cigamUsers.test.ts › isNameTruncated`, `› searchTerm`, `› disabledReason`, `› nextEnabledIndex` | — | Nomes, termos e listas | Nome cortado em 30 caracteres; termo com 2 a 60 caracteres; motivos de desabilitação; navegação por teclado pula desabilitados | Conforme esperado (8/8) | Aprovado |
| CT-042 | RF-004, RF-005, RF-011 | `src/lib/format.test.ts › formatDate`, `› formatDateTime`, `› initials` | — | Datas válidas e inválidas; nomes | Datas formatadas; traço para inválidas; iniciais | Conforme esperado (9/9) | Aprovado |
| CT-043 | RF-004 | `src/lib/pagination.test.ts › paginate` e `› pageTokens` | — | Listas e página atual | Recorte de páginas e reticências corretas | Conforme esperado (8/8) | Aprovado |
| CT-044 | RF-006, RN-009 | `src/lib/percent.test.ts › parsePercent` | — | `5`, `5,5`, `5.50`, `100`; `""`, `1,2,3`, `100,01`, `-1`, `5,555`, `1e2` | Aceita vírgula ou ponto, 0 a 100, até 2 casas; rejeita os demais | Conforme esperado (16/16) | Aprovado |
| CT-045 | RF-012, RN-017 | `src/lib/report.test.ts › report` | Relógio fixo | Datas e linhas | Período padrão do dia 1º até hoje em Brasília; validação antes da consulta; resumo de itens e pedidos | Conforme esperado (4/4) | Aprovado |
| CT-046 | RN-014 | `src/lib/roles.test.ts › perfis` | — | Papéis | Rótulos; quem informa comissão; quem gerencia usuários | Conforme esperado (3/3) | Aprovado |
| CT-047 | RF-001 | `src/lib/username.test.ts › looksLikeEmail` | — | Valores com e sem `@` | Detecta e-mail; aceita nome de usuário | Conforme esperado (6/6) | Aprovado |

## 7. Casos manuais

Fonte: registros da validação durante o desenvolvimento (ver [estratégia de testes](estrategia-testes.md#7-validações-manuais-realizadas)). Não há evidência anexada ao repositório.

| ID | Requisito | Cenário | Pré-condição | Entrada | Resultado esperado | Resultado obtido | Status |
|---|---|---|---|---|---|---|---|
| CT-048 | RNF (usabilidade/Mobile First); RF-004 a RF-016 (telas) | Layout no navegador em larguras móveis e desktop | Aplicação em desenvolvimento | Larguras de 320, 360, 375, 412 e 1280 px | Sem rolagem horizontal; alvos de toque ≥ 44 px | Sem rolagem horizontal e alvos ≥ 44 px (Confirmado) | Aprovado |
| CT-049 | RNF (compatibilidade) | Uso em dispositivo iOS real | Dispositivo iOS | Fluxo principal | Mesmo comportamento do navegador | Não realizado | Não executado |
| CT-050 | RF-013 | Abertura do XLSX exportado com a biblioteca openpyxl | Arquivo gerado pela aplicação | Relatório exportado | Arquivo válido e legível | Arquivo aberto e validado (Confirmado) | Aprovado |
| CT-051 | RF-013 | Abertura do XLSX no Microsoft Excel | Microsoft Excel instalado | Relatório exportado | Arquivo abre sem reparo, com datas e números formatados | Não realizado (Pendente de validação) | Não executado |
| CT-052 | RF-004, RF-005, RF-012 | Leituras reais nos bancos CIGAM e REPTEC | Ambiente de desenvolvimento conectado aos bancos | Pesquisas e consultas | Dados retornados sem erro | Leituras realizadas (Confirmado); volumes não registrados | Aprovado |
| CT-053 | RF-009 | Gravação de teste no REPTEC | Transação com rollback | Autorização de teste | Gravação executada e desfeita | Gravações realizadas com rollback (Confirmado) | Aprovado |

## 8. Requisitos e regras sem cobertura automatizada

| ID | Requisito | Cenário | Pré-condição | Entrada | Resultado esperado | Resultado obtido | Status |
|---|---|---|---|---|---|---|---|
| CT-054 | RF-007 | Aplicar percentual coletivo aos itens selecionados ou a todos | Tela de detalhe do pedido | Percentual coletivo | Percentual aplicado aos itens escolhidos | Sem teste automatizado de componente nem registro manual específico | Não executado |
| CT-055 | RF-011 | Exibir selo "Autorizado" e resumo das autorizações vigentes | Pedido com autorização vigente | Abertura do pedido | Selo e resumo exibidos | A API devolve as autorizações por item (coberto indiretamente); a exibição na tela não tem teste | Não executado |
| CT-056 | RF-017 | Health check com banco indisponível | Banco indisponível | `GET /api/health` | 503 com `status: degraded` | Apenas o caminho 200 é testado (CT-033) | Não executado |
| CT-057 | RN-001, RN-002, RN-004 | Consultas SQL de negócio no CIGAM: período padrão da semana, limites de 1.000 e 100 pedidos, pedido só com item elegível | Base de homologação com dados conhecidos | Pesquisas | Resultados conforme as regras | Verificado apenas via fakes e texto do SQL; sem execução registrada contra base com dados conhecidos | Não executado |
| CT-058 | RN-008 | Percentual interpretado como comissão final, não acréscimo | — | — | Entendimento confirmado pelo Gestor comercial | Regra semântica; não verificável por teste automatizado | Não executado |
| CT-059 | RN-016 | Nenhuma escrita no Cigam | Usuário de banco CIGAM somente leitura | Uso normal | Nenhuma escrita possível | Código só lê (CT-012, CT-022); permissão do usuário de banco é Pendente de validação | Não executado |

## 9. Resumo por requisito

| Requisito | Casos |
|---|---|
| RF-001 | CT-007, CT-008, CT-021, CT-024, CT-026, CT-027, CT-047 |
| RF-002 | CT-008, CT-026, CT-028 |
| RF-003 | CT-024, CT-031, CT-037 |
| RF-004 | CT-005, CT-029, CT-042, CT-043, CT-048, CT-052 |
| RF-005 | CT-004, CT-029, CT-042, CT-052 |
| RF-006 | CT-001, CT-014, CT-044 |
| RF-007 | CT-054 (sem cobertura) |
| RF-008 | CT-010, CT-021, CT-032 |
| RF-009 | CT-010, CT-032, CT-053 |
| RF-010 | CT-006, CT-013, CT-032 |
| RF-011 | CT-042, CT-055 (exibição sem cobertura) |
| RF-012 | CT-015, CT-030, CT-045, CT-052 |
| RF-013 | CT-015, CT-025, CT-030, CT-050, CT-051 |
| RF-014 | CT-016, CT-020, CT-034, CT-035, CT-039 |
| RF-015 | CT-017, CT-020, CT-022, CT-034, CT-035, CT-040, CT-041 |
| RF-016 | CT-018, CT-020, CT-034, CT-035, CT-040 |
| RF-017 | CT-033, CT-056 (503 sem cobertura) |
| RN-001 | CT-029, CT-057 |
| RN-002 | CT-029, CT-057 |
| RN-003 | CT-002, CT-012 |
| RN-004 | CT-057 (sem cobertura) |
| RN-005 | CT-002, CT-012 |
| RN-006 | CT-002, CT-012, CT-015 |
| RN-007 | CT-004, CT-014 |
| RN-008 | CT-058 (sem cobertura) |
| RN-009 | CT-001, CT-014, CT-044 |
| RN-010 | CT-010, CT-021, CT-032 |
| RN-011 | CT-010 |
| RN-012 | CT-006, CT-013 |
| RN-013 | CT-003, CT-008, CT-009, CT-026, CT-028, CT-037 |
| RN-014 | CT-003, CT-008, CT-011, CT-030, CT-032, CT-034, CT-046 |
| RN-015 | CT-009, CT-011, CT-028, CT-035 |
| RN-016 | CT-012, CT-022, CT-059 |
| RN-017 | CT-015, CT-030, CT-045 |
| RN-018 | CT-016, CT-017, CT-018, CT-020, CT-035, CT-040 |
