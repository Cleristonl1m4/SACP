# Acompanhamento no Cigam e link público da comissão

| Informação | Valor |
|---|---|
| Documento | Acompanhamento no Cigam (GEACOMP) e link público |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.1 |
| Status | Rascunho para validação (implementado, desligado por padrão, não testado contra o Cigam) |
| Última revisão | 2026-12-15 |
| Classificação | Interno |

## 1. O que faz

Quando a chave `ERP_FOLLOWUP_ENABLED` está ligada, cada item confirmado no SACP:

1. **Vai para o histórico** (`sacp.authorization_events`, banco REPTEC). O histórico guarda uma cópia imutável da linha do relatório no momento da confirmação e, numa substituição, o percentual anterior.
2. **Ganha um link público**, `https://<domínio público>/comissao/#<token>`, que abre **sem login** uma página com **só essa linha**.
3. **Entra na fila de envio** (`sacp.erp_followups`), que grava o acompanhamento do item no Cigam (`dbo.GEACOMP`, `Tipo_acompanham = 'I'`) com o assunto, o histórico e o link.

Os passos 1 e 3 são gravados na **mesma transação** da autorização. O envio ao Cigam acontece **depois**, com novas tentativas: a comissão fica salva mesmo que o Cigam esteja fora do ar.

Com a chave desligada (padrão), o SACP funciona como antes e não usa as tabelas novas.

Decisões do negócio (2026-12-14):
- o link é acessado de fora da rede;
- o link não expira, mas pode ser revogado;
- a página mostra a linha como foi confirmada;
- o SACP não pede login, porque quem chega ao link já passou pelo controle de acesso do Cigam;
- a comissão é salva mesmo com o Cigam indisponível.

## 2. Componentes

| Peça | Arquivo |
|---|---|
| Textos, data e hora de Brasília, limites das colunas | `server/domain/followup.ts` |
| Token do link (gerar, calcular o hash e validar) | `server/application/linkToken.ts` |
| Histórico, link e fila na transação da autorização | `server/application/authorizeItems.ts`, `server/infra/reptecRepository.ts` (`recordEvent`) |
| Envio ao Cigam (lotes, novas tentativas, falha definitiva) | `server/application/erpFollowupWorker.ts`, iniciado em `server/index.ts` |
| Fila (reserva do lote) | `server/infra/followupQueueRepository.ts` |
| `INSERT` na GEACOMP | `server/infra/cigamFollowupWriter.ts` |
| API pública | `POST /api/public/commission-view` (`server/http/routes.ts`, `server/application/publicCommissionView.ts`) |
| Página pública (entrada separada do Vite) | `comissao/index.html`, `src/public/main.tsx`, `src/screens/PublicCommissionScreen.tsx` |
| Migração | `sql/migrations/004_acompanhamento_cigam.sql` (e os scripts de verificação e reversão) |

## 3. Registro gravado na GEACOMP

A estrutura foi levantada com `SELECT` em 2026-12-14, nos bancos de produção e de homologação.

| Coluna | Valor | Observação |
|---|---|---|
| `Cd_empresa` char(6) | Código do cliente do pedido (`FAPEDIDO.Cd_cliente`) | |
| `Embarque_pedido` char(12) | Número do pedido | |
| `Sequencia_item` int | Sequência do item | `FAITEMPE.Sequencia` também é `int` |
| `Tipo_acompanham` | `'I'` (item) | |
| `Usuario`, `Usu_criacao` char(3) | Código Cigam de quem confirmou (o `Codigo` devolvido pela API de login) | Código com mais de 3 caracteres = falha definitiva (`INVALID_USER_CODE`) |
| `Data` / `Hora` | Data (meia-noite) e `HHMMSS` da confirmação, no horário de Brasília | |
| `Assunto` varchar(256) | `SACP - Comissão 2,50% autorizada` ou `SACP - Comissão alterada de 1,50% para 2,50%` | |
| `Historico` varchar(2001) | Bloco de texto aprovado, mostrado abaixo | Textos vindos do ERP ficam numa linha só e são cortados para caber |
| `Sharepoint` | O link | Também é usado para evitar duplicidade (seção 4) |
| `Id` | Fica de fora: vale o padrão da coluna, `0` | Em produção, **todos** os registros têm `Id = 0` |
| `Campo26` char(1) / `Campo39` bit | `ERP_FOLLOWUP_CAMPO26` (padrão `' '`) e `ERP_FOLLOWUP_CAMPO39` (padrão `false`) | **Pendente de validação com o suporte do ERP**: o Cigam grava `S`/`N` e `1` |
| Demais obrigatórias sem padrão | Valores neutros: `0`, `' '` ou bit `0` | Opcionais ficam de fora |

O `Historico` gravado tem este formato:

```
Comissão autorizada pelo SACP
Pedido: 123456 - Item: 2
Material: 000123 - DESCRIÇÃO DO MATERIAL
Valor do item: R$ 1.234,56
Comissão: 2,50% (anterior: 1,50%)
Autorizado por: NOME DO RESPONSÁVEL em 14/12/2026 às 12:18
Detalhes: https://<domínio público>/comissao/#<token>
```

A GEACOMP tem a trigger `GDI_GEACOMP_BIDM_FA_ACOMPANHAMENTO_CRM`. A cada inclusão, ela registra uma sincronização com o CRM. **Confirmar com o suporte do ERP** que isso é esperado para acompanhamentos gerados por sistema.

## 4. Como a duplicidade é evitada

A GEACOMP não tem chave primária nem índice único, e `Id = 0` não identifica o registro. Três peças evitam a duplicidade:

1. **Uma linha na fila por evento:** a chave de `sacp.erp_followups` é `event_id`.
2. **Um envio por vez:** o lote é reservado com `UPDLOCK` e `READPAST` mais um prazo de reserva (`locked_until`, 5 minutos, `LEASE_MS`). Duas instâncias não pegam o mesmo item, e a reserva vence sozinha se o processo cair no meio do envio.
3. **Verificação no Cigam antes de gravar:** o `INSERT` só acontece se ainda não existir acompanhamento do item com o mesmo link:

   ```sql
   IF NOT EXISTS (SELECT 1 FROM dbo.GEACOMP
     WHERE Cd_empresa = @cliente AND Embarque_pedido = @pedido
       AND Sequencia_item = @item AND Tipo_acompanham = 'I' AND Sharepoint = @link)
   INSERT ...
   ```

   Assim, uma nova tentativa depois de uma falha sem resposta não grava de novo. A busca usa o índice `IDX_N_GEACOMP_001` (`Cd_empresa`, `Embarque_pedido`, `Sequencia_item`, …). Nos últimos 90 dias, nenhum item passou de 27 acompanhamentos do tipo `'I'`.

## 5. Novas tentativas

| Situação | O que acontece |
|---|---|
| Gravou, ou o link já estava no Cigam | `status = 'sent'`; o link é apagado da fila |
| Erro no Cigam (conexão, tempo, permissão, trigger) | Nova tentativa depois de 1 min, 5 min, 15 min, 1 h e depois a cada 6 h; `last_error` guarda **só o código** do erro |
| 20 tentativas sem sucesso | `status = 'failed'` |
| Dado que não cabe no Cigam (usuário com mais de 3 caracteres, cliente com mais de 6, pedido com mais de 12, sequência não inteira) | `status = 'failed'` na hora, sem tentar gravar |

Logs: `erp_followup.sent`, `erp_followup.retry`, `erp_followup.gave_up`, `erp_followup.invalid` e `erp_followup.batch_failed`. Nenhum deles inclui o link.

Para reenviar um item que falhou, depois de corrigir a causa, rode no REPTEC:

```sql
UPDATE sacp.erp_followups
SET status = 'pending', attempts = 0, next_attempt_at = SYSUTCDATETIME(), last_error = NULL
WHERE event_id = '<id>' AND status = 'failed';
```

## 6. Link público

- **Token:** 32 bytes aleatórios (256 bits) em base64url. O banco guarda só o SHA-256 dele (`link_token_hash`, único).
- **Link:** o token vai no fragmento (`#`), que o navegador não envia ao servidor nem no `Referer`. A página manda o token no corpo de `POST /api/public/commission-view`.
- **Resposta:**
  - só a linha do token, sem o código do usuário que confirmou;
  - token malformado, inexistente ou revogado recebe o mesmo `404` genérico;
  - limite de consultas por IP (ver "Limites por IP" abaixo);
  - cabeçalhos `Cache-Control: no-store`, `Referrer-Policy: no-referrer` e `X-Robots-Tag: noindex`;
  - o token nunca vai para o log.
- **Rota desligada com a chave:** com `ERP_FOLLOWUP_ENABLED=false`, a API responde o mesmo `404` sem consultar o banco. Desligar a chave também é o interruptor de emergência dos links.
- **Limites por IP:** 30 tokens inválidos a cada 15 minutos e 300 consultas no total, para que um atacante não bloqueie os leitores legítimos. Em produção, `TRUST_PROXY` é obrigatório com a chave ligada; o controle principal de volume deve ficar no proxy (`limit_req` ou equivalente).
- **Revogação**, no REPTEC (pelo SSMS; a aplicação nunca altera o histórico):

  ```sql
  UPDATE sacp.authorization_events SET link_revoked_at = SYSUTCDATETIME()
  WHERE order_number = '<pedido>' AND item_sequence = '<item>';
  ```

- **Página:** o mesmo tema escuro do SACP, com o card em destaque: cabeçalho com "Pedido #…", "Emissão" e o selo do percentual ("Comissão autorizada"); faixa com Cliente e Representante; o item (descrição, "Código", "Especificador"); "Quantidade", "Total do item" e, quando houver, "Percentual anterior"; e "Lançada por … em …". Layout e estados em [interfaces.md](../03-processos-design/interfaces.md), seção 10.
- **Substituição de comissão:** o link antigo continua válido e mostra a linha **como foi confirmada naquela vez**, com o aviso "Comissão substituída" e a data da alteração (`supersededAt`). O novo acompanhamento traz "alterada de X% para Y%".
- **Vazamento:** o link completo fica em claro no Cigam (`Historico` e `Sharepoint`) e, até o envio, na fila do REPTEC. Quem lê essas tabelas fora da tela do Cigam vê links válidos. Em caso de vazamento, revogue todos de uma vez:

  ```sql
  UPDATE sacp.authorization_events SET link_revoked_at = SYSUTCDATETIME() WHERE link_revoked_at IS NULL;
  ```

  Dado inválido para o Cigam apaga o link da fila na hora. Depois de 20 tentativas sem sucesso, o link **fica** na fila para permitir o reenvio manual (seção 5).

## 7. Configuração

| Variável | Padrão | Finalidade |
|---|---|---|
| `ERP_FOLLOWUP_ENABLED` | `false` | Liga o histórico, o link e o envio ao Cigam |
| `PUBLIC_LINK_BASE_URL` | — | Endereço **público** onde `/comissao/` é publicado. Obrigatório com a chave ligada; `https` em produção |
| `ERP_FOLLOWUP_INTERVAL_MS` | `60000` | Intervalo entre lotes (mínimo 5000) |
| `ERP_FOLLOWUP_CAMPO26` | `' '` | Valor de `Campo26` (1 caractere) |
| `ERP_FOLLOWUP_CAMPO39` | `false` | Valor de `Campo39` |
| `CIGAM_WRITE_DB_HOST`, `_NAME`, `_USER`, `_PASSWORD`, `_PORT` | Os da conexão do Cigam (`CIGAM_DB_*`) | **Opcionais.** Trocam só a conexão da gravação. Fora de produção, a gravação já vai para `CIGAM_HOMOLOG` |

**Sem usuário de banco novo** (decisão de 2026-12-14): a gravação usa o mesmo usuário que o SACP já usa no Cigam. Esse usuário precisa de `INSERT` em `dbo.GEACOMP`.
- **Risco aceito:** com isso, a credencial que faz todas as consultas do SACP ao Cigam também passa a escrever na GEACOMP. Limite a permissão a `INSERT` nessa tabela, sem papéis amplos como `db_datawriter` ou `db_owner`.
- **Em produção** com a chave ligada, a API **não inicia** sem `TRUST_PROXY`.
- `CIGAM_WRITE_DB_USER` sem `CIGAM_WRITE_DB_PASSWORD` é recusado, para não herdar a senha de outro usuário.

**Ambientes:** produção usa `CIGAM`; homologação/testes usa `CIGAM_HOMOLOG` (mesmo servidor e usuário). Sem `CIGAM_DB_NAME`, o banco segue o `NODE_ENV`; apontar para o banco do outro ambiente gera aviso na subida da API.

## 8. Implantação

1. **Migração:** aplicar `004_acompanhamento_cigam.sql` no REPTEC e rodar `004_verificar_acompanhamento_cigam.sql`.
2. **Permissão no Cigam:** o usuário que o SACP já usa no Cigam precisa de `INSERT` em `dbo.GEACOMP`, que o DBA concede. Ele já tem `SELECT`.
3. **Homologação:**
   - rodar fora de produção (ou com `CIGAM_DB_NAME=CIGAM_HOMOLOG`), para que leitura e gravação usem `CIGAM_HOMOLOG`;
   - ligar `ERP_FOLLOWUP_ENABLED`, confirmar um item e conferir o acompanhamento na tela do Cigam;
   - repetir a confirmação do mesmo item para conferir o "alterada de".
4. **Publicação externa (proxy, num vhost próprio):**
   - liberar **somente** `/comissao/`, os arquivos de `/assets/` que `dist/comissao/index.html` usa e `POST /api/public/commission-view` (corpo pequeno), com HTTPS e HSTS;
   - negar todo o resto por padrão (sem fallback para `index.html`): `/api/auth`, `/api/orders`, `/api/reports`, `/api/admin` e `/api/health` continuam só na rede interna;
   - a API escuta só na interface interna (`API_HOST`), com firewall;
   - o proxy sobrescreve o `X-Forwarded-For` e aplica limite de requisições na borda;
   - conferir com `curl` de fora da rede: `/api/auth/login` e `/api/health` devem responder `404`.
5. **Produção:** ligar a chave depois de validar em homologação.

## 9. Pendências

| Item | Responsável |
|---|---|
| Significado e valor de `Campo26`, `Campo39`, `Campo29`, `Campo32` e `Campo35` num acompanhamento gerado por sistema | Suporte do ERP |
| Efeito da trigger de sincronismo com o CRM e se ela leva o link para fora do Cigam | Suporte do ERP |
| Comportamento do `INSERT` com a trigger real (`XACT_ABORT OFF`, transação confirmada) e plano de execução da verificação pelo link | Equipe SACP, em homologação |
| Quem pode ler `dbo.GEACOMP` fora da tela do Cigam (o link é uma credencial de leitura) | DBA / Suporte do ERP |
| Domínio público e HTTPS da página `/comissao/` | Infraestrutura |
| `INSERT` em `dbo.GEACOMP` para o usuário do SACP no Cigam | DBA |
| Teste da gravação em homologação | Equipe SACP |
| Confirmação com 0%: hoje gera acompanhamento "Comissão 0,00% autorizada", embora o relatório ignore itens com 0% | Negócio |
| Reconfirmação com o mesmo percentual: hoje gera acompanhamento "alterada de X% para X%" | Negócio |
