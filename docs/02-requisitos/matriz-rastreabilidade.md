# Matriz de rastreabilidade

| Informação | Valor |
|---|---|
| Documento | Matriz de rastreabilidade |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.1 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-15 |
| Responsável | Pendente de validação |
| Classificação | Interno |

A matriz liga cada requisito funcional às regras de negócio, aos componentes que o implementam e aos casos de teste. Ela foi gerada a partir de três documentos:
- [requisitos-funcionais.md](requisitos-funcionais.md), coluna "Evidência" e campo "RN relacionadas";
- [regras-negocio.md](regras-negocio.md);
- [casos-teste.md](../06-qualidade-testes/casos-teste.md), coluna "Requisito".

Ao alterar qualquer um deles, atualize esta matriz.

**Como ler o status:**
- **Testes automatizados:** existe ao menos um caso CT-001 a CT-047, que são os testes Vitest aprovados na execução de 2026-12-11 ([resultados-testes.md](../06-qualidade-testes/resultados-testes.md)), ou CT-060 a CT-066, cobertos por testes Vitest aprovados no `npm run check` de 2026-12-15 (327 testes). CT-067 é automatizado só no filtro da consulta ("Parcial").
- **Validação manual:** existem apenas casos manuais aprovados (CT-048, CT-050, CT-052 e CT-053).
- **Não executados:** há casos previstos e ainda pendentes (CT-049, CT-051 e CT-054 a CT-059).

O caso CT-048 (validação manual das telas no celular e no desktop) cobre de forma geral as telas de RF-004 a RF-016. Na tabela, ele só aparece onde foi citado explicitamente.

## 1. Requisito funcional → regras → componentes → testes

| Requisito | Regras de negócio | Componentes (evidência) | Casos de teste | Status |
|---|---|---|---|---|
| RF-001 Login com credenciais Cigam | RN-010, RN-013, RN-014, RN-021, RN-027 | login.ts, routes.ts, session.ts, LoginScreen.tsx | CT-007, CT-008, CT-021, CT-024, CT-026, CT-027, CT-047 | Implementado; testes automatizados |
| RF-002 Controle de acesso por perfil | RN-013, RN-014, RN-015, RN-022 | access.ts, middlewares.ts, App.tsx, roles.ts | CT-008, CT-026, CT-028 | Implementado; testes automatizados |
| RF-003 Logout e expiração de sessão | RN-022 | routes.ts, session.ts, AuthContext.tsx | CT-024, CT-031, CT-037 | Implementado; testes automatizados |
| RF-004 Pesquisar pedidos | RN-001, RN-002, RN-003, RN-004, RN-005, RN-006, RN-016, RN-025, RN-026, RN-028 | listOrders.ts, roles.ts, cigamRepository.ts, OrderSearchScreen.tsx | CT-005, CT-029, CT-042, CT-043, CT-048, CT-052, CT-060, CT-067 | Implementado; testes automatizados |
| RF-005 Detalhar pedido e itens elegíveis | RN-003, RN-005, RN-006, RN-007, RN-016, RN-026 | getOrderItems.ts, cigamRepository.ts, OrderDetailScreen.tsx, ItemCard.tsx | CT-004, CT-029, CT-042, CT-052, CT-067 | Implementado; testes automatizados |
| RF-006 Informar percentual por item | RN-008, RN-009 | ItemCard.tsx, percent.ts | CT-001, CT-014, CT-044 | Implementado; testes automatizados |
| RF-007 Aplicar percentual coletivo | RN-009, RN-011 | OrderDetailScreen.tsx | CT-054 | Implementado; sem teste; há casos não executados |
| RF-008 Confirmar com reautenticação Cigam | RN-010, RN-015, RN-019, RN-020, RN-027 | ConfirmAuthorizationModal.tsx, authorizeItems.ts | CT-010, CT-021, CT-032 | Implementado; testes automatizados |
| RF-009 Gravar autorizações por item | RN-007, RN-009, RN-011, RN-016, RN-019, RN-020, RN-023 | authorizeItems.ts, reptecRepository.ts, cigamRepository.ts | CT-010, CT-032, CT-053, CT-061, CT-067 | Implementado; testes automatizados |
| RF-010 Substituir autorização vigente (409) | RN-012, RN-023 | conflict.ts, authorizeItems.ts, OrderDetailScreen.tsx | CT-006, CT-013, CT-032, CT-061 | Implementado; testes automatizados |
| RF-011 Exibir autorizações vigentes | RN-007, RN-012 | getOrderItems.ts, ItemCard.tsx, AuthorizationSummary.tsx | CT-042, CT-055 | Implementado; testes automatizados; há casos não executados |
| RF-012 Relatório de comissões | RN-006, RN-014, RN-017, RN-023, RN-025, RN-027, RN-028 | commissionReport.ts, reptecRepository.ts, ReportScreen.tsx | CT-015, CT-030, CT-045, CT-052, CT-060 | Implementado; testes automatizados |
| RF-013 Exportar relatório em XLSX | RN-017, RN-028 | routes.ts, xlsx.ts, report.ts | CT-015, CT-025, CT-030, CT-050, CT-051, CT-060 | Implementado; testes automatizados; há casos não executados |
| RF-014 Listar, buscar e ordenar usuários | RN-018 | adminUsers.ts, UsersScreen.tsx | CT-016, CT-020, CT-034, CT-035, CT-039 | Implementado; testes automatizados |
| RF-015 Cadastrar usuário a partir do Cigam | RN-018, RN-024, RN-027 | adminUsers.ts, cigamUserDirectory.ts, UserFormModal.tsx, CigamUserPicker.tsx | CT-017, CT-020, CT-022, CT-034, CT-035, CT-040, CT-041 | Implementado; testes automatizados |
| RF-016 Alterar acesso de usuário | RN-018, RN-022 | adminUsers.ts, 003_acesso_gestao_usuarios.sql, UserEditModal.tsx | CT-018, CT-020, CT-034, CT-035, CT-040, CT-048 | Implementado; testes automatizados |
| RF-017 Health check da API | — | routes.ts, db.ts | CT-033, CT-056 | Implementado; testes automatizados; há casos não executados |
| RF-018 Histórico e acompanhamento no Cigam | RN-011, RN-012, RN-016, RN-023 | authorizeItems.ts, reptecRepository.ts, erpFollowupWorker.ts, followupQueueRepository.ts, cigamFollowupWriter.ts, followup.ts | CT-061, CT-062 | Implementado, desligado por padrão; testes automatizados com dublês; gravação real na `GEACOMP` não testada |
| RF-019 Link público da comissão | RN-012, RN-016, RN-023 | publicCommissionView.ts, linkToken.ts, routes.ts, PublicCommissionScreen.tsx | CT-063, CT-064, CT-065, CT-066 | Implementado, desligado por padrão; testes automatizados |

## 2. Regra de negócio → testes

| Regra | Descrição | Casos de teste | Cobertura |
|---|---|---|---|
| RN-001 | Período padrão e limites da pesquisa | CT-029, CT-057 | Automatizada |
| RN-002 | Busca por número ignora o período | CT-029, CT-057 | Automatizada |
| RN-003 | Itens elegíveis por controle (linha principal `Sequencia_dia = 0`) | CT-002, CT-012, CT-067 | Automatizada (linha principal: Parcial, só o filtro da consulta) |
| RN-004 | Pedido só com item elegível | CT-057 | Manual / não executada |
| RN-005 | Cliente 101 excluído | CT-002, CT-012 | Automatizada |
| RN-006 | Prefixo `CT` excluído | CT-002, CT-012, CT-015 | Automatizada |
| RN-007 | Chave do item | CT-004, CT-014 | Automatizada |
| RN-008 | Percentual é a comissão final | CT-058 | Manual / não executada |
| RN-009 | Faixa do percentual | CT-001, CT-014, CT-044 | Automatizada |
| RN-010 | Reautenticação obrigatória; senha nunca armazenada | CT-010, CT-021, CT-032 | Automatizada |
| RN-011 | Registro por item; coletiva em transação | CT-010, CT-061 | Automatizada |
| RN-012 | Substituição só com confirmação | CT-006, CT-013, CT-061, CT-066 | Automatizada |
| RN-013 | Acesso pelo cadastro central, falha fechada | CT-003, CT-008, CT-009, CT-026, CT-028, CT-037 | Automatizada |
| RN-014 | Perfis e permissões | CT-003, CT-008, CT-011, CT-030, CT-032, CT-034, CT-046 | Automatizada |
| RN-015 | Acesso relido na confirmação | CT-009, CT-011, CT-028, CT-035 | Automatizada |
| RN-016 | Escrita no Cigam só no acompanhamento | CT-012, CT-022, CT-059, CT-061, CT-062, CT-063, CT-064 | Automatizada (a gravação real na `GEACOMP` não foi testada) |
| RN-017 | Regras do relatório | CT-015, CT-030, CT-045 | Automatizada |
| RN-018 | Gestão de usuários | CT-016, CT-017, CT-018, CT-020, CT-035, CT-040 | Automatizada |
| RN-019 | Elegibilidade revalidada na confirmação | CT-067 | Parcial (só o filtro da consulta) |
| RN-020 | Composição da solicitação de autorização | — | Sem caso de teste |
| RN-021 | Login somente com usuário Cigam | — | Sem caso de teste |
| RN-022 | Revalidação do acesso durante a sessão | — | Sem caso de teste |
| RN-023 | Retrato dos dados na autorização | CT-061, CT-063, CT-066 | Automatizada (retrato no histórico e no link; o retrato em `sacp.authorizations` segue sem caso próprio) |
| RN-024 | Cadastro exige usuário existente no Cigam | — | Sem caso de teste |
| RN-025 | Limites de filtros e datas | — | Sem caso de teste |
| RN-026 | Leitura sem bloqueio para exibição | — | Sem caso de teste |
| RN-027 | Limites de tentativas | — | Sem caso de teste |
| RN-028 | Restrições do Autorizador | CT-060 | Automatizada |

## 3. Requisitos não funcionais

Os casos de teste de segurança, confiabilidade e compatibilidade citam os RNF por categoria, não por ID: "RNF (segurança)" em CT-005, CT-019, CT-027, CT-033, CT-036 e CT-038; "RNF (confiabilidade)" em CT-023; "RNF (compatibilidade)" em CT-049. A correspondência com os IDs de [requisitos-nao-funcionais.md](requisitos-nao-funcionais.md) é:

| Categoria nos casos | RNF correspondentes |
|---|---|
| Segurança | RNF-001 a RNF-006, RNF-020 |
| Mobile First, usabilidade e acessibilidade | RNF-007, RNF-008 |
| Confiabilidade | RNF-011, RNF-021 |
| Compatibilidade | RNF-014 |

## 4. Lacunas de rastreabilidade

- **RF-007 (aplicação coletiva):** está no frontend e não tem teste automatizado. O caso CT-054 está como não executado.
- **Telas:** não há testes automatizados de componentes React. A validação das telas foi manual (CT-048).
- **Consultas SQL de negócio** (CIGAM e relatório no REPTEC): não são executadas pelos testes automatizados, que usam fakes. Foram validadas manualmente contra bancos reais em desenvolvimento (CT-052 e CT-053). O caso CT-057 segue não executado.
- **RF-018 (acompanhamento no Cigam):** os testes usam dublês do Cigam e da fila. A gravação real em `dbo.GEACOMP` (homologação) e o efeito da trigger de CRM não foram testados.
- **CT-067 (itens com linha repetida na `FAITEMPE`):** o teste automatizado confere só o filtro `Sequencia_dia = 0` no SQL; a exibição única e a confirmação contra o Cigam real não têm teste automatizado.
- **RN-008 (percentual como comissão final):** é uma regra de interpretação. Seu caso de teste (CT-058) é de homologação com o negócio.
