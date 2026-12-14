# ADR-002: Autenticação delegada à API de login do Cigam

| Informação | Valor |
|---|---|
| Documento | ADR-002: Autenticação delegada à API de login do Cigam |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.0 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-11 |
| Responsável | Pendente de validação |
| Classificação | Interno |

| Campo | Valor |
|---|---|
| Identificador | ADR-002 |
| Título | Autenticação delegada à API de login do Cigam |
| Status | Aceita (evidenciada no código e registrada na ERS, seção 18) |
| Data | Não registrada |

## Contexto

Os usuários do SACP já têm credenciais no Cigam (ERP — Enterprise Resource Planning). A ERS (Especificação de Requisitos de Software) lista a "Autenticação Cigam" dentro do MVP (Produto Mínimo Viável) e recomenda reutilizar mecanismos do ERP quando viável (RNF009 na numeração da ERS).

## Problema

Onde validar usuário e senha sem criar um novo cadastro de senhas?

## Decisão

- A API do SACP envia `NomeUsuario` e `Senha` ao endpoint configurado em `CIGAM_LOGIN_URL` (`POST` JSON).
- A API usa a identidade devolvida pelo Cigam (`Codigo`, `LoginUsuario`, `NomeUsuario`, `TipoAcesso`).
- O SACP não armazena senhas.
- A chave para buscar o perfil é o `LoginUsuario` devolvido pelo Cigam, nunca o texto digitado.

## Alternativas

Não registradas.

## Justificativa

A ERS, seção 18, registra que "A API autentica o usuário pelo endpoint de login Cigam e mantém sessão SACP em cookie `HttpOnly`". A decisão também atende à recomendação RNF009 da ERS.

## Consequências

- (+) Não há cadastro de senhas no SACP: as políticas de senha são as do Cigam.
- (+) A mesma integração serve à reautenticação na confirmação ([ADR-006](adr-006-reautenticacao-por-senha-na-confirmacao.md)).
- (−) Login e confirmação dependem da disponibilidade da API do Cigam, sem retentativa (502 ou 503).
- (−) Uma resposta de erro HTTP do Cigam com JSON é interpretada como credencial inválida (`server/infra/cigamAuthClient.ts`).
- (−) A senha trafega até o SACP e dele até o Cigam. Por isso, HTTPS é obrigatório em produção (`server/config/env.ts`).

## Referências

- [integracoes.md, seção 2](../integracoes.md#2-api-de-login-do-cigam)
- `server/infra/cigamAuthClient.ts`, `server/application/login.ts`
- `docs/02-requisitos/ers-v1.md`, seções 14 e 18
