# ADR-004: CIGAM somente leitura e gravação apenas no REPTEC

| Informação | Valor |
|---|---|
| Documento | ADR-004: CIGAM somente leitura e gravação apenas no REPTEC |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.0 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-11 |
| Responsável | Pendente de validação |
| Classificação | Interno |

| Campo | Valor |
|---|---|
| Identificador | ADR-004 |
| Título | CIGAM somente leitura; gravação das autorizações apenas no banco REPTEC |
| Status | Aceita (evidenciada no código e registrada na ERS, seção 18, e no README) |
| Data | Não registrada |

## Contexto

Os pedidos e itens vêm do ERP Cigam. O SACP precisa registrar a comissão acordada de cada item sem alterar o ERP. A ERS lista a "Alteração efetiva da comissão" fora do MVP.

## Problema

Onde persistir as autorizações sem comprometer a integridade do ERP?

## Decisão

- No CIGAM, o SACP lê `FAPEDIDO`, `GEEMPRES`, `FAITEMPE`, `ESMATERI` e `GEUSUARI` por um pool dedicado, somente com `SELECT`.
- As autorizações são gravadas em `sacp.authorizations`, no banco REPTEC (próprio do SACP), por outro pool.
- Na gravação, os dados do pedido e do item lidos no CIGAM são copiados para o REPTEC. Assim, o relatório não consulta o ERP.
- As migrations nunca são executadas no CIGAM.

## Alternativas

Não registradas.

## Justificativa

A ERS, seção 18, registra: "Nenhuma escrita é feita no CIGAM". O README (regra 13 e "Dados consultados e persistidos") afirma que os dados copiados "permitem a futura apuração por representante sem escrever no ERP". O motivo de fundo, o risco à integridade do ERP, consta como risco técnico na ERS, seção 16.

## Consequências

- (+) Não há risco de corromper o ERP, e o usuário SQL do CIGAM pode ser somente leitura.
- (+) O relatório roda apenas no REPTEC.
- (−) Os dados copiados podem divergir do ERP depois da autorização, por exemplo quando um item é alterado no Cigam. Inferido.
- (−) É preciso manter dois pools e duas configurações de conexão.

## Referências

- `server/infra/cigamRepository.ts`, `server/infra/reptecRepository.ts`, `server/infra/db.ts`
- [integracoes.md](../integracoes.md), [banco-dados.md](../banco-dados.md)
- RN-016 em [regras-negocio.md](../../02-requisitos/regras-negocio.md)
