# Partes interessadas e matriz RACI

| Informação | Valor |
|---|---|
| Documento | Partes interessadas e matriz RACI |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.1 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-15 |
| Responsável | Pendente de validação |
| Classificação | Interno |

As partes interessadas estão na ERS ([ers-v1.md](../02-requisitos/ers-v1.md), seção 3) e aparecem aqui por papel, para que o documento continue válido quando as pessoas mudarem.

## 1. Partes interessadas

| Papel | Interesse / responsabilidade | Perfil no SACP | Fonte | Estado |
|---|---|---|---|---|
| Gestor comercial (autorizador) | Consultar pedidos e autorizar comissões | Autorizador | ERS, seção 3 | Confirmado |
| Equipe de apuração de comissões | Consultar relatórios e alterar comissões manualmente no ERP | Consulta | ERS, seção 3; RN-014 | Inferido (o mapeamento para o perfil Consulta não foi formalizado) |
| Apoio de integração ERP | Apoiar a integração com o Cigam e o registro dos acompanhamentos. Para ligar o acompanhamento no Cigam: validar `Campo26`/`Campo39` e o efeito da trigger de CRM da `GEACOMP`; confirmar que `FAITEMPE.Sequencia_dia = 0` é a linha principal do item | — | ERS, seção 3; [acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md), seção 9 | Confirmado (as validações estão Pendentes) |
| Vendedores / representantes | Solicitar negociações de comissão | Não usam o sistema | ERS, seção 3 | Confirmado |
| TI (desenvolvimento) | Desenvolver, integrar e manter a aplicação | Administrador | ERS, seção 3 | Confirmado |
| DBA / infraestrutura | Aplicar migrations, manter os bancos e operar o ambiente. Para o acompanhamento: conceder `INSERT` na `dbo.GEACOMP` ao usuário do SACP no Cigam e reduzir o `CONTROL` atual; publicar o domínio público com HTTPS da página `/comissao/` | — | [CADASTRO_DE_PERMISSOES.md](../CADASTRO_DE_PERMISSOES.md); [acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md), seções 8 e 9 | Inferido |
| Leitor do acompanhamento no Cigam | Abrir o link público da comissão a partir do acompanhamento do item (sem login no SACP) | Nenhum (rota pública) | Decisão do negócio de 2026-12-14 | Confirmado no código; desligado por padrão |
| Gestão de projetos | Validar o SACP em produção (próxima etapa) | — | Responsável técnico, 2026-12-15 | Confirmado |
| Patrocinador | Aprovar escopo e entrega | — | — | Pendente de validação |

## 2. Matriz RACI (proposta)

R = executa, A = aprova (um por atividade), C = consultado, I = informado.

**Esta matriz é uma proposta.** Não há registro formal de atribuições no repositório. Estado: Pendente de validação.

| Atividade | Patrocinador | Gestor comercial | Apuração | TI | DBA |
|---|---|---|---|---|---|
| Aprovar requisitos e mudanças de escopo | A | C | C | R | I |
| Homologar funcionalidades | I | A | R | C | I |
| Desenvolver e testar | I | C | C | A/R | C |
| Aplicar migrations e permissões de banco | I | I | I | C | A/R |
| Implantar em produção | A | I | I | R | C |
| Gerir usuários e perfis do SACP | I | C | I | A/R | C |
| Operar o relatório de comissões | I | C | A/R | I | I |
| Suporte e manutenção | I | I | I | A/R | C |
| Ligar o acompanhamento no Cigam e o link público | A | C | C | R | C |

Na atividade "Ligar o acompanhamento no Cigam e o link público", o apoio de integração ERP também é consultado (C), para os campos da `GEACOMP` e a trigger de CRM.
