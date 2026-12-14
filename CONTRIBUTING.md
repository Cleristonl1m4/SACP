# Como contribuir com o SACP

Este guia vale para quem altera código, SQL ou documentação do SACP. Os detalhes de ambiente, organização do código e depuração estão no [manual do desenvolvedor](docs/08-manuais/manual-desenvolvedor.md).

## 1. Ambiente

1. Instale o Node.js e as dependências: `npm install`.
2. Crie o `.env` a partir do [.env.example](.env.example). Peça os valores à TI.
   - **Nunca** commite o `.env`, credenciais, hosts, IPs ou connection strings.
3. Rode `npm run dev` e abra `http://localhost:5173`.

## 2. Branches

Ainda não há uma estratégia de branches formalizada; o repositório tem só a `main` (Pendente de validação). Até que exista uma, a recomendação é:

- `main` sempre estável e validada;
- uma branch por mudança, a partir da `main`: `feat/<assunto>`, `fix/<assunto>`, `docs/<assunto>`, `chore/<assunto>`;
- nada de push direto na `main` depois que houver revisão por pull request.

## 3. Commits

Use [Conventional Commits](https://www.conventionalcommits.org/pt-br/v1.0.0/), o padrão do commit inicial:

```text
feat(relatorio): exporta comissões em XLSX
fix(auth): mantém a sessão ao acessar pela rede local
docs: atualiza o manual do administrador
```

Tipos comuns: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `perf`, `build`.

Mensagens em português, no imperativo e sem dados sensíveis.

## 4. Antes de abrir um pull request

- [ ] `npm run check` passou: typecheck, lint, testes e build.
- [ ] Há testes novos ou atualizados para a regra alterada.
- [ ] Mudanças de tela foram validadas no celular, em 320, 360, 375 e 412 px, sem rolagem horizontal e com alvos de toque de pelo menos 44 px.
- [ ] Mudanças de banco têm script de migration, de verificação e de reversão em `sql/migrations/`, e foram combinadas com o DBA.
- [ ] A documentação afetada foi atualizada, junto com o [CHANGELOG.md](CHANGELOG.md).
- [ ] O diff não contém segredos, dados de clientes nem endereços internos.

## 5. Revisão de código

- Quem implementou não aprova a própria mudança.
- Mudanças em autenticação, autorização, sessão, dados pessoais, SQL ou dependências pedem também uma revisão de segurança ([SECURITY.md](SECURITY.md)).
- O revisor confere regra de negócio, testes, mensagens ao usuário e impacto no celular.

## 6. Documentação

A documentação segue o modelo *docs as code*: fica em `docs/`, é versionada com o código e atualizada no mesmo pull request. Siga o [padrão de documentação](docs/10-governanca-documental/padrao-documentacao.md).

## 7. Dependências

Antes de adicionar uma dependência, justifique a necessidade e verifique se o projeto já resolve o problema. Exemplo: o XLSX é gerado sem biblioteca externa.
