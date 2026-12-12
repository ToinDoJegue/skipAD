// Teste do bookmarklet num player que imita o do YouTube.
// Uso: npm run build && npm test   (precisa do Playwright: npm i -D playwright)
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const raiz = path.join(__dirname, "..");
const bm = fs.readFileSync(path.join(raiz, "bookmarklet.txt"), "utf8").trim();
const codigo = decodeURIComponent(bm.replace(/^javascript:/, ""));

// Página falsa com a mesma estrutura que o script procura no YouTube.
const HTML = `<!doctype html><html><head><title>yt mock</title></head><body style="margin:0;height:2000px">
<div id="masthead-ad" style="height:50px">BANNER</div>
<ytd-rich-item-renderer id="feedad"><div id="content"><ytd-ad-slot-renderer>AD</ytd-ad-slot-renderer></div></ytd-rich-item-renderer>
<ytd-rich-item-renderer id="feedok"><div id="content">VIDEO NORMAL</div></ytd-rich-item-renderer>
<div id="movie_player" class="html5-video-player" style="width:640px;height:360px;background:#000">
  <div class="html5-video-container"><video class="video-stream html5-main-video"></video></div>
  <div class="ytp-ad-overlay-container">OVERLAY</div>
</div>
<script>
  window.__cliquesNoPlayer = 0;
  document.addEventListener("click", e => {
    if (!e.target.closest || !e.target.closest("#yt-skipper-pill")) window.__cliquesNoPlayer++;
  }, true);
</script>
</body></html>`;

let falhas = 0;
function ok(cond, msg) {
  console.log((cond ? "  ✔ " : "  ✘ ") + msg);
  if (!cond) falhas++;
}
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
  const erros = [];
  page.on("pageerror", (e) => erros.push(e.message));

  await page.route("https://www.youtube.com/**", (r) =>
    r.fulfill({
      contentType: "text/html",
      // Mesmo tipo de CSP do YouTube: Trusted Types obrigatório.
      headers: { "Content-Security-Policy": "require-trusted-types-for 'script'" },
      body: HTML,
    })
  );
  await page.route("https://www.google.com/**", (r) =>
    r.fulfill({ contentType: "text/html", body: "<title>Google</title>google" })
  );
  await page.goto("https://www.youtube.com/watch?v=teste");

  const rodar = () => page.evaluate(codigo);
  const vid = () =>
    page.evaluate(() => {
      const v = document.querySelector("#movie_player video");
      return { rate: v.playbackRate, muted: v.muted };
    });
  const setAd = (on) =>
    page.evaluate((on) => document.querySelector("#movie_player").classList.toggle("ad-showing", on), on);

  console.log("Modo discreto (padrão)");
  await rodar();
  ok(await page.$("#yt-skipper-pill"), "pílula criada");
  ok(!(await page.$("#yt-skipper-style")), "nenhum CSS injetado");
  ok(await page.evaluate(() => getComputedStyle(document.querySelector("#masthead-ad")).display !== "none"), "banner continua na página (não chama atenção)");
  await page.click("#yt-skipper-pill button[title='Velocidade 2x']");
  await setAd(true);
  await espera(30);
  let d = await vid();
  ok(d.muted && d.rate === 1, "anúncio: só mudo, em 1x (" + JSON.stringify(d) + ")");
  await page.evaluate(() => (document.querySelector("#movie_player video").playbackRate = 2));
  await espera(30);
  ok((await vid()).rate === 1, "anúncio fica em 1x mesmo se algo mudar a velocidade");
  await setAd(false);
  await espera(30);
  d = await vid();
  ok(!d.muted && d.rate === 2, "fim do anúncio: som volta e vídeo em 2x");
  await page.click("#yt-skipper-pill button[title='Velocidade 1x']");

  console.log("Nível ⚡2x");
  const nivelBtn = "#yt-skipper-pill button[data-ytsk='nivel']";
  await page.click(nivelBtn);
  ok((await page.textContent(nivelBtn)) === "⚡2x", "um clique: botão mostra ⚡2x");
  ok(!(await page.$("#yt-skipper-style")), "2x não esconde nada (sem CSS)");
  await page.click("#yt-skipper-pill button[title='Velocidade 1.5x']");
  await setAd(true);
  await espera(30);
  d = await vid();
  ok(d.muted && d.rate === 2, "anúncio: mudo em 2x (" + JSON.stringify(d) + ")");
  await setAd(false);
  await espera(30);
  d = await vid();
  ok(!d.muted && d.rate === 1.5, "fim do anúncio: som volta e vídeo em 1.5x");
  await page.click("#yt-skipper-pill button[title='Velocidade 1x']");

  console.log("Turbo ⚡16x");
  await page.click(nivelBtn);
  ok((await page.textContent(nivelBtn)) === "⚡16x", "dois cliques: botão mostra ⚡16x");
  ok(await page.evaluate(() => localStorage.getItem("__ytSkipperAdLevel") === "2"), "nível salvo");
  ok(await page.evaluate(() => getComputedStyle(document.querySelector("#masthead-ad")).display === "none"), "banner do topo escondido");
  ok(await page.evaluate(() => getComputedStyle(document.querySelector("#feedad")).display === "none"), "card de anúncio no feed escondido");
  ok(await page.evaluate(() => getComputedStyle(document.querySelector("#feedok")).display !== "none"), "card normal continua visível");
  ok(await page.evaluate(() => getComputedStyle(document.querySelector(".ytp-ad-overlay-container")).display === "none"), "overlay de anúncio escondido");

  console.log("Velocidade");
  await page.click("#yt-skipper-pill button[title='Velocidade 2x']");
  ok((await vid()).rate === 2, "botão 2x aplica 2x no vídeo");
  ok(await page.evaluate(() => localStorage.getItem("__ytSkipperSpeed") === "2"), "velocidade salva");
  await page.evaluate(() => (document.querySelector("#movie_player video").playbackRate = 1));
  await espera(50);
  ok((await vid()).rate === 2, "YouTube reseta para 1x → volta para 2x na hora (ratechange)");

  console.log("Anúncio (som ligado antes)");
  await setAd(true);
  await espera(30); // MutationObserver reage sem esperar o intervalo de 500 ms
  let s = await vid();
  ok(s.muted && s.rate === 16, "anúncio: mudo + 16x em menos de 30 ms (" + JSON.stringify(s) + ")");
  await page.evaluate(() => (document.querySelector("#movie_player video").muted = false));
  await espera(30);
  ok((await vid()).muted, "desmutar durante o anúncio → volta a ficar mudo");
  await setAd(false);
  await espera(30);
  s = await vid();
  ok(!s.muted && s.rate === 2, "fim do anúncio: som volta e velocidade volta para 2x");

  console.log("Anúncio (já estava mudo)");
  await page.evaluate(() => (document.querySelector("#movie_player video").muted = true));
  await setAd(true);
  await espera(30);
  await setAd(false);
  await espera(30);
  ok((await vid()).muted, "continua mudo depois do anúncio (respeita o usuário)");
  await page.evaluate(() => (document.querySelector("#movie_player video").muted = false));

  console.log("YouTube troca o <video> durante o anúncio");
  await setAd(true);
  await page.evaluate(() => {
    const c = document.querySelector(".html5-video-container");
    c.replaceChildren();
    const v = document.createElement("video");
    v.className = "video-stream html5-main-video";
    c.appendChild(v);
  });
  await espera(600);
  s = await vid();
  ok(s.muted && s.rate === 16, "vídeo novo também fica mudo + 16x");
  await setAd(false);
  await espera(30);
  s = await vid();
  ok(!s.muted && s.rate === 2, "e volta ao normal no fim");
  ok(await page.evaluate(() => window.__ytSkipper.estado().anunciosAcelerados === 5), "contador = 5 anúncios");

  console.log("Arrastar (mouse)");
  const h = await page.$("#yt-skipper-pill span");
  const b = await h.boundingBox();
  await page.mouse.move(b.x + 3, b.y + 3);
  await page.mouse.down();
  await page.mouse.move(100, 100, { steps: 5 });
  await page.mouse.move(-500, -500, { steps: 5 }); // tenta sair da tela
  await page.mouse.up();
  const r = await page.evaluate(() => document.querySelector("#yt-skipper-pill").getBoundingClientRect().toJSON());
  ok(r.left >= 0 && r.top >= 0, "não sai da tela (" + Math.round(r.left) + "," + Math.round(r.top) + ")");
  ok(await page.evaluate(() => !!localStorage.getItem("__ytSkipperPos")), "posição salva");

  console.log("Tela cheia");
  await page.evaluate(() => document.querySelector("#movie_player").requestFullscreen());
  await espera(200);
  ok(await page.evaluate(() => !!document.querySelector("#movie_player #yt-skipper-pill")), "pílula vai para dentro do player");
  await page.evaluate(() => document.exitFullscreen());
  await espera(200);
  ok(await page.evaluate(() => document.querySelector("#yt-skipper-pill").parentNode === document.body), "e volta ao sair");

  console.log("Liga/desliga");
  await rodar();
  ok(!(await page.$("#yt-skipper-pill")), "rodar de novo desliga (sem alert)");
  ok(!(await page.$("#yt-skipper-style")), "CSS removido");
  ok((await vid()).rate === 1, "vídeo volta para 1x");
  ok(await page.evaluate(() => !window.__ytSkipper), "estado global limpo");
  await setAd(true);
  await espera(600);
  ok(!(await vid()).muted, "desligado não mexe mais em anúncio");
  await setAd(false);
  await rodar();
  await espera(50);
  ok((await vid()).rate === 2, "religado lembra 2x");
  ok(await page.$("#yt-skipper-style"), "religado lembra o turbo");
  await page.click("#yt-skipper-pill button[data-ytsk='nivel']");
  ok(!(await page.$("#yt-skipper-style")), "mais um clique volta ao discreto e remove o CSS na hora");
  ok((await page.textContent(nivelBtn)) === "⚡", "botão volta a mostrar ⚡");
  await page.click("#yt-skipper-pill button[title^='Desligar']");
  ok(!(await page.$("#yt-skipper-pill")), "botão ✕ desliga");

  console.log("Cliques");
  ok((await page.evaluate(() => window.__cliquesNoPlayer)) === 0, "nenhum clique fora da pílula foi disparado");
  ok(!/\.click\(|dispatchEvent/.test(codigo), "código não contém .click() nem dispatchEvent");

  console.log("Modo pânico");
  await rodar();
  await page.click("#yt-skipper-pill button:has-text('🚨')");
  for (let i = 0; i < 3; i++) await page.keyboard.press("Escape");
  await page.waitForURL("https://www.google.com/**", { timeout: 3000 }).catch(() => {});
  ok(page.url().startsWith("https://www.google.com"), "ESC 3x vai para o Google");

  ok(erros.length === 0, "sem erros de JavaScript na página" + (erros.length ? ": " + erros.join(" | ") : ""));
  await browser.close();
  console.log(falhas ? `\n${falhas} falha(s)` : "\nTudo certo");
  process.exit(falhas ? 1 : 0);
})();
