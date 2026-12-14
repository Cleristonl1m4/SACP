# Cronograma, marcos e controle de mudanças

| Informação | Valor |
|---|---|
| Documento | Cronograma, marcos e controle de mudanças |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.0 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-11 |
| Responsável | Pendente de validação |
| Classificação | Interno |

## 1. Marcos com evidência

| Marco | Data | Evidência | Estado |
|---|---|---|---|
| ERS v1.0 "Proposta para homologação" | 2026-12-04 | [ers-v1.md](../02-requisitos/ers-v1.md) | Confirmado |
| Snapshot inicial do MVP (prototipação) | 2026-12-08 | Anterior ao histórico publicado no Git | Confirmado |
| Evoluções posteriores (relatório, gestão de usuários, redesenho, modo rede local) | 2026-12-09 a 2026-12-14 | Histórico do Git (`git log`) | Confirmado |
| Documentação 1.0 | 2026-12-11 | Este conjunto de documentos | Confirmado |
| Homologação, implantação em produção e aceite | — | — | Pendente de validação |

Não há cronograma aprovado no repositório. O diagrama abaixo mostra só os marcos com data conhecida. Ele não é um plano.

```mermaid
gantt
    title Marcos registrados do SACP
    dateFormat YYYY-MM-DD
    section Registrado
    ERS v1.0                         :milestone, m1, 2026-12-04, 0d
    Snapshot do MVP no Git           :milestone, m2, 2026-12-08, 0d
    Documentacao 1.0                 :milestone, m3, 2026-12-11, 0d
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
| MUD-02 | Controles elegíveis | Seção 18: controles 20, 17, 15, 16 e 25 | Também 30 e 50 | `server/domain/eligibility.ts` |
| MUD-03 | Exclusões de pedidos | Não previstas | Cliente 101 e prefixo `CT` excluídos | `server/domain/eligibility.ts` |
| MUD-04 | Relatório antecipado | Etapa 2 "Futura"; seção 14 deixa fora "relatórios gerenciais" | Relatório de comissões com exportação XLSX | `server/application/commissionReport.ts` |
| MUD-05 | Perfis e cadastro central | "Controle de acesso", sem detalhe | Perfis Consulta, Autorizador e Administrador sobre o cadastro `dbo.ACESSO_*` | `sql/migrations/002*`, `003*` |
| MUD-06 | Gestão de usuários na aplicação | Não prevista | Tela Usuários, só para Administrador | `server/application/adminUsers.ts` |
| MUD-07 | Reautenticação na confirmação | Pendência "Segurança" (seção 13) | Senha Cigam exigida para gravar | `server/application/authorizeItems.ts` |
| MUD-08 | Limites do percentual | Pendência crítica "Limites" | 0 a 100, até 2 casas decimais | `server/domain/validation.ts` |
| MUD-09 | Aplicação coletiva | Pendência "Aplicação coletiva" | Aplica aos selecionados; sem seleção, a todos | `src/screens/OrderDetailScreen.tsx` |
| MUD-10 | Acesso pela rede local | Não previsto | `npm run dev:lan` (desenvolvimento, HTTP) | `scripts/dev.mjs` |

O comportamento detalhado de cada item está nas regras de negócio ([regras-negocio.md](../02-requisitos/regras-negocio.md)).
