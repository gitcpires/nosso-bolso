# Nosso Bolso

App web de controle de gastos para casal, feito para usar no celular.

## O que ele faz

- Login com e-mail e senha (Firebase Authentication)
- Grupo compartilhado: duas pessoas veem e lançam no mesmo controle
- Lançamentos de entrada e saída, com categoria, subcategoria, forma de pagamento, parcelas e recorrência
- Metas mensais por categoria: fixos, gerais, lazer e investimentos, com o percentual da meta no cartão e aviso quando uma meta estoura (faixa vermelha no painel, cartão da categoria em vermelho e aviso ao guardar/confirmar o lançamento). Tocar num cartão abre o extrato já filtrado só com os lançamentos dessa categoria
- Extrato com busca e filtros por categoria, entrada/saída, status, membro, pagamento/cartão e subcategoria — todos com múltiplas escolhas ao mesmo tempo, num painel que abre por cima da tela
- Anotações dentro de qualquer gasto: um bloquinho em cada lançamento abre as anotações daquele gasto, sem alterar o extrato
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
- Lógica do painel, dividida por assunto (carregados nesta ordem no `painel.html`):
  - `core.js`: ligação ao Firebase, dados partilhados e ligação à internet
  - `ui.js`: avisos, janelas de confirmação, dicas e perfil/configurações
  - `grupo.js`: cartões, metas, código de convite, entrada no grupo e início de sessão
  - `transacoes.js`: criar, editar, parcelas, recorrência e importar lançamentos
  - `painel.js`: resumo, metas, gráficos, extrato, filtros e investimentos
  - `carteira.js`: carteira livre
  - `detalhes.js`: detalhes da categoria e anotações dentro de cada gasto
  - `navegacao.js`: trocar de aba e deslizar o dedo para mudar de aba
- `style.css`: estilos complementares
- `manifest.json` e `sw.js`: PWA e cache offline
- `icone-app.png`: ícone do app

## Dados

Os dados **não ficam neste repositório**. Eles ficam no Firestore, no projeto `nosso-bolso-c8d29`, nas coleções `transacoes`, `workspaces`, `users` e `carteira_livre`.

Mudar o código do site não apaga os lançamentos. Mesmo assim, antes de qualquer mudança grande, faça um export do Firestore no Firebase Console.

## Segurança

A segurança depende das regras do Firestore. Elas estão versionadas aqui em `firestore.rules`, mas **só passam a valer quando publicadas** no Firebase Console > Firestore Database > Regras. Não confie só no código do navegador para proteger os dados: a regra no servidor é o que vale.

Resumo das regras: transações só para membros do grupo, carteira livre só para o dono, dados de utilizadores só para si próprios, membros do mesmo grupo ou admin, e `ADMIN_UID` só para leitura do próprio utilizador. A entrada no grupo é por código de convite de 6 letras e números (coleção `convites`, buscado direto pelo código, sem listar grupos), e ter o código não basta: quem pede cria um pedido em `solicitacoes` e só entra depois de quem criou o grupo aprovar no popup (se quem criou já saiu do grupo, aprova quem está há mais tempo). O grupo atual com o código antigo de 4 dígitos é migrado automaticamente na primeira abertura do app depois da atualização, e o código antigo deixa de funcionar. O código pode ser trocado quando quiser em Configurações > Membros > "Gerar novo código".

Versão de backup da última versão funcionando: branch `backup-2026-12-07-antes-das-mudancas` e tag `backup-2026-12-07-funcionando`.

## Como publicar

O site é publicado a partir da branch `main` no GitHub. Mudanças são feitas numa branch separada e só vão para a `main` depois de revisadas.
