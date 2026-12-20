# Configuração do assistente financeiro

O Worker precisa da migração `0002_ai_chat.sql` no banco D1 e do segredo `AI_ENCRYPTION_KEY`, contendo 32 bytes aleatórios codificados em Base64. Configure-o como secret do Cloudflare Worker, fora do repositório e dos logs. Preserve uma cópia segura: perder ou trocar esse segredo impede a leitura das chaves já armazenadas; rotação exige migrar as credenciais ou pedir que os usuários as cadastrem novamente. Para desenvolvimento local, configure o mesmo nome em `.dev.vars`, que não deve ser versionado.

O modelo padrão é `gemini-3.8-flash`; `GEMINI_MODEL` no ambiente pode selecionar outro modelo compatível com ferramentas. Cada usuário informa uma chave de projeto com faturamento ativo e declara essa condição; a aplicação não consegue confirmá-la de forma independente apenas a partir da chave. Perguntas, contexto recente e resultados selecionados são enviados ao Google. Confira os termos do Gemini antes da publicação.

As consultas usam o último snapshot sincronizado no servidor e recusam envio enquanto há salvamento pendente na interface ou quando a revisão do servidor mudou. O assistente não altera finanças. Conversas e credenciais pertencem à conta autenticada. A configuração do segredo e a aplicação das migrações são necessárias em cada ambiente.
