# ADR-001: Arquitetura em camadas com portas e adaptadores

| Informação | Valor |
|---|---|
| Documento | ADR-001: Arquitetura em camadas com portas e adaptadores |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.0 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-11 |
| Responsável | Pendente de validação |
| Classificação | Interno |

| Campo | Valor |
|---|---|
| Identificador | ADR-001 |
| Título | Arquitetura em camadas com portas e adaptadores na API |
| Status | Aceita (evidenciada no código) |
| Data | Não registrada |

## Contexto

A API precisa falar com dois bancos SQL Server (CIGAM e REPTEC) e com a API HTTP de login do Cigam. As regras de negócio (elegibilidade, percentual, perfis e substituição) precisam ser testadas sem banco real. A ERS (Especificação de Requisitos de Software) pede uma arquitetura preparada para três etapas, implementando inicialmente só a primeira (`docs/02-requisitos/ers-v1.md`, seção 16).

## Problema

Como isolar as regras de negócio das tecnologias de I/O (Express, `mssql`, `fetch`), de modo que possam ser testadas e evoluídas?

## Decisão

- A API é organizada nas camadas `config`, `domain`, `application`, `infra` e `http`, com a regra de dependência `http`/`infra` -> `application` -> `domain`.
- As interfaces (portas) ficam em `server/application/ports.ts` e são implementadas em `server/infra/`.
- `createApp(deps)` recebe todas as dependências.
- `server/index.ts` é a única raiz de composição com implementações reais.

## Alternativas

Não registradas.

## Justificativa

A justificativa está registrada parcialmente no código e na documentação. `domain` e `application` não importam Express nem `mssql` e recebem repositórios e clientes por parâmetro. Isso permite testar os casos de uso com fakes em memória (`server/test/fakes.ts`) e a camada HTTP com `supertest` sobre `createApp(deps)`. A justificativa de negócio para a escolha está Pendente de validação.

## Consequências

- (+) Casos de uso e rotas são testáveis sem banco nem rede (`server/**/*.test.ts`).
- (+) A troca de um adaptador (por exemplo, outro mecanismo de sessão) não afeta `domain` nem `application`.
- (−) Há mais arquivos e indireção para um sistema pequeno.
- (−) Existe uma exceção à regra: `server/http/routes.ts` importa `server/infra/xlsx.ts` diretamente, sem porta.

## Referências

- [arquitetura.md, seções 4 a 6](../arquitetura.md#5-camadas-e-regra-de-dependência)
- `server/app.ts`, `server/index.ts`, `server/application/ports.ts`
