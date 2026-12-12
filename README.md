# skipAD — YouTube Helper

Bookmarklet que silencia anúncios em vídeo do YouTube (e, no modo turbo, acelera a 16x e esconde banners). **Não faz nenhum clique simulado**: só mexe no mudo e na velocidade do próprio `<video>`.

## Instalar

1. Rode `npm install && npm run build` (ou use o `bookmarklet.txt` já gerado).
2. Crie um favorito no navegador e cole todo o conteúdo de `bookmarklet.txt` no campo **URL**.
3. Abra o YouTube e clique no favorito. Clique de novo para desligar.

## O que faz

- **Modo discreto (padrão):** durante o anúncio o vídeo só fica mudo. O anúncio toca inteiro, em 1x, e nada da página é escondido. É o modo que o detector de bloqueador do YouTube menos percebe.
- **Modo turbo (botão ⚡):** anúncio a 16x e banners, anúncios do feed e overlays escondidos. Mais rápido, mas o YouTube pode mostrar a tela "Bloqueadores de anúncios violam os Termos de Serviço", principalmente em contas logadas que já foram pegas.
- No fim do anúncio, som e velocidade voltam como estavam.
- Pílula arrastável (mouse ou toque) com velocidades 1x–3x, contador de anúncios, ⚡ turbo, modo pânico (🚨: ESC 3x sai para o Google) e ✕ para desligar. Preferências e posição ficam salvas.
- Aparece também em tela cheia. Nenhum clique é simulado.

## Testes

```
npm install && npx playwright install chromium
npm run build && npm test
```

O teste roda o bookmarklet num player que imita o do YouTube (com Trusted Types, como o site real) e confere anúncio, troca de vídeo, velocidade, arrasto, tela cheia, liga/desliga, modo pânico e que nenhum clique é disparado.
