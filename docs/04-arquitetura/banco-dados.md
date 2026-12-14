# Banco de dados

| Informação | Valor |
|---|---|
| Documento | Banco de dados, dicionário de dados e DER |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.0 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-11 |
| Responsável | Pendente de validação |
| Classificação | Interno |

## Sumário

1. [Visão geral](#1-visão-geral)
2. [Conexões e pools](#2-conexões-e-pools)
3. [Objetos do SACP no banco REPTEC](#3-objetos-do-sacp-no-banco-reptec)
4. [Dicionário de dados do REPTEC](#4-dicionário-de-dados-do-reptec)
5. [Visões](#5-visões)
6. [Funções e procedures](#6-funções-e-procedures)
7. [Triggers](#7-triggers)
8. [DER (Diagrama Entidade-Relacionamento)](#8-der-diagrama-entidade-relacionamento)
9. [Objetos do ERP Cigam (somente leitura)](#9-objetos-do-erp-cigam-somente-leitura)
10. [Concorrência e transações](#10-concorrência-e-transações)
11. [Permissões de banco](#11-permissões-de-banco)
12. [Migrations](#12-migrations)
13. [Backup e recuperação](#13-backup-e-recuperação)
14. [Pendências e riscos](#14-pendências-e-riscos)

Siglas usadas: SGBD (Sistema Gerenciador de Banco de Dados), ERP (Enterprise Resource Planning, aqui o Cigam), PK (Primary Key, chave primária), FK (Foreign Key, chave estrangeira), UQ (restrição de unicidade), CK (restrição CHECK), DF (valor padrão), UTC (Tempo Universal Coordenado), DBA (Database Administrator), SSMS (SQL Server Management Studio), TLS (Transport Layer Security).

## 1. Visão geral

| Item | Valor | Estado | Evidência |
|---|---|---|---|
| SGBD | Microsoft SQL Server | Confirmado | `server/infra/db.ts`, `sql/migrations/*.sql` (T-SQL) |
| Driver | `mssql` (Node.js) | Confirmado | `package.json` (`mssql` ^12.8.4), `server/infra/db.ts` |
| Banco próprio | **REPTEC**: leitura e escrita do SACP | Confirmado | `server/index.ts`, `server/infra/reptecRepository.ts` |
| Banco do ERP | **CIGAM**: somente leitura | Confirmado | `server/infra/cigamRepository.ts`, `server/infra/cigamUserDirectory.ts` |
| Escrita no Cigam | Nenhuma (só `SELECT`) | Confirmado | `server/infra/cigam*.ts` (RN-016) |
| Versão do SQL Server | Não registrada no repositório | Pendente de validação | — |

Os objetos se dividem em dois grupos, que **não devem ser confundidos**:

| Grupo | Banco | Objetos | Quem cria e mantém |
|---|---|---|---|
| SACP | REPTEC | schema `sacp` (`sacp.authorizations`) | Migration `001` deste repositório |
| Cadastro central de permissões | REPTEC | `dbo.ACESSO_*` (5 tabelas, visão `dbo.ACESSO_vw_SACP`, 1 função, 5 procedures) | Migrations `002` e `003` deste repositório; modelo descrito em [CADASTRO_DE_PERMISSOES.md](../CADASTRO_DE_PERMISSOES.md) |
| ERP Cigam | CIGAM | `FAPEDIDO`, `GEEMPRES`, `FAITEMPE`, `ESMATERI`, `GEUSUARI` | Cigam (fora do escopo do SACP); o SACP só lê |

O cadastro `dbo.ACESSO_*` foi projetado para servir a outras aplicações além do SACP (`sql/acesso/novo_projeto.sql`). As migrations declaram não ler nem referenciar tabelas `OCR_FIN_*` de outra aplicação do mesmo banco (`002_acesso_usuario_sistema.sql`, cabeçalho; verificação em `002_verificar_acesso_usuario_sistema.sql`).

## 2. Conexões e pools

Evidência: `server/infra/db.ts` (`createDatabases`, `toSqlConfig`), `server/config/env.ts` (`dbSettings`), `server/index.ts`.

- Dois pools independentes (`ConnectionPool` do `mssql`), um por banco (`REPTEC` e `CIGAM`).
- **Lazy:** o pool só conecta na primeira utilização; em falha, a promessa é descartada e a próxima chamada tenta de novo.
- Configuração de cada pool: `pool.min = 0`, `pool.max = DB_POOL_MAX` (padrão 10, o mesmo valor para os dois bancos), `idleTimeoutMillis = 30000`, `options.encrypt` e `options.trustServerCertificate` conforme as variáveis de ambiente.
- Sem `CIGAM_DB_HOST`/`DB_HOST`/`DB_SERVER`, o pool do Cigam lança erro na primeira utilização ("Configure CIGAM_DB_HOST ou DB_HOST…").
- Tempo limite de conexão e de consulta não é configurado no código: valem os padrões do driver `mssql` (Inferido).
- Usuários das conexões:
  - REPTEC: nível de privilégio atual documentado nos scripts como `db_owner` (`002_acesso_usuario_sistema.sql`, comentário "Permissão do SACP"). Usuário de menor privilégio: Pendente de validação.
  - CIGAM: recomendado usuário somente leitura (`.env.example`, README). Configuração real: Pendente de validação.

Variáveis de conexão: ver [configuracao.md](../07-infraestrutura-implantacao/configuracao.md).

Verificação de saúde: `GET /api/health` executa `SELECT 1 AS healthy` em cada pool (`healthCheck` em `server/infra/db.ts`).

## 3. Objetos do SACP no banco REPTEC

| Schema | Objeto | Tipo | Criado por | Finalidade |
|---|---|---|---|---|
| `sacp` | `sacp.authorizations` | Tabela | `001_create_sacp_schema.sql` | Autorização vigente de comissão por item de pedido (uma linha por `order_number` + `item_sequence`) |
| `dbo` | `dbo.ACESSO_Pessoa` | Tabela | `002` | Pessoa (nome completo, ativa) |
| `dbo` | `dbo.ACESSO_Projeto` | Tabela | `002` | Aplicações que usam o cadastro (ex.: `SACP`) |
| `dbo` | `dbo.ACESSO_Perfil` | Tabela | `002` | Perfis e níveis de cada projeto |
| `dbo` | `dbo.ACESSO_Usuario` | Tabela | `002` (CHECK adicional na `003`) | Login de uma pessoa num projeto, com perfil e situação |
| `dbo` | `dbo.ACESSO_Historico` | Tabela | `002` | Auditoria das mudanças no cadastro |
| `dbo` | `dbo.ACESSO_vw_SACP` | Visão | `002` (alterada na `003`) | Usuários do projeto SACP; única fonte de acesso lida no login |
| `dbo` | `dbo.ACESSO_fn_Administrador` | Função de tabela em linha | `003` | Nível do administrador e nível máximo do projeto |
| `dbo` | `dbo.ACESSO_sp_ListarUsuarios` | Procedure | `003` | Lista usuários do projeto |
| `dbo` | `dbo.ACESSO_sp_ListarPerfis` | Procedure | `003` | Lista perfis ativos |
| `dbo` | `dbo.ACESSO_sp_BuscarPessoas` | Procedure | `003` | Busca pessoas por parte do nome |
| `dbo` | `dbo.ACESSO_sp_CadastrarUsuario` | Procedure | `003` | Cadastra usuário (e pessoa, se nova) |
| `dbo` | `dbo.ACESSO_sp_AlterarUsuario` | Procedure | `003` | Troca perfil, desativa ou reativa |

Visões de outros projetos (`dbo.ACESSO_vw_<CODIGO>`) podem ser criadas por `sql/acesso/novo_projeto.sql`; nenhuma além da do SACP é criada pelas migrations.

### 3.1 Índices e constraints

| Tabela | Nome | Tipo | Colunas / regra | Evidência |
|---|---|---|---|---|
| `sacp.authorizations` | `PK_authorizations` | PK | `id` (`DEFAULT NEWSEQUENTIALID()`) | `001` |
| `sacp.authorizations` | `UQ_authorizations_order_item` | UQ | (`order_number`, `item_sequence`) | `001` |
| `sacp.authorizations` | `CK_authorizations_percentage` | CHECK | `authorized_percentage` entre 0 e 100 | `001` |
| `sacp.authorizations` | `DF_authorizations_created_at` | DEFAULT | `created_at = SYSUTCDATETIME()` | `001` |
| `sacp.authorizations` | `IX_authorizations_representative_date` | Índice não clusterizado | (`representative_code`, `order_date`) | `001` |
| `ACESSO_Pessoa` | `PK_ACESSO_Pessoa` | PK | `Id` (IDENTITY) | `002` |
| `ACESSO_Pessoa` | `CK_ACESSO_Pessoa_Nome` | CHECK | `LEN(LTRIM(NomeCompleto)) > 0` | `002` |
| `ACESSO_Pessoa` | `IX_ACESSO_Pessoa_NomeCompleto` | Índice não clusterizado | `NomeCompleto` (não único: homônimos) | `002` |
| `ACESSO_Projeto` | `PK_ACESSO_Projeto` | PK | `Codigo` | `002` |
| `ACESSO_Projeto` | `CK_ACESSO_Projeto_Codigo` | CHECK | não vazio, sem espaço, em maiúsculas (comparação binária) | `002` |
| `ACESSO_Perfil` | `PK_ACESSO_Perfil` | PK | (`Projeto`, `Perfil`) | `002` |
| `ACESSO_Perfil` | `FK_ACESSO_Perfil_Projeto` | FK | `Projeto` → `ACESSO_Projeto.Codigo` | `002` |
| `ACESSO_Perfil` | `UQ_ACESSO_Perfil_Nivel` | UQ | (`Projeto`, `Nivel`) | `002` |
| `ACESSO_Perfil` | `CK_ACESSO_Perfil_Perfil` | CHECK | não vazio e sem espaço | `002` |
| `ACESSO_Perfil` | `CK_ACESSO_Perfil_Nivel` | CHECK | `Nivel > 0` | `002` |
| `ACESSO_Usuario` | `PK_ACESSO_Usuario` | PK | (`Projeto`, `Login`) | `002` |
| `ACESSO_Usuario` | `UQ_ACESSO_Usuario_PessoaProjeto` | UQ | (`PessoaId`, `Projeto`): um login por pessoa em cada projeto | `002` |
| `ACESSO_Usuario` | `FK_ACESSO_Usuario_Pessoa` | FK | `PessoaId` → `ACESSO_Pessoa.Id` | `002` |
| `ACESSO_Usuario` | `FK_ACESSO_Usuario_Perfil` | FK | (`Projeto`, `Perfil`) → `ACESSO_Perfil` (`Projeto`, `Perfil`) | `002` |
| `ACESSO_Usuario` | `CK_ACESSO_Usuario_Login` | CHECK | não vazio e sem espaço | `002` |
| `ACESSO_Usuario` | `CK_ACESSO_Usuario_LoginMaiusculo` | CHECK | `Login` em maiúsculas (comparação binária) | `003` |
| `ACESSO_Historico` | `PK_ACESSO_Historico` | PK | `Id` (IDENTITY) | `002` |
| `ACESSO_Historico` | `FK_ACESSO_Historico_Projeto` | FK | `Projeto` → `ACESSO_Projeto.Codigo` | `002` |
| `ACESSO_Historico` | `FK_ACESSO_Historico_Pessoa` | FK | `PessoaId` → `ACESSO_Pessoa.Id` | `002` |
| `ACESSO_Historico` | `IX_ACESSO_Historico_Projeto_Login` | Índice não clusterizado | (`Projeto`, `Login`) | `002` |
| `ACESSO_Historico` | `IX_ACESSO_Historico_PessoaId` | Índice não clusterizado | `PessoaId` | `002` |

Todas as FKs são criadas sem ação referencial (`ON DELETE`/`ON UPDATE` = `NO ACTION`), o que o script de verificação confere (`002_verificar_acesso_usuario_sistema.sql`). As tabelas `ACESSO_*` têm defaults `DF_ACESSO_<Tabela>_Ativo = 1` e `DF_ACESSO_<Tabela>_CriadoEm = GETUTCDATE()` (no histórico, `DF_ACESSO_Historico_DataHora`).

Não há índice em `sacp.authorizations(created_at)`, coluna usada como filtro principal do relatório de comissões (`COMMISSION_REPORT_SQL` em `server/infra/reptecRepository.ts`). Necessidade: Pendente de validação.

## 4. Dicionário de dados do REPTEC

### 4.1 `sacp.authorizations`

Uma linha por item autorizado. Os dados do pedido e do item são uma **cópia** lida do Cigam no momento da confirmação (`findEligibleItems` em `server/infra/cigamRepository.ts`); não são atualizados se o pedido mudar depois no Cigam (Inferido: nenhum código reatualiza a linha fora de uma nova autorização). Na substituição (RF-010), a linha é atualizada por inteiro e `created_at` recebe a nova data: o percentual anterior não é guardado (RN-012).

| Tabela | Coluna | Tipo | Obrigatório | Chave | Descrição |
|---|---|---|---|---|---|
| sacp.authorizations | id | uniqueidentifier | Sim | PK | Identificador gerado por `NEWSEQUENTIALID()` |
| sacp.authorizations | order_number | nvarchar(80) | Sim | UQ (1/2) | Número do pedido: `RTRIM(FAPEDIDO.Cd_pedido)` |
| sacp.authorizations | item_sequence | nvarchar(40) | Sim | UQ (2/2) | Sequência do item: `FAITEMPE.Sequencia` (RN-007) |
| sacp.authorizations | customer_code | nvarchar(80) | Sim | — | Código do cliente: `RTRIM(FAPEDIDO.Cd_cliente)` |
| sacp.authorizations | customer_name | nvarchar(250) | Sim | — | Nome do cliente: `GEEMPRES.Nome_completo` |
| sacp.authorizations | representative_code | nvarchar(80) | Sim | IX (1/2) | Código do representante: `RTRIM(FAPEDIDO.Cd_representant)` |
| sacp.authorizations | representative_name | nvarchar(250) | Sim | — | Nome do representante: `GEEMPRES.Nome_completo` |
| sacp.authorizations | order_date | date | Sim | IX (2/2) | Data do pedido: `FAPEDIDO.Dt_pedido` |
| sacp.authorizations | order_total | decimal(18,2) | Sim | — | Total do pedido: `FAPEDIDO.Total_pedido` |
| sacp.authorizations | material_code | nvarchar(80) | Sim | — | Código do material: `RTRIM(FAITEMPE.Cd_material)` |
| sacp.authorizations | material_description | nvarchar(500) | Sim | — | Descrição do material: `ESMATERI.Descricao` |
| sacp.authorizations | specification | nvarchar(80) | Não | — | Especificador: `RTRIM(FAITEMPE.Cd_especif1)` |
| sacp.authorizations | quantity | decimal(18,4) | Sim | — | Quantidade: `FAITEMPE.Quantidade` |
| sacp.authorizations | unit_price | decimal(18,4) | Sim | — | Preço unitário: `FAITEMPE.Pr_unitario` |
| sacp.authorizations | item_total | decimal(18,2) | Sim | — | Total do item: `FAITEMPE.Vl_total_item_l` |
| sacp.authorizations | authorized_percentage | decimal(5,2) | Sim | CK | Comissão acordada/final do item, de 0 a 100 (RN-008, RN-009) |
| sacp.authorizations | responsible_user_id | nvarchar(100) | Sim | — | Código do usuário devolvido pela API de login do Cigam (`Codigo`), gravado como `user.id` da sessão |
| sacp.authorizations | responsible_name | nvarchar(200) | Sim | — | Nome do usuário devolvido pela API de login do Cigam (`NomeUsuario`) |
| sacp.authorizations | created_at | datetime2(3) | Sim | DF | Data e hora (UTC) do **último** lançamento: default na inclusão, `SYSUTCDATETIME()` na substituição |

Evidência: `001_create_sacp_schema.sql`; mapeamento das colunas em `server/infra/cigamRepository.ts` (`findEligibleItems`) e `server/infra/reptecRepository.ts` (`save`); identificação do responsável em `server/domain/roles.ts` (`userFromCigam`) e `server/application/authorizeItems.ts`.

### 4.2 `dbo.ACESSO_Pessoa`

| Tabela | Coluna | Tipo | Obrigatório | Chave | Descrição |
|---|---|---|---|---|---|
| ACESSO_Pessoa | Id | int IDENTITY(1,1) | Sim | PK | Código interno da pessoa; liga a pessoa aos projetos |
| ACESSO_Pessoa | NomeCompleto | varchar(200) | Sim | IX | Nome completo, gravado em maiúsculas pelas procedures; não é único |
| ACESSO_Pessoa | Ativo | bit | Sim (default 1) | — | Pessoa ativa; 0 bloqueia o acesso em todos os projetos |
| ACESSO_Pessoa | Observacao | varchar(500) | Não | — | Observação livre |
| ACESSO_Pessoa | CriadoPor | varchar(100) | Sim | — | Autor da inclusão (login da aplicação ou do SQL Server) |
| ACESSO_Pessoa | CriadoEm | datetime | Sim (default `GETUTCDATE()`) | — | Inclusão (UTC) |
| ACESSO_Pessoa | AtualizadoPor | varchar(100) | Não | — | Autor da última alteração |
| ACESSO_Pessoa | AtualizadoEm | datetime | Não | — | Última alteração (UTC); entra no cálculo de `AcessoAlteradoEm` |

### 4.3 `dbo.ACESSO_Projeto`

| Tabela | Coluna | Tipo | Obrigatório | Chave | Descrição |
|---|---|---|---|---|---|
| ACESSO_Projeto | Codigo | varchar(30) | Sim | PK | Código do projeto em maiúsculas, sem espaços (ex.: `SACP`) |
| ACESSO_Projeto | Nome | varchar(200) | Sim | — | Nome da aplicação |
| ACESSO_Projeto | Descricao | varchar(500) | Não | — | Descrição |
| ACESSO_Projeto | Ativo | bit | Sim (default 1) | — | Projeto ativo; 0 bloqueia todos os usuários dele |
| ACESSO_Projeto | CriadoPor | varchar(100) | Sim | — | Autor da inclusão |
| ACESSO_Projeto | CriadoEm | datetime | Sim (default `GETUTCDATE()`) | — | Inclusão (UTC) |
| ACESSO_Projeto | AtualizadoPor | varchar(100) | Não | — | Autor da última alteração |
| ACESSO_Projeto | AtualizadoEm | datetime | Não | — | Última alteração (UTC) |

### 4.4 `dbo.ACESSO_Perfil`

| Tabela | Coluna | Tipo | Obrigatório | Chave | Descrição |
|---|---|---|---|---|---|
| ACESSO_Perfil | Projeto | varchar(30) | Sim | PK (1/2), FK → ACESSO_Projeto, UQ (1/2) | Projeto do perfil |
| ACESSO_Perfil | Perfil | varchar(30) | Sim | PK (2/2) | Nome do perfil, sem espaços (no SACP: `Consulta`, `Autorizador`, `Administrador`) |
| ACESSO_Perfil | Nivel | int | Sim | UQ (2/2) | Nível > 0; maior = mais permissão; o maior nível é o administrador do projeto |
| ACESSO_Perfil | Descricao | varchar(500) | Não | — | Descrição do perfil |
| ACESSO_Perfil | Ativo | bit | Sim (default 1) | — | Perfil ativo; 0 bloqueia quem o usa |
| ACESSO_Perfil | CriadoPor | varchar(100) | Sim | — | Autor da inclusão |
| ACESSO_Perfil | CriadoEm | datetime | Sim (default `GETUTCDATE()`) | — | Inclusão (UTC) |
| ACESSO_Perfil | AtualizadoPor | varchar(100) | Não | — | Autor da última alteração |
| ACESSO_Perfil | AtualizadoEm | datetime | Não | — | Última alteração (UTC) |

Perfis do SACP inseridos pela migration 002: `Consulta` (10), `Autorizador` (20), `Administrador` (30). O mapeamento perfil → papel da aplicação fica em `server/domain/roles.ts` (`ROLE_BY_PROFILE`); um perfil não mapeado nega o acesso (falha fechada, RN-013).

### 4.5 `dbo.ACESSO_Usuario`

| Tabela | Coluna | Tipo | Obrigatório | Chave | Descrição |
|---|---|---|---|---|---|
| ACESSO_Usuario | Projeto | varchar(30) | Sim | PK (1/2), FK (1/2) → ACESSO_Perfil, UQ (2/2) | Projeto |
| ACESSO_Usuario | Login | varchar(100) | Sim | PK (2/2) | Login no sistema do projeto (no SACP, o login do Cigam), em maiúsculas e sem espaços |
| ACESSO_Usuario | PessoaId | int | Sim | FK → ACESSO_Pessoa, UQ (1/2) | Pessoa dona do login |
| ACESSO_Usuario | Perfil | varchar(30) | Sim | FK (2/2) → ACESSO_Perfil | Perfil no projeto |
| ACESSO_Usuario | Ativo | bit | Sim (default 1) | — | Usuário ativo no projeto |
| ACESSO_Usuario | Observacao | varchar(500) | Não | — | Observação (na alteração, recebe o "motivo" informado) |
| ACESSO_Usuario | CriadoPor | varchar(100) | Sim | — | Autor da inclusão |
| ACESSO_Usuario | CriadoEm | datetime | Sim (default `GETUTCDATE()`) | — | Inclusão (UTC) |
| ACESSO_Usuario | AtualizadoPor | varchar(100) | Não | — | Autor da última alteração |
| ACESSO_Usuario | AtualizadoEm | datetime | Não | — | Última alteração (UTC) |

### 4.6 `dbo.ACESSO_Historico`

| Tabela | Coluna | Tipo | Obrigatório | Chave | Descrição |
|---|---|---|---|---|---|
| ACESSO_Historico | Id | int IDENTITY(1,1) | Sim | PK | Sequencial |
| ACESSO_Historico | DataHora | datetime | Sim (default `GETUTCDATE()`) | — | Momento do evento (UTC) |
| ACESSO_Historico | Acao | varchar(50) | Sim | — | Ação: `criar_projeto`, `criar_pessoa`, `criar_usuario`, `alterar_perfil`, `ativar_usuario`, `desativar_usuario`, `migracao`; `desativar_pessoa` aparece no roteiro manual de desligamento de [CADASTRO_DE_PERMISSOES.md](../CADASTRO_DE_PERMISSOES.md) |
| ACESSO_Historico | Projeto | varchar(30) | Não | FK → ACESSO_Projeto, IX (1/2) | Projeto afetado |
| ACESSO_Historico | Login | varchar(100) | Não | IX (2/2) | Login afetado |
| ACESSO_Historico | PessoaId | int | Não | FK → ACESSO_Pessoa, IX | Pessoa afetada |
| ACESSO_Historico | Usuario | varchar(100) | Sim | — | Quem fez: login da aplicação (`@ConcedidoPor`) ou do SQL Server (`SUSER_SNAME()`) |
| ACESSO_Historico | Detalhe | varchar(500) | Não | — | Detalhe (ex.: `Perfil=Autorizador -> Consulta; <observação>`) |

## 5. Visões

### 5.1 `dbo.ACESSO_vw_SACP`

- **Finalidade:** única fonte de acesso lida pelo SACP no login, a cada requisição autenticada (com cache de 60 s) e, sem cache, na confirmação de uma autorização (RN-013, RN-015).
- **Definição atual (após a migration 003):** junção `ACESSO_Usuario` × `ACESSO_Pessoa` × `ACESSO_Perfil` × `ACESSO_Projeto`, filtrada por `Projeto = 'SACP'`.
- **Colunas:**

| Coluna | Origem | Descrição |
|---|---|---|
| Login | `ACESSO_Usuario.Login` | Login (Cigam) |
| Nome | `ACESSO_Pessoa.NomeCompleto` | Nome da pessoa |
| Perfil | `ACESSO_Perfil.Perfil` | Grafia oficial do perfil (na 002 vinha de `ACESSO_Usuario.Perfil`) |
| Nivel | `ACESSO_Perfil.Nivel` | Nível do perfil |
| AcessoLiberado | calculada (bit) | 1 somente se pessoa, usuário, perfil e projeto estiverem ativos |
| AcessoAlteradoEm | calculada (datetime) | Maior valor entre `ACESSO_Usuario.CriadoEm`, `ACESSO_Usuario.AtualizadoEm` e `ACESSO_Pessoa.AtualizadoEm` (UTC); adicionada na 003 |

- **Uso pela aplicação:** `SELECT TOP (1) [Login], [Nome], [Perfil], [Nivel], [AcessoLiberado], [AcessoAlteradoEm] FROM dbo.ACESSO_vw_SACP WHERE [Login] = @login` (`server/infra/accessRepository.ts`). Sessões emitidas mais de 30 s antes de `AcessoAlteradoEm` são descartadas (`CLOCK_SKEW_MS` em `server/http/middlewares.ts`).
- **Dependência de versão:** sem a migration 003, a coluna `AcessoAlteradoEm` não existe, a consulta falha e o login responde 503 (README, seção "Banco REPTEC e migrations"; Confirmado pelo código: erro de banco vira `UNAVAILABLE`).
- **Outras visões:** `dbo.ACESSO_vw_<CODIGO>` criadas por `sql/acesso/novo_projeto.sql`, com a mesma estrutura, para outros projetos.

## 6. Funções e procedures

Todas criadas pela migration `003_acesso_gestao_usuarios.sql`. Regras comuns:

- `@Projeto`, `@ConcedidoPor` e `@Login` são normalizados com `UPPER(LTRIM(RTRIM(...)))`.
- **Administrador** = quem tem, ativo (usuário, pessoa, perfil e projeto), o perfil de **maior nível ativo** do projeto. Caso contrário: erro 52005.
- As procedures **confiam** em `@ConcedidoPor`: a aplicação o preenche sempre com o login da sessão (`actorOf` em `server/http/adminRoutes.ts`), nunca com dado da requisição.
- Erros são lançados com `THROW` e números 52001–52017; a aplicação os traduz em `server/infra/accessAdminRepository.ts` (`PROCEDURE_ERRORS`), sem repassar a mensagem do banco. Outros erros viram "Cadastro de acesso indisponível" (503).
- A aplicação repete **leituras** (`ListarUsuarios`, `ListarPerfis`, `BuscarPessoas`) em deadlock (erro 1205) ou erro 601; **escritas** nunca são repetidas (`withDeadlockRetry` em `server/infra/retry.ts`).

### 6.1 `dbo.ACESSO_fn_Administrador(@Projeto VARCHAR(30), @Login VARCHAR(100))`

| Aspecto | Descrição |
|---|---|
| Tipo | Função de tabela em linha (`RETURNS TABLE`) |
| Retorno | Uma linha com `Nivel` (nível do login, se usuário, pessoa, perfil e projeto estiverem ativos) e `NivelMaximo` (maior nível de perfil ativo do projeto); nenhuma linha se o login não estiver ativo |
| Lê | `ACESSO_Usuario`, `ACESSO_Pessoa`, `ACESSO_Perfil`, `ACESSO_Projeto` |
| Modifica | Nada |
| Uso | Interno às procedures; não é chamada pela aplicação |

### 6.2 `dbo.ACESSO_sp_ListarUsuarios`

| Aspecto | Descrição |
|---|---|
| Parâmetros | `@Projeto VARCHAR(30)`, `@ConcedidoPor VARCHAR(100)` |
| Regras | Só administrador ativo (52005) |
| Retorno | `Login`, `Nome`, `PessoaId`, `Perfil`, `Nivel`, `UsuarioAtivo`, `PessoaAtiva`, `AcessoLiberado`, `Observacao`, `CriadoPor`, `CriadoEm`, `AtualizadoPor`, `AtualizadoEm`, ordenado por nome e login |
| Lê | `ACESSO_Usuario`, `ACESSO_Pessoa`, `ACESSO_Perfil`, `ACESSO_Projeto` (via função) |
| Modifica | Nada |
| Transação | Nenhuma explícita |
| Chamada por | `listUsers` (`GET /api/admin/users` e `GET /api/admin/cigam-users`) |

### 6.3 `dbo.ACESSO_sp_ListarPerfis`

| Aspecto | Descrição |
|---|---|
| Parâmetros | `@Projeto VARCHAR(30)` |
| Regras | Nenhuma verificação de administrador |
| Retorno | `Perfil`, `Nivel`, `Descricao` dos perfis ativos do projeto, por nível |
| Lê / modifica | Lê `ACESSO_Perfil`; não modifica |
| Chamada por | `listProfiles` (`GET /api/admin/profiles`; a rota exige o papel Administrador na aplicação) |

### 6.4 `dbo.ACESSO_sp_BuscarPessoas`

| Aspecto | Descrição |
|---|---|
| Parâmetros | `@Projeto VARCHAR(30)`, `@ConcedidoPor VARCHAR(100)`, `@Nome VARCHAR(200)` |
| Regras | Só administrador ativo (52005); nome com ao menos 3 caracteres (52017); curingas de `LIKE` tratados como texto; comparação sem diferenciar caixa e acento (`Latin1_General_CI_AI`) |
| Retorno | Até 20 linhas: `PessoaId`, `NomeCompleto`, `PessoaAtiva`, `LoginNoProjeto`, `Projetos` (lista separada por vírgula), apenas pessoas ativas, nome exato primeiro |
| Lê / modifica | Lê `ACESSO_Pessoa` e `ACESSO_Usuario`; não modifica |
| Chamada por | `searchPeople` (`GET /api/admin/people` e tratamento de homônimo no cadastro) |

### 6.5 `dbo.ACESSO_sp_CadastrarUsuario`

| Aspecto | Descrição |
|---|---|
| Parâmetros | `@Projeto VARCHAR(30)`, `@ConcedidoPor VARCHAR(100)`, `@Login VARCHAR(100)`, `@NomeCompleto VARCHAR(200) = NULL`, `@Perfil VARCHAR(30)`, `@PessoaId INT = NULL`, `@CriarNovaPessoa BIT = 0`, `@Observacao VARCHAR(500) = NULL` |
| Regras | Login só com `A-Z 0-9 . _ -` (52001); nome com ao menos 3 caracteres quando não há `@PessoaId` (52002); administrador ativo (52005); perfil existente e ativo (52004); perfil com nível ≤ ao do administrador (52006); login inédito no projeto (52007); pessoa existente e ativa (52008); pessoa sem outro login no projeto (52009); homônimo exige `@CriarNovaPessoa = 1` ou `@PessoaId` (52016). Login e nome gravados em maiúsculas |
| Lê | `ACESSO_Usuario`, `ACESSO_Pessoa`, `ACESSO_Perfil`, `ACESSO_Projeto` |
| Modifica | `INSERT` em `ACESSO_Pessoa` (se pessoa nova), `ACESSO_Usuario` e `ACESSO_Historico` (`criar_pessoa`, `criar_usuario`) |
| Transação | `SET XACT_ABORT ON`; `BEGIN TRANSACTION` … `COMMIT`; no `CATCH`, `ROLLBACK` e `THROW` |
| Locks | `UPDLOCK, HOLDLOCK` na linha do administrador (um rebaixamento concorrente espera), na verificação de login e de pessoa no projeto e na busca de homônimo |
| Retorno | A linha do usuário cadastrado (mesmas colunas de `ListarUsuarios`) |
| Chamada por | `createUser` (`POST /api/admin/users`), após a aplicação conferir o login em `GEUSUARI` |

### 6.6 `dbo.ACESSO_sp_AlterarUsuario`

| Aspecto | Descrição |
|---|---|
| Parâmetros | `@Projeto VARCHAR(30)`, `@ConcedidoPor VARCHAR(100)`, `@Login VARCHAR(100)`, `@NovoPerfil VARCHAR(30) = NULL`, `@Ativo BIT = NULL`, `@Observacao VARCHAR(500) = NULL` |
| Regras | Algo a alterar (52010); não alterar o próprio acesso (52011); administrador ativo (52005); usuário existente no projeto (52012); alvo com nível ≤ ao do administrador (52013); novo perfil existente e ativo (52004) e com nível ≤ ao do administrador (52006); mudança efetiva (52014); o projeto não pode ficar sem administrador ativo (52015) |
| Lê | `ACESSO_Usuario`, `ACESSO_Pessoa`, `ACESSO_Perfil`, `ACESSO_Projeto` |
| Modifica | `UPDATE` em `ACESSO_Usuario` (`Perfil`, `Ativo`, `Observacao` se informada, `AtualizadoPor`, `AtualizadoEm = GETUTCDATE()`); `INSERT` em `ACESSO_Historico` (`alterar_perfil` e/ou `ativar_usuario`/`desativar_usuario`) |
| Transação | `SET XACT_ABORT ON`; transação explícita com `ROLLBACK` e `THROW` no `CATCH` |
| Locks | `UPDLOCK, HOLDLOCK` na linha do administrador, na linha do alvo e nos administradores ativos restantes (regra do último administrador) |
| Efeito | `AtualizadoEm` alimenta `AcessoAlteradoEm` da visão: as sessões do alvo emitidas antes da mudança deixam de valer |
| Chamada por | `updateUser` (`PATCH /api/admin/users/:login`) |

### 6.7 Script `sql/acesso/novo_projeto.sql`

Não é procedure: é um script parametrizado para o DBA incluir uma aplicação nova no cadastro. Em uma transação, cadastra o projeto e os perfis, cria `dbo.ACESSO_vw_<CODIGO>`, cadastra o primeiro administrador (perfil de maior nível) e, opcionalmente, concede `SELECT` na visão e `EXECUTE` nas procedures a `@UsuarioBancoApp`. Erros 53000–53008 validam os parâmetros antes da transação. Não é usado pelo SACP em execução.

## 7. Triggers

Não identificado: nenhuma trigger é criada pelos scripts do repositório. A única função é `dbo.ACESSO_fn_Administrador` (seção 6.1).

## 8. DER (Diagrama Entidade-Relacionamento)

### 8.1 Relacionamentos com FK declarada

Somente os relacionamentos com FK declarada nas migrations. `sacp.authorizations` não tem FK e aparece só no diagrama 8.2.

```mermaid
erDiagram
    ACESSO_Projeto ||--o{ ACESSO_Perfil : "FK_ACESSO_Perfil_Projeto"
    ACESSO_Perfil ||--o{ ACESSO_Usuario : "FK_ACESSO_Usuario_Perfil"
    ACESSO_Pessoa ||--o{ ACESSO_Usuario : "FK_ACESSO_Usuario_Pessoa"
    ACESSO_Projeto |o--o{ ACESSO_Historico : "FK_ACESSO_Historico_Projeto"
    ACESSO_Pessoa |o--o{ ACESSO_Historico : "FK_ACESSO_Historico_Pessoa"

    ACESSO_Pessoa {
        int Id PK
        varchar NomeCompleto
        bit Ativo
    }
    ACESSO_Projeto {
        varchar Codigo PK
        varchar Nome
        bit Ativo
    }
    ACESSO_Perfil {
        varchar Projeto PK, FK
        varchar Perfil PK
        int Nivel UK
        bit Ativo
    }
    ACESSO_Usuario {
        varchar Projeto PK, FK
        varchar Login PK
        int PessoaId FK, UK
        varchar Perfil FK
        bit Ativo
    }
    ACESSO_Historico {
        int Id PK
        datetime DataHora
        varchar Acao
        varchar Projeto FK
        varchar Login
        int PessoaId FK
        varchar Usuario
    }
```

### 8.2 Relacionamentos lógicos (sem FK)

Relacionamentos usados pelo código, sem FK declarada (inclusive entre bancos diferentes, onde FK não é possível). As junções do Cigam são as usadas nas consultas; a existência de FKs no próprio Cigam não é conhecida (Pendente de validação).

```mermaid
flowchart LR
    AUT["sacp.authorizations (REPTEC)"]
    USU["dbo.ACESSO_Usuario (REPTEC)"]
    PED["FAPEDIDO (CIGAM)"]
    ITE["FAITEMPE (CIGAM)"]
    EMP["GEEMPRES (CIGAM)"]
    MAT["ESMATERI (CIGAM)"]
    GEU["GEUSUARI (CIGAM)"]
    AUT -- "order_number + item_sequence = Cd_pedido + Sequencia" --> ITE
    ITE -- "Cd_pedido" --> PED
    PED -- "Cd_cliente = Cd_empresa" --> EMP
    PED -- "Cd_representant = Cd_empresa" --> EMP
    ITE -- "Cd_material" --> MAT
    USU -- "Login = Usuario (conferido no cadastro)" --> GEU
```

Observações:
- `sacp.authorizations.responsible_user_id` guarda o `Codigo` devolvido pela API de login do Cigam. A correspondência com uma coluna de `GEUSUARI` não é feita pelo código: Pendente de validação.
- O vínculo `ACESSO_Usuario.Login` ↔ `GEUSUARI.Usuario` é conferido só no cadastro (`findUserByLogin`); no login, a chave é o `LoginUsuario` devolvido pela API do Cigam (`server/application/login.ts`).

## 9. Objetos do ERP Cigam (somente leitura)

Os tipos das colunas do Cigam não estão documentados no repositório (a única indicação é um comentário de que `Cd_cliente` é `char(6)`, em `server/infra/cigamRepository.ts`). Nenhuma consulta grava no Cigam.

### 9.1 Colunas lidas

| Tabela | Coluna | Uso |
|---|---|---|
| FAPEDIDO | Cd_pedido | Número do pedido; filtro por número; junção com itens; exclusão do prefixo `CT` |
| FAPEDIDO | Cd_cliente | Código do cliente; filtro; junção com `GEEMPRES`; exclusão do cliente `101` |
| FAPEDIDO | Cd_representant | Código do representante; filtro; junção com `GEEMPRES` |
| FAPEDIDO | Dt_pedido | Data do pedido; filtro de período; ordenação |
| FAPEDIDO | Total_pedido | Total do pedido |
| GEEMPRES | Cd_empresa | Chave de junção (cliente e representante) |
| GEEMPRES | Nome_completo | Nome do cliente e do representante; filtros por nome |
| FAITEMPE | Cd_pedido | Junção com o pedido |
| FAITEMPE | Sequencia | Sequência do item (chave do item com `Cd_pedido`) |
| FAITEMPE | Cd_material | Material; junção com `ESMATERI` |
| FAITEMPE | Cd_especif1 | Especificador |
| FAITEMPE | Quantidade | Quantidade |
| FAITEMPE | Pr_unitario | Preço unitário |
| FAITEMPE | Vl_total_item_l | Total do item |
| FAITEMPE | Controle | Elegibilidade: valores `20, 15, 16, 17, 25, 30, 50` (RN-003) |
| ESMATERI | Cd_material | Junção com o item |
| ESMATERI | Descricao | Descrição do material |
| GEUSUARI | Cd_usuario | Código do usuário (busca no cadastro de usuários) |
| GEUSUARI | Usuario | Login do usuário |
| GEUSUARI | Nome | Nome do usuário |

`GEUSUARI` tem colunas de senha que **nunca** são lidas: as consultas selecionam só `Cd_usuario`, `Usuario` e `Nome` (`SELECT_USER` em `server/infra/cigamUserDirectory.ts`).

### 9.2 Consultas

| Consulta | Arquivo / função | Tabelas e junções | Filtros | Dicas e collation |
|---|---|---|---|---|
| Datas de referência | `cigamRepository.listOrders` | — | `GETDATE()` do servidor do Cigam: hoje e segunda-feira da semana (cálculo por `DATEDIFF` a partir de 1900-01-01, independente de `DATEFIRST`) | — |
| Pesquisa de pedidos | `cigamRepository.listOrders` | `FAPEDIDO` ⨝ `GEEMPRES` (cliente) ⨝ `GEEMPRES` (representante), com `EXISTS` em `FAITEMPE` ⨝ `ESMATERI` | Período (`Dt_pedido >= início` e `< dia seguinte ao fim`) ou, com número, só `Dt_pedido < amanhã`; cliente ≠ `101`; número sem prefixo `CT`; ao menos um item com `Controle` elegível; número, representante (código ou nome) e cliente (código ou nome) por `LIKE` com escape; `TOP (101)` na busca por número e `TOP (1001)` no período escolhido | `WITH (NOLOCK)` em todas as tabelas |
| Itens do pedido | `cigamRepository.listEligibleItems` | `FAPEDIDO` ⨝ `GEEMPRES` (representante) ⨝ `FAITEMPE` ⨝ `ESMATERI` | Pedido exato; cliente e prefixo excluídos; `Controle` elegível; ordem por `Sequencia` | `WITH (NOLOCK)` |
| Itens para gravar | `cigamRepository.findEligibleItems` | `FAPEDIDO` ⨝ `GEEMPRES` (cliente) ⨝ `GEEMPRES` (representante) ⨝ `FAITEMPE` ⨝ `ESMATERI` | Pedido exato; sequências informadas; cliente e prefixo excluídos; `Controle` elegível | **Sem** `NOLOCK`: lê só dados confirmados |
| Busca de usuários Cigam | `cigamUserDirectory.searchUsers` | `GEUSUARI` | `Usuario` ou `Nome` contendo o termo (`LIKE` com escape); `TOP (20)`; login exato primeiro | `WITH (NOLOCK)`; `COLLATE Latin1_General_CI_AI` (sem caixa e sem acento) |
| Conferência de login | `cigamUserDirectory.findUserByLogin` | `GEUSUARI` | `RTRIM(Usuario)` igual ao login; `TOP (1)` | Sem `NOLOCK`; `COLLATE Latin1_General_CI_AS` (ignora caixa, diferencia acento) |

Justificativa do `NOLOCK` registrada no código: uma tela do Cigam aberta no meio de uma alteração mantém locks em `FAITEMPE` por longos períodos; com leitura confirmada, a listagem ficava parada até o tempo limite. O custo aceito é exibir um pedido em edição ainda não gravado. A confirmação continua sem `NOLOCK` (`server/infra/cigamRepository.ts`, comentário de `NOLOCK`).

Todas as leituras do Cigam são repetidas até 2 vezes (espera de 100 ms e 200 ms) em deadlock (1205) ou "Could not continue scan with NOLOCK due to data movement" (601) (`server/infra/retry.ts`).

## 10. Concorrência e transações

| Operação | Banco | Mecanismo | Evidência |
|---|---|---|---|
| Gravar autorizações (RF-009, RF-010) | REPTEC | Transação `SERIALIZABLE` pelo driver; `SELECT … WITH (UPDLOCK, HOLDLOCK)` nas linhas do pedido e sequências; depois `INSERT` ou `UPDATE` item a item; `COMMIT`; em erro, `ROLLBACK` | `reptecRepository.transaction`, `createTx.findExisting` |
| Conflito de substituição | REPTEC | Se já há linha e `confirmReplacement` ≠ `true`, a aplicação lança 409 **dentro** da transação, que é desfeita | `server/application/authorizeItems.ts` |
| Corrida entre gravações | REPTEC | Locks de faixa do `SERIALIZABLE` + `HOLDLOCK`; a `UQ_authorizations_order_item` é a última barreira | Inferido a partir de `001` e `reptecRepository.ts` |
| Releitura no Cigam antes de gravar | CIGAM | Leitura confirmada, fora da transação do REPTEC (bancos diferentes; não há transação distribuída) | `authorizeItems.ts`, `cigamRepository.findEligibleItems` |
| Gestão de usuários | REPTEC | Transação dentro das procedures, `XACT_ABORT ON`, `UPDLOCK, HOLDLOCK` | `003_acesso_gestao_usuarios.sql` |
| Leituras do cadastro de acesso | REPTEC | Sem transação explícita; repetidas em deadlock/601 | `accessRepository.ts`, `accessAdminRepository.ts` |
| Relatório de comissões | REPTEC | Leitura simples, `OPTION (RECOMPILE)`; erro vira 503 "Relatório indisponível" | `reptecRepository.listCommissionReport` |

Não há `MERGE` no código. Escritas não são repetidas automaticamente: um deadlock na gravação de autorizações devolve erro ao usuário, que pode tentar de novo (Inferido: `transaction` não usa `withDeadlockRetry`).

## 11. Permissões de banco

| Item | Situação | Evidência |
|---|---|---|
| Usuário de banco do SACP no REPTEC | `db_owner` (situação descrita nos scripts) | Comentários em `002_acesso_usuario_sistema.sql` e `003_verificar_acesso_gestao_usuarios.sql` |
| `GRANT` criados pelas migrations | Nenhum por padrão. A `003` concede `EXECUTE` nas 5 procedures **só se** `@UsuarioBancoApp` for preenchido no script | `003_acesso_gestao_usuarios.sql`, seção 5 |
| Permissões recomendadas para usuário restrito | `SELECT` em `dbo.ACESSO_vw_SACP`, `EXECUTE` nas 5 procedures `dbo.ACESSO_sp_*` e acesso a `sacp.authorizations` (leitura e escrita) | README; [CADASTRO_DE_PERMISSOES.md](../CADASTRO_DE_PERMISSOES.md), seção 6 |
| Roles de banco criadas | Não identificado | — |
| Usuário do Cigam | Recomendado somente leitura | `.env.example`, README |
| Pré-condição para rodar `002` | `CREATE TABLE` e `CREATE VIEW` no schema `dbo` | Cabeçalho de `002_acesso_usuario_sistema.sql` |

A adoção de usuário de banco de menor privilégio é Pendente de validação. Com `db_owner`, a aplicação consegue ler e alterar o cadastro de todos os projetos ([CADASTRO_DE_PERMISSOES.md](../CADASTRO_DE_PERMISSOES.md), seção 6). Detalhes de segurança: [seguranca.md](../05-seguranca/seguranca.md).

## 12. Migrations

Não há controle automático de versão de schema (nenhuma tabela de versão nem ferramenta de migração). A aplicação é manual, no SSMS, conectado ao **REPTEC**, pelo DBA ou responsável autorizado (Pendente de validação quanto ao processo e aos ambientes já migrados). **Nunca executar no CIGAM.**

| Ordem | Script | Finalidade | Idempotência e proteções | Verificar | Reverter |
|---|---|---|---|---|---|
| 1 | `001_create_sacp_schema.sql` | Schema `sacp`, `sacp.authorizations`, índice | `IF ... IS NULL` em cada objeto (reexecução segura); sem transação | Não há script | **Não identificado** (remover a tabela perde as autorizações) |
| 2 | `002_acesso_usuario_sistema.sql` | Tabelas `ACESSO_*`, `ACESSO_vw_SACP`, projeto SACP, perfis e administrador inicial | Recusa transação externa; exige `sacp.authorizations` (banco certo); cancela se algum objeto já existir; transação única | `002_verificar_acesso_usuario_sistema.sql` (somente leitura) | `002_reverter_acesso_usuario_sistema.sql`: **destrutivo**, apaga as tabelas e todo o conteúdo; exige `@Confirmacao = 'APAGAR-ACESSO'`; recusa se houver outro projeto ou objetos dependentes |
| 3 | `003_acesso_gestao_usuarios.sql` | Grafia oficial do perfil, CHECK de login em maiúsculas, `ALTER VIEW` com `AcessoAlteradoEm`, função e procedures, `GRANT` opcional | Recusa transação externa; exige 002; cancela se objetos da 003 já existirem ou se houver login fora do padrão; transação única | `003_verificar_acesso_gestao_usuarios.sql` | `003_reverter_acesso_gestao_usuarios.sql`: remove procedures, função e CHECK e volta a visão ao formato da 002, sem apagar dados; exige `@Confirmacao = 'REVERTER-003'` |

Ordem de implantação em relação ao código (README e cabeçalhos dos scripts):
- aplicar a `002` **antes** de publicar o código que lê a visão;
- aplicar a `003` **antes** de publicar o código desta versão (sem a coluna `AcessoAlteradoEm` o login responde 503);
- para reverter, voltar **primeiro o código** e só depois executar o script de reversão.

Procedimento operacional: [implantacao.md](../07-infraestrutura-implantacao/implantacao.md).

Erros próprios dos scripts: 51000 (login conectado não identificado), 51001 (banco errado), 51002 (002 não aplicada), 51003 (`@UsuarioBancoApp` inexistente), 51004/51005 (objeto ou constraint já existe / login fora do padrão na 003), 51010 (confirmação ausente na reversão), 51011–51013 (reversão da 002 recusada).

## 13. Backup e recuperação

| Item | Situação |
|---|---|
| Rotina de backup do REPTEC | Não há nada no repositório; política, frequência e retenção: Pendente de validação |
| Teste de restauração | Pendente de validação |
| Backup antes das migrations | Exigido no cabeçalho da `002` ("Não executar sem revisão, backup testado e autorização específica") e na reversão da `002` ("exporte as tabelas antes") |
| Histórico de autorizações | Não existe: a substituição sobrescreve a linha (RN-012). Recuperar um percentual anterior depende de backup |
| Banco CIGAM | Fora do escopo do SACP (somente leitura) |

## 14. Pendências e riscos

- Índice em `sacp.authorizations(created_at)` para o relatório: Pendente de validação.
- Usuário de banco de menor privilégio no REPTEC (hoje `db_owner`): Pendente de validação.
- As descrições dos perfis gravadas pela `002` não refletem o comportamento atual da aplicação: `Consulta` está descrito como "Consulta pedidos e itens, sem informar comissão", mas a aplicação só libera o relatório a esse perfil (`orderReader` em `server/http/middlewares.ts`). Ajuste dos dados: Pendente de validação.
- Não há script de reversão nem de verificação para a `001`.
- Sem controle automático de versão de schema: o estado de cada ambiente precisa ser conferido com os scripts `*_verificar_*`.
- Tipos das colunas do Cigam e existência de FKs no Cigam: Pendente de validação.
- `sacp.authorizations` guarda dados pessoais de usuários (nome do responsável) e dados comerciais copiados do ERP; política de retenção: Pendente de validação.
