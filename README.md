# SACP — Sistema de Autorização de Comissões por Pedido

Aplicação web interna, Mobile First, para formalizar e rastrear as **comissões diferenciadas negociadas por item de pedido**. O gestor consulta os pedidos de venda do ERP Cigam e informa a comissão acordada/final de cada item. Ele confirma com a própria senha do Cigam, e a autorização fica registrada no banco REPTEC, com responsável e data/hora. A equipe de apuração consulta e exporta essas autorizações em um relatório.

O SACP **não altera a comissão no Cigam**, não consulta a comissão anterior e não calcula nem paga comissões. A única escrita no Cigam é opcional e vem **desligada por padrão**: com `ERP_FOLLOWUP_ENABLED=true`, cada confirmação inclui um acompanhamento no item do pedido (`GEACOMP`) com um link público para a comissão ([acompanhamento no Cigam](docs/04-arquitetura/acompanhamento-cigam.md)).

> **Status:** MVP em produção (informado em 2026-12-15; data e versão Pendentes de validação), em validação com a gestora de projetos. O acompanhamento no Cigam está desligado e pendente de homologação. Classificação: **uso interno** (veja [SECURITY.md](SECURITY.md)).

## Contexto

As autorizações de comissão eram registradas em papel, o que causava perda de registros e dificultava comprovar as negociações. O SACP substitui esse controle por um registro digital por item, com identificação de quem autorizou ([termo de abertura](docs/01-gestao/termo-abertura.md)).

## Funcionalidades

| Funcionalidade | Perfis | Estado |
|---|---|---|
| Login com usuário e senha do Cigam; acesso pelo cadastro central de permissões | Todos | Implementado |
| Pesquisa de pedidos: semana corrente ou período, por número, representante ou cliente | Autorizador, Administrador | Implementado |
| Itens elegíveis do pedido, com código, especificador, quantidade e total | Autorizador, Administrador | Implementado |
| Comissão por item ou coletiva, confirmada com a senha do Cigam | Autorizador, Administrador | Implementado |
| Substituição de uma autorização vigente, com confirmação | Autorizador, Administrador | Implementado |
| Relatório de comissões e exportação em XLSX | Todos | Implementado |
| Gestão de usuários do SACP | Administrador | Implementado |
| Relatório integrado com notas fiscais e liquidações (etapa 3 da ERS) | — | Planejado |

Os detalhes e as regras estão em [requisitos funcionais](docs/02-requisitos/requisitos-funcionais.md) e [regras de negócio](docs/02-requisitos/regras-negocio.md).

## Arquitetura resumida

```mermaid
flowchart LR
    U["Usuário (navegador ou celular)"] --> W["Frontend SPA<br/>React + Vite"]
    W -->|"/api (JSON, cookie de sessão)"| A["API SACP<br/>Node.js + Express"]
    A -->|"login e reautenticação"| L["API de login Cigam"]
    A -->|"leitura (e acompanhamento, se ligado)"| C[("Banco CIGAM<br/>SQL Server")]
    A -->|"leitura e escrita"| R[("Banco REPTEC<br/>SQL Server")]
```

A API segue camadas (`domain`, `application`, `infra`, `http`), e o frontend acessa somente a API. Mais detalhes em [arquitetura](docs/04-arquitetura/arquitetura.md) e nas [decisões (ADRs)](docs/04-arquitetura/adr/README.md).

## Tecnologias

Versões declaradas no `package.json`; as instaladas estão no `package-lock.json`.

| Camada | Tecnologias |
|---|---|
| Frontend | React 18.3, TypeScript 5.5, Vite 7.3, Tailwind CSS 3.4, lucide-react |
| API | Node.js (desenvolvido com 22.x), Express 5.3, mssql 12.8, dotenv |
| Banco | Microsoft SQL Server (CIGAM e REPTEC) |
| Qualidade | Vitest 5.1, Supertest 7.3, ESLint 9, `tsc` |

## Estrutura

```text
src/        Frontend: telas (screens/), componentes, lib/ (cliente da API e regras de tela)
server/     API: config/, domain/, application/, infra/, http/ e test/ (fakes para testes)
sql/        Migrations do REPTEC (sql/migrations) e script do cadastro de acesso (sql/acesso)
scripts/    dev.mjs: sobe API + Vite juntos (npm run dev / npm run dev:lan)
docs/       Documentação do projeto (portal em docs/README.md)
```

## Como executar localmente

**Pré-requisitos:**
- Node.js (desenvolvido com 22.x; versão mínima Pendente de validação);
- acesso de rede aos bancos e à API de login do Cigam;
- migrations aplicadas no REPTEC.

```sh
npm install
cp .env.example .env    # preencha com os valores fornecidos pela TI (nunca versione o .env)
npm run dev             # API na porta 3001 e frontend em http://localhost:5173
```

`npm run dev` sobe a API e o Vite no mesmo terminal. O Vite encaminha `/api` à API local, e `Ctrl+C` encerra os dois.

### Escolher o banco do Cigam (homologação ou produção)

```sh
npm run dev:homolog    # REPTEC + CIGAM_HOMOLOG
npm run dev:producao   # REPTEC + CIGAM (dados reais)
```

`npm run dev` usa o `CIGAM_DB_NAME` do `.env` ou, sem ele, `CIGAM_HOMOLOG`. Para combinar com a rede local: `npm run dev:lan -- --cigam=homolog`. Ao subir, a API registra no log `db.config` com os bancos em uso.

As variáveis de ambiente estão em [configuração](docs/07-infraestrutura-implantacao/configuracao.md). Build, deploy, migrations e rollback estão em [implantação](docs/07-infraestrutura-implantacao/implantacao.md).

### Acesso por outros computadores da rede interna

```sh
npm run dev:lan
```

Os outros computadores abrem o endereço `Network` mostrado pelo Vite, por exemplo `http://<ip-da-sua-máquina>:5173`, ou `http://<nome-do-pc>:5173`.

No Windows, libere a porta uma vez, no PowerShell como administrador:

```powershell
New-NetFirewallRule -DisplayName "SACP (Vite 5173)" -Direction Inbound -Protocol TCP -LocalPort 5173 -Action Allow -Profile Domain,Private
```

Nesse modo:
- a API fica restrita à sua máquina;
- o IP real de cada computador é repassado, para o limite de tentativas de login valer por computador;
- o cookie de sessão sai sem `Secure`.

O tráfego é **HTTP sem criptografia**, inclusive a senha do Cigam, e roda no servidor de desenvolvimento. Use só na rede interna e para testes. Para uso permanente, implante com HTTPS. Detalhes em [configuração](docs/07-infraestrutura-implantacao/configuracao.md) e [troubleshooting](docs/08-manuais/troubleshooting.md).

## Testes

```sh
npm run check   # typecheck (front e API), lint, testes (Vitest + Supertest, sem banco real) e build
npm test        # só os testes
```

A estratégia de testes, os casos e o último resultado estão em [qualidade e testes](docs/06-qualidade-testes/estrategia-testes.md).

## API e integrações

- Endpoints, autenticação, perfis e códigos de erro: [api.md](docs/04-arquitetura/api.md) e [openapi.yaml](docs/04-arquitetura/openapi.yaml).
- Cigam (login, leitura e acompanhamento opcional) e REPTEC: [integrações](docs/04-arquitetura/integracoes.md) e [banco de dados](docs/04-arquitetura/banco-dados.md).

## Documentação

O portal da documentação ([docs/README.md](docs/README.md)) reúne gestão, requisitos, processos, arquitetura, segurança, testes, implantação, manuais e governança, com um roteiro de leitura por perfil.

## Contribuição e segurança

- Como contribuir: [manual do desenvolvedor](docs/08-manuais/manual-desenvolvedor.md). Histórico de mudanças: [CHANGELOG.md](CHANGELOG.md).
- Política de segurança e comunicação de vulnerabilidades: [SECURITY.md](SECURITY.md).

## Licença e responsáveis

Software proprietário: todos os direitos reservados a Clériston Lima. Nenhum uso, cópia ou modificação é permitido sem autorização por escrito; veja o arquivo [LICENSE](LICENSE). Os responsáveis formais estão Pendentes de validação ([partes interessadas](docs/01-gestao/stakeholders-raci.md)).
