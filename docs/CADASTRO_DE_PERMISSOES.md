# Cadastro central de permissões (`ACESSO_*`)

Um único lugar, no banco **REPTEC**, para dizer **quem acessa cada aplicação e com qual perfil**. O SACP é o primeiro projeto a usar o cadastro. Qualquer aplicação nova pode usar as mesmas tabelas, sem alterar a estrutura do banco.

O ficha-financeira **não** usa este cadastro: ele continua com a própria tabela `OCR_FIN_Usuario`, e nada aqui depende dela.

---

## 1. Visão geral

```
ACESSO_Pessoa ──┐                ┌── ACESSO_Projeto ── ACESSO_Perfil
 (quem é)       │                │   (aplicações)      (perfis e níveis
                └─ ACESSO_Usuario ┘                      de cada projeto)
                   (pessoa + projeto + login + perfil + ativo)
                          │
              ACESSO_vw_<PROJETO>   ← cada aplicação lê SÓ a sua visão
                          │
                   ACESSO_Historico (auditoria de tudo)
```

- **Pessoa:** é cadastrada uma vez só. Ela pode ter acesso a vários projetos, cada um com o login daquele sistema. No SACP o login é o do Cigam; em outra aplicação pode ser o do AD.
- **Perfil:** cada projeto define os seus, e cada perfil tem um **nível**. Nível maior significa mais permissão, e o perfil de nível mais alto é o administrador do projeto.
- **Visão:** cada aplicação consulta apenas `dbo.ACESSO_vw_<CODIGO>`, que traz só os usuários dela.

## 2. As tabelas

| Tabela | Chave | O que guarda |
|---|---|---|
| `ACESSO_Pessoa` | `Id` (automático) | `NomeCompleto`, `Ativo`, `Observacao`. O nome **não é único**, porque pode haver homônimos. |
| `ACESSO_Projeto` | `Codigo` (ex.: `SACP`) | `Nome`, `Descricao`, `Ativo`. O código vai em maiúsculas e sem espaços. |
| `ACESSO_Perfil` | `Projeto` + `Perfil` | `Nivel` (não se repete no mesmo projeto), `Descricao`, `Ativo` |
| `ACESSO_Usuario` | `Projeto` + `Login` | `PessoaId`, `Perfil`, `Ativo`, `Observacao`. Uma pessoa tem **um** perfil por projeto. |
| `ACESSO_Historico` | `Id` (automático) | `DataHora`, `Acao`, `Projeto`, `Login`, `PessoaId`, `Usuario` (quem fez), `Detalhe` |

Todas as tabelas, exceto o histórico, têm `CriadoPor`, `CriadoEm`, `AtualizadoPor` e `AtualizadoEm`. As datas ficam em UTC.

**Quando o acesso fica liberado:** a coluna `AcessoLiberado` da visão vale 1 somente se estiverem ativos, ao mesmo tempo:
- a pessoa;
- o usuário no projeto;
- o perfil;
- o projeto.

Basta um deles inativo para o acesso ser bloqueado.

A partir da migração 003, o banco exige o **login em maiúsculas** em todos os projetos. Aplicações novas devem gravar e procurar o login em maiúsculas (as procedures já fazem isso).

## 3. O SACP hoje

| Perfil | Nível | Pode |
|---|---|---|
| Consulta | 10 | Só gerar e exportar (XLSX) o relatório de comissões lançadas |
| Autorizador | 20 | Buscar o pedido pelo número completo, ver os itens e informar e confirmar o percentual de comissão (sem lista de pedidos e sem relatório) |
| Administrador | 30 | Pesquisa de pedidos com lista e todos os filtros, autorização, relatório e gestão dos usuários do SACP pela tela **Usuários** |

O administrador inicial é `CLERISTONL`.

Comportamento da aplicação:
- **No login:** depois que o Cigam confirma a senha, o SACP procura na visão `ACESSO_vw_SACP` o login devolvido pelo Cigam. Quem não está cadastrado ou não está liberado é **bloqueado**, mesmo com a senha certa.
- **Durante o uso:** o cadastro é conferido de novo a cada requisição, com cache de até **60 segundos**. Uma alteração feita pela tela de Usuários vale na hora no servidor que a recebeu; em outro servidor do SACP (se houver mais de um) ou quando feita direto no banco, vale em até 60 segundos, mesmo para quem já está conectado.
- **Sessões antigas:** quando o acesso de alguém muda (desativação, reativação, troca de perfil), as sessões abertas antes da mudança deixam de valer e a pessoa precisa entrar de novo. Assim, reativar um usuário não reaproveita um login antigo.
- **Na confirmação de uma comissão:** o cadastro é lido de novo na hora, sem cache.
- **Cadastro fora do ar:** ninguém entra. A aplicação nega o acesso.

## 4. Gerenciar usuários (pela aplicação)

O cadastro **não é feito direto no banco**: é feito na própria aplicação, por quem tem o perfil de nível mais alto do projeto. No SACP, o botão **Usuários** aparece no topo apenas para Administradores.

### 4.1 O que dá para fazer na tela Usuários
- **Ver** todos os usuários do SACP, com perfil e situação (ativo ou inativo), e buscar por nome ou login.
- **Cadastrar:** em **Usuário do Cigam**, digite parte do login ou do nome e escolha a pessoa na lista. A lista vem da tabela de usuários do Cigam (`GEUSUARI`; só código, login e nome são lidos, nunca as colunas de senha). O nome é preenchido com o do Cigam e pode ser completado: o Cigam guarda só 30 caracteres. Depois escolha o perfil. O login e o nome são gravados em maiúsculas.
  - Aparecem desabilitados os usuários que já estão no SACP e os de login fora do padrão (com espaço, por exemplo), que não podem ser cadastrados.
  - Ao gravar, o SACP confere de novo se o login existe no Cigam; se o Cigam estiver fora do ar, o cadastro não é feito.
  - Se já existir alguém com o mesmo nome no cadastro central (por exemplo, a pessoa já usa outro projeto), a tela mostra quem é e pergunta: **é a mesma pessoa** (o novo login fica ligado a ela) ou **outra pessoa com o mesmo nome**.
- **Alterar:** trocar o perfil, **desativar** ou **reativar**, com uma observação opcional (ex.: número do chamado). Desativar e rebaixar pedem confirmação.

### 4.2 Regras (valem para qualquer projeto)
Ficam nas procedures do banco (migração `003`), as mesmas para qualquer aplicação; a aplicação só as chama:
- só quem tem o perfil de **nível mais alto** do projeto, ativo, gerencia usuários;
- você só concede ou altera perfis de **nível menor ou igual** ao seu, e não altera quem tem nível maior;
- você **não altera o seu próprio acesso** (peça a outro administrador);
- o projeto **nunca fica sem administrador ativo**;
- login duplicado, pessoa com dois logins no mesmo projeto e perfil inexistente ou inativo são recusados;
- **tudo** vai para `ACESSO_Historico`, com o seu login como autor.

**Administrador = perfil de nível mais alto.** As procedures consideram administrador quem tem o perfil de maior nível do projeto. No SACP esse perfil é o "Administrador" (nível 30). Não crie perfil de nível maior que ele, ou a tela de Usuários deixa de funcionar para todos.

**Observação:** ao alterar alguém, o campo "Motivo da alteração" vai para o histórico e passa a ser a observação do usuário.

> **Desative em vez de apagar.** Não existe exclusão: o histórico depende dos registros.

### 4.3 Operações excepcionais (só o DBA, no banco)
Ficam fora da aplicação por atingirem **todos** os projetos ou o projeto inteiro:
- **criar um projeto novo** e o seu primeiro administrador: `sql/acesso/novo_projeto.sql` (seção 5);
- **desligamento:** desativar a pessoa em todos os projetos de uma vez. Antes disso, o administrador de cada projeto pode simplesmente desativá-la pela tela.

```sql
DECLARE @PessoaId INT = 0;                       -- Id da pessoa (ver consulta 4.4)
DECLARE @Autor VARCHAR(100) = LEFT(SUSER_SNAME(), 100);
BEGIN TRANSACTION;
UPDATE dbo.ACESSO_Pessoa SET [Ativo] = 0, [AtualizadoPor] = @Autor, [AtualizadoEm] = GETUTCDATE()
WHERE [Id] = @PessoaId;
INSERT INTO dbo.ACESSO_Historico ([Acao], [PessoaId], [Usuario], [Detalhe])
VALUES ('desativar_pessoa', @PessoaId, @Autor, 'Desligamento');
COMMIT;
```

### 4.4 Consultas úteis (somente leitura)

```sql
-- Usuários de um projeto, com a situação de cada um
SELECT * FROM dbo.ACESSO_vw_SACP ORDER BY [Nivel] DESC, [Nome];

-- Tudo o que uma pessoa acessa, em todos os projetos
SELECT p.[Id], p.[NomeCompleto], p.[Ativo] AS PessoaAtiva, u.[Projeto], u.[Login], u.[Perfil], u.[Ativo] AS UsuarioAtivo
FROM dbo.ACESSO_Pessoa AS p
LEFT JOIN dbo.ACESSO_Usuario AS u ON u.[PessoaId] = p.[Id]
WHERE p.[NomeCompleto] LIKE '%FULANO%'
ORDER BY p.[NomeCompleto], u.[Projeto];

-- Últimas mudanças (auditoria)
SELECT TOP (50) * FROM dbo.ACESSO_Historico ORDER BY [Id] DESC;
```

### 4.5 "Não consigo entrar": como diagnosticar
Na tela Usuários, procure o login:
- **não aparece:** não está cadastrado no SACP. Confira se é o mesmo login que a pessoa usa no Cigam;
- **aparece como Inativo:** reative;
- **aparece ativo e a pessoa continua bloqueada:** a pessoa pode ter sido desativada em todos os projetos (desligamento). Confira com a consulta "Tudo o que uma pessoa acessa" (coluna `PessoaAtiva`).

## 5. Usar o cadastro em um projeto novo

> Passo a passo completo, com exemplos de código e checklist: [Guia de integração](08-manuais/guia-integracao-permissoes.md).

### 5.1 Banco (DBA, uma vez por projeto): `sql/acesso/novo_projeto.sql`
Preencha o código e o nome do projeto, a **lista de perfis com seus níveis**, o primeiro administrador e, opcionalmente, o usuário de banco da aplicação. Execute com F5. Numa única transação, o script:
1. cadastra o projeto e os perfis;
2. cria a visão `dbo.ACESSO_vw_<CODIGO>`;
3. cadastra o primeiro administrador;
4. se o usuário de banco foi informado, dá a ele leitura **só na visão** e `EXECUTE` nas procedures de gestão.

Daí em diante, os usuários são gerenciados **pela aplicação**, pelo administrador.

Dicas para os níveis: deixe intervalos (10, 20, 30…) para incluir um perfil intermediário depois; o de nível mais alto é sempre o administrador do projeto.

### 5.2 Aplicação: login e permissões
O SACP é a referência: `server/application/access.ts`, `server/infra/accessRepository.ts` e `server/http/middlewares.ts`.

1. **Leia só a visão do projeto**, com consulta parametrizada:
   ```sql
   SELECT [Login], [Nome], [Perfil], [Nivel], [AcessoLiberado]
   FROM dbo.ACESSO_vw_<CODIGO> WHERE [Login] = @login
   ```
2. **A chave é a identidade devolvida pelo sistema de autenticação** (Cigam, AD…), **nunca o texto digitado**: sem espaços nas pontas e em maiúsculas.
3. **Falhe fechado:** libere **somente** com linha encontrada, `AcessoLiberado = 1` e um perfil que a aplicação conhece. Nenhuma linha, acesso inativo, perfil desconhecido ou erro de banco: negue.
4. **Confira de novo durante a sessão:** a cada requisição com cache curto (até 60 s) e **sem cache** antes de ações sensíveis.
5. **O que cada perfil pode fazer fica no código da aplicação.** O banco diz qual é o perfil.

### 5.3 Aplicação: tela de gestão de usuários
O SACP é a referência: `server/infra/accessAdminRepository.ts`, `server/application/adminUsers.ts` e `src/screens/UsersScreen.tsx`. A aplicação **não grava nas tabelas**: chama as procedures, que aplicam as regras da seção 4.2.

| Procedure | Para quê |
|---|---|
| `ACESSO_sp_ListarUsuarios @Projeto, @ConcedidoPor` | Lista os usuários do projeto (só para administrador) |
| `ACESSO_sp_ListarPerfis @Projeto` | Perfis ativos, por nível |
| `ACESSO_sp_BuscarPessoas @Projeto, @ConcedidoPor, @Nome` | Pessoas com nome parecido (para a pergunta de homônimo) |
| `ACESSO_sp_CadastrarUsuario @Projeto, @ConcedidoPor, @Login, @NomeCompleto, @Perfil, @PessoaId, @CriarNovaPessoa, @Observacao` | Cadastra (e cria a pessoa, se for nova) |
| `ACESSO_sp_AlterarUsuario @Projeto, @ConcedidoPor, @Login, @NovoPerfil, @Ativo, @Observacao` | Troca perfil, desativa ou reativa |

- `@ConcedidoPor` é **sempre o login do usuário autenticado na sessão**, nunca um valor vindo da tela ou da requisição.
- A visão do projeto traz `AcessoAlteradoEm` (UTC): descarte sessões emitidas antes desse momento, para que uma reativação ou troca de perfil exija novo login. Isso exige relógios sincronizados (NTP) entre o servidor da aplicação e o banco; o SACP usa 30 s de tolerância.
- As recusas chegam como erro do SQL Server com estes números. Traduza cada um para uma mensagem da aplicação, sem mostrar a mensagem do banco; qualquer outro erro é "cadastro indisponível".

  | Nº | Motivo | Nº | Motivo |
  |---|---|---|---|
  | 52001 | Login inválido | 52010 | Nada informado para alterar |
  | 52002 | Nome completo ausente | 52011 | Alterar o próprio acesso |
  | 52004 | Perfil inexistente ou inativo | 52012 | Usuário não cadastrado no projeto |
  | 52005 | Quem pede não é administrador ativo | 52013 | Alvo com nível maior que o seu |
  | 52006 | Perfil acima do seu nível | 52014 | Já está com esse perfil e situação |
  | 52007 | Login já cadastrado no projeto | 52015 | Último administrador ativo |
  | 52008 | Pessoa inexistente ou inativa | 52016 | Homônimo: confirmar se é a mesma pessoa |
  | 52009 | Pessoa já tem login no projeto | 52017 | Busca com menos de 3 letras |
- Depois de alterar alguém, descarte o cache de acesso daquele login, para a mudança valer na hora.

## 6. Segurança

- **Usuário de banco restrito por aplicação.** O isolamento entre projetos depende disso. Cada aplicação deve ter o próprio usuário de banco, com somente:
  ```sql
  GRANT SELECT ON dbo.ACESSO_vw_<CODIGO> TO [<usuario_da_aplicacao>];
  GRANT EXECUTE ON dbo.ACESSO_sp_ListarUsuarios TO [<usuario_da_aplicacao>];
  GRANT EXECUTE ON dbo.ACESSO_sp_ListarPerfis TO [<usuario_da_aplicacao>];
  GRANT EXECUTE ON dbo.ACESSO_sp_BuscarPessoas TO [<usuario_da_aplicacao>];
  GRANT EXECUTE ON dbo.ACESSO_sp_CadastrarUsuario TO [<usuario_da_aplicacao>];
  GRANT EXECUTE ON dbo.ACESSO_sp_AlterarUsuario TO [<usuario_da_aplicacao>];
  -- mais as permissões das tabelas da própria aplicação
  ```
  Não conceda nada direto nas tabelas `ACESSO_*` nem `db_owner`. Com `db_owner` (situação atual do SACP), a aplicação consegue ler e alterar o cadastro de **todos** os projetos.
- **As procedures confiam no `@Projeto` e no `@ConcedidoPor` informados por quem as chama.** Quem tem `EXECUTE` nelas consegue, em tese, agir como administrador de **qualquer** projeto. Por isso:
  - só aplicações confiáveis, que autenticam o usuário, recebem `EXECUTE`, e nunca aceitam esses valores da requisição;
  - quando houver um segundo projeto com usuário de banco próprio, antes de dar `EXECUTE` a ele, vincule cada projeto ao seu usuário de banco dentro das procedures (melhoria prevista abaixo).
- **Não apague registros:** desative. O histórico é a trilha de auditoria.

## 7. Arquivos

| Arquivo | Para quê |
|---|---|
| `sql/migrations/002_acesso_usuario_sistema.sql` | Cria as tabelas, a visão do SACP, os perfis do SACP e o primeiro administrador. Já foi aplicada. |
| `sql/migrations/002_verificar_acesso_usuario_sistema.sql` | Confere a 002 (somente leitura) |
| `sql/migrations/002_reverter_acesso_usuario_sistema.sql` | Desfaz a 002. **Apaga tudo** e exige confirmação no próprio arquivo. |
| `sql/migrations/003_acesso_gestao_usuarios.sql` | Cria as procedures de gestão de usuários, exige login em maiúsculas e corrige a grafia do perfil na visão do SACP |
| `sql/migrations/003_verificar_acesso_gestao_usuarios.sql` | Confere a 003 (somente leitura) |
| `sql/migrations/003_reverter_acesso_gestao_usuarios.sql` | Desfaz a 003, sem apagar usuários; exige confirmação no arquivo |
| `sql/acesso/novo_projeto.sql` | Incluir uma aplicação nova no cadastro (DBA) |

**Para levar a outro banco:**
1. Execute as migrações `002` e `003`. Se o novo ambiente não tiver o SACP, remova delas a parte do SACP: a visão `ACESSO_vw_SACP`, os INSERTs do projeto e as verificações de `sacp.authorizations`.
2. Use `novo_projeto.sql` para cada aplicação.

## 8. Melhorias previstas

- Usuário de banco restrito para o SACP, no lugar do `db_owner`.
- Vincular cada projeto ao seu usuário de banco dentro das procedures, para que a aplicação de um projeto não consiga agir em outro. Necessário antes de dar `EXECUTE` a uma segunda aplicação.
- Teste automatizado das procedures num SQL Server de testes (hoje são testadas por script, com rollback, no REPTEC).
