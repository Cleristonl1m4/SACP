# Pendências de validação

| Informação | Valor |
|---|---|
| Documento | Pendências de validação |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.1 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-15 |
| Responsável | Pendente de validação |
| Classificação | Interno |

Este registro reúne as informações que a documentação não conseguiu confirmar pelo código e que dependem de uma decisão ou confirmação de pessoas. Cada documento marca o ponto como "Pendente de validação"; aqui está a lista única para acompanhamento. A coluna "Quem valida" é uma sugestão, conforme [stakeholders-raci.md](../01-gestao/stakeholders-raci.md).

## 1. Negócio

| ID | Pendência | Quem valida | Onde aparece |
|---|---|---|---|
| PV-01 | Significado dos controles `30` e `50`, e confirmação de que nenhum controle elegível representa item cancelado | Gestor comercial | [regras-negocio.md](../02-requisitos/regras-negocio.md) (RN-003) |
| PV-02 | Motivo de negócio para excluir o cliente `101` e os pedidos com prefixo `CT` | Gestor comercial | RN-005, RN-006 |
| PV-03 | Se é aceitável perder o percentual anterior na substituição, ou se é preciso histórico. Com o acompanhamento ligado, o histórico existe (`sacp.authorization_events`); falta decidir para o funcionamento sem a chave | Gestor comercial e apuração | RN-012; [ADR-007](../04-arquitetura/adr/README.md); [ADR-015](../04-arquitetura/adr/adr-015-acompanhamento-no-cigam-com-outbox-e-link-publico.md) |
| PV-04 | Se 0% é uma autorização válida e se deve mesmo ficar fora do relatório | Apuração | RN-017 |
| PV-05 | Se o perfil Consulta deve ver o nome do responsável e todos os representantes no relatório | Apuração e TI | RN-014, RN-017 |
| PV-06 | Pendências abertas na ERS, seção 13: totais (capa ou itens), situação dos itens e momento da autorização | Gestor comercial | [ers-v1.md](../02-requisitos/ers-v1.md) |
| PV-07 | Aprovação formal das mudanças de escopo MUD-01 a MUD-10 | Patrocinador | [controle-mudancas.md](../01-gestao/controle-mudancas.md) |
| PV-08 | Detalhes do processo atual em papel (AS-IS) | Gestor comercial | [processos.md](../03-processos-design/processos.md) |
| PV-09 | Associação entre papéis de negócio e perfis do SACP | Patrocinador | [stakeholders-raci.md](../01-gestao/stakeholders-raci.md) |

## 2. Gestão

| ID | Pendência | Quem valida | Onde aparece |
|---|---|---|---|
| PV-10 | Patrocinador, gerente do projeto e responsáveis pelos documentos | Direção | [termo-abertura.md](../01-gestao/termo-abertura.md) |
| PV-11 | Matriz RACI proposta | Patrocinador | [stakeholders-raci.md](../01-gestao/stakeholders-raci.md) |
| PV-12 | Cronograma, indicadores de sucesso e metas de desempenho e disponibilidade | Patrocinador e TI | [requisitos-nao-funcionais.md](../02-requisitos/requisitos-nao-funcionais.md) |
| PV-13 | Canal de suporte, SLA e canal para comunicar vulnerabilidades | TI | [homologacao-sustentacao.md](../09-encerramento-sustentacao/homologacao-sustentacao.md), [SECURITY.md](../../SECURITY.md) |
| PV-14 | Estratégia de branches e processo de revisão (hoje só uma recomendação) | TI | [manual-desenvolvedor.md](../08-manuais/manual-desenvolvedor.md), seções 7 e 8 (o `CONTRIBUTING.md` foi removido do repositório) |

## 3. Técnica, infraestrutura e segurança

| ID | Pendência | Quem valida | Onde aparece |
|---|---|---|---|
| PV-15 | Ambiente de produção e homologação: servidor, sistema operacional, proxy reverso com HTTPS, HSTS e CSP, gerenciador de processo e coleta de logs | TI e infraestrutura | [implantacao.md](../07-infraestrutura-implantacao/implantacao.md) |
| PV-16 | Garantir `NODE_ENV=production` na implantação, porque as validações fortes de configuração só valem com essa variável | TI | [seguranca.md](../05-seguranca/seguranca.md), [configuracao.md](../07-infraestrutura-implantacao/configuracao.md) |
| PV-17 | Usuário de banco de menor privilégio: CIGAM somente leitura, exceto `INSERT` em `dbo.GEACOMP` com o acompanhamento ligado (ver PV-37); REPTEC restrito à visão, às procedures e a `sacp.authorizations` | DBA | [banco-dados.md](../04-arquitetura/banco-dados.md) |
| PV-18 | Quais migrations estão aplicadas em cada ambiente | DBA | [banco-dados.md](../04-arquitetura/banco-dados.md) |
| PV-19 | Política de backup, restauração e retenção do REPTEC e dos logs | DBA e infraestrutura | [implantacao.md](../07-infraestrutura-implantacao/implantacao.md) |
| PV-20 | Índice em `sacp.authorizations(created_at)` para o relatório | DBA | [banco-dados.md](../04-arquitetura/banco-dados.md) |
| PV-21 | Versão mínima do Node.js (não há `engines` nem `.nvmrc`; o desenvolvimento usa 22.x) | TI | [configuracao.md](../07-infraestrutura-implantacao/configuracao.md) |
| PV-22 | Base legal (LGPD) e retenção dos dados pessoais tratados (usuários, clientes e representantes; inclusive nos logs) | Encarregado de dados | [seguranca.md](../05-seguranca/seguranca.md) |
| PV-23 | Severidade dos achados de segurança do relatório restrito | Segurança da informação | `docs/05-seguranca/restrito/` (fora do Git) |
| PV-24 | Formato completo da resposta da API de login do Cigam | TI e equipe Cigam | [integracoes.md](../04-arquitetura/integracoes.md) |
| PV-25 | Sincronização de relógio (NTP) entre o servidor da API e o banco; a revalidação de acesso usa tolerância de 30 s | Infraestrutura | [implantacao.md](../07-infraestrutura-implantacao/implantacao.md) |

## 4. Validações não executadas

| ID | Pendência | Onde aparece |
|---|---|---|
| PV-26 | Abrir o XLSX no Microsoft Excel (já validado com openpyxl) | CT-051 em [casos-teste.md](../06-qualidade-testes/casos-teste.md) |
| PV-27 | Testar em iPhone real (já validado por emulação no navegador) | CT-049 |
| PV-28 | Auditoria de acessibilidade (WCAG) | [requisitos-nao-funcionais.md](../02-requisitos/requisitos-nao-funcionais.md) |
| PV-29 | Testar as consultas SQL de negócio com massa de homologação | CT-057 |
| PV-30 | Executar `npm audit` (auditoria de dependências) | [estrategia-testes.md](../06-qualidade-testes/estrategia-testes.md) |

## 5. Dados nos arquivos existentes

| ID | Pendência | Onde aparece |
|---|---|---|
| PV-31 | A migration `002` e o `docs/CADASTRO_DE_PERMISSOES.md` trazem o nome e o login reais do administrador inicial. A ERS cita nomes de colaboradores. Alguns testes usam um e-mail e um login com aparência de pessoa real. Decida se devem ser substituídos por valores fictícios, o que exige alterar código e SQL e está fora do escopo desta documentação | `sql/migrations/002_acesso_usuario_sistema.sql`, [CADASTRO_DE_PERMISSOES.md](../CADASTRO_DE_PERMISSOES.md), [ers-v1.md](../02-requisitos/ers-v1.md), testes |
| PV-32 | As descrições dos perfis gravadas pela migration `002` dizem que "Consulta" consulta pedidos e itens. O código atual limita o perfil Consulta ao relatório | [banco-dados.md](../04-arquitetura/banco-dados.md) |

## 6. Implantação e acompanhamento no Cigam (2026-12-15)

Pendências acrescentadas com o acompanhamento no Cigam, o link público e a correção dos itens repetidos ([acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md), seção 9; [ADR-015](../04-arquitetura/adr/adr-015-acompanhamento-no-cigam-com-outbox-e-link-publico.md)).

| ID | Pendência | Quem valida | Onde aparece |
|---|---|---|---|
| PV-33 | Data, versão implantada e ambiente da implantação em produção (informada como realizada em 2026-12-15, sem registro) | TI | [homologacao-sustentacao.md](../09-encerramento-sustentacao/homologacao-sustentacao.md) |
| PV-34 | Significado e valor de `Campo26` e `Campo39` (e de `Campo29`, `Campo32` e `Campo35`) num acompanhamento gerado por sistema; hoje o SACP grava `' '` e `0`, e o Cigam grava `S`/`N` e `1` | Suporte do ERP | [acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md), seção 3 |
| PV-35 | Efeito da trigger `GDI_GEACOMP_BIDM_FA_ACOMPANHAMENTO_CRM` para acompanhamentos gerados por sistema e se ela leva o link para fora do Cigam | Suporte do ERP | [acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md), seção 3 |
| PV-36 | Confirmar que a linha `Sequencia_dia = 0` é a linha principal do item na `FAITEMPE` (deduzido dos dados) | Suporte do ERP | RN-003 em [regras-negocio.md](../02-requisitos/regras-negocio.md); CT-067 |
| PV-37 | Reduzir a permissão do usuário de banco do SACP no Cigam: tem `CONTROL` na `dbo.GEACOMP` (produção e homologação, conferido em 2026-12-15); o necessário é `INSERT` nessa tabela e `SELECT` nas tabelas lidas | DBA | [banco-dados.md](../04-arquitetura/banco-dados.md), seção 11 |
| PV-38 | Homologação do acompanhamento: gravação real na `GEACOMP` em `CIGAM_HOMOLOG`, conferência na tela do Cigam e critérios para ligar em produção | Equipe SACP e gestora de projetos | [homologacao-sustentacao.md](../09-encerramento-sustentacao/homologacao-sustentacao.md), seção 2.1; CT-062 |
| PV-39 | Publicação do domínio público da página `/comissao/` com HTTPS, proxy liberando só a página e a rota pública, e `PUBLIC_LINK_BASE_URL` e `TRUST_PROXY` configurados | Infraestrutura | [acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md), seção 8 |
| PV-40 | Quem pode ler `dbo.GEACOMP` fora da tela do Cigam, já que o link fica em claro no acompanhamento | DBA e suporte do ERP | [acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md), seção 6 |
| PV-41 | Confirmação com 0% e reconfirmação com o mesmo percentual geram acompanhamento ("Comissão 0,00% autorizada"; "alterada de X% para X%"): decidir se é o comportamento desejado | Negócio | [acompanhamento-cigam.md](../04-arquitetura/acompanhamento-cigam.md), seção 9 |
| PV-42 | Exibição única e confirmação de itens antes repetidos no ambiente real | Equipe SACP | CT-067 em [casos-teste.md](../06-qualidade-testes/casos-teste.md) |
