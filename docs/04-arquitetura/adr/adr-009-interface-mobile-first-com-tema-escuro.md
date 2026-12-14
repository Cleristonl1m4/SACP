# ADR-009: Interface Mobile First com tema escuro e componentes próprios

| Informação | Valor |
|---|---|
| Documento | ADR-009: Interface Mobile First com tema escuro e componentes próprios |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.0 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-11 |
| Responsável | Pendente de validação |
| Classificação | Interno |

| Campo | Valor |
|---|---|
| Identificador | ADR-009 |
| Título | Interface Mobile First com tema escuro, tokens Tailwind e componentes de UI próprios |
| Status | Aceita (evidenciada no código, na ERS e no README) |
| Data | Não registrada |

## Contexto

A ERS exige responsividade e prioridade aos smartphones (RNF001 e RNF002 na numeração da ERS). Ela também propõe uma identidade visual clara, com tons "sugeridos, não homologados" (seção 8.1). O README registra o "tema escuro e componentes no padrão do projeto Ficha Financeira".

## Problema

Qual padrão visual e de layout adotar, considerando que o uso principal é no celular?

## Decisão

- **Layout Mobile First** com Tailwind CSS 3: barra de navegação inferior fixa no celular, abas no desktop (`md:`) e nenhuma rolagem horizontal.
- **Tema escuro:** tokens em `tailwind.config.js` (`page`, `surface`, `line`, `ink`, `accent`, `ok`, `bad`, `info`, `warn`) e `theme-color` em `index.html`.
- **Componentes base** em `src/components/ui/` (Button, Card, Alert, Badge, Field e outros).

## Alternativas

Registrada: a paleta clara sugerida na ERS, seção 8.1 (azul, verde, vermelho e cinza claro). Ela não foi adotada no código.

## Justificativa

A justificativa registrada é a padronização com outro projeto interno (`README.md`). A aprovação do tema escuro no lugar da paleta sugerida pela ERS está Pendente de validação.

## Consequências

- (+) Há consistência visual entre os projetos internos.
- (+) O layout foi validado no navegador em larguras de 320, 360, 375 e 412 px e no desktop, com alvos de toque de 44 px ou mais.
- (−) O visual diverge da paleta proposta na ERS.
- (−) Não houve teste em dispositivo iOS real (Pendente de validação).

## Referências

- `src/App.tsx`, `tailwind.config.js`, `index.html`, `src/components/ui/`
- `docs/02-requisitos/ers-v1.md`, seções 6 e 8
- [interfaces.md](../../03-processos-design/interfaces.md)
