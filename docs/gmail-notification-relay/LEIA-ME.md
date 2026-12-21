# Notificações Diniz Sitter pelo Gmail (gratuito)

Esta ponte usa um Web App do Google Apps Script executado pela conta Gmail da titular. O site chama o Apps Script pelo servidor; o Apps Script envia a mensagem usando `MailApp`. Não exige domínio próprio nem serviço pago. A conta pessoal Gmail tem cota oficial de 100 destinatários por dia no Apps Script; este script limita a ponte a 80 envios diários para reservar margem para outros usos. A Google pode alterar quotas.

## Instalação única

1. Entre no painel administrativo do site e abra **Configuração de e-mail**. Gere uma chave compartilhada e mantenha essa aba aberta. Copie a chave para usar no Google Apps Script; depois de salvar, ela é removida da página.
2. Acesse [script.google.com](https://script.google.com/) com `dinizsitter@gmail.com`, crie um projeto e substitua o conteúdo de `Code.gs` por [`Code.gs`](./Code.gs).
3. No Apps Script, abra **Configurações do projeto → Propriedades do script** e adicione `DINIZ_SITTER_RELAY_SECRET` com a chave gerada no painel. Não compartilhe essa chave.
4. Clique **Implantar → Nova implantação → App da Web**. Configure **Executar como: eu** e acesso **Qualquer pessoa** (se a opção aparecer). O endpoint é protegido por assinatura HMAC; só aceita pedidos recentes, tipos de notificação permitidos e destinatário fixo `dinizsitter@gmail.com`.
5. Autorize o envio de e-mail quando o Google pedir. Copie a URL da implantação que termina em `/exec`.
6. Volte ao painel, informe a URL `/exec` e a mesma chave compartilhada, salve e use **Enviar teste pelo Gmail**. O teste gera somente uma mensagem de teste; não cria agendamento nem pagamento.

A chave não deve ser colocada no código do site, em `wrangler.toml`, no GitHub ou enviada em conversa. O site armazena URL e chave cifradas no D1 já existente, usando a chave de cifragem já configurada; não é criada tabela nova nem alterado dado de reserva. O painel nunca devolve a chave depois de salva.

## Notificações cobertas

A ponte entrega alertas administrativos para novo pedido/pré-reserva, pagamento pendente, agendamento confirmado, pagamento confirmado/autorizado, falha de pagamento, cancelamento e reembolso (inclusive lembretes de estorno pendente). Os eventos são independentes e podem gerar mais de um aviso durante o ciclo da mesma reserva. Eventos destinados ao tutor continuam separados; este canal é fixo para a dona.

Um pagamento aprovado é identificado pelo evento `payment_confirmed`/`booking_confirmed`, gerado somente depois da confirmação do provedor ou de uma confirmação manual no painel. Reembolsos são registrados quando a InfinitePay confirma ou quando a titular conclui o estorno manualmente no painel.

## Segurança e limites

- Chave aleatória compartilhada com HMAC-SHA-256, verificação em tempo constante e validade de 5 minutos.
- O destinatário é fixo no script e no servidor: `dinizsitter@gmail.com`; o pedido assinado não pode mudar o destinatário.
- Deduplicação durável por ID em Propriedades do script por 30 dias, com trava contra execuções concorrentes; os IDs são armazenados como hashes, sem dados do cliente.
- Se o Worker for interrompido durante um envio, eventos `sending` com mais de 15 minutos podem ser recuperados nas próximas visitas administrativas ou de pagamento. A fila é oportunista, sem cron contínuo.
- O envio pelo Gmail e a gravação do ID concluído não formam uma transação: uma interrupção exatamente entre o envio e o registro ainda pode ocasionar uma duplicata. A deduplicação durável reduz o risco, mas não promete entrega “exactly once”.
- Limite próprio de 80 envios por dia, além da quota diária do Gmail/Apps Script.
- Desativar no painel limpa a chave guardada pelo site, mas não revoga por si só uma cópia que já esteja nas Propriedades do script. Para revogar completamente, exclua a implantação do Apps Script, remova `DINIZ_SITTER_RELAY_SECRET` nas Propriedades do script e limpe a configuração da ponte no painel.

Se a conta Google impedir acesso público ao Web App por política de organização, use uma conta Gmail pessoal ou a alternativa exigirá um serviço de e-mail com domínio verificado. O site não acessa sua senha Google; a autorização acontece diretamente na tela do Google.
