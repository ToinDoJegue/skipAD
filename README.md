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

## Testes

```
npm install && npx playwright install chromium
npm run build && npm test
```

O teste roda o bookmarklet num player que imita o do YouTube (com Trusted Types, como o site real) e confere anúncio, troca de vídeo, velocidade, arrasto, tela cheia, liga/desliga, modo pânico e que nenhum clique é disparado.
