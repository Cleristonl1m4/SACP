# Manual do administrador

| Informação | Valor |
|---|---|
| Documento | Manual do administrador |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.1 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-15 |
| Responsável | Pendente de validação |
| Classificação | Interno |

## Sumário

1. [Público e papéis administrativos](#1-público-e-papéis-administrativos)
2. [Perfis e permissões](#2-perfis-e-permissões)
3. [Gestão de usuários pela tela Usuários](#3-gestão-de-usuários-pela-tela-usuários)
4. [Operações excepcionais (DBA)](#4-operações-excepcionais-dba)
5. [Configuração administrativa](#5-configuração-administrativa)
6. [Logs e auditoria](#6-logs-e-auditoria)
7. [Backup](#7-backup)
8. [Manutenção operacional](#8-manutenção-operacional)
9. [Acompanhamento no Cigam e link público](#9-acompanhamento-no-cigam-e-link-público)

Siglas: DBA (Database Administrator), TI (Tecnologia da Informação), XLSX (planilha do Excel), NTP (Network Time Protocol).

## 1. Público e papéis administrativos

| Papel | Responsabilidade no SACP | Onde atua |
|---|---|---|
| Administrador do SACP | Cadastra usuários e altera perfil e situação | Tela **Usuários** da aplicação |
| DBA | Migrations, criação de projetos no cadastro central, desligamento de pessoa em todos os projetos, permissões de banco, backup | SQL Server Management Studio (SSMS), banco REPTEC |
| TI (infraestrutura) | Servidor, proxy reverso, variáveis de ambiente, publicação, logs | Servidor da aplicação |

A atribuição nominal desses papéis é Pendente de validação.

## 2. Perfis e permissões

Os perfis vêm do cadastro central (`dbo.ACESSO_vw_SACP`); o que cada perfil pode fazer é decidido pela aplicação (`server/domain/roles.ts`, `server/http/middlewares.ts`, `server/http/routes.ts`, `server/http/adminRoutes.ts`).

| Perfil (nível) | Pesquisa de pedidos e itens | Autorizar comissão | Relatório e XLSX | Tela Usuários |
|---|---|---|---|---|
| Consulta (10) | Não (403) | Não | Sim | Não |
| Autorizador (20) | Só pelo número completo do pedido (RN-028) | Sim | Não (403) | Não |
| Administrador (30) | Sim | Sim | Sim | Sim |

Regras importantes (detalhes em [regras-negocio.md](../02-requisitos/regras-negocio.md), RN-013 a RN-015 e RN-018):
- quem não está cadastrado ou está com pessoa, usuário, perfil ou projeto inativo é bloqueado no login, mesmo com a senha Cigam correta;
- o acesso é conferido a cada requisição, com cache de até 60 s, e relido sem cache na confirmação de uma comissão;
- uma mudança de acesso (desativação, reativação, troca de perfil) encerra as sessões abertas antes dela: a pessoa precisa entrar de novo;
- se o cadastro não puder ser lido, ninguém entra (falha fechada).

As descrições dos perfis gravadas no banco pela migration 002 não refletem o perfil Consulta atual (ver [banco-dados.md](../04-arquitetura/banco-dados.md#14-pendências-e-riscos)).

## 3. Gestão de usuários pela tela Usuários

O guia completo está em [CADASTRO_DE_PERMISSOES.md](../CADASTRO_DE_PERMISSOES.md), seções 4.1, 4.2 e 4.5. Resumo:

- **Acesso:** a opção **Usuários** aparece só para o perfil Administrador.
- **Listar e buscar:** todos os usuários do SACP, com perfil e situação, por nome ou login.
- **Cadastrar:** escolher a pessoa em **Usuário do Cigam** (busca com ao menos 2 caracteres em `GEUSUARI`), completar o nome se necessário e escolher o perfil.
  - O SACP confere o login no Cigam antes de gravar; com o Cigam fora do ar, o cadastro não é feito.
  - Se houver homônimo no cadastro central, a tela pergunta se é a mesma pessoa.
- **Alterar:** trocar perfil, desativar ou reativar, com motivo opcional (vai para o histórico e passa a ser a observação do usuário).
- **Restrições** (aplicadas pelas procedures do banco):
  - só o perfil de nível mais alto, ativo, gerencia;
  - só concede ou altera perfis de nível menor ou igual ao seu;
  - não altera o próprio acesso;
  - o SACP nunca fica sem administrador ativo;
  - não há exclusão: desative em vez de apagar.
- **"Não consigo entrar":** roteiro de diagnóstico em [CADASTRO_DE_PERMISSOES.md](../CADASTRO_DE_PERMISSOES.md), seção 4.5, e em [troubleshooting.md](troubleshooting.md).

Mensagens de recusa da tela e seus códigos: [troubleshooting.md](troubleshooting.md#6-gestão-de-usuários).

## 4. Operações excepcionais (DBA)

Feitas direto no banco REPTEC, por atingirem todos os projetos ou o projeto inteiro. Roteiros e scripts em [CADASTRO_DE_PERMISSOES.md](../CADASTRO_DE_PERMISSOES.md):

| Operação | Referência |
|---|---|
| Criar um projeto novo no cadastro central e o primeiro administrador | `sql/acesso/novo_projeto.sql`; [CADASTRO_DE_PERMISSOES.md](../CADASTRO_DE_PERMISSOES.md), seção 5.1 |
| Desligamento (desativar a pessoa em todos os projetos) | [CADASTRO_DE_PERMISSOES.md](../CADASTRO_DE_PERMISSOES.md), seção 4.3 |
| Consultas de conferência e auditoria (somente leitura) | [CADASTRO_DE_PERMISSOES.md](../CADASTRO_DE_PERMISSOES.md), seção 4.4 |
| Aplicar, verificar e reverter migrations | [implantacao.md](../07-infraestrutura-implantacao/implantacao.md#5-aplicação-das-migrations) |
| Conceder permissões a um usuário de banco restrito | [CADASTRO_DE_PERMISSOES.md](../CADASTRO_DE_PERMISSOES.md), seção 6; [banco-dados.md](../04-arquitetura/banco-dados.md#11-permissões-de-banco) |

Cuidados:
- não criar perfil de nível maior que o Administrador (30): a tela Usuários deixaria de funcionar para todos;
- alterações feitas direto no banco passam a valer em até 60 s para quem já está conectado;
- registrar toda alteração manual em `dbo.ACESSO_Historico`, como no roteiro de desligamento.

## 5. Configuração administrativa

- Variáveis de ambiente, valores padrão e validações: [configuracao.md](../07-infraestrutura-implantacao/configuracao.md).
- Parâmetros de negócio fixos no código (alteração exige nova versão): itens elegíveis por `Controle`, cliente excluído `101`, prefixo excluído `CT`, limites de 100, 1.000 e 5.000 registros e período máximo de 366 dias (`server/domain/eligibility.ts`, `server/application/commissionReport.ts`, `server/application/period.ts`). Descrição em [regras-negocio.md](../02-requisitos/regras-negocio.md).
- Duração da sessão: `SESSION_TTL_SECONDS` (padrão 8 horas).
- As permissões **não** são configuradas por variável de ambiente: vêm do cadastro central.

## 6. Logs e auditoria

| Fonte | Conteúdo | Referência |
|---|---|---|
| Log da API (JSON) | Logins, recusas, bloqueios por excesso de tentativas, autorizações gravadas, exportações, ações administrativas, erros | [monitoramento.md](../07-infraestrutura-implantacao/monitoramento.md#3-catálogo-de-eventos) |
| `dbo.ACESSO_Historico` | Toda mudança no cadastro de acesso, com autor e data | [banco-dados.md](../04-arquitetura/banco-dados.md#46-dboacesso_historico) |
| `sacp.authorizations` | Último lançamento de cada item (responsável e data UTC); sem histórico de substituições | [banco-dados.md](../04-arquitetura/banco-dados.md#41-sacpauthorizations) |
| `sacp.authorization_events` | Só com o acompanhamento ligado: cada confirmação, inclusive as substituídas, com o percentual anterior e o hash do token do link | [banco-dados.md](../04-arquitetura/banco-dados.md), seção 4.7 |
| `sacp.erp_followups` | Só com o acompanhamento ligado: situação do envio de cada confirmação ao Cigam | [banco-dados.md](../04-arquitetura/banco-dados.md), seção 4.8 |

Para investigar um erro relatado por um usuário, peça o horário aproximado e, se possível, o valor do cabeçalho `X-Request-Id` da resposta, e procure o `requestId` correspondente no log.

## 7. Backup

Não há rotina de backup no repositório. Política, frequência, retenção e teste de restauração do REPTEC são Pendente de validação ([implantacao.md](../07-infraestrutura-implantacao/implantacao.md#9-backup-e-recuperação)). O backup é obrigatório antes de migrations e reversões.

## 8. Manutenção operacional

| Tarefa | Orientação | Evidência / estado |
|---|---|---|
| Verificar saúde | `GET /api/health` deve responder 200 com os dois bancos `ok` | `server/http/routes.ts` |
| Reiniciar a API | Limpa as sessões revogadas por logout e os contadores de tentativas (em memória). Sessões válidas continuam válidas se o `SESSION_SECRET` for o mesmo | `server/infra/session.ts`, `server/http/rateLimit.ts` |
| Trocar `SESSION_SECRET` | Todos precisam entrar de novo | Inferido (assinatura HMAC) |
| Sincronizar relógios | Servidor da API e REPTEC com NTP; diferença acima de 30 s pode encerrar sessões indevidamente após mudanças de acesso | README; `server/http/middlewares.ts` |
| Rever usuários ativos | Usar a tela Usuários ou as consultas da seção 4.4 do cadastro; periodicidade: Pendente de validação | — |
| Aplicar nova versão | [implantacao.md](../07-infraestrutura-implantacao/implantacao.md) | — |
| Acompanhar tentativas bloqueadas | Eventos `*.rate_limited` e `admin.denied` | [monitoramento.md](../07-infraestrutura-implantacao/monitoramento.md#7-rate-limit) |
| Acompanhamento no Cigam | Ligar, conferir a fila, reenviar e revogar links | Seção 9 |

## 9. Acompanhamento no Cigam e link público

Com o acompanhamento ligado, cada confirmação de comissão grava um acompanhamento no item do pedido no Cigam (`dbo.GEACOMP`), com um link público que abre a comissão sem login. Desenho completo, SQL e pendências: [acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md).

**Situação em 2026-12-15:** desligado por padrão (`ERP_FOLLOWUP_ENABLED=false`) e pendente de homologação própria. A gravação real na `GEACOMP` ainda não foi conferida. Ligar em produção depende da validação com o suporte do ERP (`Campo26`/`Campo39` e trigger de CRM), da publicação do domínio público e do teste em homologação ([homologacao-sustentacao.md](../09-encerramento-sustentacao/homologacao-sustentacao.md)).

### 9.1 Ligar e desligar

Quem faz: TI, no ambiente da API. As variáveis estão em [configuracao.md](../07-infraestrutura-implantacao/configuracao.md); nunca registre valores reais em documentos ou chamados.

| Variável | Para ligar |
|---|---|
| `ERP_FOLLOWUP_ENABLED` | `true` |
| `PUBLIC_LINK_BASE_URL` | Endereço público onde `/comissao/` é publicado (`https://<domínio público>`); obrigatório, `https` em produção |
| `TRUST_PROXY` | Obrigatório em produção com a chave ligada |
| `ERP_FOLLOWUP_INTERVAL_MS`, `ERP_FOLLOWUP_CAMPO26`, `ERP_FOLLOWUP_CAMPO39` | Opcionais; os valores de `Campo26`/`Campo39` dependem do suporte do ERP |
| `CIGAM_WRITE_DB_*` | Opcionais: trocam só a conexão de gravação; `CIGAM_WRITE_DB_USER` exige `CIGAM_WRITE_DB_PASSWORD` |

1. Antes de ligar: migração 004 aplicada no REPTEC (já aplicada e conferida em 2026-12-15) e permissão de `INSERT` em `dbo.GEACOMP` para o usuário de banco do SACP no Cigam.
2. Ajuste as variáveis e **reinicie a API**: a chave só é lida na subida.
3. Confira no log o evento `erp_followup.enabled`. Sem ele, o acompanhamento está desligado.
4. **Para desligar**, volte `ERP_FOLLOWUP_ENABLED=false` e reinicie a API. A confirmação continua funcionando como antes, a fila para de ser enviada e todos os links passam a responder "Link inválido ou indisponível" (interruptor de emergência). O que já estava na fila fica guardado e deve ser enviado quando a chave voltar (Inferido pelo código: o envio só roda com a chave ligada).

### 9.2 Conferir a fila

No REPTEC, pelo SSMS, só com `SELECT`:

```sql
-- Quantidade por situação
SELECT status, COUNT(*) AS itens FROM sacp.erp_followups GROUP BY status;

-- Itens com falha ou com tentativas pendentes
SELECT f.event_id, f.status, f.attempts, f.next_attempt_at, f.last_error,
       e.order_number, e.item_sequence, e.confirmed_at
FROM sacp.erp_followups f
JOIN sacp.authorization_events e ON e.id = f.event_id
WHERE f.status IN ('pending', 'failed')
ORDER BY f.next_attempt_at;
```

- `pending`: aguardando envio ou nova tentativa (esperas de 1 min, 5 min, 15 min, 1 h e depois 6 h).
- `sent`: gravado no Cigam, ou já existia.
- `failed`: desistiu depois de 20 tentativas (cerca de 4 dias) ou recebeu dado que não cabe no Cigam. `last_error` traz só o código do erro.
- No log: `erp_followup.sent`, `erp_followup.retry`, `erp_followup.gave_up`, `erp_followup.invalid`, `erp_followup.queue_update_failed` e `erp_followup.batch_failed` (sem dados do pedido nem o link).

### 9.3 Reenviar e revogar

São alterações feitas pelo DBA no REPTEC, pelo SSMS; a aplicação não tem tela para isso. Use os comandos de [acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md):

| Operação | Quando | Referência |
|---|---|---|
| Reenviar um item com `status = 'failed'` | Depois de corrigir a causa (Cigam fora do ar, permissão etc.) | Seção 5 (`UPDATE sacp.erp_followups … status = 'pending'`) |
| Revogar o link de um item | Link compartilhado por engano | Seção 6, "Revogação" (`link_revoked_at`) |
| Revogar todos os links | Suspeita de vazamento | Seção 6, "Vazamento" |

Cuidados:
- faça backup ou confira o `WHERE` antes de qualquer `UPDATE`;
- a revogação não apaga o acompanhamento no Cigam: o texto e o link continuam lá, mas o link passa a responder "Link inválido ou indisponível";
- um item com dado que não cabe no Cigam (por exemplo, código de usuário com mais de 3 caracteres) falhará de novo no reenvio.

### 9.4 Permissões necessárias

| Quem | Permissão | Situação |
|---|---|---|
| Usuário de banco do SACP no Cigam | `SELECT` nas tabelas lidas e `INSERT` em `dbo.GEACOMP` | Em 2026-12-15 tinha `CONTROL` na `dbo.GEACOMP` (produção e homologação), mais que o necessário: Pendente de validação com o DBA |
| Usuário de banco do SACP no REPTEC | Ler e gravar `sacp.authorization_events` e `sacp.erp_followups` | [banco-dados.md](../04-arquitetura/banco-dados.md#11-permissões-de-banco) |
| DBA | Reenvio e revogação pelo SSMS | — |
| Usuários do SACP | Nenhuma permissão nova: quem já autoriza comissões gera o acompanhamento; o link não exige login | — |

Quem lê `dbo.GEACOMP` fora da tela do Cigam vê links válidos: restringir esse acesso é Pendente de validação com o DBA e o suporte do ERP.
