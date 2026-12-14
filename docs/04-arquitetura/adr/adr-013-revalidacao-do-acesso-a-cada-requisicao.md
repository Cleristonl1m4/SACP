# ADR-013: Revalidação do acesso a cada requisição

| Informação | Valor |
|---|---|
| Documento | ADR-013: Revalidação do acesso a cada requisição |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.0 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-11 |
| Responsável | Pendente de validação |
| Classificação | Interno |

| Campo | Valor |
|---|---|
| Identificador | ADR-013 |
| Título | Revalidação do papel a cada requisição autenticada, com cache curto e invalidação das sessões anteriores à mudança de acesso |
| Status | Aceita (evidenciada no código e em `docs/CADASTRO_DE_PERMISSOES.md`, seção 3) |
| Data | Não registrada |

## Contexto

O papel do usuário é resolvido no login ([ADR-005](adr-005-cadastro-central-de-permissoes-acesso.md)). Porém, um administrador pode desativar ou rebaixar um usuário que está com a sessão aberta. A versão anterior da arquitetura registrava o papel como "congelado no cookie até o `exp`".

## Problema

Como fazer a mudança de acesso valer para as sessões já abertas sem consultar o banco em toda requisição?

## Decisão

A cada requisição autenticada, o middleware `createAuth` consulta `createRoleChecker`, que mantém um cache de 60 s por login. Conforme o resultado:

- **acesso não liberado:** revoga a sessão e responde 401 `SESSION_REQUIRED` com `reason: ACCESS_REVOKED`;
- **`AcessoAlteradoEm` posterior a `iat`**, com tolerância de 30 s: revoga a sessão e responde 401 com `reason: ACCESS_CHANGED`;
- **perfil alterado:** a requisição usa o papel atual.

Além disso:

- as alterações feitas pela tela Usuários chamam `checkRole.forget`;
- a confirmação de autorização relê o cadastro sem cache.

## Alternativas

Registrada na versão anterior da documentação: papel fixo no cookie até a expiração. Foi substituída por esta decisão.

## Justificativa

Registrada em `docs/CADASTRO_DE_PERMISSOES.md` e nos comentários de `middlewares.ts`:

- reativar um usuário não deve reaproveitar um login antigo;
- uma mudança de acesso deve valer em no máximo 60 s.

## Consequências

- (+) Uma revogação vale na hora na instância que fez a mudança e em até 60 s nas demais.
- (−) Cada requisição pode consultar o REPTEC, embora com cache.
- (−) Se o cadastro estiver indisponível, todas as rotas autenticadas respondem 503 (falha fechada).
- (−) Os relógios da aplicação e do banco precisam estar sincronizados (NTP).

## Referências

- `server/http/middlewares.ts` (`createAuth`), `server/application/access.ts`, `server/http/app.test.ts`
- `sql/migrations/003_acesso_gestao_usuarios.sql` (`AcessoAlteradoEm`)
