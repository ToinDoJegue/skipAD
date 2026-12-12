// Teste do controle remoto: aba "YouTube" (com o mesmo COOP do site real)
// abre outra aba, e o player dessa aba controla o YouTube.
// Uso: npm run build && node test/test-remote.js
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const bm = fs.readFileSync(path.join(__dirname, "..", "bookmarklet.txt"), "utf8").trim();
const codigo = decodeURIComponent(bm.replace(/^javascript:/, ""));

const MUSICAS = [
  ["Música Um", "Banda A"],
  ["Música Dois", "Banda B"],
  ["Música Três", "Banda C"],
  ["Música Quatro", "Banda D"],
];

const YT = `<!doctype html><html><head><meta charset="utf-8"><title>mock - YouTube</title></head><body>
<div id="movie_player" class="html5-video-player" style="position:relative;width:640px;height:360px;background:#000">
  <div class="html5-video-container"><video class="html5-main-video"></video></div>
</div>
<ytd-playlist-panel-renderer id="playlist">
${MUSICAS.map(
  ([t, c], i) =>
    `<ytd-playlist-panel-video-renderer${i === 0 ? " selected" : ""}><span id="video-title" title="${t}">${t}</span><span id="byline">${c}</span></ytd-playlist-panel-video-renderer>`
).join("")}
</ytd-playlist-panel-renderer>
<script>
  // API do player, como a do YouTube (#movie_player.playVideo() etc.)
  const p = document.querySelector("#movie_player");
  const nomes = ${JSON.stringify(MUSICAS)};
  window.__chamadas = [];
  let idx = 0, estado = 1, vol = 50, mudo = false;
  const reg = (n, a) => window.__chamadas.push(n + (a === undefined ? "" : "(" + a + ")"));
  const selecionar = () => document.querySelectorAll("ytd-playlist-panel-video-renderer").forEach((e, i) => e.toggleAttribute("selected", i === idx));
  Object.assign(p, {
    getPlayerState: () => estado,
    playVideo: () => { reg("playVideo"); estado = 1; },
    pauseVideo: () => { reg("pauseVideo"); estado = 2; },
    nextVideo: () => { reg("nextVideo"); idx = Math.min(idx + 1, nomes.length - 1); selecionar(); },
    previousVideo: () => { reg("previousVideo"); idx = Math.max(idx - 1, 0); selecionar(); },
    playVideoAt: (i) => { reg("playVideoAt", i); idx = i; selecionar(); },
    getVolume: () => vol,
    setVolume: (v) => { reg("setVolume", v); vol = v; },
    isMuted: () => mudo,
    mute: () => { reg("mute"); mudo = true; },
    unMute: () => { reg("unMute"); mudo = false; },
    getVideoData: () => ({ title: nomes[idx][0], author: nomes[idx][1], video_id: "id" + idx }),
    getPlaylist: () => nomes.map((_, i) => "id" + i),
    getPlaylistIndex: () => idx,
  });
</script></body></html>`;

// Site qualquer, com CSS "agressivo" para ver se o player resiste.
const SITE = `<!doctype html><html><head><meta charset="utf-8"><title>Meu trabalho</title>
<style>button{background:green;padding:30px;font-size:40px} div{margin:15px;color:blue} input{display:none}</style>
</head><body><h1>Página de trabalho</h1></body></html>`;

let falhas = 0;
function ok(cond, msg) {
  console.log((cond ? "  ✔ " : "  ✘ ") + msg);
  if (!cond) falhas++;
}
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1100, height: 750 } });
  const erros = [];
  await context.route("https://www.youtube.com/**", (r) =>
    r.fulfill({
      contentType: "text/html; charset=utf-8",
      headers: {
        "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
        "Content-Security-Policy": "require-trusted-types-for 'script'",
      },
      body: YT,
    })
  );
  await context.route("https://example.org/**", (r) => r.fulfill({ contentType: "text/html; charset=utf-8", body: SITE }));

  console.log("Por que não dá para abrir o YouTube a partir de outra aba");
  const outra = await context.newPage();
  await outra.goto("https://example.org/");
  const [ytPopup] = await Promise.all([
    context.waitForEvent("page"),
    outra.evaluate(() => {
      window.__ref = window.open("https://www.youtube.com/watch?v=x", "yt");
    }),
  ]);
  await ytPopup.waitForLoadState();
  await espera(300);
  ok(await outra.evaluate(() => window.__ref.closed), "COOP do YouTube corta a ligação (a referência aparece fechada)");
  ok(await ytPopup.evaluate(() => window.opener === null), "e o YouTube não enxerga quem abriu");
  await ytPopup.close();

  console.log("Sem pareamento");
  await outra.evaluate(codigo);
  await espera(300);
  ok(/não foi aberta pelo YouTube/.test(await outra.textContent("#skipad-remoto")), "explica como abrir pelo 🎛");
  await outra.close();

  console.log("Abrindo pelo 🎛 no YouTube");
  const yt = await context.newPage();
  yt.on("pageerror", (e) => erros.push("yt: " + e.message));
  await yt.goto("https://www.youtube.com/watch?v=abc&list=PL1");
  await yt.evaluate(codigo);
  await yt.click("#yt-skipper-pill button[data-ytsk='remoto']");
  await yt.fill("#yt-skipper-pill input[data-ytsk='remoto-url']", "example.org");
  const [rem] = await Promise.all([context.waitForEvent("page"), yt.keyboard.press("Enter")]);
  rem.on("pageerror", (e) => erros.push("remoto: " + e.message));
  await rem.waitForLoadState();
  ok(rem.url().startsWith("https://example.org"), "abriu o site digitado (" + rem.url() + ")");
  ok(await rem.evaluate(() => window.opener !== null && !window.opener.closed), "ligação com o YouTube mantida");
  ok(await rem.evaluate(() => window.name.startsWith("skipad-remote:")), "aba recebeu o nome de pareamento");

  await rem.evaluate(codigo);
  const titulo = () => rem.evaluate(() => document.querySelector("#skipad-remoto > div:nth-child(2)").textContent);
  await rem.waitForFunction(() => /Música Um/.test(document.querySelector("#skipad-remoto").textContent), null, { timeout: 4000 }).catch(() => {});
  ok((await titulo()) === "Música Um", "mostra a música atual: " + (await titulo()));
  const linhas = () => rem.$$eval("#skipad-remoto [data-skipad='lista'] > div", (ds) => ds.map((d) => d.textContent));
  const l = await linhas();
  ok(l.length === 4 && /Música Três/.test(l[2]) && /Banda C/.test(l[2]), "playlist com 4 músicas e artistas");
  ok(/^▶/.test(l[0]), "atual marcada na playlist");
  ok(await rem.evaluate(() => getComputedStyle(document.querySelector("[data-skipad='volume']")).display !== "none"), "CSS do site não esconde o volume");
  ok(await rem.evaluate(() => document.querySelector("[data-skipad='play']").getBoundingClientRect().width <= 50), "CSS do site não deforma os botões");

  const chamadas = () => yt.evaluate(() => window.__chamadas.slice());
  const limpar = () => yt.evaluate(() => (window.__chamadas = []));

  console.log("Comandos");
  await limpar();
  await rem.click("[data-skipad='proxima']");
  await espera(500);
  ok((await chamadas()).includes("nextVideo"), "⏭ chama nextVideo no YouTube");
  ok((await titulo()) === "Música Dois", "título atualiza: " + (await titulo()));
  await rem.click("[data-skipad='anterior']");
  await espera(500);
  ok((await chamadas()).includes("previousVideo"), "⏮ chama previousVideo");
  await rem.click("#skipad-remoto [data-skipad='lista'] > div:nth-child(3)");
  await espera(500);
  ok((await chamadas()).includes("playVideoAt(2)"), "clicar na 3ª música chama playVideoAt(2)");
  ok((await titulo()) === "Música Três", "toca a música clicada");
  ok(/^▶/.test((await linhas())[2]), "playlist marca a música clicada");
  await rem.click("[data-skipad='play']");
  await espera(500);
  ok((await chamadas()).includes("pauseVideo"), "⏯ pausa");
  ok((await rem.textContent("[data-skipad='play']")) === "❚❚" === false, "botão vira ▶ quando pausado");
  await rem.click("[data-skipad='play']");
  await espera(500);
  ok((await chamadas()).includes("playVideo"), "⏯ toca de novo");

  console.log("Volume");
  await rem.focus("[data-skipad='volume']");
  await rem.keyboard.press("End");
  await espera(600);
  ok((await chamadas()).includes("setVolume(100)"), "slider no máximo → setVolume(100)");
  await rem.keyboard.press("Home");
  await espera(600);
  ok((await chamadas()).includes("setVolume(0)"), "slider no mínimo → setVolume(0)");
  await rem.click("[data-skipad='mudo']");
  await espera(500);
  ok((await chamadas()).some((c) => c === "mute" || c === "unMute"), "🔊 alterna mudo");

  console.log("Anúncio na aba do YouTube");
  await yt.evaluate(() => document.querySelector("#movie_player").classList.add("ad-showing"));
  await espera(1300);
  ok(/Anúncio tocando/.test(await rem.textContent("#skipad-remoto")) && (await rem.isVisible("text=Anúncio tocando")), "player avisa que é anúncio");
  ok((await titulo()) === "Música Três", "e continua mostrando a música, não o anúncio");
  await yt.evaluate(() => document.querySelector("#movie_player").classList.remove("ad-showing"));

  console.log("Minimizar no quadradinho vermelho");
  await rem.click("#skipad-remoto button[title='Minimizar']");
  ok(!(await rem.$("#skipad-remoto")) && (await rem.isVisible("#skipad-remoto-mini")), "vira quadradinho");
  ok(await rem.evaluate(() => getComputedStyle(document.querySelector("#skipad-remoto-mini")).backgroundColor === "rgb(255, 0, 0)"), "quadradinho vermelho");
  await limpar();
  await rem.click("#skipad-remoto-mini", { position: { x: 15, y: 30 } });
  await espera(500);
  ok((await chamadas()).some((c) => c === "pauseVideo" || c === "playVideo"), "clicar no quadradinho toca/pausa");
  const mini = await rem.$("#skipad-remoto-mini");
  const b = await mini.boundingBox();
  await rem.mouse.move(b.x + 20, b.y + 25);
  await rem.mouse.down();
  await rem.mouse.move(200, 150, { steps: 6 });
  await rem.mouse.up();
  const b2 = await mini.boundingBox();
  ok(Math.abs(b2.x - (200 - 20)) < 3 && Math.abs(b2.y - (150 - 25)) < 3, "quadradinho arrasta");
  await rem.click("#skipad-remoto-mini [data-skipad='expandir']");
  ok(await rem.isVisible("#skipad-remoto"), "⤢ abre o player de novo");
  await rem.reload();
  await rem.evaluate(codigo);
  await espera(300);
  const b3 = await (await rem.$("#skipad-remoto")).boundingBox();
  ok(Math.abs(b3.x - 180) < 3 && Math.abs(b3.y - 125) < 3, "posição e estado lembrados ao recarregar o site");

  console.log("Segurança");
  await limpar();
  await rem.evaluate(() => window.opener.postMessage({ skipad: "cmd", token: "errado", cmd: "proxima" }, "https://www.youtube.com"));
  await espera(400);
  ok(!(await chamadas()).includes("nextVideo"), "comando com token errado é ignorado");

  console.log("YouTube recarregado sem o skipAD");
  await yt.reload();
  await espera(3500);
  ok(/Esperando a aba do YouTube/.test(await rem.textContent("#skipad-remoto")), "player avisa para ativar o skipAD lá");
  await yt.evaluate(codigo);
  await espera(1500);
  ok((await titulo()) === "Música Um", "volta a funcionar sozinho depois de ativar (mesmo token na aba)");

  if (process.env.CAPTURAS) {
    await rem.screenshot({ path: path.join(process.env.CAPTURAS, "remoto-aberto.png") });
    await rem.click("#skipad-remoto button[title='Minimizar']");
    await rem.screenshot({ path: path.join(process.env.CAPTURAS, "remoto-mini.png") });
    await rem.click("#skipad-remoto-mini [data-skipad='expandir']");
  }

  console.log("Fechar");
  await rem.click("#skipad-remoto button[title='Fechar o controle']");
  ok(!(await rem.$("#skipad-remoto")) && !(await rem.$("#skipad-remoto-mini")), "✕ remove o player");
  ok(!/\.click\(|dispatchEvent/.test(codigo), "nenhum .click() ou dispatchEvent no código");

  ok(erros.length === 0, "sem erros de JavaScript" + (erros.length ? ": " + erros.join(" | ") : ""));
  await browser.close();
  console.log(falhas ? `\n${falhas} falha(s)` : "\nTudo certo");
  process.exit(falhas ? 1 : 0);
})();
