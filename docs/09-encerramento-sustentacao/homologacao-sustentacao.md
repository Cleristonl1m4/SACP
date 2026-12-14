# Homologação, entrega e sustentação

| Informação | Valor |
|---|---|
| Documento | Homologação, entrega e sustentação |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.0 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-11 |
| Responsável | Pendente de validação |
| Classificação | Interno |

## 1. Situação atual

| Item | Situação | Evidência |
|---|---|---|
| Homologação pelos usuários-chave | **Não realizada** | Nenhum registro formal |
| Termo de entrega / aceite | **Não emitido** | — |
| Implantação em produção | **Não realizada** | Nenhum registro; uso local em desenvolvimento |
| Testes automatizados | Executados localmente | [resultados-testes.md](../06-qualidade-testes/resultados-testes.md) |
| Validação manual de telas no celular | Realizada em emulação de navegador | [estrategia-testes.md](../06-qualidade-testes/estrategia-testes.md) |

## 2. Critérios de homologação (propostos)

Os critérios partem dos critérios de aceitação da ERS (CA001 a CA012, em [ers-v1.md](../02-requisitos/ers-v1.md), seção 12) e das histórias em [historias-usuario.md](../02-requisitos/historias-usuario.md).

1. Cada requisito funcional da [matriz de rastreabilidade](../02-requisitos/matriz-rastreabilidade.md) foi exercitado pelo usuário-chave com dados reais de homologação.
2. As regras ainda abertas na ERS (totais, situação dos itens, momento da autorização) foram decididas e registradas.
3. A tela foi validada em smartphones reais, Android e iOS.
4. O XLSX abre corretamente no Microsoft Excel.
5. Não há defeito de severidade alta em aberto.
6. O ambiente de homologação ou produção usa HTTPS e um usuário de banco de menor privilégio.

## 3. Critérios de entrega

- Homologação aprovada (seção 2), com registro de quem aprovou e quando.
- Migrations aplicadas e verificadas pelos scripts `*_verificar_*` ([implantacao.md](../07-infraestrutura-implantacao/implantacao.md)).
- Usuários e perfis iniciais cadastrados ([manual-administrador.md](../08-manuais/manual-administrador.md)).
- Documentação revisada e com responsáveis definidos.

## 4. Limitações conhecidas

As limitações técnicas estão em [arquitetura.md](../04-arquitetura/arquitetura.md). As principais para o usuário:
- a substituição de uma autorização não guarda o percentual anterior;
- o relatório traz no máximo 5.000 linhas e a pesquisa por período no máximo 1.000 pedidos;
- em desenvolvimento, sem um `SESSION_SECRET` forte, as sessões caem quando a API reinicia (em produção a variável é obrigatória).

## 5. Sustentação

| Tema | Definição atual | Estado |
|---|---|---|
| Responsável pela manutenção | TI (ERS, seção 3) | Confirmado (sem nome definido) |
| Canal de suporte | — | Pendente de validação |
| Horário e SLA | — | Pendente de validação |
| Monitoramento | Logs JSON e `GET /api/health` ([monitoramento.md](../07-infraestrutura-implantacao/monitoramento.md)) | Parcial |
| Backup | Responsabilidade do ambiente SQL Server ([implantacao.md](../07-infraestrutura-implantacao/implantacao.md)) | Pendente de validação |
| Diagnóstico de problemas | [troubleshooting.md](../08-manuais/troubleshooting.md) | Confirmado |

**Procedimento de suporte (proposto):**
1. O usuário relata o problema com a tela, o horário e a mensagem exibida.
2. A TI consulta os logs pelo horário.
3. A TI classifica e corrige.
4. A correção é registrada no [CHANGELOG](../../CHANGELOG.md).

## 6. Lições aprendidas

Não há lições aprendidas registradas formalmente (Pendente de validação). As decisões técnicas tomadas durante a implementação estão nos [ADRs](../04-arquitetura/adr/README.md).

## 7. Roadmap

| Item | Origem | Estado |
|---|---|---|
| Relatório integrado com notas fiscais e liquidações (etapa 3) | ERS, seção 2 | Planejado |
| Definir regras de totais, situação dos itens e momento da autorização | ERS, seção 13 | Pendente de validação |
| Histórico das substituições de autorização | Risco R-02 ([riscos.md](../01-gestao/riscos.md)) | Proposto |
| Implantação em servidor com HTTPS e pipeline de integração | Riscos R-04 e R-06 | Proposto |
| Índice em `sacp.authorizations(created_at)` | Pendência técnica | Proposto |
| Melhorias do cadastro central de permissões | [CADASTRO_DE_PERMISSOES.md](../CADASTRO_DE_PERMISSOES.md), seção 8 | Planejado |

Os itens "Proposto" ainda não foram aprovados.
