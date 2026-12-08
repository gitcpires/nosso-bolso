# Nosso Bolso

App web de controle de gastos para casal, feito para usar no celular.

## O que ele faz

- Login com e-mail e senha (Firebase Authentication)
- Grupo compartilhado: duas pessoas veem e lançam no mesmo controle
- Lançamentos de entrada e saída, com categoria, subcategoria, forma de pagamento, parcelas e recorrência
- Metas mensais por categoria: fixos, gerais, lazer e investimentos
- Cartões de crédito com dia de fechamento da fatura
- Importar gastos fixos do mês anterior
- Carteira livre e controle interno de alimentação
- Investimentos do mês e acumulado no ano
- Resumo, extrato com busca e filtros, gráficos e exportação para Excel
- PWA: instalável no celular e com modo offline (Firestore)

## Arquivos

- `index.html`: login e criação de conta
- `painel.html`: painel principal (resumo, extrato, investimentos e gráficos)
- `admin.html`: área administrativa
- `script.js`: lógica do painel
- `style.css`: estilos complementares
- `manifest.json` e `sw.js`: PWA e cache offline
- `icone-app.png`: ícone do app

## Dados

Os dados **não ficam neste repositório**. Eles ficam no Firestore, no projeto `nosso-bolso-c8d29`, nas coleções `transacoes`, `workspaces`, `users` e `carteira_livre`.

Mudar o código do site não apaga os lançamentos. Mesmo assim, antes de qualquer mudança grande, faça um export do Firestore no Firebase Console.

## Segurança

A segurança depende das regras do Firestore. Elas estão versionadas aqui em `firestore.rules`, mas **só passam a valer quando publicadas** no Firebase Console > Firestore Database > Regras. Não confie só no código do navegador para proteger os dados: a regra no servidor é o que vale.

Resumo das regras: transações só para membros do grupo, carteira livre só para o dono, dados de utilizadores só para si próprios, membros do mesmo grupo ou admin, e `ADMIN_UID` só para leitura do próprio utilizador. Limitação conhecida: a entrada no grupo por código de 4 dígitos continua a ser o ponto fraco — ver o comentário no topo de `firestore.rules`.

Versão de backup da última versão funcionando: branch `backup-2026-12-07-antes-das-mudancas` e tag `backup-2026-12-07-funcionando`.

## Como publicar

O site é publicado a partir da branch `main` no GitHub. Mudanças são feitas numa branch separada e só vão para a `main` depois de revisadas.
