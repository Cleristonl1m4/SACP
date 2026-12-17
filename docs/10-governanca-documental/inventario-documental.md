# Inventário documental

| Informação | Valor |
|---|---|
| Documento | Inventário documental |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.1 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-15 |
| Responsável | Pendente de validação |
| Classificação | Interno |

Estados possíveis: **Novo** (criado nesta revisão), **Atualizado** (já existia e foi revisado), **Preservado** (mantido sem alteração de conteúdo), **Movido** (só mudou de lugar) e **Removido** (saiu do repositório).

A revisão de 2026-12-15 tratou do acompanhamento no Cigam, do link público, da correção dos itens repetidos e da situação de implantação. Os documentos alterados nela estão com a versão indicada entre parênteses.

| Documento | Finalidade | Status | Última revisão | Evidência principal |
|---|---|---|---|---|
| [README.md](../../README.md) | Apresentação e início rápido | Atualizado | 2026-12-15 | `package.json`, `src/`, `server/` |
| [CHANGELOG.md](../../CHANGELOG.md) | Histórico de mudanças | Atualizado | 2026-12-15 | Histórico do Git |
| `CONTRIBUTING.md` | Regras de contribuição | Removido do repositório (antes de 2026-12-15); fluxo de alteração e revisão no [manual do desenvolvedor](../08-manuais/manual-desenvolvedor.md) | — | — |
| [SECURITY.md](../../SECURITY.md) | Política de segurança | Novo | 2026-12-11 | [seguranca.md](../05-seguranca/seguranca.md) |
| [docs/README.md](../README.md) | Portal da documentação | Atualizado (v1.1) | 2026-12-15 | — |
| [termo-abertura.md](../01-gestao/termo-abertura.md) | Identificação, objetivos e escopo | Atualizado (v1.1) | 2026-12-15 | ERS e código |
| [stakeholders-raci.md](../01-gestao/stakeholders-raci.md) | Partes interessadas e RACI | Atualizado (v1.1) | 2026-12-15 | ERS, seção 3 |
| [riscos.md](../01-gestao/riscos.md) | Riscos | Atualizado (v1.1) | 2026-12-15 | Análise do código |
| [controle-mudancas.md](../01-gestao/controle-mudancas.md) | Marcos e mudanças em relação à ERS | Atualizado (v1.1) | 2026-12-15 | ERS × código; Git |
| [ers-v1.md](../02-requisitos/ers-v1.md) | ERS original v1.0 (baseline) | Movido (era `docs/README.md`); só os caminhos das imagens foram ajustados; nota de situação acrescentada em 2026-12-15, sem alterar o texto original | 2026-12-04 (conteúdo) | — |
| [requisitos-funcionais.md](../02-requisitos/requisitos-funcionais.md) | RF-001 a RF-017 | Atualizado (v1.1) | 2026-12-15 | `src/`, `server/` |
| [requisitos-nao-funcionais.md](../02-requisitos/requisitos-nao-funcionais.md) | RNF-001 a RNF-019 | Atualizado (v1.1) | 2026-12-15 | `server/`, `src/` |
| [regras-negocio.md](../02-requisitos/regras-negocio.md) | RN-001 a RN-028 | Atualizado (v1.1) | 2026-12-15 | `server/domain/`, SQL |
| [historias-usuario.md](../02-requisitos/historias-usuario.md) | Histórias e casos de uso | Atualizado (v1.1; histórias inferidas) | 2026-12-15 | Código e ERS |
| [matriz-rastreabilidade.md](../02-requisitos/matriz-rastreabilidade.md) | RF × RN × componentes × testes | Atualizado (v1.1) | 2026-12-15 | Documentos de requisitos e testes |
| [processos.md](../03-processos-design/processos.md) | Fluxos AS-IS e TO-BE | Atualizado (v1.1) | 2026-12-15 | Código; ERS |
| [interfaces.md](../03-processos-design/interfaces.md) | Telas, inclusive a página pública do link | Atualizado (v1.1) | 2026-12-15 | `src/screens/`, `src/components/` |
| [arquitetura.md](../04-arquitetura/arquitetura.md) | Arquitetura e dívidas técnicas | Atualizado (v1.1; era `docs/ARQUITETURA.md`) | 2026-12-15 | `server/`, `src/`, `package.json` |
| [adr/](../04-arquitetura/adr/README.md) | ADR-001 a ADR-015 | Atualizado (índice v1.1; ADR-004 e ADR-007 v1.1, parcialmente substituídas pela ADR-015) | 2026-12-15 | Código; ERS, seção 18 |
| [adr-015-acompanhamento-no-cigam-com-outbox-e-link-publico.md](../04-arquitetura/adr/adr-015-acompanhamento-no-cigam-com-outbox-e-link-publico.md) | ADR-015: acompanhamento no Cigam com outbox e link público | Novo (v1.0) | 2026-12-15 | `server/application/erpFollowupWorker.ts`, `server/infra/cigamFollowupWriter.ts` |
| [api.md](../04-arquitetura/api.md) | Endpoints | Atualizado (v1.1) | 2026-12-15 | `server/http/` |
| [openapi.yaml](../04-arquitetura/openapi.yaml) | Especificação OpenAPI 3.0.3 | Atualizado (rota pública) | 2026-12-15 | `server/http/` |
| [integracoes.md](../04-arquitetura/integracoes.md) | Cigam e REPTEC | Atualizado (v1.1) | 2026-12-15 | `server/infra/` |
| [acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md) | Acompanhamento no Cigam (`GEACOMP`) e link público da comissão | Novo (v1.1) | 2026-12-15 | `server/domain/followup.ts`, `server/application/`, `server/infra/`, `sql/migrations/004*` |
| [banco-dados.md](../04-arquitetura/banco-dados.md) | Banco, dicionário e DER | Atualizado (v1.1) | 2026-12-15 | `sql/`, repositórios |
| [CADASTRO_DE_PERMISSOES.md](../CADASTRO_DE_PERMISSOES.md) | Cadastro central de permissões | Preservado, com a descrição dos perfis Autorizador e Administrador ajustada (contém dado pessoal real e uma divergência menor, ver PV-31) | Anterior a 2026-12-11 (conteúdo) | `sql/migrations/002*`, `003*` |
| [seguranca.md](../05-seguranca/seguranca.md) | Controles de segurança e LGPD | Atualizado (v1.1) | 2026-12-15 | `server/http/`, `server/infra/` |
| `05-seguranca/restrito/achados-seguranca.md` | Achados detalhados (restrito, fora do Git) | Novo | 2026-12-11 | Código |
| [estrategia-testes.md](../06-qualidade-testes/estrategia-testes.md) | Estratégia de testes, inclusive o teste de homologação da `GEACOMP` | Atualizado (v1.1) | 2026-12-15 | `vitest.config.ts`, testes |
| [casos-teste.md](../06-qualidade-testes/casos-teste.md) | CT-001 a CT-067 | Atualizado (v1.1) | 2026-12-15 | Testes Vitest; validações manuais |
| [resultados-testes.md](../06-qualidade-testes/resultados-testes.md) | Execuções do `npm run check` (2026-12-11 e 2026-12-15) | Atualizado (v1.1) | 2026-12-15 | Execução local |
| [configuracao.md](../07-infraestrutura-implantacao/configuracao.md) | Ambientes e variáveis | Atualizado (v1.1) | 2026-12-15 | `server/config/env.ts`, `.env.example` |
| [implantacao.md](../07-infraestrutura-implantacao/implantacao.md) | Build, deploy, migrations, rollback e backup | Atualizado (v1.1) | 2026-12-15 | `package.json`, `sql/` |
| [monitoramento.md](../07-infraestrutura-implantacao/monitoramento.md) | Logs e health check | Atualizado (v1.1) | 2026-12-15 | `server/infra/logger.ts` |
| [manual-usuario.md](../08-manuais/manual-usuario.md) | Uso do sistema | Atualizado (v1.1) | 2026-12-15 | Telas |
| [manual-desenvolvedor.md](../08-manuais/manual-desenvolvedor.md) | Desenvolvimento | Atualizado (v1.1) | 2026-12-15 | Repositório |
| [manual-administrador.md](../08-manuais/manual-administrador.md) | Administração | Atualizado (v1.1) | 2026-12-15 | Tela Usuários; SQL |
| [troubleshooting.md](../08-manuais/troubleshooting.md) | Diagnóstico de problemas | Atualizado (v1.1) | 2026-12-15 | Códigos de erro |
| [guia-integracao-permissoes.md](../08-manuais/guia-integracao-permissoes.md) | Vincular outro projeto ao cadastro central de permissões | Novo | 2026-12-11 | `sql/acesso/novo_projeto.sql`; migrations 002/003; código de acesso do SACP |
| [homologacao-sustentacao.md](../09-encerramento-sustentacao/homologacao-sustentacao.md) | Homologação, entrega, sustentação e roadmap | Atualizado (v1.1) | 2026-12-15 | ERS; informação do responsável técnico |
| [inventario-documental.md](inventario-documental.md) | Este inventário | Atualizado (v1.1) | 2026-12-15 | — |
| [pendencias-validacao.md](pendencias-validacao.md) | PV-01 a PV-42 | Atualizado (v1.1) | 2026-12-15 | Todos os documentos |
| [glossario.md](glossario.md) | Termos | Atualizado (v1.1) | 2026-12-15 | — |
| [padrao-documentacao.md](padrao-documentacao.md) | Regras de escrita | Novo | 2026-12-11 | — |
| `assets/images/` | Imagens do protótipo da ERS | Movido (era `docs/imagens/`) | — | — |

**Não criados, por não se aplicarem ou por estarem consolidados em outro documento:**
- **Gestão:** os documentos separados de resumo executivo, justificativa, objetivos e escopo estão no termo de abertura. O cronograma está em controle de mudanças, porque não há cronograma aprovado.
- **Requisitos:** casos de uso e critérios de aceitação estão em histórias de usuário.
- **Arquitetura:** tecnologias, estrutura do projeto, componentes e padrões estão em arquitetura.md; o dicionário de dados está em banco-dados.md.
- **Segurança:** os temas estão em um único documento.
- **Infraestrutura:** infraestrutura, ambientes e configuração estão em configuracao.md; instalação, deploy, rollback e backup estão em implantacao.md.
- **Encerramento e sustentação:** os documentos estão consolidados em homologacao-sustentacao.md.
- **Protótipos e evidências:** as pastas de protótipos e de evidências de teste não foram criadas, porque não há material sanitizado novo; as imagens do protótipo original estão em `assets/images/`.
