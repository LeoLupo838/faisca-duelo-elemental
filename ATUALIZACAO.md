# Faísca v2 • revisão e atualização do GitHub Pages

O pacote foi preparado para `LeoLupo838/faisca-duelo-elemental`. O código-base e os testes foram comparados com os arquivos da branch padrão. A configuração do projeto publicado é diferente da amostra local. **Não substitua nem remova docs/config.js.** O patch e o ZIP de atualização não contêm esse arquivo. Nenhuma publicação ou modificação do Firebase foi realizada nesta revisão.

## Arquivos para revisão

| Caminho | Alteração |
| --- | --- |
| docs/core.js | Resolução de empates, controle de gasto, validação do histórico e fim da partida. |
| docs/app.js | Botão de poder, escolhas da CPU, revelação, histórico, extra, retomada na aba e proteção contra repetir a contagem durante a retomada. |
| docs/online.js | Caminho roomsV2, gravação conjunta, validação do par, recibo próprio e retomada com a mesma identidade. |
| docs/index.html | Regras em português, controles, aviso de rodada extra e versão nos endereços dos recursos. |
| docs/style.css | Estados do poder, rodada extra e ajustes para celulares. |
| database.rules.json | Regras de transição e validação da versão 2, detalhadas abaixo. |
| build.cjs | Incorporar recursos com sufixo de versão ao HTML local sem ler a configuração real. |
| Faisca-local.html | Arquivo independente regenerado, com online desativado. |
| test.cjs | Combinações, históricos, permissões simuladas, versões, repetição e retomada. |
| tests/browser.cjs | Interações por toque, duas sessões, falhas de rede e recarga. |
| tests/simulation.cjs | Permite iniciar a simulação com uma sala antiga já criada. |
| README.md | Regras, configuração, dados da aba, testes e limites. |
| ATUALIZACAO.md | Novo guia de revisão, publicação futura e reversão. |

## Regras que mudam

- A raiz continua fechada. Em `rooms/$code/players`, a permissão de criar uma sala antiga passa a `false`. As permissões específicas de entrada em sala já criada, fechamento, leituras e movimentos v1 permanecem como antes. Uma partida antiga em andamento pode terminar no cliente antigo até expirar. Não converta nem copie os dados. Quem recarregar no cliente novo deve criar outra sala.
- O ramo novo `roomsV2/$code` mantém autenticação anônima, duas identidades distintas, acesso restrito, horários do servidor e prazos da v1. As leituras de presença e confirmação continuam restritas aos participantes e somente ao horário. O par completo fica legível aos participantes quando ambos gravaram. Não existe leitura antecipada do poder ou da carta do rival.
- Cada posição em `moves/0` até `moves/3` aceita uma única gravação pelo dono, contendo exatamente `pick`, `power` e `at`. O campo power deve ser booleano. A partir da segunda rodada, um novo uso só é admitido se todos os valores anteriores desse jogador forem falsos. Não existe contador editável pelo cliente.
- Para `moves/3`, cada regra de gravação verifica também a soma do saldo das três rodadas anteriores. Em cada par, a diferença entre a carta B e a carta A igual a 1 ou −3 dá um ponto a A. Se for −1 ou 3, dá um ponto a B. No resto, só o uso exclusivo do poder pontua. Saldo diferente de zero impede a extra. Não há permissão para `moves/4` ou posteriores.

## Ordem segura para uma futura atualização

1. Registre o commit atual do Pages, a origem de publicação em Settings → Pages e uma cópia das regras efetivamente ativas no console. O JSON do repositório pode divergir do banco. Confira se o banco é exclusivo do jogo, se não há concessões amplas em caminhos superiores e se `roomsV2` está livre. Se houver diferenças, revise a integração antes de substituir regras.
2. Crie uma branch de revisão a partir da versão em produção. Com o patch salvo fora do repositório, rode `git apply --check ../Faisca-v2.patch` e depois `git apply ../Faisca-v2.patch` na raiz. Se a checagem falhar, compare os arquivos e resolva as diferenças. Como alternativa, extraia o ZIP em outra pasta e copie somente os arquivos da tabela sobre os correspondentes. Não apague a pasta docs e não use sincronização com exclusão.
3. Confira `git status --short` e `git diff HEAD -- docs/config.js`. O segundo comando deve ficar sem saída e o arquivo deve continuar presente. Não inclua ZIP nem patch no site. Rode `node build.cjs`, `node --test test.cjs` e, se já disponível, o teste de navegador do README. O HTML local deve funcionar sem internet.
4. **Antes da mudança em produção**, valide o JSON no compilador do Firebase e em ambiente de teste isolado, bloqueado, com o mesmo provedor anônimo. Siga a lista do README. Verifique os dois lados da extra, a recusa de reuso, os campos ocultos, a retomada e a compatibilidade de v1. Nunca habilite modo de teste aberto. Se a compilação ou algum teste falhar, mantenha a publicação atual.
5. Em uma janela de manutenção, prefira aguardar as partidas antigas acabarem. Publique primeiro as regras revisadas do Realtime Database. Isso bloqueia novas salas v1 até a chegada do site novo. **Atualizar o JSON no GitHub não atualiza o Firebase.** Não faça a troca do Pages se as regras não tiverem sido aceitas.
6. Só depois aprove a atualização da branch que já alimenta o Pages. Mantenha a origem e o domínio atuais. Aguarde o deploy terminar. Recarregue a página nos dois aparelhos, ignorando cache, e confira o botão de desempate. Use uma sala nova e identidades distintas. Teste em redes diferentes.
7. Faça um duelo com três empates sem poder e use ambos na extra. O resultado final deve ser empate. Repita ativando apenas um na extra e confira os placares espelhados. Teste outra partida com gasto em uma vitória elemental, sem direito a reuso. Confirme que uma partida decidida em três não oferece extra.
8. Se houver falha, interrompa novas partidas, restaure as regras fechadas salvas e reverta a versão do Pages ao commit anterior. Confira a configuração e teste a versão anterior. As salas v2 podem ficar inacessíveis na reversão. Não abra o banco para recuperá-las. A expiração bloqueia acesso, mas não apaga registros.

## Resultados e limites desta revisão

Passaram 17 testes do Node, incluindo 64 combinações de rodada e 65.536 históricos regulares na lógica do jogo. Um subconjunto de históricos foi usado nas expressões simuladas das regras. O Chromium exercitou o HTML local com 320, 390 e 1280 pixels e dois contextos móveis com respostas REST simuladas. Foram verificados resultado em três rodadas, extra decidida e empatada, poder individual e duplo, recarga, resposta perdida na suíte Node, interrupção de envio e abandono.

O modelo em JavaScript não compila regras do Firebase. Não houve execução do emulador, conexão real ao serviço ou testes com dois telefones físicos. A retomada depende da identidade e dos dados da mesma aba, dos prazos do banco e da rede. O ranking local é experimental e manipulável.
