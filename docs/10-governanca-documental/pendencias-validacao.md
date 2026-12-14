# Pendências de validação

| Informação | Valor |
|---|---|
| Documento | Pendências de validação |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.0 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-11 |
| Responsável | Pendente de validação |
| Classificação | Interno |

Este registro reúne as informações que a documentação não conseguiu confirmar pelo código e que dependem de uma decisão ou confirmação de pessoas. Cada documento marca o ponto como "Pendente de validação"; aqui está a lista única para acompanhamento. A coluna "Quem valida" é uma sugestão, conforme [stakeholders-raci.md](../01-gestao/stakeholders-raci.md).

## 1. Negócio

| ID | Pendência | Quem valida | Onde aparece |
|---|---|---|---|
| PV-01 | Significado dos controles `30` e `50`, e confirmação de que nenhum controle elegível representa item cancelado | Gestor comercial | [regras-negocio.md](../02-requisitos/regras-negocio.md) (RN-003) |
| PV-02 | Motivo de negócio para excluir o cliente `101` e os pedidos com prefixo `CT` | Gestor comercial | RN-005, RN-006 |
| PV-03 | Se é aceitável perder o percentual anterior na substituição, ou se é preciso histórico | Gestor comercial e apuração | RN-012; [ADR-007](../04-arquitetura/adr/README.md) |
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
| PV-14 | Estratégia de branches e processo de revisão (hoje só uma recomendação) | TI | [CONTRIBUTING.md](../../CONTRIBUTING.md) |

## 3. Técnica, infraestrutura e segurança

| ID | Pendência | Quem valida | Onde aparece |
|---|---|---|---|
| PV-15 | Ambiente de produção e homologação: servidor, sistema operacional, proxy reverso com HTTPS, HSTS e CSP, gerenciador de processo e coleta de logs | TI e infraestrutura | [implantacao.md](../07-infraestrutura-implantacao/implantacao.md) |
| PV-16 | Garantir `NODE_ENV=production` na implantação, porque as validações fortes de configuração só valem com essa variável | TI | [seguranca.md](../05-seguranca/seguranca.md), [configuracao.md](../07-infraestrutura-implantacao/configuracao.md) |
| PV-17 | Usuário de banco de menor privilégio: CIGAM somente leitura; REPTEC restrito à visão, às procedures e a `sacp.authorizations` | DBA | [banco-dados.md](../04-arquitetura/banco-dados.md) |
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
