# Documentação do SACP

| Informação | Valor |
|---|---|
| Documento | Portal da documentação |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.1 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-15 |
| Responsável | Pendente de validação |
| Classificação | Interno |

Este é o ponto de entrada da documentação do SACP. A apresentação do projeto e o início rápido estão no [README da raiz](../README.md).

A documentação foi reconstruída em 2026-12-11 e atualizada em 2026-12-15 (acompanhamento no Cigam, link público e situação de implantação) a partir do código-fonte, dos scripts SQL e dos documentos existentes, como a ERS v1.0. Cada afirmação indica sua evidência ou seu estado: Confirmado, Inferido, Pendente de validação, Planejado, Não implementado ou Não aplicável. As regras de escrita estão no [padrão de documentação](10-governanca-documental/padrao-documentacao.md).

> Todo o conjunto é de **uso interno**: cita estruturas do ERP Cigam e do banco REPTEC. Não publique em repositório público ([SECURITY.md](../SECURITY.md)).

## Roteiro de leitura por perfil

| Perfil | Comece por |
|---|---|
| Gestor ou patrocinador | [Termo de abertura](01-gestao/termo-abertura.md) → [Riscos](01-gestao/riscos.md) → [Controle de mudanças](01-gestao/controle-mudancas.md) → [Pendências](10-governanca-documental/pendencias-validacao.md) |
| Analista de negócio | [Regras de negócio](02-requisitos/regras-negocio.md) → [Requisitos funcionais](02-requisitos/requisitos-funcionais.md) → [Histórias de usuário](02-requisitos/historias-usuario.md) → [Processos](03-processos-design/processos.md) |
| Usuário | [Manual do usuário](08-manuais/manual-usuario.md) |
| Desenvolvedor | [Manual do desenvolvedor](08-manuais/manual-desenvolvedor.md) → [Arquitetura](04-arquitetura/arquitetura.md) → [API](04-arquitetura/api.md) → [Acompanhamento no Cigam](04-arquitetura/acompanhamento-cigam.md) |
| DBA | [Banco de dados](04-arquitetura/banco-dados.md) → [Implantação](07-infraestrutura-implantacao/implantacao.md) → [Cadastro de permissões](CADASTRO_DE_PERMISSOES.md) |
| Infraestrutura / suporte | [Configuração](07-infraestrutura-implantacao/configuracao.md) → [Implantação](07-infraestrutura-implantacao/implantacao.md) → [Monitoramento](07-infraestrutura-implantacao/monitoramento.md) → [Troubleshooting](08-manuais/troubleshooting.md) |
| Segurança | [Segurança](05-seguranca/seguranca.md) → [ADRs](04-arquitetura/adr/README.md) → relatório restrito em `05-seguranca/restrito/` (fora do Git) |
| QA / homologação | [Estratégia de testes](06-qualidade-testes/estrategia-testes.md) → [Casos de teste](06-qualidade-testes/casos-teste.md) → [Matriz de rastreabilidade](02-requisitos/matriz-rastreabilidade.md) → [Homologação](09-encerramento-sustentacao/homologacao-sustentacao.md) |
| Administrador do SACP | [Manual do administrador](08-manuais/manual-administrador.md) |
| Equipe de outro projeto / DBA | [Guia de integração do cadastro de permissões](08-manuais/guia-integracao-permissoes.md) → [Cadastro de permissões](CADASTRO_DE_PERMISSOES.md) |

## Índice

### 01 — Gestão

Identificação do projeto, objetivos, escopo, partes interessadas, riscos e mudanças.

- [Termo de abertura e visão do projeto](01-gestao/termo-abertura.md)
- [Partes interessadas e matriz RACI](01-gestao/stakeholders-raci.md)
- [Registro de riscos](01-gestao/riscos.md)
- [Cronograma, marcos e controle de mudanças](01-gestao/controle-mudancas.md)

### 02 — Requisitos

O que o sistema faz e as regras que segue, com rastreabilidade até o código e os testes.

- [ERS v1.0 (baseline original, 04/12/2026)](02-requisitos/ers-v1.md)
- [Requisitos funcionais (RF)](02-requisitos/requisitos-funcionais.md)
- [Requisitos não funcionais (RNF)](02-requisitos/requisitos-nao-funcionais.md)
- [Regras de negócio (RN)](02-requisitos/regras-negocio.md)
- [Histórias de usuário e casos de uso](02-requisitos/historias-usuario.md)
- [Matriz de rastreabilidade](02-requisitos/matriz-rastreabilidade.md)

### 03 — Processos e interfaces

- [Processos e fluxos (AS-IS e TO-BE)](03-processos-design/processos.md)
- [Telas e interfaces](03-processos-design/interfaces.md)

### 04 — Arquitetura

- [Arquitetura (C4, camadas, tecnologias e dívidas técnicas)](04-arquitetura/arquitetura.md)
- [Decisões de arquitetura (ADRs)](04-arquitetura/adr/README.md), incluindo a [ADR-015 — acompanhamento no Cigam com outbox e link público](04-arquitetura/adr/adr-015-acompanhamento-no-cigam-com-outbox-e-link-publico.md)
- [API](04-arquitetura/api.md) e [especificação OpenAPI](04-arquitetura/openapi.yaml)
- [Integrações](04-arquitetura/integracoes.md)
- [Acompanhamento no Cigam e link público da comissão](04-arquitetura/acompanhamento-cigam.md)
- [Banco de dados, dicionário de dados e DER](04-arquitetura/banco-dados.md)
- [Cadastro central de permissões](CADASTRO_DE_PERMISSOES.md)

### 05 — Segurança

- [Segurança da aplicação, autenticação, autorização, proteção de dados e auditoria](05-seguranca/seguranca.md)

### 06 — Qualidade e testes

- [Estratégia de testes](06-qualidade-testes/estrategia-testes.md)
- [Casos de teste](06-qualidade-testes/casos-teste.md)
- [Resultados de testes](06-qualidade-testes/resultados-testes.md)

### 07 — Infraestrutura e implantação

- [Configuração e ambientes](07-infraestrutura-implantacao/configuracao.md)
- [Instalação, implantação, rollback e backup](07-infraestrutura-implantacao/implantacao.md)
- [Logs e monitoramento](07-infraestrutura-implantacao/monitoramento.md)

### 08 — Manuais

- [Manual do usuário](08-manuais/manual-usuario.md)
- [Manual do desenvolvedor](08-manuais/manual-desenvolvedor.md)
- [Manual do administrador](08-manuais/manual-administrador.md)
- [Troubleshooting](08-manuais/troubleshooting.md)
- [Guia de integração do cadastro de permissões em outros projetos](08-manuais/guia-integracao-permissoes.md)

### 09 — Encerramento e sustentação

- [Homologação, entrega e sustentação](09-encerramento-sustentacao/homologacao-sustentacao.md)

### 10 — Governança documental

- [Inventário documental](10-governanca-documental/inventario-documental.md)
- [Pendências de validação](10-governanca-documental/pendencias-validacao.md)
- [Glossário](10-governanca-documental/glossario.md)
- [Padrão de documentação](10-governanca-documental/padrao-documentacao.md)

### Na raiz do repositório

[README](../README.md) · [CHANGELOG](../CHANGELOG.md) · [SECURITY](../SECURITY.md) · [LICENSE](../LICENSE)

## Estado da documentação

- **Rascunho para validação**, revisado em 2026-12-15. O conteúdo técnico foi conferido contra o código. Responsáveis, aprovações e metas ainda não foram definidos.
- **Sistema:** MVP **implantado em produção** (informado em 2026-12-15; data, versão e ambiente Pendentes de validação). Não há registro de homologação formal; a próxima etapa é a **validação com a gestora de projetos** ([homologação](09-encerramento-sustentacao/homologacao-sustentacao.md)).
- **Acompanhamento no Cigam e link público:** implementados e **desligados por padrão**, pendentes de homologação própria; a gravação real na `GEACOMP` ainda não foi conferida ([acompanhamento-cigam.md](04-arquitetura/acompanhamento-cigam.md)).
- **Testes:** `npm run check` passou em 2026-12-15, com 327 testes automatizados ([resultados](06-qualidade-testes/resultados-testes.md)).

## Pendências mais relevantes

A lista completa tem 42 itens em [pendencias-validacao.md](10-governanca-documental/pendencias-validacao.md). As que mais pesam:

1. Homologar as regras ainda abertas na ERS: totais, situação dos itens, controles 30 e 50, exclusões e perda de histórico na substituição.
2. Registrar a implantação em produção (data, versão e ambiente) e confirmar HTTPS, `NODE_ENV=production`, usuário de banco de menor privilégio e backup.
3. Validar com o suporte do ERP os pontos que impedem ligar o acompanhamento no Cigam (`Campo26`/`Campo39`, trigger de CRM, linha principal da `FAITEMPE`) e reduzir a permissão na `GEACOMP`.
4. Nomear patrocinador e responsáveis, e aprovar formalmente as mudanças de escopo em relação à ERS.
