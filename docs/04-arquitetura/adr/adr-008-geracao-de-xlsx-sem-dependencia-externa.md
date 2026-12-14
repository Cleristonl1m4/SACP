# ADR-008: Geração de XLSX sem dependência externa

| Informação | Valor |
|---|---|
| Documento | ADR-008: Geração de XLSX sem dependência externa |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.0 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-11 |
| Responsável | Pendente de validação |
| Classificação | Interno |

| Campo | Valor |
|---|---|
| Identificador | ADR-008 |
| Título | Planilha XLSX do relatório gerada por código próprio, sem biblioteca externa |
| Status | Aceita (evidenciada no código e no README, regra 14) |
| Data | Não registrada |

## Contexto

O relatório de comissões precisa ser exportado em XLSX (RF-013).

## Problema

Gerar o XLSX com uma biblioteca de terceiros ou com código próprio?

## Decisão

- `server/infra/xlsx.ts` gera um arquivo Office Open XML mínimo, com uma aba, compactado em ZIP com `node:zlib` (`deflateRawSync`).
- Os textos são gravados como `inlineStr`, nunca como fórmula. Datas e números têm estilos próprios.
- O formato da planilha (colunas e tipos) é descrito na camada de aplicação, em `server/application/spreadsheet.ts` e `commissionReport.ts`.

## Alternativas

Não registradas.

## Justificativa

O README, regra 14, registra que o XLSX é "gerado pelo próprio servidor sem biblioteca externa". Um comentário no código registra a proteção contra injeção de fórmula: "um texto que começa com '=' continua sendo texto". O motivo de evitar a dependência está Pendente de validação. Inferido: reduzir a superfície de dependências.

## Consequências

- (+) Nenhuma dependência nova, com controle total sobre a injeção de fórmulas.
- (−) É um código de formato binário a manter, que só cobre o necessário (uma aba e estilos fixos).
- (−) A compatibilidade foi validada com openpyxl, mas o arquivo **não** foi aberto no Microsoft Excel (Pendente de validação).

## Referências

- `server/infra/xlsx.ts`, `server/infra/xlsx.test.ts`, `server/application/commissionReport.ts`
- [api.md, seção 9.2](../api.md#92-get-apireportscommissionsxlsx)
