# Especificação de Requisitos de Software (ERS)

## Sistema de Autorização de Comissões por Pedido (SACP)

**Versão:** 1.0 | **Data:** 04/12/2026 | **Status:** Proposta para homologação

**Fonte:** reunião transcrita e levantamento de requisitos realizado a partir dela. As recomendações técnicas e decisões provisórias estão identificadas neste documento.

## 1. Visão geral

Aplicação web responsiva, Mobile First, para consultar pedidos de venda no Cigam, visualizar capa e itens elegíveis, informar a comissão acordada/final individualmente ou coletivamente e gravar a autorização por item no banco REPTEC.

O objetivo é substituir autorizações em papel, evitar perda de informações e garantir rastreabilidade das negociações. O SACP não consulta uma comissão anterior nem grava dados no Cigam.

## 2. Escopo e etapas

| Etapa | Entrega | Prioridade |
|---|---|---|
| 1 | Autenticação, consulta, autorização e acompanhamento por item | MVP imediato |
| 2 | Relatório de pedidos e itens com autorizações diferenciadas | Futura |
| 3 | Relatório integrado com notas fiscais e liquidações | Futura |

MVP significa Produto Mínimo Viável. A primeira entrega deve ser simples e rápida, sem antecipar regras financeiras ainda indefinidas.

## 3. Stakeholders

| Stakeholder | Responsabilidade |
|---|---|
| Gestor comercial (autorizador) | Consultar pedidos e autorizar comissões |
| Equipe de apuração de comissões | Consultar relatórios e alterar comissões manualmente no ERP |
| Apoio de integração ERP | Apoiar integração e gravação de acompanhamentos |
| TI | Desenvolver, integrar e manter a aplicação |
| Vendedores | Solicitar negociações de comissão |

## 4. Requisitos funcionais

### 4.1 Autenticação e acesso

| ID | Requisito | Prioridade |
|---|---|---|
| RF001 | Autenticar com credenciais do ERP Cigam | Alta |
| RF002 | Restringir funcionalidades conforme permissões | Alta |
| RF003 | Permitir inicialmente apenas o gestor comercial como autorizador | Alta |
| RF004 | Identificar o responsável pelo registro | Alta |
| RF005 | Utilizar a autenticação como identificação da autorização; mecanismo a validar | Alta |

### 4.2 Consulta de pedidos

| ID | Requisito | Prioridade |
|---|---|---|
| RF006 | Pesquisar pelo número do pedido | Alta |
| RF007 | Consultar informações no ERP | Alta |
| RF008 | Exibir número do pedido | Alta |
| RF009 | Exibir cliente | Alta |
| RF010 | Exibir valor total do pedido | Alta |
| RF011 | Exibir itens vinculados | Alta |
| RF012 | Permitir acessar detalhamento do pedido selecionado | Alta |
| RF013 | Verificar relação entre total faturado e total do pedido | A validar |

Não será necessário pesquisar ou selecionar vendedor previamente.

### 4.3 Detalhamento dos itens

| ID | Requisito | Prioridade |
|---|---|---|
| RF014 | Listar itens do pedido | Alta |
| RF015 | Exibir número da linha | Alta |
| RF016 | Exibir descrição resumida | Alta |
| RF017 | Exibir quantidade | Alta |
| RF018 | Exibir valor total do item | Alta |
| RF019 | Excluir itens cancelados da apresentação | Alta |
| RF020 | Disponibilizar campo de percentual por item | Alta |
| RF021 | Permitir seleção individual | Alta |
| RF022 | Permitir selecionar todos os itens elegíveis | Alta |

### 4.4 Autorização

| ID | Requisito | Prioridade |
|---|---|---|
| RF023 | Informar percentual individual | Alta |
| RF024 | Informar percentual geral | Alta |
| RF025 | Replicar percentual geral nos itens elegíveis | Alta |
| RF026 | Permitir percentuais diferentes no mesmo pedido | Alta |
| RF027 | Registrar autorização dos itens selecionados | Alta |
| RF028 | Gravar a comissão acordada/final por item no REPTEC | Alta |
| RF029 | Gerar registros individuais mesmo na aplicação coletiva | Alta |
| RF030 | Registrar a comissão acordada/final do item | Alta |
| RF031 | Não gravar nem alterar dados no Cigam | Alta |

### 4.5 Relatório — etapa 2

| ID | Requisito | Prioridade |
|---|---|---|
| RF032 | Relatório de pedidos com autorizações diferenciadas | Futura |
| RF033 | Identificar acompanhamentos gerados pela aplicação | Futura |
| RF034 | Exibir número do pedido | Futura |
| RF035 | Exibir itens autorizados | Futura |
| RF036 | Exibir quantidades | Futura |
| RF037 | Exibir valores totais dos itens | Futura |
| RF038 | Exibir percentual autorizado | Futura |
| RF039 | Permitir acesso da equipe de apuração ao relatório | Futura |

### 4.6 Faturamento — etapa 3

| ID | Requisito | Prioridade |
|---|---|---|
| RF040 | Relacionar itens autorizados às notas fiscais | Futura |
| RF041 | Exibir informações de liquidações | Futura |
| RF042 | Relatório integrado de pedidos, itens, autorizações, NF e liquidações | Futura |

## 5. Regras de negócio

| ID | Regra |
|---|---|
| RN001 | Pesquisa exclusivamente pelo número do pedido |
| RN002 | Autorização vinculada ao item |
| RN003 | Aplicação coletiva gera registros individuais |
| RN004 | Itens cancelados não recebem autorização |
| RN005 | Itens podem ter percentuais distintos |
| RN006 | Somente usuários autorizados registram comissões |
| RN007 | Não gravar nem alterar dados no Cigam |
| RN008 | Não reprocessar comissões |
| RN009 | Gravar autorização no REPTEC com chave do pedido e sequência do item |
| RN010 | Não gravar na capa durante o MVP |
| RN011 | Comissão não é desconto comercial |
| RN012 | Alteração efetiva permanece manual |
| RN013 | Registro serve como evidência da negociação |
| RN014 | Autorização inicial independe de NF ou liquidação |

### 5.1 Interpretação do percentual

| Comissão anterior | Comissão registrada |
|---|---|
| Não consultada pelo SACP | Comissão acordada/final informada pelo gestor |

O percentual informado representa a comissão acordada/final, não um acréscimo calculado pelo SACP.

## 6. Requisitos não funcionais

| ID | Categoria | Requisito |
|---|---|---|
| RNF001 | Responsividade | Adaptar a diferentes telas |
| RNF002 | Mobile First | Priorizar smartphones |
| RNF003 | Usabilidade | Interface simples, intuitiva e minimalista |
| RNF004 | Usabilidade | Reduzir ações para autorizar |
| RNF005 | Interface | Organização compacta |
| RNF006 | Interface | Diferenciar informações por cores |
| RNF007 | Interface | Descrições em múltiplas linhas quando necessário |
| RNF008 | Segurança | Restringir funcionalidades por permissões |
| RNF009 | Integração | Reutilizar mecanismos do ERP quando viável |
| RNF010 | Desempenho | Consulta rápida; meta mensurável a definir |
| RNF011 | Rastreabilidade | Identificar responsável |
| RNF012 | Manutenibilidade | Permitir evolução para etapas futuras |

### 6.1 Recomendações técnicas complementares (não homologadas)

| ID | Recomendação |
|---|---|
| RNF013 | HTTPS |
| RNF014 | Validação no frontend e backend |
| RNF015 | Permissões verificadas no backend |
| RNF016 | Prevenir duplicidade por múltiplos cliques |
| RNF017 | Transações para consistência da gravação coletiva |
| RNF018 | Mensagens claras de sucesso e erro |
| RNF019 | Registrar data e hora |
| RNF020 | Não depender exclusivamente de cores |
| RNF021 | Não armazenar senhas em texto puro |

## 7. Fluxo operacional

![Fluxograma operacional](../assets/images/fluxograma.svg)

Autenticar → pesquisar pedido → selecionar resultado → visualizar capa e itens não cancelados → informar comissão individual ou coletiva → confirmar → gravar acompanhamento por item → informar resultado. Pedido inexistente retorna à pesquisa.

## 8. Proposta de interface Mobile First

Três telas propostas: autenticação, consulta e detalhamento. Concentrar operações no detalhamento, com seleção de itens, campo percentual individual e aplicação geral. Evitar rolagem horizontal; permitir descrição em duas ou mais linhas. A confirmação deve apresentar os itens e percentuais antes da gravação.

![Protótipo mobile estático](../assets/images/prototipo-mobile.svg)

O protótipo é ilustrativo, com dados fictícios, sem conexão com ERP. A aplicação geral replica o percentual; a gravação somente ocorre após confirmação. A validação de 0 a 100% é provisória.

### 8.1 Identidade visual

![Paleta visual](../assets/images/paleta.svg)

| Cor | Código sugerido | Uso |
|---|---|---|
| Azul | #2563EB | Cliente e pedido |
| Verde | #16A34A | Quantidades e confirmações |
| Vermelho | #DC2626 | Valores totais |
| Azul escuro | #122B46 | Cabeçalho |
| Cinza claro | #F1F5F9 | Fundos e separação |

Tons sugeridos, não homologados. Usar também rótulos textuais para acessibilidade.

## 9. Casos de uso

| ID | Caso | Ator | Resultado |
|---|---|---|---|
| UC001 | Autenticar | Gestor comercial | Acesso autorizado |
| UC002 | Consultar pedido | Gestor comercial | Pedido localizado |
| UC003 | Visualizar itens | Gestor comercial | Itens não cancelados |
| UC004 | Autorizar individualmente | Gestor comercial | Registro do item |
| UC005 | Autorizar coletivamente | Gestor comercial | Registro individual de cada item contemplado |
| UC006 | Consultar autorizações | Equipe de apuração | Relatório |
| UC007 | Consultar faturamento e liquidação | Equipe de apuração | Relatório integrado |

### 9.1 Caso principal UC004/UC005

- Ator: gestor comercial (autorizador).
- Pré-condição: usuário autenticado e autorizado.
- Gatilho: necessidade de registrar comissão diferenciada.
- Entrada: pedido, itens e percentuais.
- Fluxo: pesquisar, selecionar pedido, visualizar informações, selecionar itens, informar percentuais, confirmar e gravar.
- Saída: acompanhamento por item.
- Pós-condição: autorização disponível para consulta futura.
- Alternativas recomendadas: pedido inexistente, ausência de itens elegíveis, percentual inválido, falta de permissão, indisponibilidade do ERP ou falha de gravação.

## 10. Modelo conceitual de dados

![Modelo conceitual](../assets/images/modelo-dados.svg)

Modelo lógico, não representa tabelas físicas do Cigam. A chave da autorização é o número do pedido mais a sequência do item; a substituição confirmada atualiza o registro vigente, sem manter o percentual anterior como histórico.

| Campo | Tipo sugerido | Origem |
|---|---|---|
| Número do pedido | Identificador | ERP |
| Número da linha | Identificador | ERP |
| Cliente | Texto/referência | ERP |
| Descrição | Texto | ERP |
| Quantidade | Numérico | ERP |
| Valor total | Decimal | ERP |
| Comissão autorizada | Decimal | Usuário |
| Usuário responsável | Identificador | Autenticação |
| Data da autorização | Data/hora | Sistema |
| Acompanhamento | Texto/registro estruturado | Integração ERP |

Nomes físicos de tabelas, colunas e procedimentos dependem do levantamento técnico com o apoio de integração ERP.

## 11. Exemplos de funcionamento

Dados fictícios:

| Linha | Produto | Situação | Quantidade | Total |
|---|---|---|---:|---:|
| 01 | Calça profissional | Ativo | 100 | R$ 8.500 |
| 02 | Camisa profissional | Ativo | 50 | R$ 3.750 |
| 03 | Camiseta | Ativo | 80 | R$ 3.200 |
| 04 | Jaqueta | Ativo | 20 | R$ 2.400 |
| 05 | Bermuda | Cancelado | 10 | R$ 500 |

### Cenário A — individual

| Linha | Comissão | Resultado |
|---|---|---|
| 01 | 2% | Acompanhamento registrado |
| 02 | 0,5% | Acompanhamento registrado |
| 03 | 1,5% | Acompanhamento registrado |
| 04 | Não informado | Sem autorização |
| 05 | — | Não apresentado |

### Cenário B — coletiva

| Linha | Comissão | Resultado |
|---|---|---|
| 01 | 0,5% | Acompanhamento individual |
| 02 | 0,5% | Acompanhamento individual |
| 03 | 0,5% | Acompanhamento individual |
| 04 | 0,5% | Acompanhamento individual |
| 05 | — | Não apresentado |

Resultado: quatro acompanhamentos, não um registro na capa.

## 12. Critérios de aceitação

| ID | Cenário | Resultado esperado |
|---|---|---|
| CA001 | Pedido válido | Cliente, total e itens apresentados |
| CA002 | Pedido inexistente | Mensagem de não localizado |
| CA003 | Itens cancelados | Não apresentados |
| CA004 | Comissão em um item | Somente ele registrado |
| CA005 | Comissão geral | Replicada nos itens elegíveis |
| CA006 | Percentuais diferentes | Valores individuais preservados |
| CA007 | Confirmação coletiva | Um acompanhamento por item contemplado |
| CA008 | Consultar comissão anterior | Não é consultada pelo SACP |
| CA009 | Usuário sem permissão | Autorização impedida |
| CA010 | Smartphone | Fluxo sem rolagem horizontal |
| CA011 | Confirmar autorização | Responsável identificado |
| CA012 | Consultar ERP | Pedido e itens obtidos do Cigam; autorização registrada no REPTEC |

## 13. Pendências para homologação

| Prioridade | Tema | Questão |
|---|---|---|
| Crítica | Limites | Mínimo, máximo, zero e casas decimais? |
| Resolvida | Autorizações repetidas | Avisar; com confirmação, substituir no REPTEC |
| Resolvida | Origem de pedidos | Consultar FAPEDIDO, GEEMPRES, FAITEMPE e ESMATERI no Cigam |
| Pendente | Totais | Capa ou soma dos itens? Como tratar faturamento parcial, impostos, descontos e cancelamentos? |
| Pendente | Situação | Itens faturados, parcialmente faturados, bloqueados ou encerrados são elegíveis? |
| Pendente | Momento | Antes do faturamento, orçamento, mapa ou qualquer etapa? |
| Pendente | Segurança | Reautenticação com senha ou sessão suficiente? |
| Pendente | Aplicação coletiva | Todos ou apenas selecionados? Sobrescrever percentuais individuais? |
| Resolvida | Comissão | O valor informado é a comissão acordada/final |

Decisões provisórias do protótipo: intervalo de 0–100%, aplicação geral em todos os itens elegíveis e confirmação prévia. Não são regras homologadas.

## 14. Delimitação do MVP

| Dentro | Fora |
|---|---|
| Autenticação Cigam | Recálculo de comissões |
| Controle de acesso | Alteração efetiva da comissão |
| Consulta por pedido | Descontos comerciais |
| Informações da capa | Pesquisa por vendedor |
| Listagem de itens | Registro na capa |
| Comissão individual | Relatórios gerenciais |
| Comissão coletiva | Integração com NF |
| Registro por item | Integração com liquidações |
| Interface mobile | Automação de pagamentos |

## 15. Backlog de desenvolvimento

### Levantamento técnico
- [ ] Identificar tabelas de pedidos e itens
- [ ] Identificar regras de cancelamento
- [ ] Validar origem dos valores totais
- [ ] Analisar autenticação Cigam
- [ ] Analisar gravação de acompanhamentos com o apoio de integração ERP
- [ ] Homologar regras de comissão

### Backend
- [ ] Implementar autenticação e autorização
- [ ] Implementar consulta de pedidos
- [ ] Implementar consulta dos itens
- [ ] Implementar validações de comissão
- [ ] Implementar gravação individual
- [ ] Implementar gravação coletiva

### Frontend
- [ ] Desenvolver login
- [ ] Desenvolver consulta de pedidos
- [ ] Desenvolver detalhamento mobile
- [ ] Implementar seleção de itens
- [ ] Implementar comissão individual e coletiva
- [ ] Implementar confirmação e mensagens

### Testes e homologação
- [ ] Testar autenticação e permissões
- [ ] Testar consulta e itens cancelados
- [ ] Testar autorizações individuais
- [ ] Testar autorizações coletivas
- [ ] Validar registros no ERP
- [ ] Testar em dispositivos móveis
- [ ] Homologar com o gestor comercial

## 16. Análise final

O objetivo não é gerir integralmente comissões, mas formalizar e rastrear autorizações diferenciadas. O problema atual é a perda de registros físicos e a dificuldade de comprovar negociações. Os maiores riscos técnicos são a identificação das linhas, a consistência dos acompanhamentos, autorizações anteriores, faturamentos parciais, autenticação e integridade do ERP.

Preparar a arquitetura para três etapas, implementando apenas a primeira inicialmente. Não antecipar cálculos financeiros ou integrações sem regras definidas.

## 17. Plano de ação — 3 passos

1. **Validar requisitos:** homologar com o gestor comercial e a equipe de apuração e esclarecer pendências.
2. **Levantar integração:** identificar tabelas, consultas, autenticação e gravação de acompanhamentos com o apoio de integração ERP.
3. **Desenvolver MVP:** implementar consulta e interface Mobile First, validar atribuição individual/coletiva e integrar a gravação por último.

## 18. Decisões de arquitetura da implementação

O frontend React/Vite consome a API SACP em Node.js/TypeScript. A API autentica o usuário pelo endpoint de login Cigam e mantém sessão SACP em cookie `HttpOnly`; senha e hash Cigam não são armazenados no navegador.

Pedidos e itens são consultados em modo de leitura no banco CIGAM usando `FAPEDIDO`, `GEEMPRES`, `FAITEMPE` e `ESMATERI`; a pesquisa é pelo pedido e os itens elegíveis são os códigos de controle `20`, `17`, `15`, `16` e `25`. A chave do item é `Cd_pedido + Sequencia`.

O banco REPTEC contém o schema e a tabela próprios do SACP para armazenar a comissão acordada/final, o representante, dados do pedido/item e o responsável pela autorização. Uma autorização existente exige confirmação explícita para ser substituída; o percentual anterior não é mantido como histórico. Nenhuma escrita é feita no CIGAM. O relatório de comissões para apuração permanece uma etapa futura.

> **Nota de situação (2026-12-15, acrescentada depois da ERS v1.0; o texto acima não foi alterado):** as restrições "nenhuma escrita no CIGAM" e "sem histórico do percentual anterior" foram parcialmente revistas. Com a chave `ERP_FOLLOWUP_ENABLED=true` (desligada por padrão), o SACP guarda cada confirmação em histórico no REPTEC e grava o acompanhamento do item no Cigam (`dbo.GEACOMP`), com um link público para a linha autorizada; essa é a única escrita no Cigam. Com a chave desligada, vale o descrito acima. Ver [ADR-015](../04-arquitetura/adr/adr-015-acompanhamento-no-cigam-com-outbox-e-link-publico.md) e [acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md); o comportamento atual está em [requisitos-funcionais.md](requisitos-funcionais.md).
