# skipAD — YouTube Helper

Bookmarklet que acelera (16x) e silencia anúncios em vídeo do YouTube e esconde banners e anúncios do feed. **Não faz nenhum clique simulado**: só mexe na velocidade e no mudo do próprio `<video>` e esconde elementos com CSS.

## Instalar

1. Rode `npm install && npm run build` (ou use o `bookmarklet.txt` já gerado).
2. Crie um favorito no navegador e cole todo o conteúdo de `bookmarklet.txt` no campo **URL**.
3. Abra o YouTube e clique no favorito. Clique de novo para desligar.

## O que faz

- Anúncio em vídeo: fica mudo e roda a 16x (um anúncio de 30 s passa em ~2 s); no fim, som e velocidade voltam como estavam.
- Esconde banner do topo, cards de anúncio no feed, anúncios ao lado do vídeo e overlays sobre o player.
- Pílula arrastável (mouse ou toque) com velocidades 1x–3x, contador de anúncios acelerados, modo pânico (🚨: ESC 3x sai para o Google) e ✕ para desligar. Velocidade, posição e preferências ficam salvas.
- Aparece também em tela cheia.

## Testes

```
npm install && npx playwright install chromium
npm run build && npm test
```

O teste roda o bookmarklet num player que imita o do YouTube (com Trusted Types, como o site real) e confere anúncio, troca de vídeo, velocidade, arrasto, tela cheia, liga/desliga, modo pânico e que nenhum clique é disparado.
