# Loja Assistência Técnica

Use Node.js 24.16 ou superior. Na pasta do projeto, execute `npm ci`, depois `npm start`. A prévia abre em http://127.0.0.1:3080 e bloqueia vendas sem configuração. Execute `npm test` para simular a autorização dos downloads.

## Publicação

1. Use um servidor Node com armazenamento persistente e HTTPS. Encaminhe todas as requisições ao Node via proxy reverso. Nunca publique a pasta como site estático. Isso exporia os instaladores, o banco e as credenciais.
2. Copie os arquivos do projeto e os instaladores Assistencia-Tecnica-Sync.exe e Assistencia-Tecnica-Google-2.1.apk para a pasta privada do aplicativo. Os instaladores estão excluídos do Git. Execute `npm ci --omit=dev`.
3. Configure as variáveis no servidor ou em um arquivo privado .env. Substitua o domínio pelo endereço exato da loja, sem barra final. Use o token de produção do PagBank somente no servidor. Nunca o envie pelo chat.

```
BASE_URL=https://seudominio.com.br
PAGBANK_TOKEN=
WINDOWS=80
COMPLETO=120
PORT=3080
HOST=127.0.0.1
DB_PATH=pedidos.sqlite
```

4. Aponte DB_PATH para um volume permanente com permissão de escrita. Proteja os backups e oculte os parâmetros de URL nos logs, pois o código do pedido é privado. Inicie com `npm start` e reinicie após alterar a configuração.
5. Valide o retorno do checkout e a entrega com uma compra autorizada antes de divulgar a loja. Confira os instaladores e a sincronização em aparelhos compatíveis. Complete os dados do vendedor, contato e condições de suporte e reembolso.

O navegador guarda os pedidos localmente. Ao abrir Meus downloads ou retornar do checkout, a página consulta o servidor. A consulta se repete a cada 15 segundos enquanto a janela estiver aberta e o pagamento pendente. Cada download exige nova consulta ao PagBank. O link é privado. A disponibilidade depende do prazo de consulta do PagBank (até 36 meses, podendo ser menor). Cópias já baixadas não podem ser bloqueadas.

Permita POST público em /pagbank para receber os avisos de pagamento. O servidor consulta GET /orders/{id} usando o token privado antes de associar o pedido e a cada download. Sem o aviso, a compra permanece pendente. Use a API Checkout habilitada para produção e mantenha o domínio com HTTPS e até 92 caracteres para respeitar o limite da URL de notificação. Consulte [Webhooks do PagBank](https://developer.pagbank.com.br/reference/webhooks-checkout)






## Hostinger

Use Web App Node.js 24.x, raiz do repositório, npm e entrada index.js. A entrada server.mjs também inicia a aplicação. Use a porta atribuída pela plataforma. Remova as variáveis PORT e HOST do exemplo local no hPanel. Configure BASE_URL=https://producao.online e mantenha PAGBANK_TOKEN privado. Use DOWNLOAD_DIR com o caminho absoluto de uma pasta privada persistente fora da raiz pública para os dois instaladores e DB_PATH com o caminho absoluto do banco privado persistente. Sem os instaladores ou banco disponível, a vitrine continua aberta e o checkout fica desabilitado. Nunca envie o banco, o token ou os instaladores ao repositório público.

## Envio automático de downloads

Configure estas variáveis no servidor ou no arquivo local `.env` e reinicie a loja com `npm start`. Use as credenciais do provedor de e-mail e um remetente autorizado.

```dotenv
SMTP_HOST=smtp.example.com
SMTP_PORT=465
SMTP_USER=suporte@producao.online
SMTP_PASS=substitua-pela-senha-smtp
SMTP_FROM=suporte@producao.online
```

A porta 465 usa TLS direto e a 587 exige STARTTLS. Mantenha o banco SQLite em armazenamento persistente. A loja registra o pedido na fila ao detectar a aprovação pelo webhook ou pela consulta do cliente, inclusive para pedidos antigos consultados novamente. Antes de enviar, consulta o PagBank e usa o campo customer.email do pedido confirmado. O e-mail contém o link privado, sem anexos.

Sem SMTP, os pedidos ficam na fila até a configuração e o reinício. Com SMTP, a loja consulta a fila a cada 30 segundos. Se faltar o endereço ou o envio falhar, confira os logs pela referência do pedido. As tentativas têm intervalos crescentes de 1 a 64 minutos. A coluna sent da tabela delivery registra o aceite pelo servidor SMTP. Uma interrupção entre o aceite e a gravação pode causar reenvio.
