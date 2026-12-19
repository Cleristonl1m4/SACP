# Manual do usuário

| Informação | Valor |
|---|---|
| Documento | Manual do usuário |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.1 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-15 |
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

O SACP registra a **comissão combinada para cada item de um pedido de venda**. Os pedidos vêm do Cigam. O SACP guarda quem autorizou, quando e qual percentual. Ele **não altera a comissão no Cigam**: a alteração da comissão no ERP continua sendo feita pela equipe responsável. Quando o acompanhamento no Cigam estiver ligado pela TI, o SACP apenas inclui um acompanhamento no item do pedido, com um link para consultar a comissão (seção 5.1). Hoje esse recurso está desligado.

O que cada perfil vê:

| Perfil | O que pode fazer |
|---|---|
| **Consulta** | Gerar e exportar o relatório de comissões |
| **Autorizador** | Buscar um pedido pelo número completo e autorizar comissões. Não vê a lista de pedidos, os outros filtros nem o relatório |
| **Administrador** | Pesquisar pedidos com todos os filtros, autorizar comissões, usar o relatório e cadastrar e alterar usuários do SACP |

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

**Autorizador:** a pesquisa é só pelo número do pedido.

1. Digite o número **completo** em **Pedido** e toque em **Buscar**. A busca vale para qualquer data. Parte do número não encontra o pedido.
2. Toque no pedido (ou em **Detalhar**) para ver os itens.
3. **Limpar** apaga o número e o resultado.

O Autorizador não vê a lista de pedidos da semana nem os filtros de período, representante e cliente.

**Administrador:**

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
6. Se algum item **já tinha comissão autorizada**, o SACP mostra primeiro um **aviso** com o percentual atual e o novo, sem pedir senha. Toque em **Continuar** para seguir; a senha é pedida **uma única vez**, depois do aviso. Se tocar em **Cancelar**, nada muda.
   - Com o acompanhamento no Cigam desligado (situação atual), **o percentual anterior não fica guardado**.
   - Com o acompanhamento ligado, cada confirmação fica num histórico, com o percentual anterior.

Itens já autorizados mostram o selo **Autorizado**. Toque no selo para ver quem autorizou e quando.

Cada item aparece **uma vez** na lista. Até 2026-12-15, alguns itens apareciam repetidos e a confirmação deles falhava com a mensagem "Um ou mais itens não existem ou não estão elegíveis no CIGAM."; isso foi corrigido.

### 5.1 Acompanhamento no Cigam e link da comissão

Este recurso depende de a TI ligar o acompanhamento no Cigam. **Hoje ele está desligado**, aguardando homologação própria.

- **Na tela do SACP, nada muda:** a confirmação funciona e aparece do mesmo jeito.
- **No Cigam:** depois da confirmação, o item do pedido ganha um **acompanhamento** com o assunto "SACP - Comissão X% autorizada" (ou "SACP - Comissão alterada de X% para Y%", numa substituição). O histórico do acompanhamento traz pedido, item, material, valor, comissão, quem autorizou e um link. O acompanhamento pode levar alguns minutos para aparecer; se o Cigam estiver fora do ar, o SACP tenta de novo depois, e a comissão já fica salva no SACP.
- **O link** abre, **sem login**, uma página só com aquela comissão:
  - cabeçalho com o número do pedido, a data de emissão e o percentual em destaque;
  - cliente e representante;
  - o item (descrição, código e especificador), a quantidade, o total do item e, quando a confirmação substituiu outra, o percentual anterior;
  - "Lançada por … em …", com data e hora de Brasília.
- **Comissão substituída:** se a comissão foi alterada depois, o link antigo continua abrindo e mostra a comissão **como foi autorizada naquela vez**, com o aviso **"Comissão substituída"** e a data da alteração. O valor vigente está no acompanhamento mais recente do item.
- **Cuidado com o link:** quem tiver o link vê os dados daquela comissão sem precisar de senha. Se um link for compartilhado por engano, avise a TI, que pode revogá-lo.

Mensagens da página do link:

| Mensagem | O que significa | O que fazer |
|---|---|---|
| "Link inválido ou indisponível" | O endereço está incompleto, o link foi revogado ou o recurso está desligado | Abra o link de novo a partir do acompanhamento do pedido no Cigam, copiando o endereço completo. Se continuar, avise a TI |
| "Não foi possível carregar a comissão" / "Muitas consultas em pouco tempo…" | Muitas consultas seguidas do mesmo lugar | Aguarde alguns minutos e toque em **Tentar novamente** |
| "Não foi possível carregar a comissão" / "Serviço temporariamente indisponível…" | O SACP não respondeu | Toque em **Tentar novamente**; se continuar, avise a TI |

## 6. Relatório de comissões

Perfis: Consulta e Administrador. O Autorizador não tem acesso ao relatório.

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
| "Link inválido ou indisponível" (página do link da comissão) | Link incompleto, revogado ou recurso desligado | Ver seção 5.1 |

A lista técnica completa está em [troubleshooting](troubleshooting.md).

## 9. Perguntas frequentes

**O SACP altera a comissão no Cigam?**
Não. Ele só registra a autorização. A alteração no ERP é manual. Com o acompanhamento ligado, o SACP só inclui um acompanhamento no item, com o link da comissão (seção 5.1).

**Posso corrigir uma comissão já autorizada?**
Sim. Informe o novo percentual e confirme a substituição. Com o acompanhamento desligado, o valor anterior não fica guardado; com ele ligado, fica no histórico e aparece no link.

**Um item aparecia duas vezes no pedido. Isso mudou?**
Sim. Desde 2026-12-15 cada item aparece uma vez e pode ser confirmado normalmente.

**Por que um pedido não aparece?**
Ele pode estar fora do período, não ter itens elegíveis ou pertencer aos casos excluídos por regra. Busque pelo número do pedido.

**Funciona no celular?**
Sim. A interface foi feita primeiro para celular.
