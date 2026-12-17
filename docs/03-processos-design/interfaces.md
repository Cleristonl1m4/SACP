# Interfaces (telas)

| Informação | Valor |
|---|---|
| Documento | Interfaces (telas) |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.1 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-15 |
| Responsável | Pendente de validação |
| Classificação | Interno |

## Sumário

- [1. Objetivo e convenções](#1-objetivo-e-convenções)
- [2. Mapa de navegação](#2-mapa-de-navegação)
- [3. Padrões comuns](#3-padrões-comuns)
- [4. Shell e navegação](#4-shell-e-navegação)
- [5. Login](#5-login)
- [6. Pesquisa de Pedidos](#6-pesquisa-de-pedidos)
- [7. Detalhe do pedido e confirmação](#7-detalhe-do-pedido-e-confirmação)
- [8. Relatório de comissões](#8-relatório-de-comissões)
- [9. Usuários e modais de cadastro e edição](#9-usuários-e-modais-de-cadastro-e-edição)
- [10. Página pública da comissão (link do acompanhamento)](#10-página-pública-da-comissão-link-do-acompanhamento)
- [11. Protótipo original da ERS](#11-protótipo-original-da-ers)
- [12. Pendências e observações](#12-pendências-e-observações)

## 1. Objetivo e convenções

Descreve cada tela do frontend do SACP como implementada em `src/`: objetivo, perfis, campos, ações, validações, mensagens, estados de carregamento e vazio, responsividade e acessibilidade. Regras e mensagens da API estão em [../02-requisitos/requisitos-funcionais.md](../02-requisitos/requisitos-funcionais.md); fluxos em [processos.md](processos.md).

- **Mobile First:** o layout parte do celular e se amplia por pontos de quebra do Tailwind CSS: `sm` 640 px, `md` 768 px, `lg` 1024 px, `xl` 1280 px, além de quebras pontuais `min-[360px]` e `min-[420px]`.
- **Validação em navegador (Confirmado):** larguras de 320, 360, 375 e 412 px e desktop de 1280 px, sem rolagem horizontal e com alvos de toque ≥ 44 px, durante o desenvolvimento. Não testado em iOS real (Pendente de validação).
- **Alvo de 44 px:** botões, campos e selects usam `min-h-11` (44 px). Exceção encontrada: botão "Fechar" do modal de confirmação de autorização (40 px).
- Textos entre aspas são os exibidos na tela; dados de exemplo são fictícios.

## 2. Mapa de navegação

```mermaid
flowchart TD
  L["Login"] -->|"Consulta"| R["Relatório de comissões"]
  L -->|"Autorizador ou Administrador"| P["Pesquisa de Pedidos"]
  P -->|"Detalhar"| D["Detalhe do pedido"]
  D -->|"Autorizar comissões"| M["Modal Confirmar autorização"]
  D -->|"Autorizar comissões, item já autorizado"| MS["Modal Confirmar substituição"]
  D -->|"Nova consulta"| P
  P <-->|"aba"| R
  P <-->|"aba, só Administrador"| U["Usuários"]
  R <-->|"aba, só Administrador"| U
  U -->|"Novo usuário"| UN["Modal Novo usuário"]
  UN -->|"homônimo"| UH["Modal É a mesma pessoa?"]
  U -->|"Editar"| UE["Modal Editar acesso"]
  UE -->|"desativar ou reduzir"| UC["Modal Confirmar alteração"]
  U -->|"Voltar aos pedidos"| P
```

| Tela | Consulta | Autorizador | Administrador | Componente |
|---|---|---|---|---|
| Login | Sim | Sim | Sim | `src/screens/LoginScreen.tsx` |
| Pesquisa de Pedidos | Não | Sim (inicial) | Sim (inicial) | `src/screens/OrderSearchScreen.tsx` |
| Detalhe do pedido | Não | Sim | Sim | `src/screens/OrderDetailScreen.tsx` |
| Relatório de comissões | Sim (única) | Sim | Sim | `src/screens/ReportScreen.tsx` |
| Usuários | Não | Não | Sim | `src/screens/UsersScreen.tsx` |
| Página pública da comissão | Sem login (link do acompanhamento) | — | — | `src/screens/PublicCommissionScreen.tsx` |

## 3. Padrões comuns

| Elemento | Comportamento | Evidência |
|---|---|---|
| Carregamento | Ícone girando e texto ("Carregando pedidos…", "Gerando relatório…") com `role="status"` | `src/components/ui/LoadingState.tsx` |
| Vazio | Cartão tracejado com ícone, título, descrição e ação opcional | `src/components/ui/EmptyState.tsx` |
| Alertas | Erro e aviso com `role="alert"`; sucesso e informação com `role="status"`; ação opcional (ex.: "Tentar novamente") | `src/components/ui/Alert.tsx` |
| Campos | Rótulo ligado ao campo, dica e erro por `aria-describedby`, `aria-invalid` em erro, altura mínima de 44 px | `src/components/ui/Field.tsx` |
| Botões | Altura mínima de 44 px; em "carregando" ficam desabilitados, com `aria-busy` e texto de progresso | `src/components/ui/Button.tsx` |
| Paginação | 10 itens por página no navegador; no celular "Página X de Y" com setas; a partir de 640 px números de página com `aria-current` e reticências; ao trocar de página o foco vai ao título da lista | `src/components/ui/Pagination.tsx`; `src/lib/pagination.ts` |
| Modais | "Sheet" preso à base no celular e diálogo centralizado a partir de 640 px; `role="dialog"`, `aria-modal`, foco inicial, Tab preso, Esc fecha (exceto durante envio) e foco volta ao gatilho | `src/components/Modal.tsx`; `src/components/ConfirmAuthorizationModal.tsx` |
| Respostas obsoletas | Cada tela descarta respostas de buscas anteriores (contador de requisição) | `src/screens/*.tsx` |
| Formatos | Moeda BRL; datas `dd/mm/aaaa`; percentual com 2 casas; quantidade com até 2 casas e "un." | `src/lib/format.ts` |

## 4. Shell e navegação

- **Objetivo:** estrutura comum às telas autenticadas: cabeçalho, navegação por seções e área de conteúdo.
- **Perfis:** todos (abas conforme o perfil).
- **Elementos:**
  - cabeçalho fixo no topo: marca "REPTEC" e subtítulo "Autorização de comissões"; iniciais do usuário; nome e perfil a partir de 1024 px (abaixo disso, apenas para leitor de tela); botão "Sair" (só ícone abaixo de 640 px, com `aria-label="Sair"`);
  - navegação "Seções" com as abas permitidas: "Pedidos", "Relatório", "Usuários".
- **Regras de exibição:** Consulta tem uma única seção (Relatório) e **não vê abas**; Autorizador tem uma única seção (Pedidos, só com o campo Pedido) e **não vê abas**; Administrador vê as três. Se o perfil perder a permissão de uma aba, a tela cai na seção permitida.
- **Responsividade:**
  - abaixo de 768 px: barra de navegação **inferior** fixa (altura mínima de 64 px por botão, ícone e rótulo, respeitando a área segura do aparelho); o conteúdo reserva espaço inferior para não ficar escondido;
  - a partir de 768 px: **abas no cabeçalho**, com indicador sob a aba ativa;
  - no detalhe do pedido a barra inferior some (a ação "Autorizar comissões" ocupa o rodapé e há o botão de voltar).
- **Acessibilidade:** link "Pular para o conteúdo" (visível ao receber foco); `aria-current="page"` na aba ativa; ao trocar de seção o foco vai para o conteúdo (`#conteudo`); ícones com `aria-hidden`.
- **Estado preservado:** a Pesquisa de Pedidos permanece montada (apenas oculta) para manter filtros, página e resultado ao voltar do detalhe ou de outra aba; ao trocar de usuário na mesma aba, tudo é reiniciado.
- **Carregamento inicial:** "Carregando…" centralizado enquanto a sessão é verificada (`GET /api/auth/me`).
- **Evidência:** `src/App.tsx`; `src/lib/roles.ts`.

## 5. Login

- **Objetivo:** autenticar com as credenciais do Cigam (RF-001).
- **Perfis:** todos (sem sessão).
- **Campos:**

| Campo | Tipo | Obrigatório | Observações |
|---|---|---|---|
| Usuário | texto (`autocomplete="username"`, foco inicial) | Sim | Placeholder "Seu usuário Cigam"; dica "Use o nome de usuário do Cigam, não o e-mail."; recusa "@" na digitação e na colagem |
| Senha | senha (`autocomplete="current-password"`) | Sim | Botão de mostrar/ocultar (`aria-pressed`, "Mostrar senha"/"Ocultar senha", 44 px) |

- **Ações:** "Entrar" (em envio: "Entrando…", campos desabilitados).
- **Validações:** "@" bloqueado com "Use seu nome de usuário Cigam. O login não aceita e-mail."; obrigatoriedade nativa do navegador (`required`).
- **Mensagens de erro:** alerta com a mensagem da API ("Credenciais inválidas.", "Seu usuário não tem acesso ao SACP. Procure o administrador do sistema.", "Muitas tentativas. Tente novamente em alguns minutos.", indisponibilidade do Cigam ou do cadastro); campos marcados com `aria-invalid` e ligados ao alerta.
- **Avisos de sessão:** quando a sessão expira ou o acesso muda, aviso amarelo no topo do formulário ("Sua sessão expirou. Entre novamente.", "Seu acesso ao SACP foi alterado. Entre novamente." ou a mensagem de acesso revogado), em região `aria-live`.
- **Textos fixos:** título "Área interna"; "Entre com suas credenciais do Cigam para acessar o SACP."; rodapé "Acesso restrito a usuários autorizados. Cada autorização registra o responsável.".
- **Responsividade:** no celular, faixa superior compacta com a marca e o formulário ocupando a largura; a partir de 768 px, duas colunas (painel institucional com imagem do prédio e valores "Segurança", "Controle", "Gestão" à esquerda; formulário à direita).
- **Acessibilidade:** `main` rotulado pelo título; imagem de fundo com `role="img"` e descrição; formulário com `aria-busy` durante o envio.
- **Navegação:** sucesso leva à seção inicial do perfil (seção 4).
- **Evidência:** `src/screens/LoginScreen.tsx`; `src/context/AuthContext.tsx`; `src/lib/username.ts`.

## 6. Pesquisa de Pedidos

- **Objetivo:** localizar pedidos com itens elegíveis (RF-004).
- **Perfis:** Autorizador, Administrador.
- **Cabeçalho:** "Pesquisa de Pedidos" e "Consulte pedidos por número, representante ou cliente. Período: dd/mm/aaaa a dd/mm/aaaa." (o período não aparece em busca por número).
- **Filtros:**

| Campo | Tipo | Obrigatório | Observações |
|---|---|---|---|
| Período — De / Até | data | Não (juntos) | Ao abrir, preenchidos com a semana aplicada pelo servidor; desabilitados quando há número, com a nota "Com número, a busca vale para qualquer data." |
| Pedido | texto (teclado numérico) | Não | Placeholder "Número do pedido"; busca por trecho |
| Representante | texto | Não | Placeholder "Código ou nome" |
| Cliente | texto | Não | Placeholder "Código ou nome" |

- **Ações:** "Buscar" ("Buscando…"); "Limpar" (volta à semana corrente); cartão de pedido inteiro clicável ("Detalhar").
- **Validações (antes de consultar, sem número):** "Informe a data inicial e a data final."; "A data inicial deve ser igual ou anterior à data final."; "O período pode ter no máximo 366 dias.". Demais validações vêm da API (ver RF-004).
- **Resultado:** título "N pedido(s) nesta semana", "N pedido(s) no período" ou "N pedido(s) encontrado(s)"; "Mostrando X – Y de Z" quando há mais de uma página; aviso de limite "Mostrando os N pedidos mais recentes." com orientação ("Digite mais do número para refinar." ou "Reduza o período ou use os filtros para refinar.").
- **Cartão do pedido:** "Pedido #123456", total, cliente (até 2 linhas), "Representante: …", "Emissão: dd/mm/aaaa" e "Detalhar". Rótulo acessível: "Detalhar pedido 123456, Cliente Exemplo Ltda, R$ …".
- **Carregamento:** "Carregando pedidos…".
- **Vazio:** "Nenhum pedido encontrado" / "Verifique os filtros ou tente novamente depois." com "Limpar filtros".
- **Erro:** alerta com a mensagem da API e "Tentar novamente" (repete a última busca).
- **Responsividade:** filtros em 1 coluna no celular, 2 a partir de 640 px, 4 a partir de 1024 px (período mais largo) e botões ao lado a partir de 1280 px; cartões em 1 coluna e 2 a partir de 768 px; ícone do cartão some abaixo de 360 px; textos longos quebram em várias linhas.
- **Acessibilidade:** formulário rotulado "Filtrar pedidos" com `aria-busy`; período como `fieldset`/`legend`; resultados em região `aria-live`; título da lista recebe foco ao trocar de página.
- **Navegação:** "Detalhar" abre o detalhe (seção 7); ao voltar, filtros e página são mantidos.
- **Evidência:** `src/screens/OrderSearchScreen.tsx`; `src/lib/report.ts` (`periodError`).

## 7. Detalhe do pedido e confirmação

### 7.1 Detalhe do pedido

- **Objetivo:** ver os itens elegíveis e informar a comissão (RF-005 a RF-007, RF-011).
- **Perfis:** Autorizador, Administrador.
- **Elementos:**
  - "Nova consulta" (voltar);
  - título "Pedido #123456" e "Detalhes do pedido e aplicação da comissão.";
  - cartão "Dados do pedido": Cliente, Representante, "Total do pedido", "Emissão";
  - cartão "Comissão acordada (%)": percentual geral e botão "Aplicar aos selecionados"/"Aplicar a todos";
  - "Itens do pedido (N)" com "Selecionar todos";
  - cartão de item: caixa de seleção ("Selecionar linha N"), número da linha, descrição, selo "Autorizado" (expansível), "Código", "Especificador", "Quantidade: N un.", "Total do item" e campo "Comissão acordada (%)";
  - seção "Autorizações atuais" (linha, descrição e percentual vigente);
  - rodapé fixo com mensagens e "Autorizar comissões".
- **Campos:**

| Campo | Tipo | Obrigatório | Observações |
|---|---|---|---|
| Comissão acordada para os itens (%) | texto decimal | Não | Placeholder "Ex.: 0,5"; dica "Aplica o percentual aos itens selecionados; sem seleção, aplica a todos e os seleciona." |
| Seleção do item | caixa de seleção | Sim (ao menos um para autorizar) | Área de toque de 44 × 44 px |
| Comissão acordada (%) por item | texto decimal | Sim para item selecionado | Placeholder "0,00"; aceita só dígitos, vírgula e ponto |

- **Validações e mensagens:** ver RF-006 e RF-007 ("Selecione ao menos um item e informe o percentual para autorizar."; "Percentual inválido: …"; "Corrija os percentuais antes de autorizar:" com "Linha N: motivo"; "Percentual geral inválido: …"). O foco vai ao primeiro percentual inválido.
- **Sucesso:** "{n} autorização(ões) criada(s) e {m} substituída(s) no REPTEC." no rodapé; seleção e campos limpos; lista recarregada. Se a recarga falhar: "Autorização gravada, mas não foi possível atualizar a lista. Tente recarregar." com "Recarregar".
- **Carregamento:** "Carregando pedido…".
- **Vazio:** "Sem itens elegíveis" / "Este pedido não possui itens elegíveis para autorização."; botão "Autorizar comissões" desabilitado.
- **Erro de carga:** alerta com "Tentar novamente" e "Nova consulta".
- **Responsividade:** cartões de dados e de comissão em 1 coluna no celular e 2 a partir de 768 px; o cartão do item é empilhado no celular e em linha a partir de 768 px (seleção | item | total | comissão); total e emissão quebram de linha em telas estreitas; o conteúdo reserva a altura real do rodapé fixo; a lista de erros do rodapé rola se passar de 30% da altura.
- **Acessibilidade:** selo "Autorizado" é botão com `aria-expanded`/`aria-controls`; número da linha com texto oculto "Linha"; dados do pedido e do item em listas de definição (`dl`).
- **Observação:** a tela contém um alerta "Acesso somente para consulta" para usuários sem permissão de autorizar, mas o perfil Consulta não chega a esta tela (a pesquisa e os itens são recusados pela API e a aba não aparece) — Inferido como caminho sem uso.
- **Evidência:** `src/screens/OrderDetailScreen.tsx`; `src/components/ItemCard.tsx`; `src/components/AuthorizationSummary.tsx`.

### 7.2 Modal de confirmação e de substituição

- **Objetivo:** revisar itens e percentuais e confirmar com a senha Cigam (RF-008, RF-010).
- **Variações:**

| Elemento | Confirmar autorização | Confirmar substituição (algum item já autorizado) |
|---|---|---|
| Título | "Confirmar autorização" | "Confirmar substituição" |
| Descrição | "Pedido #123456 — N item(ns) a autorizar:" | "Pedido #123456 — N item(ns) a autorizar, M já com comissão autorizada:" |
| Etapa 1 (aviso) | Não há | Alerta "Este pedido já possui comissão autorizada" / "Ao continuar, o percentual atual dos itens indicados será substituído pelo novo percentual."; botões "Cancelar" e "Continuar"; sem campo de senha |
| Itens | "Linha N", descrição, percentual | "Linha N", descrição; "Atual: x%" e "Novo: y%" nos itens já autorizados, só o percentual nos novos |
| Aviso junto da senha | "A comissão acordada será gravada no REPTEC, vinculada ao item e ao responsável." | "A confirmação gravará o novo percentual no REPTEC, substituindo a autorização atual dos itens indicados." |
| Botão principal | "Confirmar" | "Substituir autorização" |

- **Campo:** "Confirme sua senha do Cigam para liberar a comissão" (senha, obrigatória); limpo a cada envio. Na substituição, aparece só depois de "Continuar" e é pedido uma única vez.
- **Ações:** botão principal (desabilitado sem senha; em envio "Validando…"); "Cancelar"; "Fechar" (×); Esc. Durante o envio, fechar e Esc ficam bloqueados.
- **Conflito no servidor:** se outro usuário autorizou o item depois que a tela foi carregada, a API responde `409`; o modal volta ao aviso com a mensagem "Outro usuário autorizou um ou mais itens enquanto você editava. Confira os percentuais e confirme novamente.".
- **Mensagens de erro:** alerta no modal com a mensagem da API (ex.: "Senha Cigam inválida. A comissão não foi liberada.", "Um ou mais itens não existem ou não estão elegíveis no CIGAM."); o foco volta à senha.
- **Responsividade:** "sheet" inferior com altura máxima de 90% da tela no celular, lista de itens rolável; diálogo centralizado a partir de 640 px.
- **Acessibilidade:** `role="dialog"`, `aria-modal`, `aria-labelledby` (título), `aria-describedby` (descrição), `aria-busy`; foco inicial na senha (ou em "Continuar", na etapa de aviso); Tab preso; foco devolvido ao botão de origem ao fechar. O botão "Fechar" tem 40 px (abaixo do alvo de 44 px).
- **Evidência:** `src/components/ConfirmAuthorizationModal.tsx`.

## 8. Relatório de comissões

- **Objetivo:** consultar e exportar itens com comissão lançada (RF-012, RF-013).
- **Perfis:** Consulta (única tela), Autorizador, Administrador.
- **Cabeçalho:** "Relatório de comissões" e "Itens com comissão lançada (acima de 0%), pela data do último lançamento (hora de Brasília).".
- **Filtros:**

| Campo | Tipo | Obrigatório | Observações |
|---|---|---|---|
| Data inicial | data | Sim | Padrão: dia 1º do mês corrente (Brasília) |
| Data final | data | Sim | Padrão: hoje (Brasília) |
| Representante | texto | Não | "Código ou nome" |
| Cliente | texto | Não | "Código ou nome" |

- **Ações:** "Gerar relatório" ("Gerando…"); "Exportar XLSX" ("Exportando…"), desabilitado durante a geração, sem linhas ou com limite excedido; exporta os filtros do último relatório gerado.
- **Validações:** "Informe a data inicial e a data final."; "A data inicial deve ser igual ou anterior à data final."; "O período pode ter no máximo 366 dias."; demais pela API.
- **Resultado:** "N item(ns) em M pedido(s)" e o período; cartões com "Pedido #…", "Linha N · Emissão dd/mm/aaaa", selo do percentual, cliente, "Representante: …", descrição, "Código", "Especificador", "Quantidade", "Total do item" e "Lançada por … em dd/mm/aaaa hh:mm" (hora de Brasília).
- **Limite:** alerta "O período tem mais itens que o limite do relatório; só os primeiros N aparecem e a exportação fica bloqueada. Reduza o período ou use os filtros.".
- **Carregamento:** "Gerando relatório…".
- **Vazio:** "Nenhuma comissão lançada" / "Não há itens com comissão no período e filtros informados.".
- **Erros:** alerta com "Tentar novamente"; erro de exportação em alerta próprio acima dos resultados.
- **Responsividade:** filtros em 1 coluna abaixo de 360 px, 2 colunas de 360 px (datas lado a lado; textos em linha inteira) e 4 colunas a partir de 640 px; botões empilhados abaixo de 360 px; cartões em 1 coluna e 2 a partir de 768 px.
- **Acessibilidade:** formulário rotulado "Filtrar relatório de comissões" com `aria-busy`; resultados em `aria-live`; foco no título ao trocar de página.
- **Evidência:** `src/screens/ReportScreen.tsx`; `src/lib/report.ts`.

## 9. Usuários e modais de cadastro e edição

### 9.1 Lista de usuários

- **Objetivo:** gerir o acesso ao SACP (RF-014).
- **Perfis:** Administrador.
- **Elementos:** "Voltar aos pedidos"; título "Usuários do SACP" e "Gerencie quem pode acessar o SACP e seus perfis de permissão."; botão "Novo usuário" (desabilitado durante a carga ou sem perfil concedível); mensagem de sucesso em `aria-live`; busca "Buscar por nome ou login" (placeholder "Nome, login ou parte do nome"); "Ordenar por" (select nativo: "Nome (A–Z)", "Nome (Z–A)", "Perfil (maior nível)", "Ativos primeiro"); contador "N usuário(s) cadastrado(s)/encontrado(s)".
- **Cartão:** iniciais, nome, login, selos "Você", "Ativo"/"Inativo", perfil e "Pessoa inativa". Cartões editáveis são botões ("Editar", rótulo acessível com nome, login, perfil e situação); não editáveis mostram o motivo ("Você não pode alterar seu próprio usuário." ou "Perfil acima do seu nível: somente quem tem nível igual ou maior pode alterá-lo."). Cartões editáveis de usuários inativos (usuário ou pessoa) aparecem esmaecidos.
- **Carregamento:** "Carregando usuários…". **Vazio:** "Nenhum usuário cadastrado" / "Cadastre o primeiro usuário para liberar o acesso ao SACP."; busca sem resultado: "Nenhum usuário encontrado" / "Confira o nome ou o login digitado." com "Limpar busca". **Erro:** alerta com "Tentar novamente".
- **Responsividade:** título e botão empilhados no celular ("Novo usuário" em largura total) e lado a lado a partir de 640 px; ordenação em largura total no celular; cartões em 1 coluna e 2 a partir de 768 px.
- **Evidência:** `src/screens/UsersScreen.tsx`; `src/lib/adminUsers.ts`.

### 9.2 Modal "Novo usuário"

- **Objetivo:** cadastrar um usuário do Cigam (RF-015).
- **Campos:**

| Campo | Tipo | Obrigatório | Observações |
|---|---|---|---|
| Usuário do Cigam | combobox de busca | Sim | Foco inicial; dica "Digite ao menos 2 letras do login ou do nome e escolha o usuário na lista."; até 60 caracteres; busca após 450 ms sem digitar |
| Nome completo | texto | Sim | Pré-preenchido; 3 a 200 caracteres; dica "O Cigam guarda só 30 caracteres; complete o nome se estiver cortado." quando o nome tem 30 caracteres ou mais |
| Perfil | select | Sim | Só perfis concedíveis; descrição do perfil abaixo |
| Observação | texto longo | Não ("(opcional)") | Até 500 caracteres |

- **Combobox:** opções com nome, "Login … · Código …"; desabilitadas com motivo ("Já cadastrado no SACP", "Login fora do padrão; não pode ser cadastrado"); estados "Buscando…", "Nenhum usuário encontrado.", "N usuário(s) encontrado(s)." (anunciados em `role="status"`) e erro em `role="alert"`; setas navegam só entre opções habilitadas, Enter escolhe (nunca envia o formulário), primeiro Esc fecha a lista e o segundo fecha o modal. Após escolher, aparece o cartão "Usuário do Cigam" com "Trocar" e o foco vai para "Nome completo".
- **Ações:** "Cadastrar usuário" (desabilitado sem usuário escolhido; "Cadastrando…"), "Cancelar".
- **Validações na tela:** "Escolha o usuário do Cigam na busca."; "Informe o nome completo (ao menos 3 letras)."; "O nome pode ter no máximo 200 caracteres."; "Escolha um perfil.". Erros da API de login (`LOGIN_EXISTS`, `ALREADY_REGISTERED`, `CIGAM_USER_NOT_FOUND`) aparecem junto ao usuário; de perfil (`INVALID_PROFILE`) junto ao perfil; demais no topo do modal.
- **Modal "É a mesma pessoa?" (homônimo):** texto explicativo com o nome e o login; cartões dos candidatos (nome, "Inativa", "Projetos: …", "Já tem o login … no SACP.") com "Sim, é esta pessoa" (desabilitado se a pessoa já tem login no SACP); "É outra pessoa com o mesmo nome"; "Voltar e corrigir os dados".
- **Evidência:** `src/components/UserFormModal.tsx`; `src/components/CigamUserPicker.tsx`; `src/components/ProfileSelect.tsx`; `src/components/NoteField.tsx`; `src/lib/cigamUsers.ts`.

### 9.3 Modal "Editar acesso"

- **Objetivo:** trocar perfil, ativar ou desativar (RF-016).
- **Campos:**

| Campo | Tipo | Obrigatório | Observações |
|---|---|---|---|
| Perfil | select | Não | Só concedíveis; o perfil atual, se indisponível, aparece como "(indisponível)" e desabilitado |
| Usuário ativo | caixa de seleção (área de 44 px) | Não | Texto "Desativado, ele não consegue entrar no SACP." e selo "Ativo"/"Inativo" |
| Observação atual | somente leitura | — | Exibida se existir |
| Motivo da alteração | texto longo | Não ("(opcional)") | Até 500 caracteres; dica "Fica registrado no histórico e substitui a observação atual." |

- **Ações:** "Salvar alterações" (desabilitado sem mudança; "Salvando…"), "Cancelar".
- **Modal "Confirmar alteração":** exibido ao desativar ou reduzir o perfil; alerta "Você vai alterar o acesso de … (…):" com "desativar o usuário: ele perderá o acesso ao SACP;" e/ou "reduzir/trocar o perfil de X para Y."; botões "Voltar" (foco inicial) e "Confirmar alteração" (estilo de perigo).
- **Erros:** mensagem da API no topo do modal (ex.: "Você não pode alterar um usuário de nível maior que o seu.").
- **Evidência:** `src/components/UserEditModal.tsx`; `src/lib/adminUsers.ts` (`classifyEdit`, `isProfileReduction`).

## 10. Página pública da comissão (link do acompanhamento)

- **Objetivo:** mostrar, sem login, a linha autorizada aberta pelo link gravado no acompanhamento do item no Cigam. Só existe com `ERP_FOLLOWUP_ENABLED=true` ([acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md)).
- **Endereço:** `/comissao/#<token>`, entrada separada do Vite (`comissao/index.html`), sem o restante do SACP.
- **Topo:** "REPTEC", separador e "Comissão autorizada" com ícone verde.
- **Card:**
  - cabeçalho azul-escuro com ícone de carrinho, "Pedido #…", "Emissão: dd/mm/aaaa" e selo verde com o percentual e "Comissão autorizada";
  - faixa clara com "Cliente" e "Representante" (nome e "Cód. …");
  - bloco do item: "Item N" à esquerda; descrição, "Código:" e "Especificador:" à direita;
  - quadros "Quantidade", "Total do item" e, só quando a confirmação substituiu outra, "Percentual anterior";
  - rodapé "Lançada por … em dd/mm/aaaa hh:mm" (hora de Brasília).
- **Comissão substituída:** alerta "Comissão substituída" acima do card, com a data da alteração; o card continua mostrando a comissão como foi confirmada naquela vez.
- **Carregamento:** "Carregando a comissão…". **Link inválido, inexistente ou revogado:** "Link inválido ou indisponível" / "Confira se o endereço foi aberto completo, a partir do acompanhamento do pedido no Cigam.". **Erro ou excesso de consultas:** alerta "Não foi possível carregar a comissão" e botão "Tentar novamente" em largura total no celular.
- **Responsividade:** no celular, o selo do percentual fica abaixo do pedido em largura total, e Cliente, Representante e os quadros de valores ficam empilhados; a partir de 640 px, Cliente e Representante e os quadros ficam lado a lado. Textos longos quebram linha. Validada em 320, 360, 375 e 412 px e no desktop, sem rolagem horizontal (dados fictícios).
- **Acessibilidade:** título oculto "Comissão do pedido …, item …" para leitores de tela; ícones decorativos com `aria-hidden`; alertas com `role` de alerta.
- **Diferenças intencionais em relação à referência visual:** não há "Carteira" (o SACP mostra o cliente) nem botão para abrir o pedido (não há página do pedido sem login).
- **Evidência:** `src/screens/PublicCommissionScreen.tsx`; `src/lib/publicCommission.ts`; `src/public/main.tsx`.

## 11. Protótipo original da ERS

As imagens abaixo são o **protótipo original da ERS v1.0** (estático, com dados fictícios e sem conexão com o ERP). **Não representam as telas atuais**; servem apenas como referência histórica.

![Protótipo mobile da ERS (original, não é a tela atual)](../assets/images/prototipo-mobile.svg)

![Fluxograma operacional da ERS (original)](../assets/images/fluxograma.svg)

![Paleta sugerida na ERS (não homologada)](../assets/images/paleta.svg)

Diferenças principais em relação ao protótipo:

| Tema | Protótipo da ERS | Implementação |
|---|---|---|
| Telas | Autenticação, consulta e detalhamento | Também Relatório e Usuários |
| Paleta | Azul, verde, vermelho, azul escuro e cinza claro (ERS §8.1) | Tema escuro azul-marinho com destaque laranja (`tailwind.config.js`) |
| Consulta | Só por número do pedido | Semana corrente, período, número, representante e cliente |
| Navegação | Não definida | Abas no desktop e barra inferior no celular |

## 12. Pendências e observações

| Tema | Descrição | Estado |
|---|---|---|
| Alvo de toque | Botão "Fechar" do modal de confirmação de autorização com 40 px (`h-10 w-10`) | Pendente de validação (ajuste de código fora do escopo deste documento) |
| iOS | Não testado em dispositivo iOS real | Pendente de validação |
| Hora exibida | "Atualizada em" no detalhe usa o fuso do navegador; o relatório usa Brasília | Pendente de validação |
| Preço unitário | Retornado pela API e não exibido no detalhe | Inferido como intencional |
| Busca de pessoas | `GET /api/admin/people` existe mas não é usada pela interface | Confirmado |
| Alerta para Consulta no detalhe | Caminho sem uso (Consulta não acessa o detalhe) | Inferido |
| Auditoria de acessibilidade | Sem avaliação WCAG formal | Pendente de validação |
