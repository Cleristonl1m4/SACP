# Registro de decisões de arquitetura (ADR)

| Informação | Valor |
|---|---|
| Documento | Índice de ADRs |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.1 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-15 |
| Responsável | Pendente de validação |
| Classificação | Interno |

Um ADR (Architecture Decision Record) registra uma decisão de arquitetura, com o contexto, as alternativas consideradas e as consequências.

As ADRs 001 a 014 foram reconstruídas a partir do código, da ERS (Especificação de Requisitos de Software, [ers-v1.md](../../02-requisitos/ers-v1.md), seção 18), do `README.md` e de [CADASTRO_DE_PERMISSOES.md](../../CADASTRO_DE_PERMISSOES.md). Elas não foram redigidas no momento em que cada decisão foi tomada. A ADR-015 foi registrada junto com a implementação, em 2026-12-15.

Critérios de preenchimento:

- **Status:** "Aceita" quando a decisão está evidenciada no código.
- **Data:** "Não registrada", porque nenhuma fonte informa quando cada decisão foi tomada.
- **Justificativa ausente nas fontes:** "Pendente de validação".
- **Alternativas:** listadas apenas quando aparecem registradas em alguma fonte.

| ID | Título | Status | Arquivo |
|---|---|---|---|
| ADR-001 | Arquitetura em camadas com portas e adaptadores | Aceita | [adr-001-arquitetura-em-camadas-com-portas-e-adaptadores.md](adr-001-arquitetura-em-camadas-com-portas-e-adaptadores.md) |
| ADR-002 | Autenticação delegada à API de login do Cigam | Aceita | [adr-002-autenticacao-delegada-a-api-de-login-cigam.md](adr-002-autenticacao-delegada-a-api-de-login-cigam.md) |
| ADR-003 | Sessão própria em cookie HttpOnly assinado com HMAC | Aceita | [adr-003-sessao-propria-em-cookie-assinado-hmac.md](adr-003-sessao-propria-em-cookie-assinado-hmac.md) |
| ADR-004 | CIGAM somente leitura e gravação apenas no REPTEC | Aceita, parcialmente substituída pela ADR-015 | [adr-004-cigam-somente-leitura-e-gravacao-no-reptec.md](adr-004-cigam-somente-leitura-e-gravacao-no-reptec.md) |
| ADR-005 | Cadastro central de permissões `ACESSO_*` compartilhado entre projetos | Aceita | [adr-005-cadastro-central-de-permissoes-acesso.md](adr-005-cadastro-central-de-permissoes-acesso.md) |
| ADR-006 | Reautenticação por senha na confirmação | Aceita (homologação Pendente de validação) | [adr-006-reautenticacao-por-senha-na-confirmacao.md](adr-006-reautenticacao-por-senha-na-confirmacao.md) |
| ADR-007 | Substituição de autorização vigente sem histórico | Aceita, parcialmente substituída pela ADR-015 | [adr-007-substituicao-de-autorizacao-sem-historico.md](adr-007-substituicao-de-autorizacao-sem-historico.md) |
| ADR-008 | Geração de XLSX sem dependência externa | Aceita | [adr-008-geracao-de-xlsx-sem-dependencia-externa.md](adr-008-geracao-de-xlsx-sem-dependencia-externa.md) |
| ADR-009 | Interface Mobile First com tema escuro e componentes próprios | Aceita | [adr-009-interface-mobile-first-com-tema-escuro.md](adr-009-interface-mobile-first-com-tema-escuro.md) |
| ADR-010 | Modo `dev:lan` para acesso pela rede local em desenvolvimento | Aceita | [adr-010-modo-dev-lan-para-acesso-na-rede-local.md](adr-010-modo-dev-lan-para-acesso-na-rede-local.md) |
| ADR-011 | Estado de sessão, rate limit e cache em memória por instância | Aceita | [adr-011-estado-em-memoria-por-instancia.md](adr-011-estado-em-memoria-por-instancia.md) |
| ADR-012 | Leitura `NOLOCK` e retentativa em deadlock no CIGAM | Aceita | [adr-012-leitura-nolock-e-retentativa-no-cigam.md](adr-012-leitura-nolock-e-retentativa-no-cigam.md) |
| ADR-013 | Revalidação do acesso a cada requisição | Aceita | [adr-013-revalidacao-do-acesso-a-cada-requisicao.md](adr-013-revalidacao-do-acesso-a-cada-requisicao.md) |
| ADR-014 | Proteção contra CSRF por verificação de origem | Aceita | [adr-014-protecao-csrf-por-verificacao-de-origem.md](adr-014-protecao-csrf-por-verificacao-de-origem.md) |
| ADR-015 | Acompanhamento no Cigam com outbox e link público | Aceita (implementada, desligada por padrão, não testada contra a GEACOMP real) | [adr-015-acompanhamento-no-cigam-com-outbox-e-link-publico.md](adr-015-acompanhamento-no-cigam-com-outbox-e-link-publico.md) |

## Como registrar uma nova ADR

1. Crie o arquivo `adr-NNN-titulo-em-kebab-case.md` com o próximo número livre, sem reutilizar números.
2. Comece pelo título e pela tabela de cabeçalho padrão da documentação.
3. Inclua a tabela com identificador, título, status (Proposta, Aceita, Substituída por ADR-NNN ou Rejeitada) e data.
4. Escreva as seções Contexto, Problema, Decisão, Alternativas, Justificativa, Consequências (+/−) e Referências.
5. Acrescente a ADR a este índice.
6. Se a nova ADR substituir uma anterior, atualize o status da ADR substituída.

Visão geral da arquitetura: [arquitetura.md](../arquitetura.md).
