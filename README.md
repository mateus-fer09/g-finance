# G Finance

Aplicação de controle financeiro pessoal construída com React, TypeScript, Vite e Tailwind CSS. Os dados são armazenados no navegador, no domínio e na porta usados para acessar a aplicação.

## Comandos

- `npm install` — instala as dependências.
- `npm run dev` — inicia o servidor de desenvolvimento.
- `npm run build` — verifica os tipos e gera a versão de produção.
- `npm run lint` — verifica o código com ESLint.
- `npm test` — executa os testes das regras financeiras e da compatibilidade do armazenamento. Os testes utilizam suporte nativo do Node.js a TypeScript (Node.js 24 ou superior).

## Estrutura

- `src/App.tsx` e `src/main.tsx`: composição da aplicação e ponto de entrada.
- `src/pages`: telas e componentes específicos de cada área.
- `src/components`: layout, navegação, modais e componentes compartilhados.
- `src/hooks`: estado da aplicação, fluxos de formulários e operações por área.
- `src/services`: leitura, gravação e compatibilidade dos dados no armazenamento local.
- `src/utils`: cálculos, validações e operações financeiras sem dependência de interface.
- `src/types`: tipos compartilhados.
- `src/styles`: estilos globais e estilos organizados por área.
- `src/docs/design-system.md`: referência visual da aplicação.
- `tests`: testes de regressão das regras financeiras e do armazenamento.

A navegação é controlada pelo estado do React. As chaves existentes do armazenamento local permanecem compatíveis; não há servidor ou sincronização entre dispositivos.

## Cartões e metas

Cartões registram compras e parcelas localmente; o limite é comprometido no registro e o saldo disponível é afetado quando a fatura fechada é marcada como paga. Compras feitas no dia do fechamento entram na próxima fatura. Metas registram aplicações e resgates locais, sem realizar transferências bancárias.

## Relatórios

A página de relatórios permite consultar períodos semanais, mensais e anuais. Compras no cartão entram nos gastos por categoria quando a fatura é paga; contas pendentes e parcelas não pagas aparecem separadamente como compromissos previstos. O CSV e o JSON exportam um mês escolhido para análise e não são arquivos de restauração.
