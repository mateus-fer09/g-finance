# G Finance

Aplicação de controle financeiro pessoal construída com React, TypeScript, Vite e Cloudflare Workers/D1. Cada conta acessa seus próprios dados. O endereço de e-mail é usado como identificador e não é verificado por mensagem.

## Comandos

- `npm install` — instala as dependências.
- `npm run dev` — gera a aplicação e inicia o Worker local; exige a configuração local descrita abaixo.
- `npm run dev:cloud` — inicia o Worker local e serve a última versão gerada por `npm run build`.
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

A navegação é controlada pelo estado do React. Os dados antigos no navegador não são importados nem apagados: novas contas começam vazias. O serviço grava finanças e perfis no D1 por conta e usa revisão para detectar edições simultâneas; ao ocorrer falha de gravação ou conflito, exporte os dados antes de recarregar.

O botão **Exportar meus dados**, no rodapé, baixa um arquivo JSON com os dados financeiros e os perfis de distribuição da conta. Esse arquivo contém informações financeiras pessoais; guarde-o em um local seguro. A importação desse arquivo ainda não está disponível.

## Configuração Cloudflare

1. Instale as dependências com `npm install` e autentique-se com `npx wrangler login`.
2. Crie um banco com `npx wrangler d1 create g-finance` e copie o `database_id` retornado para `wrangler.jsonc`, substituindo `REPLACE_WITH_DATABASE_ID`. Confirme o nome e a conta antes de aplicar migrações.
3. Substitua `https://SUBSTITUA-PELO-SEU-DOMINIO` em `APP_URL`, no arquivo `wrangler.jsonc`, pela URL pública final HTTPS, sem barra final. A aplicação aceita somente essa origem; se o domínio mudar, atualize-a e publique novamente.
4. Crie um segredo aleatório de pelo menos 32 caracteres com `npx wrangler secret put BETTER_AUTH_SECRET`. Guarde-o com segurança e não o coloque no repositório. Alterá-lo invalida sessões existentes.
5. Aplique o esquema ao banco correto com `npx wrangler d1 migrations apply g-finance --remote`, gere o site com `npm run build` e publique o Worker com `npx wrangler deploy`. Associe o domínio ao Worker no painel Cloudflare e confira se coincide com `APP_URL`. Essa configuração publica um Worker com os arquivos estáticos; uma hospedagem Cloudflare Pages existente pode exigir migração ou ajuste de rota.
6. Teste cadastro, login, gravação, exportação e isolamento com duas contas. Monitore limites e uso: o cadastro é aberto e qualquer visitante pode criar conta. O D1 possui recuperação para um ponto anterior dentro do prazo do plano, mas a restauração afeta o banco inteiro. A exportação manual não é backup automático.

### Desenvolvimento local

Crie `.dev.vars` na raiz, sem compartilhá-lo, com `BETTER_AUTH_SECRET` de teste e `APP_URL=http://127.0.0.1:8787`. Execute `npx wrangler d1 migrations apply g-finance --local`, `npm run build`, `npm run dev:cloud` e, em outro terminal, `npm run test:cloud`. O banco local é separado do remoto. Após alterar o frontend, rode o build novamente.

### Redefinir senha

O responsável autenticado no Wrangler pode executar `npm run reset-password` em um terminal interativo. Informe o e-mail e digite a nova senha duas vezes; ela não é exibida nem gravada em texto puro. O procedimento invalida as sessões antes de atualizar a senha. Confira `updated_accounts: 1`; `0` indica que a conta não foi encontrada. Para testar no banco local, execute `npm run reset-password -- --local`. O responsável também pode redefinir a própria senha. Proteja a conta Cloudflare e mantenha uma forma de acesso a ela.

## Cartões e metas

Cartões registram compras e parcelas; o limite é comprometido no registro e o saldo disponível é afetado quando a fatura fechada é marcada como paga. Compras feitas no dia do fechamento entram na próxima fatura. Metas registram aplicações e resgates, sem realizar transferências bancárias.

## Relatórios

A página de relatórios permite consultar períodos semanais, mensais e anuais. Compras no cartão entram nos gastos por categoria quando a fatura é paga; contas pendentes e parcelas não pagas aparecem separadamente como compromissos previstos. O CSV e o JSON exportam um mês escolhido para análise e não são arquivos de restauração.
