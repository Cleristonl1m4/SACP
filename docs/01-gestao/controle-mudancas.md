# Cronograma, marcos e controle de mudanças

| Informação | Valor |
|---|---|
| Documento | Cronograma, marcos e controle de mudanças |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.1 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-15 |
| Responsável | Pendente de validação |
| Classificação | Interno |

## 1. Marcos com evidência

| Marco | Data | Evidência | Estado |
|---|---|---|---|
| ERS v1.0 "Proposta para homologação" | 2026-12-04 | [ers-v1.md](../02-requisitos/ers-v1.md) | Confirmado |
| Snapshot inicial do MVP (prototipação) | 2026-12-08 | Anterior ao histórico publicado no Git | Confirmado |
| Evoluções posteriores (relatório, gestão de usuários, redesenho, modo rede local) | 2026-12-09 a 2026-12-14 | Histórico do Git (`git log`) | Confirmado |
| Documentação 1.0 | 2026-12-11 | Este conjunto de documentos | Confirmado |
| Acompanhamento no Cigam e link público (desligados por padrão) | 2026-12-14 (decisões do negócio) a 2026-12-15 | [acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md); [CHANGELOG](../../CHANGELOG.md) | Confirmado no código; gravação real no Cigam não testada |
| Migração 004 aplicada e conferida no REPTEC | Pendente de validação | Informado pelo responsável técnico em 2026-12-15 | Confirmado (data Pendente de validação) |
| Implantação em produção | Pendente de validação | Informado pelo responsável técnico em 2026-12-15; versão e ambiente Pendentes de validação | Confirmado (data Pendente de validação) |
| Atualização da documentação (1.1) | 2026-12-15 | Este conjunto de documentos | Confirmado |
| Validação com a gestão de projetos | — | Próxima etapa | Planejado |
| Homologação formal e aceite | — | Sem registro | Pendente de validação |

Não há cronograma aprovado no repositório. O diagrama abaixo mostra só os marcos com data conhecida. Ele não é um plano.

```mermaid
gantt
    title Marcos registrados do SACP
    dateFormat YYYY-MM-DD
    section Registrado
    ERS v1.0                         :milestone, m1, 2026-12-04, 0d
    Snapshot do MVP no Git           :milestone, m2, 2026-12-08, 0d
    Documentacao 1.0                 :milestone, m3, 2026-12-11, 0d
    Documentacao 1.1                 :milestone, m4, 2026-12-15, 0d
```

## 2. Processo de controle de mudanças (proposto)

Estado: Pendente de validação. Não há processo formal registrado.

1. Registrar a solicitação: o que muda, quem pediu e por quê.
2. A TI avalia o impacto em requisitos, regras, banco e segurança.
3. O patrocinador ou o gestor comercial aprova (ver [stakeholders-raci.md](stakeholders-raci.md)).
4. Implementar com testes; atualizar a documentação e o [CHANGELOG](../../CHANGELOG.md).
5. Homologar e registrar abaixo.

## 3. Mudanças em relação à ERS v1.0

Estas mudanças aparecem no código atual em relação à ERS v1.0. Todas foram pedidas pelo responsável pelo desenvolvimento durante a implementação. A **aprovação formal de cada uma está Pendente de validação.**

| ID | Mudança | ERS v1.0 | Implementação atual | Evidência |
|---|---|---|---|---|
| MUD-01 | Pesquisa ampliada | RN001: pesquisa exclusivamente pelo número; seção 14 deixa fora a "pesquisa por vendedor" | Lista da semana corrente, período escolhido e filtros por número, representante e cliente | `server/infra/cigamRepository.ts`, `src/screens/OrderSearchScreen.tsx` |
| MUD-02 | Controles elegíveis | Seção 18: controles 20, 17, 15, 16 e 25 | Também 30, 50, 21, 55, 56, 35 e 40 (os cinco últimos incluídos em 2026-12-14) | `server/domain/eligibility.ts` |
| MUD-03 | Exclusões de pedidos | Não previstas | Cliente 101 e prefixo `CT` excluídos | `server/domain/eligibility.ts` |
| MUD-04 | Relatório antecipado | Etapa 2 "Futura"; seção 14 deixa fora "relatórios gerenciais" | Relatório de comissões com exportação XLSX | `server/application/commissionReport.ts` |
| MUD-05 | Perfis e cadastro central | "Controle de acesso", sem detalhe | Perfis Consulta, Autorizador e Administrador sobre o cadastro `dbo.ACESSO_*` | `sql/migrations/002*`, `003*` |
| MUD-06 | Gestão de usuários na aplicação | Não prevista | Tela Usuários, só para Administrador | `server/application/adminUsers.ts` |
| MUD-07 | Reautenticação na confirmação | Pendência "Segurança" (seção 13) | Senha Cigam exigida para gravar | `server/application/authorizeItems.ts` |
| MUD-08 | Limites do percentual | Pendência crítica "Limites" | 0 a 100, até 2 casas decimais | `server/domain/validation.ts` |
| MUD-09 | Aplicação coletiva | Pendência "Aplicação coletiva" | Aplica aos selecionados; sem seleção, a todos | `src/screens/OrderDetailScreen.tsx` |
| MUD-10 | Acesso pela rede local | Não previsto | `npm run dev:lan` (desenvolvimento, HTTP) | `scripts/dev.mjs` |
| MUD-11 | Acompanhamento no Cigam e link público | RF033 e campo "Acompanhamento" (§10) previstos; RN007 e §18: nenhuma escrita no Cigam; §10 e §18: substituição sem histórico | Com `ERP_FOLLOWUP_ENABLED=true` (padrão `false`): histórico de cada confirmação no REPTEC, inclusão do acompanhamento do item em `dbo.GEACOMP` (única escrita no Cigam) e link público sem login para a linha autorizada. Supera em parte a ADR-004 e a ADR-007 (ver ADR-015) | `server/application/erpFollowupWorker.ts`, `server/infra/cigamFollowupWriter.ts`, `server/application/publicCommissionView.ts`, `sql/migrations/004_acompanhamento_cigam.sql` |

O comportamento detalhado de cada item está nas regras de negócio ([regras-negocio.md](../02-requisitos/regras-negocio.md)).

## 4. Registro de mudanças após a documentação 1.0

Mudanças feitas depois de 2026-12-11, pedidas pelo responsável técnico. A **aprovação formal de cada uma está Pendente de validação**; a validação com a gestão de projetos é a próxima etapa.

| ID | Data | Mudança | Motivo | Impacto | Evidência | Estado |
|---|---|---|---|---|---|---|
| MUD-11 | 2026-12-14 a 2026-12-15 | Acompanhamento no Cigam e link público (seção 3) | Decisões do negócio de 2026-12-14 ([acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md), seção 1) | Nova escrita no Cigam (`dbo.GEACOMP`), tabelas `sacp.authorization_events` e `sacp.erp_followups` (migração 004), rota pública sem login, novas variáveis de ambiente | RF-018, RF-019; RN-012, RN-016; [CHANGELOG](../../CHANGELOG.md) | Implementado, desligado por padrão; gravação real na `GEACOMP` não testada; ligar depende das pendências da seção 9 de [acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md) |
| MUD-12 | 2026-12-15 | Correção de itens duplicados: lista de pedidos, itens e confirmação leem só a linha `FAITEMPE.Sequencia_dia = 0` | O item aparecia repetido e a confirmação falhava com "Um ou mais itens não existem ou não estão elegíveis no CIGAM." | Correção de defeito, sem mudança de regra de negócio; premissa da linha principal deduzida dos dados | RN-003; RF-005; `server/infra/cigamRepository.ts` (`ELIGIBLE_ITEM_SQL`); `server/infra/cigamRepository.test.ts` | Implementado; premissa Pendente de validação com o suporte do ERP |
| MUD-13 | 2026-12-15 | Redesenho da página pública da comissão (card com cabeçalho azul, selo do percentual, cliente e representante, item, quantidade, total, percentual anterior e "Lançada por … em …") | Pedido do responsável técnico para aproximar a página de uma referência visual, mantendo os textos da aplicação | Só a página `/comissao/` | `src/screens/PublicCommissionScreen.tsx`; [interfaces.md](../03-processos-design/interfaces.md), seção 10 | Implementado; validado no navegador em 320, 360, 375, 412 px e desktop, com dados fictícios |
| MUD-14 | 2026-12-15 | Atualização da documentação (versões 1.1) | Registrar MUD-11 a MUD-13 e a situação do projeto (em produção) | Requisitos, arquitetura, segurança, testes, implantação e gestão | Este conjunto de documentos | Concluído |
| MUD-15 | 2026-12-15 | Substituição de comissão com uma única senha: aviso antes da senha e texto do aviso corrigido | Pedido do responsável técnico: evitar a segunda digitação da senha; o texto antigo negava o histórico mesmo com o acompanhamento ligado | RF-010, interfaces, processos, manual do usuário | `src/components/ConfirmAuthorizationModal.tsx`; `src/screens/OrderDetailScreen.tsx` | Concluído |
