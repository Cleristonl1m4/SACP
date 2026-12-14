# Política de segurança

## Classificação e publicação

O SACP é um sistema **interno**. O código, os scripts SQL e a documentação citam estruturas do ERP Cigam e do banco REPTEC, que são informação interna.

- Mantenha o repositório **privado**. Até a revisão de 2026-12-11 ele não tinha remoto configurado.
- Não publique trechos do código ou da documentação em repositórios, fóruns ou ferramentas públicas.
- Achados detalhados de segurança ficam em `docs/**/restrito/`, pasta que o Git ignora. Eles circulam só entre TI e segurança.

## Versões suportadas

Não há versões publicadas. Recebe correções apenas a versão em uso na `main`.

## Como comunicar uma vulnerabilidade

1. **Não** abra issue pública nem comente a falha em canais abertos.
2. Comunique a TI responsável pelo SACP por canal interno. O canal oficial está Pendente de validação.
3. Descreva a falha, como reproduzi-la, o impacto e a tela ou endpoint afetado, **sem** incluir senhas reais nem dados de clientes.
4. A TI confirma o recebimento, avalia a severidade, corrige e registra a correção no [CHANGELOG.md](CHANGELOG.md), na seção *Security*, sem detalhes exploráveis.

Prazos de resposta não foram definidos (Pendente de validação).

## Cuidados no dia a dia

- **Arquivo `.env`:** nunca versione. Use o [.env.example](.env.example) como modelo, sem valores reais.
- **Senhas:** a senha do Cigam digitada no login ou na confirmação nunca vai para log, banco nem armazenamento do navegador. Mantenha assim.
- **Produção:**
  - use HTTPS, `SESSION_SECRET` forte e o usuário de banco de menor privilégio possível;
  - não use o servidor de desenvolvimento em produção;
  - o modo `npm run dev:lan` é HTTP sem criptografia e serve só para testes na rede interna.
- **Cigam:** nenhum código deve escrever no Cigam.

Os controles implementados e as recomendações estão em [docs/05-seguranca/seguranca.md](docs/05-seguranca/seguranca.md).
