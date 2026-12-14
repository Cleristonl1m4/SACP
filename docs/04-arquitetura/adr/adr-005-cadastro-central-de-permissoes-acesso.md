# ADR-005: Cadastro central de permissões ACESSO compartilhado entre projetos

| Informação | Valor |
|---|---|
| Documento | ADR-005: Cadastro central de permissões ACESSO compartilhado entre projetos |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.0 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-11 |
| Responsável | Pendente de validação |
| Classificação | Interno |

| Campo | Valor |
|---|---|
| Identificador | ADR-005 |
| Título | Perfis e acesso a partir do cadastro central `dbo.ACESSO_*` no REPTEC, compartilhado entre projetos |
| Status | Aceita (evidenciada no código, nas migrations 002 e 003 e em `docs/CADASTRO_DE_PERMISSOES.md`) |
| Data | Não registrada |

## Contexto

O SACP precisa de três perfis (Consulta, Autorizador e Administrador). Também precisa bloquear quem não deve acessar, mesmo com a senha Cigam correta. Antes, as permissões vinham de variáveis de ambiente (`CIGAM_AUTORIZADOR_TIPOS`, `CIGAM_AUTORIZADOR_CODIGOS`), que o README declara não mais usadas.

## Problema

Onde manter quem acessa o SACP, e com qual perfil, de forma administrável e reutilizável?

## Decisão

- **Cadastro:** criado no REPTEC e independente do projeto, com as tabelas `ACESSO_Pessoa`, `ACESSO_Projeto`, `ACESSO_Perfil`, `ACESSO_Usuario` e `ACESSO_Historico`. Cada projeto tem uma visão própria (para o SACP, `dbo.ACESSO_vw_SACP`), e há as procedures `dbo.ACESSO_sp_*`.
- **Leitura:** o SACP lê só a sua visão, com falha fechada. Sem cadastro liberado ou com perfil desconhecido, responde 403. Com o cadastro ilegível, responde 503.
- **Gestão:** feita pela tela Usuários, sobre as procedures. Elas concentram as regras de nível, de último administrador e de homônimos.
- **Outros projetos:** podem aderir com `sql/acesso/novo_projeto.sql`.

## Alternativas

Registradas:

- permissões por variáveis de ambiente (`CIGAM_AUTORIZADOR_TIPOS` e `CIGAM_AUTORIZADOR_CODIGOS`), substituídas segundo o `README.md`;
- uma tabela própria por aplicação, padrão que `docs/CADASTRO_DE_PERMISSOES.md` cita para outro projeto, que mantém a própria tabela de usuários.

## Justificativa

Está registrada em `docs/CADASTRO_DE_PERMISSOES.md`. O objetivo é ter "um único lugar … para dizer quem acessa cada aplicação e com qual perfil", reutilizável "sem alterar a estrutura do banco". Isso inclui a auditoria (`ACESSO_Historico`) e regras únicas para todos os projetos.

## Consequências

- (+) O acesso é administrável pela aplicação e auditado, com as mesmas regras para qualquer projeto.
- (+) O isolamento entre projetos é feito por visão e procedures, desde que o usuário de banco seja restrito.
- (−) Com um usuário de banco `db_owner`, o SACP enxerga o cadastro de todos os projetos. Restringir esse usuário está Pendente de validação (`README.md`).
- (−) Há acoplamento a um schema compartilhado: mudanças no cadastro afetam outros projetos.
- (−) A ordem de deploy é rígida: a migration 003 deve ser aplicada antes do código. Sem ela, o login responde 503 (`README.md`).

## Referências

- `server/infra/accessRepository.ts`, `server/infra/accessAdminRepository.ts`, `server/application/access.ts`
- `sql/migrations/002_*`, `sql/migrations/003_*`, `sql/acesso/novo_projeto.sql`
- [CADASTRO_DE_PERMISSOES.md](../../CADASTRO_DE_PERMISSOES.md), [banco-dados.md](../banco-dados.md)
- [ADR-013](adr-013-revalidacao-do-acesso-a-cada-requisicao.md)
