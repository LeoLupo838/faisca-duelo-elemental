# Faísca • Duelo elemental

**Versão 2 para revisão.** Para atualizar o site já publicado, siga [ATUALIZACAO.md](ATUALIZACAO.md). O ZIP omite deliberadamente `docs/config.js`. Preserve o arquivo existente no GitHub.

## Jogar agora

1. Abra Faisca-local.html diretamente. Ele contém os recursos do jogo e não usa o Firebase.
2. Para servir o projeto localmente com Python 3 já instalado, rode `python3 -m http.server 8000 --bind 127.0.0.1 --directory docs`. Abra http://127.0.0.1:8000/ e encerre com Ctrl+C. Sem config.js, o navegador pode avisar que o arquivo está ausente. O jogo local funciona mesmo assim.
3. Água vence Fogo, Fogo vence Planta, Planta vence Terra e Terra vence Água. As demais combinações empatam. Cada vitória vale um ponto.
4. Antes da carta, toque em **⚡ Desempate** para ativar ou cancelar. A carta confirma as duas escolhas. Se os elementos empatarem, vence quem ativou sozinho. Se ambos ou nenhum ativarem, continua empate. Cada jogador tem um único uso, gasto mesmo se ganhar ou perder pelo elemento. O computador escolhe carta e poder antes do toque, sem consultar sua escolha.
5. Jogue três rodadas. Se o placar empatar, haverá exatamente uma rodada extra. O poder ainda disponível pode ser usado nela. Se a extra empatar, a partida termina empatada. Veja no histórico quem usou ⚡.

## Configuração apenas para uma instalação nova

1. No console Firebase, crie ou selecione um projeto. Dispense o Analytics. Registre um aplicativo Web e guarde a configuração pública.
2. Em Authentication, abra os métodos de login e habilite Anônimo.
3. Em Realtime Database, crie o banco em **modo bloqueado**, escolha a região e copie a URL HTTPS exata do banco, sem caminho adicional.
4. Na aba Regras, substitua todo o conteúdo pelo arquivo database.rules.json e publique as regras. Se houver erro, mantenha tudo bloqueado. Use um banco exclusivo, pois essas regras negam acesso aos demais caminhos.
5. Somente se não existir, crie docs/config.js e preencha apiKey com a chave pública Web do Firebase e databaseURL com a URL copiada. Exemplo fictício abaixo.

```js
window.firebaseConfig = {
  apiKey: "SUA_CHAVE_WEB_PUBLICA",
  databaseURL: "https://seu-projeto-default-rtdb.firebaseio.com"
}
```

A configuração Web fica visível a todos. Nunca coloque senha, token, segredo do banco ou chave de conta de serviço no repositório. Restrinja a chave no Google Cloud às APIs necessárias e aos sites autorizados, incluindo a origem local durante os testes. A API Identity Toolkit precisa estar permitida. O jogo usa fetch para Authentication e Realtime Database, sem SDK ou instalação.

6. Antes de liberar o jogo, confirme que o Firebase compila as regras e faça os testes da lista abaixo. Verifique se o aplicativo e as regras são desta mesma versão. A estrutura mudou e não há migração de salas antigas.
7. Para testar com duas abas, sirva a pasta docs por HTTP como no início do guia. Em Online, crie uma sala e digite o código de oito caracteres na outra aba. Teste primeiro com um adulto. Em cada rodada, aguarde a confirmação da primeira escolha antes de fazer a segunda. Verifique os placares espelhados. Para obter 2 × 0, use Água contra Fogo, Planta contra Água e Terra contra Água.
8. Para acesso remoto, quando decidir publicar, envie o projeto para um repositório GitHub. Em Settings → Pages → Deploy from a branch, escolha main e /docs e salve. Use a URL HTTPS indicada pelo GitHub em ambos os aparelhos. Ajuste as restrições da chave para o domínio publicado. Repita o teste com redes diferentes. Só docs é servido pelo Pages. O HTML avulso mantém a configuração vazia.

## Protocolo das salas

- Os caminhos abaixo são relativos a `roomsV2/CODIGO`, onde CODIGO representa oito caracteres aleatórios. O criador grava `players` com seu UID anônimo em `a` e hora do servidor em `start`. A segunda pessoa só pode ocupar `players/b` uma vez, com seu próprio UID em `uid` e a hora em `at`. O jogo observa somente `players/b/at`. As regras não concedem leitura dos UIDs.
- A rodada usa `moves/0`, `moves/1` `moves/2` ou, só com saldo zero, `moves/3`. Cada lado grava em seu próprio filho `a` ou `b`, de uma vez, um objeto como `{"pick":0,"power":true,"at":{".sv":"timestamp"}}`. Os valores de 0 a 3 são Água, Fogo, Planta e Terra. O booleano obrigatório `power` registra a ativação. A confirmação é o próprio horário atribuído pelo servidor. Não existe uma segunda gravação de confirmação.
- Durante a espera, o navegador consulta o horário do outro lado aproximadamente a cada 1,3 segundo. Os participantes podem saber que houve uma escolha. A leitura do par exige as duas escolhas, que não podem ser alteradas. A rodada seguinte exige o par anterior. Simultaneidade aqui significa decidir sem conhecer a escolha rival. O instante da revelação pode variar com a rede.
- Se a resposta da gravação de uma escolha se perder, o jogo tenta consultar seu horário uma vez e confere a própria escolha ao receber o par. Se a conexão falhar, use **Retomar sala** na mesma aba. O navegador verifica os recibos e reconstrói a partida pelas rodadas completas. Se uma escolha pendente ainda não tiver recibo, tenta enviar apenas a mesma escolha. As regras impedem substituição. Cada requisição tem prazo de 12 segundos.
- As regras estabelecem dois minutos para entrar e dois minutos para responder à primeira jogada de cada rodada. A sala expira 30 minutos após a criação, mesmo no meio da partida. Sair pelo botão ou mudar de modo antes do fim tenta gravar `players/closed`. Isso impede novas jogadas e entradas, mantendo a leitura das rodadas completas até a expiração. Fechar a aba, recarregar ou perder a rede pode deixar o outro jogador esperando até o limite. Após recarregar, toque em **Retomar** e depois em **Retomar sala** na aba original. A retomada não estende os prazos. Se a sessão não estiver mais disponível, criem outra sala. Não há vitória por abandono.

## Verificação pendente no Firebase

Use identidades anônimas distintas e dados de teste em um banco dedicado e bloqueado. Verifique permissões com o simulador de regras do console quando aplicável e depois com clientes reais sem privilégios administrativos. Gravações feitas pelo administrador do console não comprovam a restrição.

- [ ] Confirmar a compilação, o campo de autenticação anônima, a resolução de `.sv` em relação a `now` e as chamadas REST no navegador, inclusive as permissões de origem e chave.
- [ ] Negar leituras e gravações sem autenticação. Impedir a listagem de salas e a leitura de `players`, dos UIDs e da sala inteira. Negar entrada do próprio criador como convidado. Disputar a segunda vaga com duas contas e aceitar só uma. Negar a terceiros inclusive os horários e as rodadas completas.
- [ ] Negar leitura antecipada tanto da rodada quanto do objeto e do conteúdo de `pick` e `power` do rival. Conferir se o horário fica legível aos participantes. Negar jogada em nome do outro, regravação, exclusão, campos extras, valores inválidos, gravação parcial, rodada fora de ordem, poder repetido, quarta rodada com placar desigual e qualquer quinta rodada. Permitir a quarta com placar igual e poder ainda válido. Incluir tentativas de atualização de vários caminhos de uma só vez.
- [ ] Testar expiração de entrada, resposta e sala. Testar saída, falha de conexão e término das três rodadas. Confirmar o fluxo em dois aparelhos.

## Limites e privacidade

- Não há chat, cadastro nominal, anúncios ou coleta de contatos. O Firebase cria uma conta anônima a cada tentativa de entrar ou criar sala. O banco armazena identificadores técnicos, horários e jogadas. Para permitir retomada após recarga, a versão 2 usa sessionStorage da aba para o token de identidade anônima, dados da sala e escolha própria pendente. Não guarda token de renovação. O jogo deixa de aceitar a sessão após 30 minutos e a remove ao terminar, sair ou esquecer. Sem acesso ao armazenamento, a retomada só funciona enquanto a página permanecer aberta. Scripts da mesma origem podem acessar esses dados. Use uma origem confiável, sem scripts de terceiros, e não duplique uma aba de jogo para criar o rival. O provedor pode processar IP e metadados técnicos. Não compartilhe URLs de requisições autenticadas nem logs com tokens.
- Quem tiver o código pode ocupar a segunda vaga livre. Compartilhe em particular. A expiração não apaga registros. Remova salas antigas e contas anônimas pelo console. Antes de ampliar o uso, planeje limpeza automática, controle de abuso e monitore cotas e custos.
- **Ranking experimental local** por vitórias de cada criatura nas rodadas, somando os dois modos. Pode ser alterado ou apagado pelo navegador. Um cliente modificado pode exibir resultados falsos, automatizar partidas, combinar vitórias ou abandonar. As regras limitam as jogadas, mas não certificam o resultado. Para competição seria necessário validar e contabilizar resultados em servidor confiável.

## Testes locais e atualização do HTML

1. Com Node.js 22 ou superior já disponível, rode `node --test test.cjs` na raiz. A suíte cobre 64 combinações de cartas e poderes, 65.536 históricos regulares, placares, códigos, operações REST simuladas, prazos, resposta perdida e verificações das regras. Não requer pacotes externos.
2. Para regenerar o arquivo avulso após alterações na pasta docs, rode `node build.cjs`. A geração deixa o Firebase desativado nesse HTML.
3. Opcionalmente, com Playwright e Chromium já disponíveis, rode `node tests/browser.cjs`. Se precisar apontar para um executável existente no Linux, use por exemplo `CHROMIUM_PATH=/usr/bin/chromium node tests/browser.cjs`. O teste intercepta as requisições, usa arquivos locais e simula duas sessões. As credenciais de teste são fictícias.

**Alcance dos testes.** A leitura estática confere a estrutura do JSON. O modelo em tests/simulation.cjs avalia expressões locais em JavaScript com uma aproximação das operações GET e PUT, identidades, horários e herança de permissões usadas pelo jogo. Não reproduz o compilador, toda a semântica de regras, atualizações multipath, concorrência do servidor nem a rede real. Use apenas arquivos de regras confiáveis. Nenhum teste local substitui a lista de validação acima.
