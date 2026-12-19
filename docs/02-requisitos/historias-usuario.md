# Histórias de usuário e casos de uso

| Informação | Valor |
|---|---|
| Documento | Histórias de usuário e casos de uso |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.1 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-15 |
| Responsável | Pendente de validação |
| Classificação | Interno |

## Sumário

- [1. Objetivo e convenções](#1-objetivo-e-convenções)
- [2. Perfis e papéis de negócio](#2-perfis-e-papéis-de-negócio)
- [3. Histórias comuns a todos os perfis](#3-histórias-comuns-a-todos-os-perfis)
- [4. Perfil Consulta](#4-perfil-consulta)
- [5. Perfil Autorizador](#5-perfil-autorizador)
- [6. Perfil Administrador](#6-perfil-administrador)
- [7. Leitor do acompanhamento no Cigam (sem login)](#7-leitor-do-acompanhamento-no-cigam-sem-login)
- [8. Casos de uso](#8-casos-de-uso)
- [9. Correspondência com os casos de uso da ERS](#9-correspondência-com-os-casos-de-uso-da-ers)

## 1. Objetivo e convenções

Histórias de usuário (HU) no formato "Como / Quero / Para", com critérios de aceitação em Gherkin (Dado que / Quando / Então), e casos de uso (UC) resumidos que referenciam os requisitos funcionais (RF) de [requisitos-funcionais.md](requisitos-funcionais.md) e as regras de negócio (RN) de [regras-negocio.md](regras-negocio.md).

- **Origem:** "ERS" quando a necessidade consta da ERS (Especificação de Requisitos de Software) v1.0 ([ers-v1.md](ers-v1.md)); "Inferida" quando a história foi reconstruída a partir do código, sem registro de negócio que a origine. Em ambos os casos, o comportamento descrito é o implementado.
- **Status:** todas as histórias estão implementadas; a aceitação formal pelo negócio é **Pendente de validação**. HU-AUT-07 e HU-PUB-01 dependem da chave `ERP_FOLLOWUP_ENABLED`, desligada por padrão, e a gravação real no Cigam ainda não foi conferida.
- Dados de exemplo são fictícios (pedido `123456`, cliente "Cliente Exemplo Ltda", login `USUARIO.EXEMPLO`).

## 2. Perfis e papéis de negócio

| Perfil no SACP | Papel de negócio (ERS) | O que faz |
|---|---|---|
| Consulta | Equipe de apuração | Consulta e exporta o relatório de comissões |
| Autorizador | Gestor comercial | Busca o pedido pelo número completo e registra a comissão acordada por item; não acessa o relatório |
| Administrador | Gestor comercial ou TI (Pendente de validação) | Tudo do Autorizador e gestão de usuários do SACP |

Fonte dos perfis: [regras-negocio.md](regras-negocio.md), RN-014. A associação entre papéis de negócio e perfis é Inferida da ERS §3 e Pendente de validação.

## 3. Histórias comuns a todos os perfis

### HU-GER-01 — Entrar com o usuário do Cigam

- **Como** usuário do SACP, **quero** entrar com meu usuário e senha do Cigam, **para** não precisar de outra senha.
- **Origem:** ERS (RF001). **RF:** RF-001, RF-002.

```gherkin
Cenário: login com acesso liberado
  Dado que USUARIO.EXEMPLO tem senha válida no Cigam
  E está ativo no cadastro de acesso do SACP com o perfil Autorizador
  Quando informa usuário e senha e aciona "Entrar"
  Então a sessão é criada
  E a tela "Pesquisa de Pedidos" é exibida

Cenário: senha correta sem cadastro no SACP
  Dado que o usuário tem senha válida no Cigam
  E não está cadastrado no SACP
  Quando aciona "Entrar"
  Então vê "Seu usuário não tem acesso ao SACP. Procure o administrador do sistema."
  E nenhuma sessão é criada

Cenário: e-mail no campo de usuário
  Dado que o usuário está na tela de login
  Quando digita um valor com "@" no campo Usuário
  Então o campo não aceita o valor
  E vê "Use seu nome de usuário Cigam. O login não aceita e-mail."

Cenário: muitas tentativas erradas
  Dado que o mesmo usuário errou a senha 5 vezes nos últimos 15 minutos a partir do mesmo IP
  Quando tenta entrar de novo
  Então vê "Muitas tentativas. Tente novamente em alguns minutos."
```

### HU-GER-02 — Sair e ter a sessão encerrada com segurança

- **Como** usuário, **quero** sair do SACP e ser avisado quando a sessão expirar, **para** que ninguém use minha sessão.
- **Origem:** Inferida. **RF:** RF-003.

```gherkin
Cenário: sair
  Dado que o usuário está conectado
  Quando aciona "Sair"
  Então volta à tela de login
  E o cookie anterior não é mais aceito

Cenário: sessão expirada
  Dado que a sessão passou do prazo de validade
  Quando o usuário faz qualquer ação
  Então volta à tela de login
  E vê "Sua sessão expirou. Entre novamente."
```

### HU-GER-03 — Perder o acesso imediatamente quando ele muda

- **Como** responsável pelo SACP, **quero** que uma desativação ou troca de perfil valha também para quem já está conectado, **para** evitar uso indevido.
- **Origem:** Inferida. **RF:** RF-002. **RN:** RN-015, RN-022.

```gherkin
Cenário: acesso desativado durante a sessão
  Dado que o usuário está conectado
  E o administrador o desativou
  Quando o usuário faz uma ação após o cache de até 60 segundos
  Então volta à tela de login
  E vê "Seu usuário não tem acesso ao SACP. Procure o administrador do sistema."

Cenário: perfil alterado durante a sessão
  Dado que o usuário está conectado
  E o administrador alterou o seu perfil
  Quando o usuário faz uma ação
  Então volta à tela de login
  E vê "Seu acesso ao SACP foi alterado. Entre novamente."
```

## 4. Perfil Consulta

### HU-CON-01 — Consultar comissões lançadas

- **Como** integrante da equipe de apuração (perfil Consulta; o Administrador também acessa, o Autorizador não), **quero** ver os itens com comissão lançada num período, **para** apurar as comissões dos representantes.
- **Origem:** ERS (UC006, etapa 2 — antecipada na implementação). **RF:** RF-012. **RN:** RN-017, RN-023.

```gherkin
Cenário: relatório padrão
  Dado que o usuário tem o perfil Consulta
  Quando entra no SACP
  Então vê somente a tela "Relatório de comissões", sem abas
  E o relatório do dia 1º do mês até hoje (hora de Brasília) é gerado

Cenário: filtrar por representante e cliente
  Dado que o usuário está no relatório
  Quando informa período, representante e "Cliente Exemplo" e aciona "Gerar relatório"
  Então vê "N item(ns) em M pedido(s)"
  E cada cartão mostra pedido, linha, cliente, representante, material, quantidade, total, percentual e "Lançada por ... em ..."

Cenário: itens com 0% não aparecem
  Dado que um item foi autorizado com 0%
  Quando o relatório do período é gerado
  Então esse item não aparece

Cenário: período acima do permitido
  Dado que o usuário informa um período de 400 dias
  Quando aciona "Gerar relatório"
  Então vê "O período pode ter no máximo 366 dias."

Cenário: perfil Consulta tenta pesquisar pedidos pela API
  Dado que o usuário tem o perfil Consulta
  Quando chama GET /api/orders
  Então recebe 403 "O perfil Consulta tem acesso apenas ao relatório de comissões."
```

### HU-CON-02 — Exportar o relatório para planilha

- **Como** integrante da equipe de apuração, **quero** exportar o relatório em XLSX, **para** trabalhar os dados em planilha.
- **Origem:** Inferida. **RF:** RF-013. **RN:** RN-017.

```gherkin
Cenário: exportação
  Dado que o relatório gerado tem itens e não passou do limite
  Quando aciona "Exportar XLSX"
  Então o navegador baixa "comissoes_<inicio>_a_<fim>.xlsx" com a aba "Comissões"

Cenário: relatório limitado
  Dado que o período tem mais de 5.000 itens
  Quando o relatório é gerado
  Então vê o aviso de limite
  E o botão "Exportar XLSX" fica desabilitado
```

## 5. Perfil Autorizador

### HU-AUT-01 — Pesquisar pedidos

- **Como** gestor comercial, **quero** encontrar o pedido negociado, **para** chegar rápido a ele. O Administrador encontra pedidos da semana, de um período ou por número, representante e cliente; o Autorizador só pelo número completo do pedido (RN-028).
- **Origem:** ERS (UC002, RF006) ampliada no código (período e filtros — Inferida). **RF:** RF-004. **RN:** RN-001, RN-002, RN-004, RN-005, RN-006, RN-028.

```gherkin
Cenário: Autorizador não vê a lista da semana
  Dado que o usuário é Autorizador
  Quando abre "Pesquisa de Pedidos"
  Então não vê nenhum pedido listado
  E vê só o campo "Pedido", sem "Período", "Representante" e "Cliente"

Cenário: Autorizador busca sem número
  Dado que o usuário é Autorizador
  Quando aciona "Buscar" com o campo "Pedido" vazio
  Então vê "Informe o número do pedido."

Cenário: Autorizador digita só parte do número
  Dado que o usuário é Autorizador
  Quando informa "3" em "Pedido" e aciona "Buscar"
  Então só aparece o pedido cujo número é exatamente "3", se existir
  E não aparecem outros pedidos que contenham "3"

Cenário: Autorizador não acessa o relatório
  Dado que o usuário é Autorizador
  Então não vê a seção "Relatório"
  E a API do relatório responde 403

Cenário: lista inicial da semana
  Dado que o usuário é Administrador
  Quando abre "Pesquisa de Pedidos"
  Então vê os pedidos com itens elegíveis de segunda-feira até hoje
  E as datas "De" e "Até" mostram o período aplicado

Cenário: busca por número em qualquer data
  Dado que o pedido 123456 é de um ano anterior
  Quando informa "123456" em "Pedido" e aciona "Buscar"
  Então o período fica desabilitado
  E o pedido 123456 aparece na lista

Cenário: pedidos excluídos
  Dado que existe um pedido com prefixo CT ou do cliente 101
  Quando pesquisa pelo número dele
  Então o pedido não aparece
  E vê "Nenhum pedido encontrado"

Cenário: muitos resultados
  Dado que o período escolhido tem mais de 1.000 pedidos
  Quando aciona "Buscar"
  Então vê os 1.000 mais recentes, 10 por página
  E vê "Mostrando os 1.000 pedidos mais recentes."
```

### HU-AUT-02 — Ver os itens elegíveis e as autorizações atuais

- **Como** gestor comercial, **quero** ver os itens elegíveis do pedido e as comissões já registradas, **para** decidir o percentual de cada item.
- **Origem:** ERS (UC003, RF014–RF019). **RF:** RF-005, RF-011. **RN:** RN-003, RN-007.

```gherkin
Cenário: detalhe do pedido
  Dado que o pedido 123456 tem itens de controles elegíveis e não elegíveis
  Quando aciona "Detalhar"
  Então vê cliente, representante, total e emissão do pedido
  E vê só os itens elegíveis com linha, descrição, código, especificador, quantidade e total

Cenário: item já autorizado
  Dado que a linha 2 tem comissão registrada de 1,50%
  Quando abre o pedido
  Então a linha 2 mostra o selo "Autorizado"
  E a seção "Autorizações atuais" mostra 1,50%

Cenário: pedido sem itens elegíveis
  Dado que o pedido não tem itens elegíveis
  Quando abre o detalhe
  Então vê "Sem itens elegíveis"

Cenário: item com mais de uma linha na FAITEMPE
  Dado que a linha 2 do pedido 123456 tem duas linhas no Cigam (Sequencia_dia 0 e 1)
  Quando abre o pedido
  Então a linha 2 aparece uma única vez
  E pode ser confirmada sem o erro "Um ou mais itens não existem ou não estão elegíveis no CIGAM."
```

### HU-AUT-03 — Informar percentuais por item

- **Como** gestor comercial, **quero** informar percentuais diferentes por item, **para** registrar exatamente o que foi negociado.
- **Origem:** ERS (UC004, RF020, RF023, RF026). **RF:** RF-006. **RN:** RN-008, RN-009.

```gherkin
Cenário: percentuais diferentes
  Dado que o usuário selecionou as linhas 1 e 2
  Quando informa 2 na linha 1 e 0,5 na linha 2 e aciona "Autorizar comissões"
  Então o modal de confirmação lista as duas linhas com 2,00% e 0,50%

Cenário: percentual inválido
  Dado que o usuário selecionou a linha 1
  Quando informa "2,555" e aciona "Autorizar comissões"
  Então vê "Percentual inválido: use um número entre 0 e 100, com até duas casas decimais."
  E o modal não abre

Cenário: nenhum item selecionado
  Dado que nenhum item está selecionado
  Quando aciona "Autorizar comissões"
  Então vê "Selecione ao menos um item e informe o percentual para autorizar."
```

### HU-AUT-04 — Aplicar um percentual a vários itens

- **Como** gestor comercial, **quero** aplicar um único percentual a todos ou aos itens selecionados, **para** reduzir a digitação.
- **Origem:** ERS (UC005, RF024, RF025). **RF:** RF-007. **RN:** RN-011.

```gherkin
Cenário: aplicar a todos sem seleção
  Dado que nenhum item está selecionado
  Quando informa 0,5 em "Comissão acordada (%)" e aciona "Aplicar a todos"
  Então todos os itens ficam selecionados com 0,5

Cenário: aplicar aos selecionados
  Dado que as linhas 1 e 3 estão selecionadas
  Quando informa 1 e aciona "Aplicar aos selecionados"
  Então só as linhas 1 e 3 recebem 1
```

### HU-AUT-05 — Substituir uma comissão já registrada

- **Como** gestor comercial, **quero** ser avisado antes de sobrescrever uma comissão registrada, **para** não alterar uma negociação por engano.
- **Origem:** ERS (§13, "Autorizações repetidas — Resolvida"). **RF:** RF-010. **RN:** RN-012.

```gherkin
Cenário: aviso de substituição antes da senha
  Dado que a linha 2 do pedido 123456 já tem 1,00% registrado
  Quando informa 1,50% para a linha 2 e aciona "Autorizar comissões"
  Então o modal "Confirmar substituição" mostra o aviso, "Atual: 1,00%" e "Novo: 1,50%", sem pedir senha
  E nada é gravado até a confirmação

Cenário: substituição confirmada com uma única senha
  Dado que o modal "Confirmar substituição" mostra o aviso
  Quando aciona "Continuar", digita a senha uma vez e aciona "Substituir autorização"
  Então a linha 2 passa a 1,50%
  E vê "0 autorização(ões) criada(s) e 1 substituída(s) no REPTEC."
  E, com a chave ERP_FOLLOWUP_ENABLED desligada, o valor anterior não é mantido

Cenário: substituição com o acompanhamento ligado
  Dado que a chave ERP_FOLLOWUP_ENABLED está ligada
  Quando a substituição de 1,00% para 1,50% é confirmada
  Então o histórico guarda a nova confirmação com o percentual anterior 1,00%
  E o acompanhamento no Cigam traz "SACP - Comissão alterada de 1,00% para 1,50%"
```

### HU-AUT-06 — Confirmar a autorização com a senha do Cigam

- **Como** gestor comercial, **quero** confirmar cada autorização com minha senha do Cigam, **para** que fique comprovado quem autorizou.
- **Origem:** ERS (RF004, RF005, RF027–RF030; reautenticação era pendência). **RF:** RF-008, RF-009. **RN:** RN-010, RN-011, RN-015, RN-019, RN-023.

```gherkin
Cenário: confirmação com sucesso
  Dado que o modal "Confirmar autorização" lista 4 itens
  Quando digita a senha correta e aciona "Confirmar"
  Então são gravados 4 registros, um por item, numa única transação
  E vê "4 autorização(ões) criada(s) e 0 substituída(s) no REPTEC."

Cenário: senha errada
  Dado que o modal está aberto
  Quando digita a senha errada
  Então vê "Senha Cigam inválida. A comissão não foi liberada."
  E nada é gravado

Cenário: perfil rebaixado depois do login
  Dado que o administrador mudou o perfil do usuário para Consulta após o login
  Quando o usuário confirma com a senha correta
  Então nada é gravado

Cenário: item deixou de ser elegível
  Dado que um dos itens deixou de ser elegível no Cigam
  Quando o usuário confirma
  Então vê "Um ou mais itens não existem ou não estão elegíveis no CIGAM."
  E nenhum item é gravado
```

### HU-AUT-07 — Ver a comissão registrada no acompanhamento do pedido no Cigam

- **Como** gestor comercial, **quero** que cada comissão confirmada apareça no acompanhamento do item no Cigam, **para** que a equipe de apuração a encontre no ERP sem consultar outro sistema.
- **Origem:** ERS (RF033 e campo "Acompanhamento", §10). **RF:** RF-009, RF-018. **RN:** RN-012, RN-016.

```gherkin
Cenário: acompanhamento gravado
  Dado que a chave ERP_FOLLOWUP_ENABLED está ligada
  Quando o usuário confirma 2,50% para a linha 2 do pedido 123456
  Então a autorização, o evento do histórico e a pendência de envio são gravados na mesma transação
  E o acompanhamento do item aparece no Cigam com o assunto "SACP - Comissão 2,50% autorizada" e o link da comissão

Cenário: Cigam indisponível no envio
  Dado que a chave está ligada e o Cigam está fora do ar
  Quando o usuário confirma a comissão
  Então a comissão é gravada no REPTEC normalmente
  E o envio ao Cigam é repetido mais tarde, até 20 tentativas

Cenário: chave desligada
  Dado que a chave ERP_FOLLOWUP_ENABLED está desligada
  Quando o usuário confirma a comissão
  Então nada é gravado no histórico nem enviado ao Cigam
```

## 6. Perfil Administrador

### HU-ADM-01 — Ver quem acessa o SACP

- **Como** administrador do SACP, **quero** listar, buscar e ordenar os usuários, **para** acompanhar quem tem acesso e com qual perfil.
- **Origem:** Inferida. **RF:** RF-014. **RN:** RN-018.

```gherkin
Cenário: lista e busca
  Dado que o usuário é Administrador
  Quando abre a aba "Usuários" e digita parte de um nome sem acento
  Então vê os usuários cujo nome ou login contém o texto, ignorando acentos e maiúsculas

Cenário: próprio usuário não é editável
  Dado que o Administrador está na lista
  Então o próprio cartão mostra "Você não pode alterar seu próprio usuário."

Cenário: Autorizador tenta acessar a gestão
  Dado que o usuário é Autorizador
  Então a aba "Usuários" não aparece
  E a API responde 403 "Apenas administradores do SACP podem gerenciar usuários."
```

### HU-ADM-02 — Cadastrar um usuário do Cigam no SACP

- **Como** administrador, **quero** escolher um usuário do Cigam e definir o perfil, **para** liberar o acesso sem digitar o login à mão.
- **Origem:** Inferida. **RF:** RF-015. **RN:** RN-018, RN-024.

```gherkin
Cenário: cadastro
  Dado que o Administrador abriu "Novo usuário"
  Quando digita "USUARIO" em "Usuário do Cigam", escolhe USUARIO.EXEMPLO, o perfil Autorizador e aciona "Cadastrar usuário"
  Então vê "Usuário ... (USUARIO.EXEMPLO) cadastrado com sucesso."

Cenário: usuário já cadastrado
  Dado que USUARIO.EXEMPLO já está no SACP
  Quando aparece na busca
  Então a opção fica desabilitada com "Já cadastrado no SACP"

Cenário: homônimo
  Dado que já existe uma pessoa com o mesmo nome no cadastro central
  Quando aciona "Cadastrar usuário"
  Então vê "É a mesma pessoa?" com os candidatos
  E pode escolher "Sim, é esta pessoa" ou "É outra pessoa com o mesmo nome"

Cenário: Cigam indisponível
  Dado que o Cigam está fora do ar
  Quando aciona "Cadastrar usuário"
  Então vê "Cigam indisponível. Tente novamente em instantes."
  E nada é gravado
```

### HU-ADM-03 — Alterar perfil ou situação de um usuário

- **Como** administrador, **quero** trocar o perfil, desativar ou reativar um usuário com um motivo, **para** manter os acessos corretos e auditáveis.
- **Origem:** Inferida. **RF:** RF-016. **RN:** RN-018, RN-022.

```gherkin
Cenário: desativar com confirmação
  Dado que o Administrador editou um Autorizador e desmarcou "Usuário ativo"
  Quando aciona "Salvar alterações"
  Então vê "Confirmar alteração" com "desativar o usuário: ele perderá o acesso ao SACP"
  E ao acionar "Confirmar alteração" vê "Acesso de ... atualizado com sucesso."

Cenário: tentativa de alterar o próprio acesso pela API
  Dado que o Administrador envia PATCH /api/admin/users com o próprio login
  Então recebe 403 "Você não pode alterar o seu próprio acesso."

Cenário: sem mudança
  Dado que nada foi alterado no formulário
  Então "Salvar alterações" fica desabilitado
```

## 7. Leitor do acompanhamento no Cigam (sem login)

Quem abre o link a partir do acompanhamento no Cigam não precisa de perfil no SACP. A decisão do negócio (2026-12-14) é que essa pessoa já passou pelo controle de acesso do Cigam.

### HU-PUB-01 — Abrir os detalhes da comissão pelo link do acompanhamento

- **Como** usuário do Cigam que lê o acompanhamento do pedido, **quero** abrir o link e ver os detalhes da comissão autorizada, **para** conferir o item sem entrar no SACP.
- **Origem:** Inferida (decisão do negócio de 2026-12-14; não consta da ERS). **RF:** RF-019. **RN:** RN-012, RN-023.

```gherkin
Cenário: link válido
  Dado que a chave ERP_FOLLOWUP_ENABLED está ligada
  E a linha 2 do pedido 123456 foi confirmada com 2,50%
  Quando o leitor abre o link do acompanhamento
  Então vê só essa linha: "Pedido #123456", cliente "Cliente Exemplo Ltda", representante, item, quantidade, total do item, 2,50% e "Lançada por ... em ..."

Cenário: comissão substituída depois
  Dado que a comissão da linha 2 foi alterada depois do link
  Quando o leitor abre o link antigo
  Então vê o aviso "Comissão substituída" com a data da alteração
  E o card continua com a comissão daquela vez

Cenário: link inválido ou revogado
  Dado que o link foi revogado, está incompleto ou não existe
  Quando o leitor o abre
  Então vê "Link inválido ou indisponível"

Cenário: muitas consultas
  Dado que o mesmo endereço IP passou do limite de consultas em 15 minutos
  Quando abre o link
  Então vê "Muitas consultas em pouco tempo. Aguarde alguns minutos e tente novamente."
```

## 8. Casos de uso

| ID | Caso de uso | Ator principal | Pré-condição | Resultado | RF |
|---|---|---|---|---|---|
| UC-01 | Autenticar | Todos os perfis | Usuário no Cigam e no cadastro do SACP | Sessão criada e seção inicial do perfil exibida | RF-001, RF-002 |
| UC-02 | Encerrar sessão | Todos os perfis | Sessão ativa | Sessão revogada e login exibido | RF-003 |
| UC-03 | Pesquisar pedidos | Autorizador, Administrador | UC-01 | Lista de pedidos com itens elegíveis | RF-004 |
| UC-04 | Detalhar pedido | Autorizador, Administrador | UC-03 | Itens elegíveis e autorizações vigentes | RF-005, RF-011 |
| UC-05 | Autorizar comissões (individual ou coletiva) | Autorizador, Administrador | UC-04 | Um registro por item no REPTEC | RF-006, RF-007, RF-008, RF-009, RF-010 |
| UC-06 | Consultar relatório de comissões | Todos os perfis | UC-01 | Itens com comissão no período | RF-012 |
| UC-07 | Exportar relatório | Todos os perfis | UC-06 sem limite excedido | Arquivo XLSX | RF-013 |
| UC-08 | Gerenciar usuários | Administrador | UC-01; administrador ativo de nível máximo | Usuário cadastrado ou alterado, com histórico | RF-014, RF-015, RF-016 |
| UC-09 | Verificar saúde da API | TI (sem sessão) | — | Estado do REPTEC e do CIGAM | RF-017 |
| UC-10 | Ver a comissão pelo link público | Leitor do acompanhamento no Cigam (sem login) | `ERP_FOLLOWUP_ENABLED=true`; item confirmado (UC-05) | Linha autorizada daquele link | RF-019 |

### UC-05 — Autorizar comissões (resumo)

- **Ator:** Autorizador ou Administrador.
- **Gatilho:** necessidade de registrar comissão negociada para itens de um pedido.
- **Fluxo principal:**
  1. O ator abre o pedido (UC-04).
  2. Seleciona itens e informa percentuais, individualmente (RF-006) ou pelo percentual geral (RF-007).
  3. Aciona "Autorizar comissões"; a tela valida os percentuais.
  4. O modal lista itens e percentuais; o ator digita a senha Cigam e confirma (RF-008).
  5. O sistema reautentica, confere identidade e acesso, revalida os itens no Cigam e grava em transação (RF-009).
  6. A tela informa criados e substituídos e recarrega os itens.
- **Fluxos alternativos:** 4a. Cancelar: nada é gravado. 5a. Item já autorizado: aviso de substituição e nova confirmação com senha (RF-010).
- **Exceções:** percentual inválido; senha inválida; identidade divergente; perfil rebaixado ou acesso revogado; item inelegível; limite de tentativas; Cigam ou banco indisponível (mensagens em [requisitos-funcionais.md](requisitos-funcionais.md)).
- **Pós-condição:** autorizações vigentes disponíveis no detalhe do pedido e no relatório (se > 0%). Com `ERP_FOLLOWUP_ENABLED=true`, também o evento no histórico e o acompanhamento do item no Cigam, gravado depois pelo worker (RF-018).
- **Fluxo detalhado:** [../03-processos-design/processos.md](../03-processos-design/processos.md).

### UC-08 — Gerenciar usuários (resumo)

- **Ator:** Administrador.
- **Fluxo principal:** abrir "Usuários" → listar/buscar (RF-014) → "Novo usuário" com busca no Cigam, nome, perfil e observação (RF-015) ou "Editar" para perfil, situação e motivo (RF-016) → mensagem de sucesso e lista atualizada.
- **Alternativos:** homônimo (confirmar pessoa); desativação ou redução de perfil (confirmação adicional).
- **Exceções:** regras da procedure (RN-018), Cigam indisponível, cadastro indisponível.

## 9. Correspondência com os casos de uso da ERS

| UC da ERS | Descrição na ERS | UC atual | Situação |
|---|---|---|---|
| UC001 | Autenticar | UC-01 | Implementado |
| UC002 | Consultar pedido | UC-03 | Implementado e ampliado (período e filtros) |
| UC003 | Visualizar itens | UC-04 | Implementado (itens elegíveis por controle) |
| UC004 | Autorizar individualmente | UC-05 | Implementado |
| UC005 | Autorizar coletivamente | UC-05 | Implementado |
| UC006 | Consultar autorizações (relatório) | UC-06, UC-07 | Implementado (etapa 2 antecipada) |
| UC007 | Consultar faturamento e liquidação | — | Planejado (etapa 3) |
| — | Gerenciar usuários | UC-08 | Implementado, sem correspondência na ERS |
| — | Verificar saúde da API | UC-09 | Implementado, sem correspondência na ERS |
| — | Ver a comissão pelo link público | UC-10 | Implementado, desligado por padrão; sem correspondência na ERS (o acompanhamento no ERP é o RF033 da ERS) |
