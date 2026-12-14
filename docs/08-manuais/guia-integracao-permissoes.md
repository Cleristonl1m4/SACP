# Guia: como usar o cadastro central de permissões

| Informação | Valor |
|---|---|
| Documento | Guia de integração do cadastro central de permissões |
| Projeto | Cadastro central de permissões (`dbo.ACESSO_*`, banco REPTEC); referência: SACP |
| Versão | 1.0 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-11 |
| Responsável | [Clériston Lima](https://github.com/Cleristonl1m4) |
| Classificação | Interno |

Este guia ensina, passo a passo, a **vincular uma aplicação nova ao cadastro central de permissões** e a aplicar as permissões no código dela. É para o DBA e para a equipe que desenvolve a aplicação. O SACP é a implementação de referência.

O modelo completo (tabelas, regras e operações do dia a dia) está em [CADASTRO_DE_PERMISSOES.md](../CADASTRO_DE_PERMISSOES.md). Aqui está o **roteiro de integração**.

## Sumário

1. [Como funciona, em 1 minuto](#1-como-funciona-em-1-minuto)
2. [Pré-requisitos](#2-pré-requisitos)
3. [Passo 1 — Planejar o projeto](#3-passo-1--planejar-o-projeto)
4. [Passo 2 — Cadastrar o projeto no banco (DBA)](#4-passo-2--cadastrar-o-projeto-no-banco-dba)
5. [Passo 3 — Usuário de banco da aplicação (DBA)](#5-passo-3--usuário-de-banco-da-aplicação-dba)
6. [Passo 4 — Aplicar as permissões no login](#6-passo-4--aplicar-as-permissões-no-login)
7. [Passo 5 — Conferir o acesso durante a sessão](#7-passo-5--conferir-o-acesso-durante-a-sessão)
8. [Passo 6 — Tela de gestão de usuários (opcional)](#8-passo-6--tela-de-gestão-de-usuários-opcional)
9. [Passo 7 — Testar antes de publicar](#9-passo-7--testar-antes-de-publicar)
10. [Operação do dia a dia](#10-operação-do-dia-a-dia)
11. [Problemas comuns](#11-problemas-comuns)
12. [Checklist final](#12-checklist-final)

## 1. Como funciona, em 1 minuto

O cadastro fica no banco **REPTEC** e responde a uma pergunta: **quem acessa cada aplicação, e com qual perfil.**

```mermaid
flowchart LR
    P["ACESSO_Pessoa<br/>quem é (uma vez só)"] --> U["ACESSO_Usuario<br/>pessoa + projeto + login + perfil + ativo"]
    PR["ACESSO_Projeto<br/>cada aplicação"] --> PF["ACESSO_Perfil<br/>perfis e níveis do projeto"]
    PF --> U
    U --> V["dbo.ACESSO_vw_CODIGO<br/>visão do projeto"]
    V -->|"SELECT pelo login"| APP["Sua aplicação"]
    APP -->|"EXEC procedures (gestão)"| SP["dbo.ACESSO_sp_*"]
    SP --> H["ACESSO_Historico<br/>auditoria"]
```

As quatro regras que guiam tudo:

1. **Cada aplicação lê só a própria visão** (`dbo.ACESSO_vw_<CODIGO>`) e nunca as tabelas.
2. **O banco diz qual é o perfil; o código da aplicação decide o que cada perfil pode fazer.**
3. **Falha fechada:** sem cadastro, sem acesso liberado, com perfil desconhecido ou com erro de banco, o acesso é **negado**.
4. **A aplicação não grava nas tabelas.** O cadastro e as alterações de usuários passam pelas procedures `dbo.ACESSO_sp_*`, que aplicam as regras e registram o histórico.

## 2. Pré-requisitos

| Item | Como conferir |
|---|---|
| Banco REPTEC com as migrations `002` e `003` aplicadas | `sql/migrations/002_verificar_acesso_usuario_sistema.sql` e `003_verificar_acesso_gestao_usuarios.sql`: todas as linhas com situação OK |
| Permissão do DBA para `CREATE VIEW` e `GRANT` | — |
| Um sistema de autenticação que devolva o **login** do usuário (ex.: API de login do Cigam, Active Directory) | O login devolvido é a chave no cadastro |
| Relógios sincronizados (NTP) entre o servidor da aplicação e o banco | Necessário no passo 5 |

Para usar o cadastro em **outro banco**, que não o REPTEC: aplique as migrations `002` e `003` nele, removendo a parte específica do SACP (a visão `ACESSO_vw_SACP`, os INSERTs do projeto SACP e as verificações de `sacp.authorizations`). Ver [CADASTRO_DE_PERMISSOES.md](../CADASTRO_DE_PERMISSOES.md), seção 7.

## 3. Passo 1 — Planejar o projeto

Antes de tocar no banco, defina com a área de negócio:

| Decisão | Regra | Exemplo (fictício) |
|---|---|---|
| **Código do projeto** | Maiúsculas, números e `_`, até 30 caracteres; não muda depois | `COMPRAS` |
| **Nome** | Livre | Sistema de Compras |
| **Perfis e níveis** | Nível maior = mais permissão. Deixe intervalos (10, 20, 30). **O perfil de nível mais alto é o administrador do projeto** | Consulta (10), Operador (20), Administrador (30) |
| **Primeiro administrador** | Login dele **neste** sistema, em maiúsculas | `USUARIO.EXEMPLO` |
| **Origem do login** | Que sistema autentica e qual campo vira o login | Login devolvido pelo AD |
| **O que cada perfil pode fazer** | Fica no código da aplicação | Consulta: só leitura; Operador: lança pedidos; Administrador: tudo e mais usuários |

> Não crie depois um perfil com nível maior que o do administrador. As procedures consideram administrador quem tem o maior nível; um perfil acima dele tira o poder de gestão de todos.

## 4. Passo 2 — Cadastrar o projeto no banco (DBA)

Use o script pronto `sql/acesso/novo_projeto.sql`, no SQL Server Management Studio, conectado ao REPTEC.

1. Abra o arquivo e preencha **só** o bloco `PREENCHA AQUI`:

   ```sql
   DECLARE @Codigo          VARCHAR(30)  = 'COMPRAS';
   DECLARE @Nome            VARCHAR(200) = 'Sistema de Compras';
   DECLARE @Descricao       VARCHAR(500) = NULL;
   INSERT INTO @Perfis ([Perfil], [Nivel], [Descricao]) VALUES
       ('Consulta',      10, 'Somente consulta'),
       ('Operador',      20, 'Consulta e operação do dia a dia'),
       ('Administrador', 30, 'Tudo, mais cadastrar usuários e conceder perfis até o próprio nível');
   DECLARE @AdminLogin      VARCHAR(100) = 'USUARIO.EXEMPLO';
   DECLARE @AdminPessoaId   INT          = NULL;          -- preencha se a pessoa já usa outro projeto
   DECLARE @AdminNome       VARCHAR(200) = 'NOME COMPLETO DO ADMINISTRADOR';
   DECLARE @UsuarioBancoApp SYSNAME      = 'app_compras'; -- usuário de banco da aplicação (passo 3); ou NULL
   ```

2. Execute o arquivo inteiro (F5). Tudo acontece numa única transação; se der erro, **nada** é gravado.
3. O script faz, nesta ordem:
   1. cadastra o projeto e os perfis;
   2. cria a visão `dbo.ACESSO_vw_COMPRAS`;
   3. cadastra o primeiro administrador no perfil de nível mais alto;
   4. registra tudo em `ACESSO_Historico`;
   5. se `@UsuarioBancoApp` foi informado, concede a ele `SELECT` **só na visão** e `EXECUTE` nas procedures de gestão.
4. Ao final, o script mostra o conteúdo da visão. Confira que o administrador aparece com `AcessoLiberado = 1`.

**Se a pessoa já existe** (usa outro projeto), informe `@AdminPessoaId` em vez de `@AdminNome`, para não duplicar a pessoa. Para achar o Id:

```sql
SELECT [Id], [NomeCompleto], [Ativo] FROM dbo.ACESSO_Pessoa WHERE [NomeCompleto] LIKE '%PARTE DO NOME%';
```

**Erros do script** (nada é gravado):

| Nº | Causa |
|---|---|
| 53000 | Conectado no banco errado (tabelas não encontradas) |
| 53001 | Código inválido |
| 53002 | Nome não informado |
| 53003 | Projeto ou visão já existe |
| 53004 | Nenhum perfil informado |
| 53005 | Login do administrador vazio ou com caractere inválido |
| 53006 | Falta o nome ou o Id da pessoa |
| 53007 | `@AdminPessoaId` inexistente ou inativo |
| 53008 | `@UsuarioBancoApp` não existe no banco |

## 5. Passo 3 — Usuário de banco da aplicação (DBA)

**O isolamento entre projetos depende do usuário de banco.** Cada aplicação deve ter o próprio, com o mínimo de permissão:

```sql
GRANT SELECT  ON dbo.ACESSO_vw_COMPRAS          TO [app_compras];
GRANT EXECUTE ON dbo.ACESSO_sp_ListarUsuarios   TO [app_compras];  -- só se houver tela de gestão (passo 6)
GRANT EXECUTE ON dbo.ACESSO_sp_ListarPerfis     TO [app_compras];
GRANT EXECUTE ON dbo.ACESSO_sp_BuscarPessoas    TO [app_compras];
GRANT EXECUTE ON dbo.ACESSO_sp_CadastrarUsuario TO [app_compras];
GRANT EXECUTE ON dbo.ACESSO_sp_AlterarUsuario   TO [app_compras];
-- mais as permissões nas tabelas próprias da aplicação
```

Se `@UsuarioBancoApp` foi informado no passo 2, esses `GRANT` já foram feitos.

- **Nunca** conceda acesso direto às tabelas `ACESSO_*`, nem `db_owner`. Com `db_owner` a aplicação lê e altera o cadastro de **todos** os projetos.
- **Atenção:** as procedures confiam nos parâmetros `@Projeto` e `@ConcedidoPor` enviados pela aplicação. Quem tem `EXECUTE` nelas pode, em tese, agir em **qualquer** projeto. Por isso:
  - só dê `EXECUTE` a aplicações confiáveis, que autenticam o usuário;
  - a aplicação nunca pode aceitar esses valores vindos da tela ou da requisição (passo 6);
  - antes de dar `EXECUTE` a uma **segunda** aplicação com usuário de banco próprio, o ideal é vincular cada projeto ao seu usuário de banco dentro das procedures. Essa melhoria está prevista no [CADASTRO_DE_PERMISSOES.md](../CADASTRO_DE_PERMISSOES.md), seção 8.
- Se a aplicação só precisa saber o perfil e não terá tela de gestão, conceda **apenas** o `SELECT` na visão.

## 6. Passo 4 — Aplicar as permissões no login

### 6.1 Fluxo

```mermaid
sequenceDiagram
    actor Usuario as Usuário
    participant App as Aplicação
    participant Auth as Sistema de autenticação
    participant DB as REPTEC (visão do projeto)
    Usuario->>App: login e senha
    App->>Auth: autentica
    Auth-->>App: OK + login oficial do usuário
    App->>DB: SELECT na visão pelo login (maiúsculas)
    DB-->>App: Perfil, Nivel, AcessoLiberado, AcessoAlteradoEm
    alt linha encontrada, AcessoLiberado = 1 e perfil conhecido
        App-->>Usuario: cria a sessão com o perfil
    else qualquer outro caso, inclusive erro de banco
        App-->>Usuario: acesso negado
    end
```

### 6.2 Consulta

Leia **só a visão do projeto**, sempre com parâmetro, nunca concatenando texto:

```sql
SELECT TOP (1) [Login], [Nome], [Perfil], [Nivel], [AcessoLiberado], [AcessoAlteradoEm]
FROM dbo.ACESSO_vw_COMPRAS
WHERE [Login] = @login;
```

| Coluna | Significado |
|---|---|
| `Login` | Login no sistema (sempre em maiúsculas) |
| `Nome` | Nome completo da pessoa |
| `Perfil`, `Nivel` | Perfil do usuário no projeto e o nível dele |
| `AcessoLiberado` | 1 só se pessoa, usuário, perfil e projeto estiverem **todos** ativos |
| `AcessoAlteradoEm` | Última mudança no acesso, em UTC (usado no passo 5) |

### 6.3 Regras obrigatórias

1. **A chave é o login devolvido pelo sistema de autenticação**, nunca o texto que o usuário digitou. Tire os espaços das pontas e converta para maiúsculas.
2. **Libere somente** com: linha encontrada **e** `AcessoLiberado = 1` **e** um perfil que o código conhece.
3. **Negue em todos os outros casos**: nenhuma linha, acesso inativo, perfil desconhecido (por exemplo, criado no banco e ainda não tratado no código), **erro ou banco fora do ar**.
4. Mostre uma mensagem neutra, como "Seu usuário não tem acesso. Procure o administrador do sistema.", sem dizer qual condição falhou.
5. **Mapeie o perfil para permissões no código**, num único lugar, e confira a permissão no **servidor** em cada operação. Esconder botões na tela é só conveniência, não proteção.

### 6.4 Exemplo em Node.js/TypeScript (como no SACP)

Baseado em `server/infra/accessRepository.ts` e `server/application/access.ts` do SACP, com o pacote `mssql`.

```ts
import sql from 'mssql';

type Perfil = 'Consulta' | 'Operador' | 'Administrador';
const PERFIS: readonly Perfil[] = ['Consulta', 'Operador', 'Administrador'];

export class AcessoNegado extends Error {}

/** Lê o perfil do usuário no projeto. Falha fechada: qualquer dúvida => AcessoNegado ou erro. */
export async function perfilDoUsuario(pool: sql.ConnectionPool, loginOficial: string): Promise<Perfil> {
  const login = loginOficial.trim().toUpperCase();
  if (!login) throw new AcessoNegado();
  const result = await pool.request()
    .input('login', sql.VarChar(100), login)
    .query(`SELECT TOP (1) [Perfil], [AcessoLiberado], [AcessoAlteradoEm]
            FROM dbo.ACESSO_vw_COMPRAS WHERE [Login] = @login`);
  const row = result.recordset[0];
  const perfil = PERFIS.find((p) => p.toLowerCase() === String(row?.Perfil ?? '').toLowerCase());
  if (!row || row.AcessoLiberado !== true || !perfil) throw new AcessoNegado();
  return perfil;
}
// Erro de banco não é capturado aqui: ele propaga, e o login deve responder "indisponível", nunca liberar.

/** O que cada perfil pode fazer: decisão da aplicação, num único lugar. */
export const podeOperar = (p: Perfil) => p === 'Operador' || p === 'Administrador';
export const podeGerirUsuarios = (p: Perfil) => p === 'Administrador';
```

### 6.5 Exemplo em C# (.NET, ADO.NET)

Este exemplo é ilustrativo e não é usado em nenhum projeto atual. Ele mostra a mesma lógica com `Microsoft.Data.SqlClient`.

```csharp
public enum Perfil { Consulta, Operador, Administrador }

public static async Task<Perfil> PerfilDoUsuarioAsync(SqlConnection conn, string loginOficial)
{
    var login = (loginOficial ?? "").Trim().ToUpperInvariant();
    if (login.Length == 0) throw new UnauthorizedAccessException();

    using var cmd = new SqlCommand(
        "SELECT TOP (1) [Perfil], [AcessoLiberado] FROM dbo.ACESSO_vw_COMPRAS WHERE [Login] = @login", conn);
    cmd.Parameters.Add("@login", SqlDbType.VarChar, 100).Value = login;

    using var r = await cmd.ExecuteReaderAsync();
    if (!await r.ReadAsync() || !r.GetBoolean(1)
        || !Enum.TryParse<Perfil>(r.GetString(0), ignoreCase: true, out var perfil))
        throw new UnauthorizedAccessException();   // falha fechada
    return perfil;
}
```

## 7. Passo 5 — Conferir o acesso durante a sessão

O login não basta: um administrador pode desativar alguém ou trocar o perfil enquanto essa pessoa está conectada. O SACP resolve assim, e é o recomendado:

| Momento | O que fazer | Referência no SACP |
|---|---|---|
| A cada requisição autenticada | Reler o acesso, com **cache curto por login (até 60 s)**. Recusado ou inativo: encerre a sessão | `createRoleChecker` em `server/application/access.ts`; `createAuth` em `server/http/middlewares.ts` |
| Antes de ações sensíveis (gravar, aprovar, pagar) | Reler **sem cache** | `server/application/authorizeItems.ts` (chama `resolveRole` direto) |
| Depois de mudar o acesso de alguém pela própria aplicação | Descartar o cache daquele login (`forget`) | `server/http/adminRoutes.ts` |
| Sessão emitida antes de `AcessoAlteradoEm` | Descartar a sessão e exigir novo login. Assim, uma reativação ou troca de perfil não reaproveita um login antigo. Use uma tolerância de cerca de 30 s para diferença de relógio, e mantenha os relógios sincronizados (NTP) | `server/http/middlewares.ts` |

Guarde o resultado de erro (acesso negado) no cache também, mas **nunca** guarde erro de banco: ele deve fazer a requisição falhar.

## 8. Passo 6 — Tela de gestão de usuários (opcional)

Se o administrador do projeto vai cadastrar usuários pela própria aplicação, como na tela **Usuários** do SACP, a aplicação **chama as procedures** e não grava nas tabelas. As regras ficam no banco e valem igual para todos os projetos:
- só o perfil de nível mais alto, ativo, gerencia usuários;
- ninguém concede ou altera um perfil acima do próprio nível;
- ninguém altera o próprio acesso;
- o projeto nunca fica sem administrador ativo;
- tudo vai para o histórico.

### 8.1 Procedures

| Procedure | Parâmetros | Para quê |
|---|---|---|
| `ACESSO_sp_ListarUsuarios` | `@Projeto`, `@ConcedidoPor` | Lista os usuários do projeto (só para administrador) |
| `ACESSO_sp_ListarPerfis` | `@Projeto` | Perfis ativos, por nível |
| `ACESSO_sp_BuscarPessoas` | `@Projeto`, `@ConcedidoPor`, `@Nome` | Pessoas com nome parecido, para a pergunta de homônimo |
| `ACESSO_sp_CadastrarUsuario` | `@Projeto`, `@ConcedidoPor`, `@Login`, `@NomeCompleto`, `@Perfil`, `@PessoaId`, `@CriarNovaPessoa`, `@Observacao` | Cadastra o usuário e cria a pessoa, se for nova |
| `ACESSO_sp_AlterarUsuario` | `@Projeto`, `@ConcedidoPor`, `@Login`, `@NovoPerfil`, `@Ativo`, `@Observacao` | Troca o perfil, desativa ou reativa |

Tipos: `@Projeto` `VARCHAR(30)`, `@ConcedidoPor` e `@Login` `VARCHAR(100)`, `@NomeCompleto` e `@Nome` `VARCHAR(200)`, `@Perfil` e `@NovoPerfil` `VARCHAR(30)`, `@Observacao` `VARCHAR(500)`, `@PessoaId` `INT`, `@CriarNovaPessoa` e `@Ativo` `BIT`.

### 8.2 Regras para a aplicação

- **`@Projeto` é uma constante no código** (ex.: `'COMPRAS'`), nunca um valor vindo da requisição.
- **`@ConcedidoPor` é sempre o login do usuário autenticado na sessão**, nunca um valor vindo da tela.
- **Homônimo (erro 52016):** pergunte ao administrador se é a mesma pessoa. Se for, repita com `@PessoaId`; se não for, repita com `@CriarNovaPessoa = 1`.
- **Depois de alterar alguém**, descarte o cache de acesso daquele login (passo 5).
- **Traduza os erros** abaixo para mensagens da aplicação, sem mostrar o texto do banco. Qualquer outro erro vira "cadastro indisponível".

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

### 8.3 Exemplo (Node.js, como no SACP)

Baseado em `server/infra/accessAdminRepository.ts`:

```ts
const PROJETO = 'COMPRAS';   // constante: nunca da requisição

export async function alterarUsuario(pool: sql.ConnectionPool, loginDaSessao: string,
  alvo: { login: string; novoPerfil?: string; ativo?: boolean; observacao?: string }) {
  try {
    await pool.request()
      .input('Projeto', sql.VarChar(30), PROJETO)
      .input('ConcedidoPor', sql.VarChar(100), loginDaSessao)   // da sessão, nunca do corpo
      .input('Login', sql.VarChar(100), alvo.login.trim().toUpperCase())
      .input('NovoPerfil', sql.VarChar(30), alvo.novoPerfil ?? null)
      .input('Ativo', sql.Bit, alvo.ativo ?? null)
      .input('Observacao', sql.VarChar(500), alvo.observacao ?? null)
      .execute('dbo.ACESSO_sp_AlterarUsuario');
  } catch (e) {
    const numero = (e as { number?: number }).number;
    throw traduzirErroDoCadastro(numero);   // tabela 52001–52017; demais => "cadastro indisponível"
  }
}
```

**De onde vem o login a cadastrar:** no SACP o administrador escolhe a pessoa numa busca no cadastro de usuários do Cigam (`GEUSUARI`), e o servidor confere de novo que o login existe antes de gravar. Em outro projeto, use a fonte equivalente (por exemplo, o AD), para não cadastrar logins digitados errado.

## 9. Passo 7 — Testar antes de publicar

| Cenário | Resultado esperado |
|---|---|
| Administrador inicial faz login | Entra com o perfil de nível mais alto |
| Login autenticado, mas sem cadastro no projeto | Acesso negado |
| Usuário cadastrado e desativado | Acesso negado; se estava conectado, a sessão cai em até 60 s |
| Pessoa desativada (desligamento) | Acesso negado em **todos** os projetos |
| Perfil criado no banco, mas desconhecido do código | Acesso negado |
| Banco fora do ar no login | Acesso negado ("indisponível"), nunca liberado |
| Troca de perfil de alguém conectado | A sessão antiga deixa de valer e a pessoa entra de novo com o perfil novo |
| Operação proibida para o perfil, chamada direto na API | Recusada pelo servidor (403) |
| Gestão: alterar o próprio acesso / conceder perfil acima do seu | Recusado (52011 / 52006) |
| Gestão: desativar o último administrador | Recusado (52015) |

Os testes automatizados do SACP podem servir de modelo: `server/application/access.test.ts`, `server/application/adminUsers.test.ts`, `server/infra/accessAdminRepository.test.ts` e os casos de acesso em `server/http/app.test.ts`.

## 10. Operação do dia a dia

- **Cadastrar, trocar perfil, desativar:** pela tela de gestão da aplicação, feito pelo administrador do projeto. Sem tela, só o DBA altera, seguindo as mesmas regras e registrando no histórico.
- **Desligamento de uma pessoa** (todos os projetos de uma vez): operação do DBA; o script está em [CADASTRO_DE_PERMISSOES.md](../CADASTRO_DE_PERMISSOES.md), seção 4.3.
- **Desative, não apague.** Não existe exclusão: o histórico depende dos registros.
- **Consultas úteis** (somente leitura):

```sql
-- Usuários do projeto
SELECT * FROM dbo.ACESSO_vw_COMPRAS ORDER BY [Nivel] DESC, [Nome];

-- Tudo o que uma pessoa acessa, em todos os projetos
SELECT p.[Id], p.[NomeCompleto], p.[Ativo] AS PessoaAtiva, u.[Projeto], u.[Login], u.[Perfil], u.[Ativo] AS UsuarioAtivo
FROM dbo.ACESSO_Pessoa AS p
LEFT JOIN dbo.ACESSO_Usuario AS u ON u.[PessoaId] = p.[Id]
WHERE p.[NomeCompleto] LIKE '%PARTE DO NOME%'
ORDER BY p.[NomeCompleto], u.[Projeto];

-- Últimas mudanças no projeto (auditoria)
SELECT TOP (50) * FROM dbo.ACESSO_Historico WHERE [Projeto] = 'COMPRAS' ORDER BY [Id] DESC;
```

## 11. Problemas comuns

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| Ninguém entra; o login diz "indisponível" | Usuário de banco sem `SELECT` na visão, visão inexistente ou banco fora do ar | Confira o `GRANT` do passo 3 e a conexão |
| Uma pessoa com senha certa é recusada | Login não cadastrado, cadastrado com outra grafia, ou algum dos quatro itens inativo | Rode a consulta "Tudo o que uma pessoa acessa" e confira `PessoaAtiva`, `UsuarioAtivo` e o login exato |
| Login salvo em minúsculas é recusado pelo banco | Desde a migration 003 o login é obrigatoriamente em maiúsculas | Sempre converta para maiúsculas antes de gravar ou procurar |
| A tela de gestão some para todos | Foi criado um perfil com nível maior que o do administrador | Corrija o nível (DBA), mantendo o administrador como o maior |
| Mudança feita no banco demora a valer | Cache de até 60 s por servidor | Normal; ou reinicie a aplicação |
| Usuário precisa entrar de novo após troca de perfil | Comportamento esperado (`AcessoAlteradoEm`) | — |
| Sessões caem sem motivo após mudanças de acesso | Relógio do servidor da aplicação diferente do banco | Sincronize os relógios (NTP) |
| Erro 52005 em tudo na tela de gestão | `@ConcedidoPor` não é administrador ativo, ou a aplicação está enviando outro valor | Envie o login da sessão, em maiúsculas |

## 12. Checklist final

**DBA**
- [ ] Migrations `002` e `003` aplicadas e verificadas no banco.
- [ ] `novo_projeto.sql` executado; a visão `ACESSO_vw_<CODIGO>` mostra o administrador com `AcessoLiberado = 1`.
- [ ] Usuário de banco próprio da aplicação, só com `SELECT` na visão e, se houver tela de gestão, `EXECUTE` nas procedures. Sem `db_owner` e sem acesso às tabelas.

**Aplicação**
- [ ] Lê só a visão do projeto, com consulta parametrizada.
- [ ] Usa como chave o login devolvido pela autenticação, sem espaços nas pontas e em maiúsculas.
- [ ] Falha fechada: sem linha, inativo, perfil desconhecido ou erro de banco, nega o acesso.
- [ ] Mapa perfil → permissões num único lugar no código, conferido no servidor em cada operação.
- [ ] Revalida o acesso a cada requisição (cache de até 60 s) e sem cache antes de ações sensíveis.
- [ ] Descarta sessões emitidas antes de `AcessoAlteradoEm`, com tolerância de cerca de 30 s e relógios em NTP.
- [ ] Na gestão: `@Projeto` constante, `@ConcedidoPor` da sessão, erros 52001 a 52017 traduzidos e cache limpo após alterar alguém.
- [ ] Cenários do passo 7 testados.
