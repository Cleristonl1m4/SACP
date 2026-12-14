# ADR-010: Modo dev:lan para acesso pela rede local em desenvolvimento

| Informação | Valor |
|---|---|
| Documento | ADR-010: Modo dev:lan para acesso pela rede local em desenvolvimento |
| Projeto | SACP — Sistema de Autorização de Comissões por Pedido |
| Versão | 1.0 |
| Status | Rascunho para validação |
| Última revisão | 2026-12-11 |
| Responsável | Pendente de validação |
| Classificação | Interno |

| Campo | Valor |
|---|---|
| Identificador | ADR-010 |
| Título | Modo `npm run dev:lan` para acesso de outros computadores e celulares pela rede local, somente em desenvolvimento |
| Status | Aceita (evidenciada no código e no README) |
| Data | Não registrada |

## Contexto

Durante o desenvolvimento e a validação, colegas e celulares conectados ao Wi-Fi da empresa precisam abrir o SACP que está rodando numa máquina de desenvolvimento.

## Problema

Como permitir o acesso pela LAN (Local Area Network) sem expor a API diretamente e sem quebrar a sessão e o rate limit?

## Decisão

`scripts/dev.mjs --lan` (`npm run dev:lan`) faz o seguinte:

- define `SACP_LAN=1`. Com isso, o Vite passa a escutar na rede e aceita como hosts o nome da máquina, `<nome>.local` e os listados em `SACP_ALLOWED_HOSTS`;
- mantém a API em `API_HOST=127.0.0.1`, acessível só pelo proxy do Vite com `xfwd` (X-Forwarded-For);
- define `TRUST_PROXY=loopback`, para que o limite de tentativas use o IP real;
- força `COOKIE_SECURE=false`, porque em HTTP fora de `localhost` o navegador descartaria um cookie `Secure`.

O README orienta a não definir `APP_ORIGIN` nesse modo.

## Alternativas

Registrada no README: para uso permanente, publicar em servidor com HTTPS.

## Justificativa

A justificativa está registrada no código e no README:

- o rate limit fica por computador;
- a sessão funciona tanto por IP quanto por nome;
- o Vite fica protegido contra DNS rebinding.

## Consequências

- (+) Permite validar em dispositivos reais sem infraestrutura.
- (−) O tráfego é HTTP **sem criptografia**, inclusive a senha do Cigam. Por isso, o modo só é aceitável em rede interna confiável e enquanto a máquina estiver ligada.
- (−) Sem `APP_ORIGIN`, a verificação de `Origin` aceita a origem pela qual cada pessoa acessou (`protocolo://Host`).

## Referências

- `scripts/dev.mjs`, `vite.config.ts`, `README.md` ("Acesso por outros computadores da rede")
- [configuracao.md](../../07-infraestrutura-implantacao/configuracao.md)
