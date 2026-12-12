# skipAD — YouTube Helper

Bookmarklet que silencia anúncios em vídeo do YouTube (e, se você quiser, acelera para 2x ou 16x e esconde banners). **Não faz nenhum clique simulado**: só mexe no mudo e na velocidade do próprio `<video>`.

## Instalar

1. Rode `npm install && npm run build` (ou use o `bookmarklet.txt` já gerado).
2. Crie um favorito no navegador e cole todo o conteúdo de `bookmarklet.txt` no campo **URL**.
3. Abra o YouTube e clique no favorito. Clique de novo para desligar.
   Ao trocar para uma versão nova, não precisa recarregar a página: a versão antiga é desligada e a nova abre no lugar.

## O que faz

- **Botão ⚡ (velocidade do anúncio)** — cada clique passa para o próximo nível:
  - **⚡ discreto (padrão):** o anúncio fica mudo e toca em 1x. Nada da página é escondido. É o nível que o detector de bloqueador do YouTube menos percebe.
  - **⚡2x:** o anúncio fica mudo e toca em 2x. Nada é escondido. O YouTube não deixa mudar a velocidade de anúncio, então isso é um pouco mais fácil de perceber.
  - **⚡16x turbo:** anúncio a 16x e banners, anúncios do feed e overlays escondidos. O YouTube costuma mostrar a tela "Bloqueadores de anúncios violam os Termos de Serviço", principalmente em contas logadas.
- **Botão 🙈 (cobrir anúncio, ligado por padrão):** durante o anúncio o vídeo fica borrado e escurecido, com um aviso por cima ("Anúncio silenciado" ou "Pulando anúncio (2x)…"). O botão "Pular" do YouTube continua nítido e clicável; o script nunca clica nele, quem clica é você. Se a pílula estiver em cima do "Pular", ela sobe sozinha até o anúncio acabar. Clique em 🙈 para virar 👁 e ver o anúncio normalmente.
- No fim do anúncio, som e velocidade voltam como estavam.
- Pílula arrastável (mouse ou toque) com velocidades 1x–3x, contador de anúncios, ⚡ velocidade do anúncio, 🙈 cobrir anúncio, modo pânico (🚨: ESC 3x sai para o Google) e ✕ para desligar. Preferências e posição ficam salvas.
- Aparece também em tela cheia. Nenhum clique é simulado.

## 🎛 Controle remoto (player em outra aba)

O mesmo favorito vira um player quando é clicado num site que não é o YouTube: mostra a música atual, ⏮ ⏯ ⏭, volume, a playlist (clique numa música para tocar) e minimiza para um quadradinho vermelho com play (clique para tocar/pausar, arraste para mover, ⤢ para abrir).

1. Na aba do YouTube, com o skipAD ativo, clique em 🎛 na pílula, digite o site em que você vai ficar (ex.: `wikipedia.org`) e aperte Enter.
2. Na aba que abriu, clique no favorito do skipAD. O player aparece e já controla o YouTube.

Precisa ser nessa ordem: o YouTube envia o cabeçalho `Cross-Origin-Opener-Policy: same-origin-allow-popups`, que faz o navegador cortar a ligação quando outra aba abre o YouTube. Quando é o YouTube que abre a outra aba, a ligação continua. Se você navegar nessa aba para um site que também usa essa proteção, a ligação é cortada e o player avisa; é só abrir de novo pelo 🎛.

A aba do YouTube executa os comandos pela API do próprio player (`playVideo`, `nextVideo`, `setVolume`, `playVideoAt`…), sem cliques. Só aceita comandos da aba que ela mesma abriu (código secreto no nome da aba). Se você recarregar o YouTube, clique no favorito lá de novo e o player volta a funcionar sozinho.

## Testes

```
npm install && npx playwright install chromium
npm run build && npm test   # test/test.js e test/test-remote.js
```

O `test/test.js` roda o bookmarklet num player que imita o do YouTube (com Trusted Types, como o site real) e confere anúncio, troca de vídeo, velocidade, arrasto, tela cheia, liga/desliga, modo pânico e que nenhum clique é disparado.

O `test/test-remote.js` abre uma aba "YouTube" com o mesmo cabeçalho COOP do site real, abre a aba de controle pelo 🎛 e confere música atual, playlist, ⏮ ⏯ ⏭, volume, mudo, aviso de anúncio, quadradinho minimizado, segurança do pareamento e que abrir o YouTube a partir de outra aba realmente não funciona.
