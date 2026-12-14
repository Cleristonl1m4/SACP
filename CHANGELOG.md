# Changelog

Todas as mudanças relevantes do SACP são registradas aqui, no formato [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

O projeto ainda **não tem versões publicadas**: `package.json` está em `0.0.0` e não há tags no Git. Quando houver releases, use [Semantic Versioning](https://semver.org/lang/pt-BR/).

As mudanças abaixo foram registradas no Git entre 2026-12-09 e 2026-12-14 (ver `git log`) e ainda não fazem parte de uma versão publicada.

## [Não lançado]

### Added

- **Arquitetura em camadas da API** (`server/`): `config`, `domain`, `application`, `infra` e `http`.
  - Substitui o arquivo único `server/index.ts` do snapshot inicial.
  - Ver [arquitetura](docs/04-arquitetura/arquitetura.md).
- **Controle de acesso pelo cadastro central de permissões** (`dbo.ACESSO_*`, migrations `002` e `003`), com perfis Consulta, Autorizador e Administrador. No snapshot, o perfil vinha do `TipoAcesso` do usuário Cigam.
- **Tela Usuários** (Administrador): listagem, busca e ordenação, cadastro a partir dos usuários do Cigam e edição de perfil, situação e observação.
- **Relatório de comissões**: filtros por período de lançamento, representante e cliente, e exportação XLSX gerada no servidor sem biblioteca externa.
- **Pesquisa de pedidos ampliada**: período escolhido, filtros por representante e cliente, e busca por número em qualquer data.
- **Itens do pedido**: exibição do código e do especificador do material.
- **Nova leitura do cadastro de acesso** na confirmação de autorizações. A reautenticação pela senha do Cigam já existia no snapshot.
- **Rate limiting** de login, confirmação, consultas administrativas e relatório.
- **Logs estruturados em JSON** (`server/infra/logger.ts`). O health check `GET /api/health` já existia no snapshot.
- **Testes automatizados com Vitest e Supertest**, e `npm test` incluído no `npm run check`.
- **Scripts `npm run dev`** (API e Vite juntos) e **`npm run dev:lan`** (acesso pela rede local em desenvolvimento).
- **Componentes de interface** reutilizáveis (`src/components/ui/`) e navegação por abas no desktop e barra inferior no celular.
- **Documentação** estruturada em `docs/`, além de `CONTRIBUTING.md`, `SECURITY.md` e este changelog.

### Changed

- **Telas redesenhadas**: Pesquisa de Pedidos, Detalhe do pedido e itens, e Usuários.
- **Itens elegíveis**: passaram a incluir os controles `30` e `50`.
- **Pedidos excluídos**: os do cliente `101` e os com prefixo `CT` ficam fora da pesquisa, dos itens, do relatório e da autorização (regra de negócio).
- **`start:api`**: agora executa o build compilado (`dist-server/`) em vez de `tsx`.
- **`check`**: passou a rodar os testes.
- **`typecheck:api`**: usa `tsconfig.server.json`.
- **ERS**: movida de `docs/README.md` para [docs/02-requisitos/ers-v1.md](docs/02-requisitos/ers-v1.md).
- **Imagens**: movidas de `docs/imagens/` para `docs/assets/images/`.
- **Arquitetura**: `docs/ARQUITETURA.md` virou [docs/04-arquitetura/arquitetura.md](docs/04-arquitetura/arquitetura.md).

### Removed

- **Contagem de "pedidos criados no mês"** na tela principal.
- **Arquivos da ferramenta de prototipação** (`.bolt/`).
- **Migration duplicada** em `supabase/migrations/`. O schema é mantido em `sql/migrations/`.

### Security

- **Proteção contra requisições de outra origem**: `Sec-Fetch-Site` nos endpoints de relatório. A verificação de `Origin` nas operações que alteram dados já existia no snapshot.
- **Permissões no servidor**: o perfil Consulta é recusado nos endpoints de pedidos e itens (`403`).
- **Cookie de sessão sem `Secure` no modo `dev:lan`** (HTTP na rede local). Em produção, `Secure` continua obrigatório com origem HTTPS.

## Snapshot inicial — 2026-12-08

Primeira versão do MVP, gerada a partir de prototipação e anterior ao histórico publicado no Git. Continha:
- frontend React;
- API em arquivo único;
- migration `001_create_sacp_schema.sql`;
- ERS v1.0.
