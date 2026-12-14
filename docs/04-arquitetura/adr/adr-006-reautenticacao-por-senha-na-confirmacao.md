# ADR-006: Reautenticação por senha na confirmação da autorização

| Informação | Valor |
|---|---|
| Documento | ADR-006: Reautenticação por senha na confirmação da autorização |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.0 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-11 |
| Responsável | Pendente de validação |
| Classificação | Interno |

| Campo | Valor |
|---|---|
| Identificador | ADR-006 |
| Título | Reautenticação obrigatória com a senha Cigam ao confirmar uma autorização |
| Status | Aceita (evidenciada no código e no README, regras 7 e 8) |
| Data | Não registrada |

## Contexto

Gravar uma comissão é a ação de maior impacto do SACP. A ERS deixou como pendência de homologação a pergunta "Reautenticação com senha ou sessão suficiente?" (seção 13).

## Problema

A sessão ativa basta para gravar uma autorização, ou é preciso confirmar a identidade no momento da gravação?

## Decisão

- `POST /api/authorizations` exige `confirmationPassword`.
- Antes de qualquer gravação, o backend:
  - reautentica o `loginUsuario` da sessão na API do Cigam;
  - exige que o `Codigo` devolvido seja o mesmo da sessão (caso contrário, 401 `IDENTITY_MISMATCH`);
  - relê o cadastro de acesso, sem cache.
- A senha não é armazenada nem registrada em log.
- As falhas de senha têm limite de 5 por usuário e 30 por IP em 15 minutos.
- Uma substituição exige que a senha seja digitada de novo.

## Alternativas

Registrada na ERS, seção 13: considerar a sessão suficiente. Essa alternativa não foi adotada.

## Justificativa

O README, regra 7, registra que senha inválida ou indisponibilidade do Cigam bloqueia a gravação. Não há homologação registrada da escolha entre as alternativas da ERS, que ainda mantém o item como "Pendente": **Pendente de validação**.

## Consequências

- (+) Uma sessão esquecida aberta não basta para gravar, e um acesso revogado ou rebaixado vale na hora.
- (−) O usuário tem uma etapa a mais, e a gravação passa a depender do Cigam nesse momento.
- (−) Falhas `UPSTREAM` contam no limite de tentativas. Assim, uma instabilidade do Cigam pode bloquear o usuário temporariamente.

## Referências

- `server/application/authorizeItems.ts`, `server/http/routes.ts`
- RN-010 e RN-015 em [regras-negocio.md](../../02-requisitos/regras-negocio.md)
- `docs/02-requisitos/ers-v1.md`, seção 13
