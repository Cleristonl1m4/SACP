# Padrão de documentação

| Informação | Valor |
|---|---|
| Documento | Padrão de documentação |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.0 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-11 |
| Responsável | Pendente de validação |
| Classificação | Interno |

## 1. Princípios

- **Docs as code:** a documentação fica em `docs/`, é versionada com o código e atualizada no mesmo pull request da mudança.
- **Uma fonte por assunto:** cada tema tem um documento "dono" e os demais apontam para ele por link relativo, sem repetir conteúdo. O índice está no [portal da documentação](../README.md).
- **Evidência:** toda afirmação técnica cita o arquivo de origem. O que não tem evidência recebe um estado (seção 3).
- **Fontes primárias:** o código-fonte e os scripts SQL. A ERS v1.0 é a baseline de requisitos; as mudanças em relação a ela ficam no [controle de mudanças](../01-gestao/controle-mudancas.md).

## 2. Forma

- Markdown compatível com o GitHub, em português do Brasil; termos técnicos em inglês quando forem os usuais.
- Linguagem impessoal e objetiva, sem emojis. Explique a sigla na primeira ocorrência em cada documento.
- Arquivos em kebab-case, minúsculos e sem acentos.
  - Exceção: `docs/CADASTRO_DE_PERMISSOES.md`, que mantém o nome por ser citado em `sql/acesso/novo_projeto.sql`.
- Cada documento começa com a tabela de cabeçalho (Documento, Projeto, Versão, Status, Última revisão, Responsável, Classificação).
  - A **versão do documento** não é a versão do software.
- Diagramas em Mermaid, com sintaxe suportada pelo GitHub (`flowchart`, `sequenceDiagram`, `erDiagram`, `stateDiagram-v2`, `gantt`). O C4 é representado com `flowchart`.
- Exemplos sempre fictícios: pedido `123456`, "Cliente Exemplo Ltda", login `USUARIO.EXEMPLO`.

## 3. Estados da informação

| Estado | Uso |
|---|---|
| Confirmado | Comprovado por código, SQL, teste executado ou documento aprovado |
| Inferido | Deduzido por análise técnica, sujeito a validação |
| Pendente de validação | Depende de confirmação de uma pessoa responsável |
| Planejado | Previsto, mas não implementado |
| Não implementado | A ausência foi verificada |
| Não aplicável | Não se aplica ao projeto |

## 4. Classificação e sigilo

- Todo o conjunto é classificado como **Interno**, porque cita estruturas do ERP e do banco corporativo. A classificação não substitui o controle de acesso: o repositório deve ser privado ([SECURITY.md](../../SECURITY.md)).
- **Nunca registrar:** senhas, tokens, chaves, connection strings, hosts, IPs, URLs internas reais, dados de clientes, nem nomes de colaboradores fora da ERS original.
  - Use placeholders como `<host>:<porta>`.
- Achados de segurança detalhados vão para `docs/**/restrito/`, pasta que o Git ignora.

## 5. Revisão

- Ao alterar uma regra, uma tela, um endpoint, o banco ou a configuração, atualize o documento dono e o [inventário documental](inventario-documental.md).
- Revise a documentação inteira a cada release ou, no mínimo, a cada homologação.
