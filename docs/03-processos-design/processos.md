# Processos e fluxos

| Informação | Valor |
|---|---|
| Documento | Processos e fluxos (AS-IS e TO-BE) |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.1 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-15 |
| Responsável | Pendente de validação |
| Classificação | Interno |

## Sumário

- [1. Objetivo e convenções](#1-objetivo-e-convenções)
- [2. Processo atual (AS-IS)](#2-processo-atual-as-is)
- [3. Processo implementado (TO-BE)](#3-processo-implementado-to-be)
- [4. Autenticação](#4-autenticação)
- [5. Pesquisa de pedidos](#5-pesquisa-de-pedidos)
- [6. Autorização com reautenticação e conflito 409](#6-autorização-com-reautenticação-e-conflito-409)
- [7. Relatório e exportação](#7-relatório-e-exportação)
- [8. Gestão de usuários](#8-gestão-de-usuários)
- [9. Acompanhamento no Cigam e link público](#9-acompanhamento-no-cigam-e-link-público)
- [10. Tratamento de erros](#10-tratamento-de-erros)
- [11. Pendências](#11-pendências)

## 1. Objetivo e convenções

Descreve o processo de negócio antes do SACP (AS-IS, *as is*: como é) e o processo implementado (TO-BE, *to be*: como passa a ser), com os fluxos técnicos principais em Mermaid. Só o que existe no código é desenhado como implementado; o restante é marcado.

- Requisitos funcionais (RF): [../02-requisitos/requisitos-funcionais.md](../02-requisitos/requisitos-funcionais.md). Regras de negócio (RN): [../02-requisitos/regras-negocio.md](../02-requisitos/regras-negocio.md). Telas: [interfaces.md](interfaces.md). Arquitetura: [../04-arquitetura/arquitetura.md](../04-arquitetura/arquitetura.md).
- Papéis de negócio citados: Gestor comercial (autoriza), Equipe de apuração (consulta e lança no ERP), Vendedor/representante (negocia), TI, DBA.
- Notação: fluxogramas inspirados em BPMN (Business Process Model and Notation), com raias representadas por subgráficos.

## 2. Processo atual (AS-IS)

**Fonte:** ERS v1.0 ([../02-requisitos/ers-v1.md](../02-requisitos/ers-v1.md)), §1, §3, §5 e §16. Não há outra documentação do processo anterior no repositório; detalhes operacionais (formulário, arquivamento, prazos) são **Pendentes de validação**.

Resumo do que a ERS registra:

- a autorização de comissão diferenciada é feita **em papel** (ERS §1);
- há **perda de registros físicos** e dificuldade de **comprovar negociações** (ERS §16);
- a alteração efetiva da comissão no ERP Cigam é **manual**, feita pela equipe de apuração (ERS §3 e RN012);
- vendedores solicitam as negociações de comissão (ERS §3).

```mermaid
flowchart LR
  subgraph V["Vendedor ou representante"]
    V1["Negocia comissão diferenciada"]
  end
  subgraph G["Gestor comercial"]
    G1["Autoriza em papel"]
  end
  subgraph A["Equipe de apuração"]
    A1["Recebe a autorização"]
    A2["Altera a comissão manualmente no Cigam"]
  end
  V1 --> G1 --> A1 --> A2
  G1 -.->|"risco: papel perdido, sem rastreio"| X["Negociação sem comprovação"]
```

Problemas apontados (ERS §16): perda de registros, dificuldade de comprovação, ausência de identificação confiável do responsável e da data.

## 3. Processo implementado (TO-BE)

O SACP substitui o papel por um registro eletrônico por item, com responsável e data. A alteração da comissão no ERP continua manual (RN-016; ERS RN012). Com `ERP_FOLLOWUP_ENABLED=true` (desligada por padrão), o SACP também registra cada confirmação como acompanhamento do item no Cigam (`GEACOMP`), com um link para a linha autorizada (seção 9); esse registro não altera a comissão no ERP.

```mermaid
flowchart TD
  subgraph G["Gestor comercial — perfil Autorizador"]
    G1["Entra com usuário Cigam"] --> G2["Pesquisa o pedido"]
    G2 --> G3["Detalha itens elegíveis"]
    G3 --> G4["Informa percentual por item ou coletivo"]
    G4 --> G5["Confirma com a senha Cigam"]
  end
  subgraph S["SACP"]
    S1["Reautentica, confere acesso e elegibilidade"]
    S2[("REPTEC: sacp.authorizations")]
  end
  subgraph A["Equipe de apuração — perfil Consulta"]
    A1["Gera relatório de comissões"] --> A2["Exporta XLSX"]
    A2 --> A3["Altera a comissão manualmente no Cigam"]
  end
  G5 --> S1 -->|"um registro por item"| S2
  S2 --> A1
```

| Etapa | AS-IS | TO-BE | RF |
|---|---|---|---|
| Identificação | Assinatura em papel (Pendente de validação) | Login Cigam e reautenticação na confirmação | RF-001, RF-008 |
| Registro | Papel | `sacp.authorizations`, um registro por item | RF-009 |
| Repetição | Não registrado | Aviso `409` e substituição com confirmação | RF-010 |
| Consulta pela apuração | Recebimento do papel | Relatório e XLSX | RF-012, RF-013 |
| Lançamento no ERP | Manual | Manual (fora do SACP) | — |
| Registro no Cigam | Não registrado | Com a chave ligada, acompanhamento do item na `GEACOMP` com link público para a linha (seção 9). Desligado por padrão | — |
| Faturamento e liquidação | Não registrado | **Planejado** (etapa 3 da ERS) | — |

## 4. Autenticação

RF-001, RF-002, RF-003. RN-013, RN-021, RN-022, RN-027.

```mermaid
sequenceDiagram
  autonumber
  actor U as Usuário
  participant W as Frontend
  participant API as API SACP
  participant C as API login Cigam
  participant R as REPTEC (ACESSO_vw_SACP)
  U->>W: Usuário e senha
  W->>W: Recusa valor com @
  W->>API: POST /api/auth/login
  API->>API: Confere Origin e limites de tentativas
  API->>C: NomeUsuario e Senha (timeout padrão 10 s)
  alt Credenciais inválidas
    C-->>API: success falso
    API-->>W: 401 INVALID_CREDENTIALS
  else Cigam fora do ar ou resposta inválida
    API-->>W: 502 UPSTREAM_ERROR ou 503
  else Credenciais válidas
    C-->>API: Codigo, NomeUsuario, LoginUsuario
    API->>R: Lê acesso pelo LoginUsuario em maiúsculas
    alt Sem cadastro, inativo ou perfil desconhecido
      API-->>W: 403 ACCESS_DENIED
    else Cadastro ilegível
      API-->>W: 503 cadastro indisponível
    else Acesso liberado
      API->>API: Emite cookie sacp_session assinado
      API-->>W: 200 com id, nome e perfil
      W-->>U: Seção inicial do perfil
    end
  end
```

Revalidação a cada requisição autenticada (RN-022):

```mermaid
flowchart TD
  Q["Requisição com cookie"] --> S{"Cookie válido, assinado e não expirado?"}
  S -- Não --> E1["401 SESSION_REQUIRED"]
  S -- Sim --> C{"Acesso no cache com menos de 60 s?"}
  C -- Não --> L["Relê ACESSO_vw_SACP"]
  C -- Sim --> V
  L --> V{"Acesso liberado?"}
  V -- Não --> E2["Revoga sessão e 401 ACCESS_REVOKED"]
  V -- Sim --> T{"Sessão emitida antes de AcessoAlteradoEm menos 30 s?"}
  T -- Sim --> E3["Revoga sessão e 401 ACCESS_CHANGED"]
  T -- Não --> OK["Segue com o perfil atual"]
```

Logout: `POST /api/auth/logout` revoga a sessão em memória e limpa o cookie (`204`); a interface volta ao login mesmo se a chamada falhar.

## 5. Pesquisa de pedidos

RF-004, RF-005. RN-001 a RN-006, RN-025, RN-026, RN-028.

```mermaid
flowchart TD
  A["Abrir Pesquisa de Pedidos"] --> B["Consulta inicial sem filtros"]
  B --> W["Semana corrente: segunda-feira até hoje, até 1.000 pedidos"]
  W --> L["Lista paginada, 10 por página"]
  L --> F["Usuário ajusta filtros e aciona Buscar"]
  F --> N{"Número informado?"}
  N -- Sim --> N1["Ignora período: qualquer data até hoje, até 100 pedidos"]
  N -- Não --> P{"Período válido? De e Até, no máximo 366 dias"}
  P -- Não --> PE["Mensagem de período na tela"]
  P -- Sim --> P1["Período escolhido, até 1.000 pedidos"]
  N1 --> Q["Cigam: pedidos com item elegível, sem cliente 101 e sem prefixo CT"]
  P1 --> Q
  Q --> R{"Algum pedido?"}
  R -- Não --> R0["Nenhum pedido encontrado"]
  R -- Sim --> L
  L --> D["Detalhar pedido"]
  D --> I["Itens elegíveis e autorizações vigentes"]
  I --> I0{"Algum item?"}
  I0 -- Não --> IE["Sem itens elegíveis"]
  I0 -- Sim --> AUT["Autorização, seção 6"]
```

## 6. Autorização com reautenticação e conflito 409

RF-006 a RF-010. RN-009 a RN-012, RN-015, RN-019, RN-020, RN-023.

```mermaid
sequenceDiagram
  autonumber
  actor G as Gestor comercial
  participant W as Frontend
  participant API as API SACP
  participant C as API login Cigam
  participant A as REPTEC cadastro de acesso
  participant DB as CIGAM (leitura)
  participant R as REPTEC sacp.authorizations
  G->>W: Seleciona itens e informa percentuais
  W->>W: Valida 0 a 100 com até 2 casas
  G->>W: Autorizar comissões e senha Cigam
  W->>API: POST /api/authorizations com confirmReplacement falso
  API->>API: Origin, sessão, perfil, limites e validação das entradas
  API->>C: Reautentica com o login da sessão
  alt Senha inválida
    API-->>W: 401 INVALID_CONFIRMATION_PASSWORD
  else Outro usuário retornado
    API-->>W: 401 IDENTITY_MISMATCH
  end
  API->>A: Relê o acesso sem cache
  alt Sem permissão
    API-->>W: 403
  end
  API->>DB: Relê itens elegíveis com leitura confirmada
  alt Item inexistente ou inelegível
    API-->>W: 400 itens não elegíveis
  end
  API->>R: BEGIN TRANSACTION SERIALIZABLE
  API->>R: Lê autorizações existentes com UPDLOCK e HOLDLOCK
  alt Há item já autorizado e confirmReplacement verdadeiro
    Note over W,API: A tela mostrou o aviso antes de pedir a senha, uma única vez
    API->>R: UPDATE dos existentes e INSERT dos novos
  else Item autorizado por outro usuário depois da carga da tela
    API->>R: ROLLBACK
    API-->>W: 409 REPLACEMENT_REQUIRED com percentuais atual e novo
    W-->>G: Aviso de substituição e nova senha
  else Nenhum existente
    API->>R: INSERT de cada item
  end
  opt ERP_FOLLOWUP_ENABLED verdadeiro
    API->>R: Evento em authorization_events e linha em erp_followups, por item
  end
  API->>R: COMMIT
  API-->>W: 201 created e replaced
  W-->>G: Mensagem de sucesso e recarga dos itens
```

Pontos de controle:

- a senha é limpa do campo a cada envio e nunca é armazenada (RN-010);
- um erro em qualquer item desfaz a transação inteira (RN-011);
- no `409` nada é gravado, nem os itens novos do lote;
- o reenvio após o `409` inclui todos os itens pendentes da solicitação original;
- com a chave ligada, o evento e a fila do acompanhamento fazem parte da mesma transação: se a gravação falhar, nada fica na fila; o envio ao Cigam ocorre depois (seção 9).

## 7. Relatório e exportação

RF-012, RF-013. RN-017, RN-023, RN-027.

```mermaid
flowchart TD
  A["Abrir Relatório"] --> B["Período padrão: dia 1 do mês até hoje, hora de Brasília"]
  B --> G["GET /api/reports/commissions"]
  F["Usuário ajusta datas, representante e cliente"] --> V{"Período válido?"}
  V -- Não --> VE["Mensagem na tela"]
  V -- Sim --> G
  G --> Q{"Limite de 60 consultas em 15 min por usuário?"}
  Q -- Excedido --> Q1["429 RATE_LIMITED"]
  Q -- Ok --> S["REPTEC: autorizações com percentual maior que 0, sem prefixo CT, lançadas no período"]
  S --> L{"Mais de 5.000 linhas?"}
  L -- Sim --> L1["Mostra 5.000 e aviso, exportação bloqueada"]
  L -- Não --> R["Mostra itens, 10 por página"]
  R --> X["Exportar XLSX"]
  X --> X1["GET /api/reports/commissions.xlsx com os filtros aplicados"]
  X1 --> X2{"Ainda dentro do limite?"}
  X2 -- Não --> X3["400 relatório passou de 5.000 itens"]
  X2 -- Sim --> X4["Download comissoes_inicio_a_fim.xlsx"]
```

O relatório lê apenas o REPTEC (retrato gravado na autorização, RN-023); não consulta o Cigam.

## 8. Gestão de usuários

RF-014 a RF-016. RN-018, RN-022, RN-024.

```mermaid
flowchart TD
  U["Administrador abre Usuários"] --> L["Lista usuários e perfis concedíveis"]
  L --> N{"Ação"}
  N -- "Novo usuário" --> B["Busca no Cigam GEUSUARI, 2 a 60 caracteres"]
  B --> E["Escolhe usuário não cadastrado e com login válido"]
  E --> F["Nome completo, perfil concedível e observação"]
  F --> P["POST /api/admin/users"]
  P --> C{"Login existe no Cigam?"}
  C -- Não --> C1["400 CIGAM_USER_NOT_FOUND"]
  C -- "Cigam fora do ar" --> C2["503 Cigam indisponível"]
  C -- Sim --> SP["Procedure ACESSO_sp_CadastrarUsuario"]
  SP --> H{"Homônimo?"}
  H -- Sim --> H1["409 com candidatos: mesma pessoa ou outra pessoa"]
  H1 --> P
  H -- Não --> OK1["201 e histórico gravado"]
  N -- Editar --> D["Perfil, situação e motivo"]
  D --> K{"Desativa ou reduz perfil?"}
  K -- Sim --> K1["Confirmação na tela"]
  K -- Não --> PA
  K1 --> PA["PATCH /api/admin/users/login"]
  PA --> SA["Procedure ACESSO_sp_AlterarUsuario"]
  SA --> R{"Regras de nível, próprio acesso, último administrador"}
  R -- Violada --> R1["403 ou 409 com mensagem"]
  R -- Ok --> OK2["200, histórico gravado e cache do alvo descartado"]
  OK1 --> L
  OK2 --> L
```

O ator das procedures é sempre o login da sessão. A sessão do usuário alterado é descartada na próxima requisição dele (seção 4).

## 9. Acompanhamento no Cigam e link público

RN-012, RN-016. Só com `ERP_FOLLOWUP_ENABLED=true` (padrão `false`). A gravação real na `GEACOMP` ainda não foi conferida (Pendente de validação). Desenho completo: [acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md). Página: [interfaces.md](interfaces.md), seção 10.

### 9.1 Da confirmação ao acompanhamento no Cigam

```mermaid
flowchart TD
  C["Confirmação da comissão, seção 6"] --> T["Mesma transação no REPTEC"]
  subgraph TX["Transação da autorização"]
    T --> E["Evento imutável em sacp.authorization_events: retrato da linha, percentual, percentual anterior e hash do token"]
    E --> Q["Linha pendente em sacp.erp_followups, com o link"]
  end
  Q --> OK["201 para o usuário: comissão salva mesmo com o Cigam fora do ar"]
  Q --> W["Worker na API, a cada 60 s por padrão: reserva até 5 itens por 5 min"]
  W --> V{"Dados cabem no Cigam?"}
  V -- Não --> F1["failed na hora, link apagado da fila, log erp_followup.invalid"]
  V -- Sim --> X{"Já existe acompanhamento do item com o mesmo link?"}
  X -- Sim --> S["sent, link apagado da fila, log erp_followup.sent"]
  X -- Não --> I["INSERT em dbo.GEACOMP, Tipo_acompanham I, com assunto, histórico e link"]
  I -- Sucesso --> S
  I -- Erro --> N{"Chegou a 20 tentativas?"}
  N -- Não --> R["Nova tentativa em 1 min, 5 min, 15 min, 1 h e depois 6 h; log erp_followup.retry"]
  R --> W
  N -- Sim --> F2["failed, link mantido para reenvio manual, log erp_followup.gave_up"]
```

- Numa substituição, o novo acompanhamento traz "Comissão alterada de X% para Y%", e o link anterior continua válido, mostrando a linha como foi confirmada naquela vez.
- Reenvio de um item `failed`, depois de corrigir a causa: SQL no SSMS em [acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md), seção 5.
- Eventos de log e consultas de acompanhamento da fila: [monitoramento.md](../07-infraestrutura-implantacao/monitoramento.md).

### 9.2 Consulta do link público

```mermaid
sequenceDiagram
  autonumber
  actor L as Leitor no Cigam
  participant P as Página /comissao/
  participant API as API SACP
  participant R as REPTEC authorization_events
  L->>P: Abre o link do acompanhamento, token no fragmento
  P->>API: POST /api/public/commission-view com o token no corpo
  alt Chave desligada
    API-->>P: 404 sem consultar o banco
  else Limite por IP excedido
    API-->>P: 429 RATE_LIMITED
  else Token malformado
    API-->>P: 404 Link inválido ou indisponível
  else Token bem formado
    API->>R: Busca pelo SHA-256 do token
    alt Inexistente ou revogado
      API-->>P: 404 Link inválido ou indisponível
    else Encontrado
      R-->>API: Retrato da linha e data da substituição, se houver
      API-->>P: 200 com a linha, sem o código de quem confirmou
      P-->>L: Card da comissão; aviso Comissão substituída, quando for o caso
    end
  end
```

Não há login: quem chega ao link já passou pelo controle de acesso do Cigam (decisão de 2026-12-14). Ameaças e mitigações: [seguranca.md](../05-seguranca/seguranca.md), seção 18.

## 10. Tratamento de erros

```mermaid
stateDiagram-v2
  [*] --> Conectado
  Conectado --> Login: 401 SESSION_REQUIRED sem motivo
  Conectado --> Login: 401 ACCESS_REVOKED ou ACCESS_CHANGED
  Conectado --> Conectado: 400, 403, 409 ou 429 exibidos na tela
  Conectado --> Conectado: 502 ou 503 com Tentar novamente
  Login --> Conectado: login bem-sucedido
  Login --> Login: 503 ao restaurar sessão exibido como aviso
```

| Situação | Detecção | Comportamento | Mensagem ao usuário |
|---|---|---|---|
| Sessão expirada ou ausente | `401 SESSION_REQUIRED` | Volta ao login (`setUnauthorizedHandler`) | "Sua sessão expirou. Entre novamente." |
| Acesso revogado | `401 SESSION_REQUIRED`, `reason: ACCESS_REVOKED` | Sessão revogada, cookie limpo, volta ao login | "Seu usuário não tem acesso ao SACP. Procure o administrador do sistema." |
| Acesso alterado | `401 SESSION_REQUIRED`, `reason: ACCESS_CHANGED` | Idem | "Seu acesso ao SACP foi alterado. Entre novamente." |
| Senha de confirmação errada | `401 INVALID_CONFIRMATION_PASSWORD` | Permanece no modal (não é tratado como sessão expirada) | "Senha Cigam inválida. A comissão não foi liberada." |
| Cadastro de acesso indisponível | `503` | Login recusado (falha fechada); ao abrir a aplicação, aviso na tela de login | "Cadastro de acesso indisponível. Tente novamente em instantes." |
| Cigam indisponível no login ou confirmação | `502` / `503` | Nada é gravado | "Não foi possível conectar à API de autenticação Cigam." |
| Cigam indisponível no cadastro de usuário | `503` | Nada é gravado | "Cigam indisponível. Tente novamente em instantes." |
| Relatório indisponível | `503` | Botão "Tentar novamente" | "Relatório indisponível no momento. Tente novamente em instantes." |
| Limite de tentativas | `429` + `Retry-After` | Bloqueio temporário | "Muitas tentativas. Tente novamente em alguns minutos." |
| Deadlock em leitura | Erro SQL 1205 ou 601 | Até 2 repetições automáticas; depois, erro | Mensagem da falha (Inferido: 500 "Erro interno do servidor." quando não convertida) |
| Falha ao recarregar após gravar | Erro na recarga silenciosa | Mantém sucesso e oferece "Recarregar" | "Autorização gravada, mas não foi possível atualizar a lista. Tente recarregar." |

Evidências: `src/lib/api.ts` (`failure`); `src/context/AuthContext.tsx`; `server/http/middlewares.ts`; `server/http/errorHandler.ts`; `server/infra/retry.ts`.

## 11. Pendências

| Tema | Pendência |
|---|---|
| AS-IS | Detalhar o processo em papel (formulário, aprovação, arquivo, prazos) com o Gestor comercial e a Equipe de apuração |
| Lançamento no ERP | Confirmar como a apuração passa a usar o relatório/XLSX para lançar no Cigam |
| Etapa 3 | Fluxo com notas fiscais e liquidações: **Planejado**, não desenhado |
| Indicadores | Não há indicadores de processo (tempo de autorização, volume) definidos |
| Acompanhamento no Cigam | Validar a gravação na `GEACOMP` em homologação e, com o suporte do ERP, `Campo26`/`Campo39` e a trigger de CRM; publicar o domínio público de `/comissao/`; definir com o negócio o acompanhamento de confirmações com 0% e de reconfirmações com o mesmo percentual ([acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md), seção 9) |
