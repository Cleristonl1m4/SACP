# ADR-015: Acompanhamento no Cigam com outbox e link público

| Informação | Valor |
|---|---|
| Documento | ADR-015: Acompanhamento no Cigam com outbox e link público |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.0 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-15 |
| Responsável | Pendente de validação |
| Classificação | Interno |

| Campo | Valor |
|---|---|
| Identificador | ADR-015 |
| Título | Registrar cada confirmação como acompanhamento do item no Cigam (`dbo.GEACOMP`), por fila transacional (outbox) no REPTEC, com link público para a linha autorizada |
| Status | Aceita (implementada, desligada por padrão, não testada contra a GEACOMP real) |
| Data | 2026-12-14 (decisões do negócio registradas em [acompanhamento-cigam.md](../acompanhamento-cigam.md), seção 1) |
| Substitui | Parcialmente a [ADR-004](adr-004-cigam-somente-leitura-e-gravacao-no-reptec.md) e a [ADR-007](adr-007-substituicao-de-autorizacao-sem-historico.md) |

## Contexto

O SACP registra a comissão autorizada no banco REPTEC e não escrevia no Cigam ([ADR-004](adr-004-cigam-somente-leitura-e-gravacao-no-reptec.md)). Quem trabalha no Cigam não via, no próprio ERP, que um item teve a comissão autorizada pelo SACP. Houve o pedido de registrar a autorização no acompanhamento do item no Cigam, com um link que abra a linha autorizada.

O Cigam tem a tabela de acompanhamentos `dbo.GEACOMP`, sem chave primária nem índice único, com a trigger `GDI_GEACOMP_BIDM_FA_ACOMPANHAMENTO_CRM`, que sincroniza cada inclusão com o CRM. A estrutura foi levantada com `SELECT` em 2026-12-14, nos bancos de produção e de homologação.

Decisões do negócio (2026-12-14):

- o link é acessado de fora da rede;
- o link não expira, mas pode ser revogado;
- a página mostra a linha como foi confirmada;
- o SACP não pede login no link, porque quem chega a ele já passou pelo controle de acesso do Cigam;
- a comissão é salva mesmo com o Cigam indisponível.

## Problema

Como gravar o acompanhamento no Cigam sem fazer a confirmação depender da disponibilidade do ERP, sem duplicar registros numa tabela sem chave e sem expor dados a quem não tem o link?

## Decisão

Tudo depende da chave `ERP_FOLLOWUP_ENABLED`, **desligada por padrão**. Com ela desligada, o SACP funciona como antes.

- **Outbox no REPTEC, na mesma transação:** cada item confirmado grava um evento imutável em `sacp.authorization_events` (retrato da linha, percentual, percentual anterior, quem confirmou, quando e o SHA-256 do token do link) e uma linha em `sacp.erp_followups`, na mesma transação da autorização.
- **Worker com novas tentativas:** um ciclo dentro do processo da API, a cada `ERP_FOLLOWUP_INTERVAL_MS` (padrão 60 s), reserva até 5 itens por 5 minutos (`UPDLOCK`, `READPAST`, `locked_until`) e grava na `GEACOMP`. Em caso de erro, tenta de novo depois de 1 min, 5 min, 15 min, 1 h e depois a cada 6 h, até 20 tentativas (cerca de 4 dias). Dado que não cabe no Cigam falha na hora.
- **`INSERT` na GEACOMP com `IF NOT EXISTS`:** o registro (`Tipo_acompanham = 'I'`, com assunto, histórico e o link em `Sharepoint`) só é incluído se ainda não existir acompanhamento do mesmo cliente, pedido, item e tipo com o mesmo link. Assim, uma nova tentativa depois de uma falha sem resposta não duplica o registro. Esta é a **única escrita do SACP no Cigam**.
- **Link com token no fragmento e hash no banco:** o link é `https://<domínio público>/comissao/#<token>`, com 32 bytes aleatórios (256 bits) em base64url. O token vai no fragmento, que o navegador não envia ao servidor nem no `Referer`; a página o envia no corpo de `POST /api/public/commission-view`. O banco guarda só o SHA-256. Token malformado, inexistente ou revogado recebe o mesmo `404` genérico; há limites por IP e cabeçalhos `no-store`, `no-referrer` e `noindex`. A revogação é feita por SQL (`link_revoked_at`).
- **Mesma conexão do Cigam:** a gravação usa o mesmo usuário de banco que o SACP já usa no Cigam (decisão de 2026-12-14), que precisa de `INSERT` em `dbo.GEACOMP`. `CIGAM_WRITE_DB_*` permite, opcionalmente, outra conexão.
- **Exigências com a chave ligada:** `PUBLIC_LINK_BASE_URL` obrigatório (`https` em produção) e, em produção, `TRUST_PROXY` obrigatório; sem eles, a API não inicia.
- **Histórico de confirmações:** com a chave ligada, `sacp.authorization_events` guarda cada confirmação, inclusive as substituídas e o percentual anterior. `sacp.authorizations` continua com uma linha vigente por item.

## Alternativas

Alternativas informadas pela equipe do SACP. Os motivos estão marcados quando não vêm de uma decisão registrada.

- **Gravar direto no Cigam, dentro da transação da autorização:** rejeitada. A confirmação passaria a depender da disponibilidade do Cigam, o que contraria a decisão de salvar a comissão mesmo com o ERP fora do ar. Também exigiria coordenar transações em dois bancos diferentes (Inferido).
- **Acompanhamento sem link (só texto no `Historico`):** rejeitada. O pedido era abrir a linha autorizada a partir do Cigam. O texto sozinho, limitado ao tamanho da coluna, não mostra a linha como foi confirmada nem avisa quando ela foi substituída (Inferido).
- **Procedure no Cigam chamada pelo SACP:** não adotada. Exigiria criar e manter objetos no banco do ERP, e as migrations do SACP nunca rodam no Cigam (Inferido). Motivo registrado: Pendente de validação.

## Justificativa

A outbox separa a confirmação, que precisa ser imediata e consistente, do envio ao Cigam, que pode falhar ou demorar. A chave do evento na fila, a reserva com prazo e o `IF NOT EXISTS` pelo link compensam a falta de chave na `GEACOMP`. O token no fragmento e o hash no banco reduzem o vazamento do link por logs, `Referer` e cópias do banco do SACP. Desligar a chave é também o interruptor de emergência dos links.

## Consequências

- (+) A confirmação não depende do Cigam: a comissão fica salva e o acompanhamento é enviado depois.
- (+) Há histórico imutável de cada confirmação, com o percentual anterior, o que atende à rastreabilidade que a [ADR-007](adr-007-substituicao-de-autorizacao-sem-historico.md) não atendia.
- (+) Uma nova tentativa não duplica o acompanhamento, mesmo sem chave na `GEACOMP`.
- (+) O recurso é desligável por configuração, sem mudança de código.
- (−) O SACP passa a escrever no ERP. A credencial que faz todas as consultas ao Cigam também escreve na `GEACOMP`; em 2026-12-15, o usuário tinha `CONTROL` nessa tabela, mais que o `INSERT` necessário (Pendente de validação com o DBA).
- (−) Existe uma rota pública sem login. Quem tiver o link vê cliente, representante, material, valor, percentual e o nome de quem lançou. O link fica em claro no Cigam (`Historico`, `Sharepoint`) e, até o envio, na fila do REPTEC.
- (−) O link não expira; só deixa de valer por revogação manual (SQL).
- (−) A publicação externa exige proxy num vhost próprio, HTTPS, `TRUST_PROXY` e domínio público (Pendente de validação com a infraestrutura).
- (−) O worker roda no processo da API: com a API parada, a fila não anda.
- (−) A gravação real na `GEACOMP` não foi testada; os valores de `Campo26`/`Campo39` e o efeito da trigger de CRM dependem do suporte do ERP.
- (−) Com a chave desligada, continua valendo a substituição sem histórico.

## Referências

- [acompanhamento-cigam.md](../acompanhamento-cigam.md)
- `server/application/authorizeItems.ts`, `server/application/erpFollowupWorker.ts`, `server/application/linkToken.ts`, `server/application/publicCommissionView.ts`
- `server/infra/cigamFollowupWriter.ts`, `server/infra/followupQueueRepository.ts`, `server/infra/reptecRepository.ts`, `server/http/routes.ts`, `server/config/env.ts`
- `sql/migrations/004_acompanhamento_cigam.sql`
- [seguranca.md](../../05-seguranca/seguranca.md), seção 18; [integracoes.md](../integracoes.md), seção 3.4
- RN-012 e RN-016 em [regras-negocio.md](../../02-requisitos/regras-negocio.md)
