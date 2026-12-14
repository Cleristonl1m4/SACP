# Inventário documental

| Informação | Valor |
|---|---|
| Documento | Inventário documental |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.0 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-11 |
| Responsável | Pendente de validação |
| Classificação | Interno |

Estados possíveis: **Novo** (criado nesta revisão), **Atualizado** (já existia e foi revisado), **Preservado** (mantido sem alteração de conteúdo) e **Movido** (só mudou de lugar).

| Documento | Finalidade | Status | Última revisão | Evidência principal |
|---|---|---|---|---|
| [README.md](../../README.md) | Apresentação e início rápido | Atualizado | 2026-12-11 | `package.json`, `src/`, `server/` |
| [CHANGELOG.md](../../CHANGELOG.md) | Histórico de mudanças | Novo | 2026-12-11 | Histórico do Git |
| [CONTRIBUTING.md](../../CONTRIBUTING.md) | Regras de contribuição | Novo | 2026-12-11 | Scripts do `package.json` |
| [SECURITY.md](../../SECURITY.md) | Política de segurança | Novo | 2026-12-11 | [seguranca.md](../05-seguranca/seguranca.md) |
| [docs/README.md](../README.md) | Portal da documentação | Novo (substitui a ERS, que estava nesse caminho) | 2026-12-11 | — |
| [termo-abertura.md](../01-gestao/termo-abertura.md) | Identificação, objetivos e escopo | Novo | 2026-12-11 | ERS e código |
| [stakeholders-raci.md](../01-gestao/stakeholders-raci.md) | Partes interessadas e RACI | Novo | 2026-12-11 | ERS, seção 3 |
| [riscos.md](../01-gestao/riscos.md) | Riscos | Novo | 2026-12-11 | Análise do código |
| [controle-mudancas.md](../01-gestao/controle-mudancas.md) | Marcos e mudanças em relação à ERS | Novo | 2026-12-11 | ERS × código; Git |
| [ers-v1.md](../02-requisitos/ers-v1.md) | ERS original v1.0 (baseline) | Movido (era `docs/README.md`); só os caminhos das imagens foram ajustados | 2026-12-04 (conteúdo) | — |
| [requisitos-funcionais.md](../02-requisitos/requisitos-funcionais.md) | RF-001 a RF-017 | Novo | 2026-12-11 | `src/`, `server/` |
| [requisitos-nao-funcionais.md](../02-requisitos/requisitos-nao-funcionais.md) | RNF-001 a RNF-019 | Novo | 2026-12-11 | `server/`, `src/` |
| [regras-negocio.md](../02-requisitos/regras-negocio.md) | RN-001 a RN-027 | Novo | 2026-12-11 | `server/domain/`, SQL |
| [historias-usuario.md](../02-requisitos/historias-usuario.md) | Histórias e casos de uso | Novo (histórias inferidas) | 2026-12-11 | Código e ERS |
| [matriz-rastreabilidade.md](../02-requisitos/matriz-rastreabilidade.md) | RF × RN × componentes × testes | Novo | 2026-12-11 | Documentos de requisitos e testes |
| [processos.md](../03-processos-design/processos.md) | Fluxos AS-IS e TO-BE | Novo | 2026-12-11 | Código; ERS |
| [interfaces.md](../03-processos-design/interfaces.md) | Telas | Novo | 2026-12-11 | `src/screens/`, `src/components/` |
| [arquitetura.md](../04-arquitetura/arquitetura.md) | Arquitetura e dívidas técnicas | Atualizado (era `docs/ARQUITETURA.md`) | 2026-12-11 | `server/`, `src/`, `package.json` |
| [adr/](../04-arquitetura/adr/README.md) | ADR-001 a ADR-014 | Novo | 2026-12-11 | Código; ERS, seção 18 |
| [api.md](../04-arquitetura/api.md) | Endpoints | Novo | 2026-12-11 | `server/http/` |
| [openapi.yaml](../04-arquitetura/openapi.yaml) | Especificação OpenAPI 3.0.3 | Novo | 2026-12-11 | `server/http/`; YAML validado com js-yaml |
| [integracoes.md](../04-arquitetura/integracoes.md) | Cigam e REPTEC | Novo | 2026-12-11 | `server/infra/` |
| [banco-dados.md](../04-arquitetura/banco-dados.md) | Banco, dicionário e DER | Novo | 2026-12-11 | `sql/`, repositórios |
| [CADASTRO_DE_PERMISSOES.md](../CADASTRO_DE_PERMISSOES.md) | Cadastro central de permissões | Preservado (contém dado pessoal real e uma divergência menor, ver PV-31) | Anterior a 2026-12-11 | `sql/migrations/002*`, `003*` |
| [seguranca.md](../05-seguranca/seguranca.md) | Controles de segurança e LGPD | Novo | 2026-12-11 | `server/http/`, `server/infra/` |
| `05-seguranca/restrito/achados-seguranca.md` | Achados detalhados (restrito, fora do Git) | Novo | 2026-12-11 | Código |
| [estrategia-testes.md](../06-qualidade-testes/estrategia-testes.md) | Estratégia de testes | Novo | 2026-12-11 | `vitest.config.ts`, testes |
| [casos-teste.md](../06-qualidade-testes/casos-teste.md) | CT-001 a CT-059 | Novo | 2026-12-11 | Testes Vitest; validações manuais |
| [resultados-testes.md](../06-qualidade-testes/resultados-testes.md) | Execução do `npm run check` | Novo | 2026-12-11 | Execução local |
| [configuracao.md](../07-infraestrutura-implantacao/configuracao.md) | Ambientes e variáveis | Novo | 2026-12-11 | `server/config/env.ts`, `.env.example` |
| [implantacao.md](../07-infraestrutura-implantacao/implantacao.md) | Build, deploy, migrations, rollback e backup | Novo | 2026-12-11 | `package.json`, `sql/` |
| [monitoramento.md](../07-infraestrutura-implantacao/monitoramento.md) | Logs e health check | Novo | 2026-12-11 | `server/infra/logger.ts` |
| [manual-usuario.md](../08-manuais/manual-usuario.md) | Uso do sistema | Novo | 2026-12-11 | Telas |
| [manual-desenvolvedor.md](../08-manuais/manual-desenvolvedor.md) | Desenvolvimento | Novo | 2026-12-11 | Repositório |
| [manual-administrador.md](../08-manuais/manual-administrador.md) | Administração | Novo | 2026-12-11 | Tela Usuários; SQL |
| [troubleshooting.md](../08-manuais/troubleshooting.md) | Diagnóstico de problemas | Novo | 2026-12-11 | Códigos de erro |
| [guia-integracao-permissoes.md](../08-manuais/guia-integracao-permissoes.md) | Vincular outro projeto ao cadastro central de permissões | Novo | 2026-12-11 | `sql/acesso/novo_projeto.sql`; migrations 002/003; código de acesso do SACP |
| [homologacao-sustentacao.md](../09-encerramento-sustentacao/homologacao-sustentacao.md) | Homologação, entrega, sustentação e roadmap | Novo | 2026-12-11 | ERS |
| [inventario-documental.md](inventario-documental.md) | Este inventário | Novo | 2026-12-11 | — |
| [pendencias-validacao.md](pendencias-validacao.md) | PV-01 a PV-32 | Novo | 2026-12-11 | Todos os documentos |
| [glossario.md](glossario.md) | Termos | Novo | 2026-12-11 | — |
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
