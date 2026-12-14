# Manual do usuário

| Informação | Valor |
|---|---|
| Documento | Manual do usuário |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.0 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-11 |
| Responsável | Pendente de validação |
| Classificação | Interno |

## Sumário

1. [O que é o SACP](#1-o-que-é-o-sacp)
2. [Como acessar](#2-como-acessar)
3. [Navegação](#3-navegação)
4. [Pesquisar pedidos](#4-pesquisar-pedidos)
5. [Autorizar comissões](#5-autorizar-comissões)
6. [Relatório de comissões](#6-relatório-de-comissões)
7. [Usuários (Administrador)](#7-usuários-administrador)
8. [Mensagens e o que fazer](#8-mensagens-e-o-que-fazer)
9. [Perguntas frequentes](#9-perguntas-frequentes)

## 1. O que é o SACP

O SACP registra a **comissão combinada para cada item de um pedido de venda**. Os pedidos vêm do Cigam. O SACP guarda quem autorizou, quando e qual percentual. Ele **não muda nada no Cigam**: a alteração da comissão no ERP continua sendo feita pela equipe responsável.

O que cada perfil vê:

| Perfil | O que pode fazer |
|---|---|
| **Consulta** | Gerar e exportar o relatório de comissões |
| **Autorizador** | Pesquisar pedidos, autorizar comissões e usar o relatório |
| **Administrador** | Tudo o que o Autorizador faz, e também cadastrar e alterar usuários do SACP |

## 2. Como acessar

1. Abra o endereço do SACP informado pela TI, no computador ou no celular.
2. Digite o **usuário do Cigam** (não use o e-mail) e a **senha do Cigam**.
3. Toque em **Entrar**.

Se aparecer que você não tem acesso, mesmo com a senha certa, peça a um Administrador do SACP para cadastrar ou reativar o seu usuário.

Para sair, use o botão **Sair**, no topo à direita. Depois de um tempo sem uso, a sessão expira e o SACP pede o login de novo.

## 3. Navegação

- **No computador:** as seções **Pedidos**, **Relatório** e **Usuários** ficam no topo da tela.
- **No celular:** as mesmas seções ficam numa barra fixa na parte de baixo da tela.
- **Seções visíveis:** cada um só vê as seções do próprio perfil. O perfil Consulta abre direto no relatório.
- **Voltar sem perder a busca:** ao voltar de um pedido, os filtros e a página da pesquisa continuam como estavam.

## 4. Pesquisar pedidos

Perfis: Autorizador e Administrador.

1. A tela **Pesquisa de Pedidos** abre com os pedidos **desta semana**, de segunda-feira até hoje.
2. Para outro intervalo, escolha as datas em **Período**, com até 366 dias.
   - Num período, aparecem no máximo os 1.000 pedidos mais recentes. A tela avisa quando o limite é atingido.
3. Filtre, se quiser, por:
   - **Pedido**: número;
   - **Representante**: código ou nome;
   - **Cliente**: código ou nome.
4. Toque em **Buscar**. **Limpar** volta para a semana atual.
5. Toque em um pedido (ou em **Detalhar**) para ver os itens.

Ao digitar o **número do pedido**, a busca vale para **qualquer data**, e o campo Período fica desativado.

Só aparecem pedidos com itens que podem receber comissão. Alguns pedidos ficam fora do SACP por regra da empresa. Ver [regras de negócio](../02-requisitos/regras-negocio.md).

## 5. Autorizar comissões

Perfis: Autorizador e Administrador.

1. No pedido aberto, confira os **Dados do pedido** e a lista **Itens do pedido**. Cada item mostra:
   - descrição, código, especificador e quantidade;
   - total do item.
2. Informe a **Comissão acordada (%)** do jeito que for mais prático:
   - **Por item:** digite o percentual no campo do item. Use vírgula: `1,5`.
   - **Vários itens de uma vez:** marque os itens, digite o percentual em **Comissão acordada (%)** no topo e toque em **Aplicar aos selecionados**. Sem nenhum item marcado, o botão vira **Aplicar a todos**.
3. O percentual vai de **0 a 100**, com até duas casas decimais. Ele é a **comissão final** combinada, não um acréscimo.
4. Toque em **Autorizar comissões**.
5. Confira o resumo, digite **a sua senha do Cigam** e confirme. A senha não fica guardada.
6. Se algum item **já tinha comissão autorizada**, o SACP mostra o percentual atual e o novo. A substituição só acontece se você confirmar de novo.
   - **O percentual anterior não fica guardado.**

Itens já autorizados mostram o selo **Autorizado**. Toque no selo para ver quem autorizou e quando.

## 6. Relatório de comissões

Perfis: todos.

1. Abra **Relatório**. O período padrão vai do dia 1º do mês até hoje e pode ter no máximo 366 dias.
2. Filtre, se quiser, por representante ou cliente, e toque em **Gerar relatório**.
3. O relatório traz **uma linha por item com comissão lançada no período**:
   - itens autorizados com 0% não aparecem;
   - quando uma comissão foi substituída, aparece o último lançamento.
4. Toque em **Exportar XLSX** para baixar a planilha.
   - Acima de 5.000 itens a exportação é bloqueada: reduza o período ou use os filtros.

## 7. Usuários (Administrador)

1. Abra **Usuários**. A lista pode ser buscada por nome ou login e ordenada.
2. **Novo usuário:** procure a pessoa pelo nome ou login do Cigam, escolha o perfil e salve.
3. **Editar:** toque no card do usuário para mudar o perfil, ativar ou desativar e registrar o motivo.
4. Não é possível alterar o seu próprio usuário. Só dá para alterar perfis de nível igual ou menor que o seu.

Os procedimentos completos estão no [manual do administrador](manual-administrador.md).

## 8. Mensagens e o que fazer

| Mensagem | O que significa | O que fazer |
|---|---|---|
| "Credenciais inválidas." | Usuário ou senha do Cigam incorretos | Confira o usuário (sem e-mail) e a senha |
| Acesso negado no login | Você não está cadastrado ou ativo no SACP | Procure um Administrador do SACP |
| "Sua sessão expirou. Entre novamente." | A sessão terminou | Faça login de novo |
| "Muitas tentativas. Tente novamente em alguns minutos." | Muitas tentativas seguidas | Aguarde e tente de novo |
| "Este usuário não possui permissão para liberar comissões." | Seu perfil não autoriza | Procure um Administrador |
| "Cigam indisponível. Tente novamente em instantes." | O Cigam não respondeu | Tente de novo; se continuar, avise a TI |
| "O período pode ter no máximo 366 dias." | Período grande demais | Reduza o intervalo |
| "O relatório passou de 5.000 itens…" | Resultado grande demais para exportar | Reduza o período ou filtre |

A lista técnica completa está em [troubleshooting](troubleshooting.md).

## 9. Perguntas frequentes

**O SACP altera a comissão no Cigam?**
Não. Ele só registra a autorização. A alteração no ERP é manual.

**Posso corrigir uma comissão já autorizada?**
Sim. Informe o novo percentual e confirme a substituição. O valor anterior não fica guardado.

**Por que um pedido não aparece?**
Ele pode estar fora do período, não ter itens elegíveis ou pertencer aos casos excluídos por regra. Busque pelo número do pedido.

**Funciona no celular?**
Sim. A interface foi feita primeiro para celular.
