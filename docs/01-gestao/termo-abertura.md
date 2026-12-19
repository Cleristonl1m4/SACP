# Termo de abertura e visão do projeto

| Informação | Valor |
|---|---|
| Documento | Termo de abertura e visão do projeto |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.1 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-15 |
| Responsável | Pendente de validação |
| Classificação | Interno |

Este documento consolida identificação, resumo executivo, justificativa, objetivos, escopo, premissas, restrições e critérios de encerramento. A fonte formal é a Especificação de Requisitos de Software (ERS) v1.0, em [ers-v1.md](../02-requisitos/ers-v1.md). O estado implementado vem do código-fonte. Onde os dois divergem, a mudança está registrada em [controle-mudancas.md](controle-mudancas.md).

## 1. Identificação

| Item | Valor | Estado |
|---|---|---|
| Nome | SACP — Sistema de Autorização de Comissões por Pedido | Confirmado (ERS, README) |
| Tipo | Aplicação web responsiva, Mobile First, de uso interno | Confirmado |
| Sistemas relacionados | ERP Cigam, para leitura e login (e, com `ERP_FOLLOWUP_ENABLED=true`, inclusão do acompanhamento do item); banco REPTEC, para gravação | Confirmado |
| Patrocinador | Pendente de validação | — |
| Gerente do projeto | Pendente de validação | — |
| Início formal | Pendente de validação. A ERS v1.0 é de 04/12/2026 | Parcial |

## 2. Resumo executivo

Hoje as autorizações de comissão diferenciada por pedido são feitas em papel (ERS, seções 1 e 16). O SACP substitui esse controle. O gestor consulta os pedidos de venda do Cigam e informa, por item, a comissão acordada/final. A gravação exige confirmar a própria senha do Cigam e fica registrada no banco REPTEC, com o responsável e a data/hora. Um relatório de comissões, exportável em XLSX, atende a equipe de apuração.

O SACP **não** altera dados do Cigam e **não** calcula nem paga comissões. A alteração efetiva no ERP continua manual (ERS, RN007 e RN012). A única escrita no Cigam é a inclusão do acompanhamento do item (`dbo.GEACOMP`), com um link público para a linha autorizada, quando a chave `ERP_FOLLOWUP_ENABLED` está ligada. A chave vem desligada por padrão, e a gravação ainda não foi testada contra o Cigam real ([acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md)).

## 3. Contexto e justificativa

| Problema identificado na ERS | Consequência | Resposta do SACP |
|---|---|---|
| Autorizações feitas em papel | Perda de registros físicos | Registro digital por item no REPTEC |
| Dificuldade de comprovar negociações | Falta de evidência para a apuração | Responsável, data/hora e percentual gravados por item |
| Falta de rastreabilidade | Não se sabe quem autorizou | Autorização vinculada ao usuário autenticado e reconfirmada por senha |

Fonte: ERS, seções 1 e 16. Estado: Confirmado como problema declarado. O impacto quantitativo não foi medido (Pendente de validação).

## 4. Objetivos

**Objetivo geral** (ERS, seção 16): formalizar e rastrear autorizações diferenciadas de comissão, sem gerir integralmente as comissões.

| ID | Objetivo específico | Origem | Estado |
|---|---|---|---|
| OBJ-01 | Consultar pedidos e itens do Cigam sem alterá-lo | ERS | Implementado (a inclusão opcional do acompanhamento do item não altera pedidos nem itens) |
| OBJ-02 | Registrar a comissão acordada/final por item, de forma individual ou coletiva | ERS | Implementado |
| OBJ-03 | Identificar o responsável por cada autorização | ERS, RNF011 | Implementado |
| OBJ-04 | Funcionar bem em smartphones (Mobile First) | ERS, RNF002 | Implementado. Não testado em iOS real |
| OBJ-05 | Disponibilizar o relatório de autorizações para a apuração | ERS, etapa 2 | Implementado (antecipado; ver controle de mudanças) |
| OBJ-06 | Relatório integrado com notas fiscais e liquidações | ERS, etapa 3 | Planejado |

**Benefícios esperados:** fim do controle em papel, evidência da negociação e consulta centralizada. Fonte: ERS. Estado: declarados, ainda não medidos.

**Indicadores de sucesso:** não definidos. A ERS deixa o desempenho como "meta mensurável a definir" (RNF010). Estado: Pendente de validação.

## 5. Escopo

| Dentro do escopo (implementado) | Fora do escopo |
|---|---|
| Login com credenciais Cigam e controle de acesso por perfil | Recálculo ou pagamento de comissões |
| Pesquisa de pedidos (semana, período, número, representante, cliente) | Alteração efetiva da comissão no ERP |
| Detalhamento de itens elegíveis | Descontos comerciais |
| Comissão individual e coletiva, com reautenticação | Registro na capa do pedido |
| Substituição de autorização vigente com confirmação | Integração com nota fiscal e liquidações (etapa 3, Planejado) |
| Relatório de comissões e exportação XLSX | Automação de pagamentos |
| Gestão de usuários do SACP (Administrador) | Escrita no banco Cigam, exceto a inclusão do acompanhamento do item |
| Histórico das confirmações, acompanhamento do item no Cigam e link público da comissão (desligados por padrão) | |

Fonte: ERS, seção 14, ajustada pelo código. O detalhamento funcional está em [requisitos-funcionais.md](../02-requisitos/requisitos-funcionais.md).

**Entregáveis existentes:**
- aplicação web, com frontend em `src/` e API em `server/`;
- scripts SQL do REPTEC em `sql/`;
- testes automatizados;
- esta documentação.

## 6. Premissas, restrições e dependências

| Tipo | Descrição | Evidência | Estado |
|---|---|---|---|
| Premissa | O Cigam é a fonte oficial de pedidos, itens, clientes, representantes e usuários | ERS, seção 18; `server/infra/cigamRepository.ts` | Confirmado |
| Premissa | A API de login do Cigam está disponível para autenticar e reautenticar | `server/infra/cigamAuthClient.ts` | Confirmado |
| Restrição | Escrita no Cigam só na inclusão do acompanhamento do item em `dbo.GEACOMP`, com `ERP_FOLLOWUP_ENABLED=true` (antes: nenhuma escrita no Cigam) | ERS RN007, revista em parte pela ADR-015 (ADR em [adr/](../04-arquitetura/adr/README.md)); RN-016 | Confirmado no código; desligado por padrão |
| Restrição | A comissão anterior não é consultada | ERS, seção 5.1 | Confirmado |
| Restrição | As migrations são aplicadas manualmente pelo DBA | `sql/migrations/` | Confirmado |
| Dependência | SQL Server do REPTEC com o schema `sacp` e o cadastro `dbo.ACESSO_*` | [banco-dados.md](../04-arquitetura/banco-dados.md) | Confirmado |
| Dependência | Rede corporativa até os bancos e a API Cigam | `.env.example` | Inferido |
| Dependência | Para ligar o acompanhamento: validação com o suporte do ERP (`Campo26`/`Campo39` e trigger de CRM da `GEACOMP`), `INSERT` na `GEACOMP` concedido pelo DBA e domínio público com HTTPS para o link | [acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md), seção 9 | Pendente de validação |

## 7. Partes interessadas e riscos

Ver [stakeholders-raci.md](stakeholders-raci.md) e [riscos.md](riscos.md).

## 8. Critérios de encerramento

O projeto (etapa 1 e o relatório antecipado) poderá ser encerrado quando:

1. os requisitos forem homologados pelos usuários-chave ([homologacao-sustentacao.md](../09-encerramento-sustentacao/homologacao-sustentacao.md));
2. as pendências críticas de [pendencias-validacao.md](../10-governanca-documental/pendencias-validacao.md) forem resolvidas;
3. o ambiente de produção estiver implantado com HTTPS e as migrations aplicadas ([implantacao.md](../07-infraestrutura-implantacao/implantacao.md));
4. houver termo de aceite formal.

Estado atual (2026-12-15): segundo o responsável técnico, o SACP **já está em produção**; data da implantação, versão implantada e ambiente estão Pendentes de validação. Não há registro de homologação formal anterior nem termo de aceite, de modo que os critérios 1, 2 e 4 seguem sem evidência. A próxima etapa é a validação com a gestão de projetos. O acompanhamento no Cigam e o link público seguem desligados.
