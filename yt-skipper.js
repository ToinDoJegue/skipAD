/*
 * YouTube Helper (skipAD) — v9
 *
 * Nenhum clique simulado: o script nunca chama .click() nem dispara eventos
 * de mouse no player.
 *
 * Modo discreto (padrão): durante anúncios só deixa o vídeo mudo. O anúncio
 * toca inteiro, na velocidade normal, e nada da página é escondido — é o que
 * o detector de bloqueador do YouTube menos percebe.
 *
 * Botão ⚡ (cada clique passa para o próximo nível):
 *   ⚡     discreto  — anúncio mudo em 1x (padrão)
 *   ⚡2x   anúncio mudo em 2x, nada escondido; um pouco mais fácil de detectar
 *   ⚡16x  turbo     — anúncio a 16x e banners escondidos com CSS; o YouTube
 *          costuma mostrar a tela "Bloqueadores de anúncios violam os Termos
 *          de Serviço", principalmente em contas logadas.
 *
 * Botão 🙈: cobre o anúncio (vídeo borrado e escurecido + aviso). Os botões
 * do YouTube, inclusive "Pular", continuam visíveis e clicáveis — quem clica
 * é você; o script nunca clica.
 *
 * Rodar o bookmarklet de novo na mesma aba DESLIGA o helper (liga/desliga).
 * Se a versão ativa for mais antiga, ela é desligada e a nova abre no lugar.
 */
(function () {
  "use strict";

  const VERSAO = "v12";

  // Rodou de novo? Mesma versão: funciona como interruptor (desliga e sai).
  // Versão diferente: desliga a antiga e segue abrindo esta.
  if (window.__ytSkipper && typeof window.__ytSkipper.desligar === "function") {
    const mesmaVersao = window.__ytSkipper.versao === VERSAO;
    window.__ytSkipper.desligar({ silencioso: !mesmaVersao });
    if (mesmaVersao) return;
  }
  const PREFIXO = "__ytSkipper";
  const VEL_ANUNCIO = 16; // máximo aceito pelo Chrome/Firefox
  const velocidades = [1, 1.25, 1.5, 2, 2.5, 3];

  // localStorage pode falhar (modo privado, cota); nunca deixar isso quebrar o script.
  const armazenamento = {
    ler(chave) {
      try {
        return localStorage.getItem(PREFIXO + chave);
      } catch (_) {
        return null;
      }
    },
    gravar(chave, valor) {
      try {
        localStorage.setItem(PREFIXO + chave, valor);
      } catch (_) {}
    },
  };

  let velocidadeAlvo = parseFloat(armazenamento.ler("Speed")) || 1;
  if (!(velocidadeAlvo > 0 && velocidadeAlvo <= 16)) velocidadeAlvo = 1;
  let recolhido = armazenamento.ler("Collapsed") === "1";
  let panicoAtivo = armazenamento.ler("Panic") === "1";
  // Níveis do botão ⚡: velocidade do anúncio e se esconde banners com CSS.
  const NIVEIS = [
    { vel: 1, css: false, rotulo: "⚡", titulo: "Discreto: anúncio mudo em 1x (o mais difícil de detectar)" },
    { vel: 2, css: false, rotulo: "⚡2x", titulo: "Anúncio mudo em 2x (o YouTube pode perceber)" },
    { vel: VEL_ANUNCIO, css: true, rotulo: "⚡16x", titulo: "Turbo: anúncio a 16x + banners escondidos (o YouTube costuma detectar)" },
  ];
  let cobrir = armazenamento.ler("Cover") !== "0"; // 🙈 ligado por padrão
  let nivel = parseInt(armazenamento.ler("AdLevel"), 10);
  if (!(nivel >= 0 && nivel < NIVEIS.length)) {
    nivel = armazenamento.ler("Turbo") === "1" ? 2 : 0; // migra a opção da v10
  }

  // Estado do anúncio
  let anuncioAtivo = false;
  let estavaMudoAntes = false;
  let videoDoAnuncio = null;
  let anunciosAcelerados = 0;

  const limpezas = []; // funções chamadas ao desligar

  function ouvir(alvo, evento, fn, opcoes) {
    alvo.addEventListener(evento, fn, opcoes);
    limpezas.push(() => alvo.removeEventListener(evento, fn, opcoes));
  }

  // ---------------------------------------------------------------------------
  // CSS: esconde banners e anúncios da página (sem clicar em nada)
  // ---------------------------------------------------------------------------
  const estilo = document.createElement("style");
  estilo.id = "yt-skipper-style";
  estilo.textContent = [
    "#masthead-ad",
    "#player-ads",
    "ytd-ad-slot-renderer",
    "ytd-in-feed-ad-layout-renderer",
    "ytd-banner-promo-renderer",
    "ytd-statement-banner-renderer",
    "ytd-promoted-sparkles-web-renderer",
    "ytd-promoted-video-renderer",
    "ytd-display-ad-renderer",
    "ytd-compact-promoted-video-renderer",
    "ytd-action-companion-ad-renderer",
    "ytd-player-legacy-desktop-watch-ads-renderer",
    'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-ads"]',
    "ytd-rich-item-renderer:has(ytd-ad-slot-renderer)",
    "ytd-rich-section-renderer:has(ytd-statement-banner-renderer)",
    ".ytp-ad-overlay-container",
    ".ytp-ad-overlay-slot",
    ".ytp-ad-image-overlay",
  ]
    .map((s) => s + "{display:none!important}")
    .join("\n");
  function aplicarCSS() {
    if (NIVEIS[nivel].css) {
      if (!estilo.isConnected) (document.head || document.documentElement).appendChild(estilo);
    } else {
      estilo.remove();
    }
  }
  aplicarCSS();
  limpezas.push(() => estilo.remove());

  // ---------------------------------------------------------------------------
  // 🙈 Cobrir o anúncio: borra só o <video>. Os controles do anúncio (botão
  // "Pular", "Visitar anunciante") ficam fora do <video>, então continuam
  // nítidos, e o aviso tem pointer-events:none, então nenhum clique é barrado.
  // ---------------------------------------------------------------------------
  const estiloCobrir = document.createElement("style");
  estiloCobrir.id = "yt-skipper-cover-style";
  estiloCobrir.textContent =
    "#movie_player.ad-showing video,#movie_player.ad-interrupting video" +
    "{filter:blur(32px) brightness(.35) saturate(.6)!important}";
  function aplicarCobrir() {
    if (cobrir) {
      if (!estiloCobrir.isConnected) (document.head || document.documentElement).appendChild(estiloCobrir);
    } else {
      estiloCobrir.remove();
    }
  }
  aplicarCobrir();
  limpezas.push(() => estiloCobrir.remove());

  const avisoAnuncio = document.createElement("div");
  avisoAnuncio.id = "yt-skipper-ad-msg";
  Object.assign(avisoAnuncio.style, {
    position: "absolute",
    left: "50%",
    top: "42%",
    transform: "translate(-50%, -50%)",
    zIndex: "60",
    display: "none",
    flexDirection: "column",
    alignItems: "center",
    gap: "6px",
    maxWidth: "80%",
    padding: "14px 20px",
    borderRadius: "12px",
    background: "rgba(0, 0, 0, 0.55)",
    color: "#fff",
    font: "500 18px Roboto, Arial, sans-serif",
    textAlign: "center",
    pointerEvents: "none",
    userSelect: "none",
  });
  const avisoTitulo = document.createElement("div");
  const avisoDica = document.createElement("div");
  Object.assign(avisoDica.style, { fontSize: "13px", fontWeight: "400", color: "#ccc" });
  avisoDica.textContent = "Se aparecer o botão “Pular” do YouTube, é só clicar nele.";
  avisoAnuncio.append(avisoTitulo, avisoDica);
  limpezas.push(() => avisoAnuncio.remove());

  function atualizarAvisoAnuncio(player, emAnuncio) {
    if (!cobrir || !emAnuncio || !player) {
      avisoAnuncio.style.display = "none";
      return;
    }
    if (avisoAnuncio.parentNode !== player) player.appendChild(avisoAnuncio);
    const vel = NIVEIS[nivel].vel;
    avisoTitulo.textContent =
      vel > 1 ? "⏩ Pulando anúncio (" + vel + "x)…" : "🔇 Anúncio silenciado — o vídeo volta sozinho";
    avisoAnuncio.style.display = "flex";
  }

  // A pílula nunca pode ficar em cima do botão "Pular" do YouTube: se estiver,
  // sobe só o necessário enquanto o anúncio durar.
  const SELETOR_PULAR = [
    ".ytp-skip-ad-button",
    ".ytp-ad-skip-button",
    ".ytp-ad-skip-button-modern",
    ".ytp-ad-skip-button-container",
    ".ytp-ad-skip-button-slot",
  ].join(",");
  let desvioPx = 0;
  function desviarDoPular(player, emAnuncio) {
    const pill = document.getElementById("yt-skipper-pill");
    if (!pill) return;
    let novo = 0;
    const pular = emAnuncio && player.querySelector(SELETOR_PULAR);
    if (pular) {
      const b = pular.getBoundingClientRect();
      const p = pill.getBoundingClientRect(); // já inclui o desvio atual
      const base = { top: p.top + desvioPx, bottom: p.bottom + desvioPx };
      const cruza =
        b.width > 0 &&
        p.left < b.right + 8 && p.right > b.left - 8 &&
        base.top < b.bottom + 8 && base.bottom > b.top - 8;
      if (cruza) novo = Math.round(base.bottom - b.top + 12);
    }
    if (novo !== desvioPx) {
      desvioPx = novo;
      pill.style.transform = novo ? "translateY(-" + novo + "px)" : "";
    }
  }

  // ---------------------------------------------------------------------------
  // Player
  // ---------------------------------------------------------------------------
  function obterPlayer() {
    return document.querySelector("#movie_player");
  }

  function obterVideo(player) {
    return (
      (player && player.querySelector("video")) ||
      document.querySelector("video.html5-main-video")
    );
  }

  function temAnuncio(player) {
    return (
      !!player &&
      (player.classList.contains("ad-showing") ||
        player.classList.contains("ad-interrupting"))
    );
  }

  function definirVelocidade(video, vel) {
    if (video && video.playbackRate !== vel) {
      try {
        video.playbackRate = vel;
      } catch (_) {}
    }
  }

  // Coração do script. Chamado pelo MutationObserver (reação imediata),
  // pelos eventos do <video> e por um intervalo de segurança.
  function verificar() {
    const player = obterPlayer();
    const video = obterVideo(player);
    if (!player || !video) {
      avisoAnuncio.style.display = "none";
      return;
    }
    const emAnuncio = temAnuncio(player);
    atualizarAvisoAnuncio(player, emAnuncio);
    desviarDoPular(player, emAnuncio);

    if (emAnuncio) {
      if (!anuncioAtivo || videoDoAnuncio !== video) {
        if (!anuncioAtivo) {
          estavaMudoAntes = video.muted;
          anunciosAcelerados++;
          atualizarContador();
        }
        anuncioAtivo = true;
        videoDoAnuncio = video;
      }
      if (!video.muted) video.muted = true;
      // Discreto: anúncio em 1x, como o YouTube toca (ele não deixa mudar a
      // velocidade de anúncio, então 2x/3x ali também chamaria atenção).
      definirVelocidade(video, NIVEIS[nivel].vel);
    } else {
      if (anuncioAtivo) {
        anuncioAtivo = false;
        videoDoAnuncio = null;
        video.muted = estavaMudoAntes;
      }
      definirVelocidade(video, velocidadeAlvo);
    }
  }

  // Observa a troca de classe do player (ad-showing) e a troca do <video>.
  let playerObservado = null;
  const observadorPlayer = new MutationObserver(verificar);
  limpezas.push(() => observadorPlayer.disconnect());

  // Eventos do vídeo: o YouTube costuma resetar a velocidade ao trocar de mídia.
  let videoObservado = null;
  const eventosVideo = ["ratechange", "loadedmetadata", "playing", "volumechange"];
  function aoEventoVideo() {
    verificar();
  }
  function soltarVideo() {
    if (!videoObservado) return;
    eventosVideo.forEach((ev) => videoObservado.removeEventListener(ev, aoEventoVideo));
    videoObservado = null;
  }
  limpezas.push(soltarVideo);

  function conectar() {
    const player = obterPlayer();
    if (player && player !== playerObservado) {
      observadorPlayer.disconnect();
      observadorPlayer.observe(player, {
        attributes: true,
        attributeFilter: ["class"],
        childList: true,
        subtree: false,
      });
      playerObservado = player;
    }
    const video = obterVideo(player);
    if (video && video !== videoObservado) {
      soltarVideo();
      eventosVideo.forEach((ev) => video.addEventListener(ev, aoEventoVideo));
      videoObservado = video;
    }
    verificar();
  }

  const intervalo = setInterval(conectar, 500);
  limpezas.push(() => clearInterval(intervalo));
  ouvir(document, "yt-navigate-finish", conectar);

  // ---------------------------------------------------------------------------
  // Modo Pânico (ESC 3x rápido)
  // ---------------------------------------------------------------------------
  let escContagem = 0;
  let escTimer = null;
  ouvir(
    window,
    "keydown",
    (e) => {
      if (!panicoAtivo || e.key !== "Escape") return;
      escContagem++;
      clearTimeout(escTimer);
      if (escContagem >= 3) {
        escContagem = 0;
        document.querySelectorAll("video").forEach((v) => {
          v.muted = true;
          v.pause();
        });
        // window.close() só funciona em abas abertas por script; o replace
        // tira a página do histórico, então "voltar" não traz o vídeo de volta.
        window.location.replace("https://www.google.com");
        return;
      }
      escTimer = setTimeout(() => (escContagem = 0), 700);
    },
    true
  );
  limpezas.push(() => clearTimeout(escTimer));

  // ---------------------------------------------------------------------------
  // Menu em pílula arrastável
  // ---------------------------------------------------------------------------
  const botoesVel = [];
  let contadorEl = null;

  function criarBotao(texto, titulo, extra) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = texto;
    if (titulo) b.title = titulo;
    Object.assign(
      b.style,
      {
        border: "none",
        borderRadius: "999px",
        padding: "4px 7px",
        fontSize: "12px",
        lineHeight: "1",
        cursor: "pointer",
        background: "transparent",
        color: "#ccc",
        fontFamily: "inherit",
      },
      extra || {}
    );
    return b;
  }

  const pill = document.createElement("div");
  pill.id = "yt-skipper-pill";
  Object.assign(pill.style, {
    position: "fixed",
    bottom: "80px",
    right: "20px",
    zIndex: "2147483647",
    display: "flex",
    alignItems: "center",
    gap: "4px",
    transition: "transform .2s",
    background: "rgba(18, 18, 18, 0.88)",
    backdropFilter: "blur(6px)",
    padding: "4px 7px",
    borderRadius: "999px",
    border: "1px solid rgba(255, 255, 255, 0.2)",
    boxShadow: "0 4px 12px rgba(0, 0, 0, 0.45)",
    fontFamily: "Roboto, Arial, sans-serif",
    userSelect: "none",
    color: "#fff",
    touchAction: "none",
  });

  const handle = document.createElement("span");
  handle.textContent = "⠿";
  handle.title = "Arrastar menu";
  Object.assign(handle.style, {
    cursor: "grab",
    padding: "0 3px 0 1px",
    color: "#aaa",
    fontSize: "14px",
    lineHeight: "1",
  });
  pill.appendChild(handle);

  const container = document.createElement("div");
  Object.assign(container.style, { display: "flex", alignItems: "center", gap: "4px" });

  function atualizarEstiloBotoes() {
    botoesVel.forEach(({ btn, val }) => {
      const ativo = val === velocidadeAlvo;
      btn.style.background = ativo ? "#ff0000" : "transparent";
      btn.style.color = ativo ? "#fff" : "#ccc";
      btn.style.fontWeight = ativo ? "700" : "400";
    });
  }

  velocidades.forEach((val) => {
    const btn = criarBotao(val + "x", "Velocidade " + val + "x");
    btn.addEventListener("click", () => {
      velocidadeAlvo = val;
      armazenamento.gravar("Speed", String(val));
      atualizarEstiloBotoes();
      atualizarBotaoToggle();
      verificar();
    });
    botoesVel.push({ btn, val });
    container.appendChild(btn);
  });

  contadorEl = document.createElement("span");
  Object.assign(contadorEl.style, {
    fontSize: "11px",
    color: "#8f8",
    padding: "0 3px",
    display: "none",
  });
  contadorEl.title = "Anúncios pegos nesta aba";
  container.appendChild(contadorEl);

  function atualizarContador() {
    if (!contadorEl) return;
    contadorEl.textContent = (nivel ? "⏩" : "🔇") + anunciosAcelerados;
    contadorEl.style.display = anunciosAcelerados ? "inline" : "none";
  }

  const btnTurbo = criarBotao("⚡", "", { padding: "3px 6px", marginLeft: "2px" });
  btnTurbo.dataset.ytsk = "nivel";
  function atualizarBotaoTurbo() {
    const n = NIVEIS[nivel];
    btnTurbo.textContent = n.rotulo;
    btnTurbo.style.background = ["rgba(255,255,255,0.1)", "#1a73e8", "#f9ab00"][nivel];
    btnTurbo.style.color = "#fff";
    btnTurbo.style.opacity = nivel ? "1" : "0.6";
    btnTurbo.title = n.titulo + " — clique para mudar";
  }
  btnTurbo.addEventListener("click", () => {
    nivel = (nivel + 1) % NIVEIS.length;
    armazenamento.gravar("AdLevel", String(nivel));
    atualizarBotaoTurbo();
    aplicarCSS();
    atualizarContador();
    verificar();
  });
  container.appendChild(btnTurbo);

  const btnCobrir = criarBotao("🙈", "", { padding: "3px 6px", marginLeft: "2px" });
  btnCobrir.dataset.ytsk = "cobrir";
  function atualizarBotaoCobrir() {
    btnCobrir.textContent = cobrir ? "🙈" : "👁";
    btnCobrir.style.background = cobrir ? "#1a73e8" : "rgba(255,255,255,0.1)";
    btnCobrir.style.opacity = cobrir ? "1" : "0.6";
    btnCobrir.title = cobrir
      ? "Cobrir anúncio LIGADO: borra o anúncio e mostra um aviso (o botão Pular continua clicável)"
      : "Cobrir anúncio DESLIGADO: o anúncio aparece normalmente";
  }
  btnCobrir.addEventListener("click", () => {
    cobrir = !cobrir;
    armazenamento.gravar("Cover", cobrir ? "1" : "0");
    atualizarBotaoCobrir();
    aplicarCobrir();
    verificar();
  });
  container.appendChild(btnCobrir);

  const btnPanico = criarBotao("🚨", "", { padding: "3px 6px", marginLeft: "2px" });
  function atualizarBotaoPanico() {
    btnPanico.style.background = panicoAtivo ? "#d93025" : "rgba(255,255,255,0.1)";
    btnPanico.style.opacity = panicoAtivo ? "1" : "0.5";
    btnPanico.title = panicoAtivo
      ? "Modo Pânico ATIVO (ESC 3x sai do YouTube)"
      : "Modo Pânico DESATIVADO";
  }
  btnPanico.addEventListener("click", () => {
    panicoAtivo = !panicoAtivo;
    armazenamento.gravar("Panic", panicoAtivo ? "1" : "0");
    atualizarBotaoPanico();
  });
  container.appendChild(btnPanico);

  const btnFechar = criarBotao("✕", "Desligar o YouTube Helper", {
    padding: "3px 6px",
    color: "#aaa",
  });
  btnFechar.addEventListener("click", () => desligar());
  container.appendChild(btnFechar);

  pill.appendChild(container);

  const btnToggle = criarBotao("", "", {
    padding: "3px 7px",
    fontSize: "11px",
    fontWeight: "700",
    background: "rgba(255, 255, 255, 0.14)",
    color: "#fff",
  });
  function atualizarBotaoToggle() {
    container.style.display = recolhido ? "none" : "flex";
    btnToggle.textContent = recolhido ? velocidadeAlvo + "x" : "−";
    btnToggle.title = recolhido ? "Expandir menu" : "Recolher menu";
  }
  btnToggle.addEventListener("click", () => {
    recolhido = !recolhido;
    armazenamento.gravar("Collapsed", recolhido ? "1" : "0");
    atualizarBotaoToggle();
    manterNaTela();
  });
  pill.appendChild(btnToggle);

  // Teclas digitadas na pílula não devem virar atalhos do YouTube.
  pill.addEventListener("keydown", (e) => e.stopPropagation());

  atualizarEstiloBotoes();
  atualizarBotaoPanico();
  atualizarBotaoTurbo();
  atualizarBotaoCobrir();
  atualizarBotaoToggle();
  atualizarContador();
  document.body.appendChild(pill);
  limpezas.push(() => pill.remove());

  // Posição salva
  try {
    const pos = JSON.parse(armazenamento.ler("Pos") || "null");
    if (pos && typeof pos.left === "number" && typeof pos.top === "number") {
      pill.style.bottom = "auto";
      pill.style.right = "auto";
      pill.style.left = pos.left + "px";
      pill.style.top = pos.top + "px";
    }
  } catch (_) {}

  function manterNaTela() {
    if (pill.style.left === "" || pill.style.left === "auto") return;
    const r = pill.getBoundingClientRect();
    const maxL = Math.max(0, window.innerWidth - r.width);
    const maxT = Math.max(0, window.innerHeight - r.height);
    const l = Math.min(Math.max(0, r.left), maxL);
    const t = Math.min(Math.max(0, r.top), maxT);
    pill.style.left = l + "px";
    pill.style.top = t + "px";
    return { left: Math.round(l), top: Math.round(t) };
  }
  requestAnimationFrame(manterNaTela);
  ouvir(window, "resize", manterNaTela);

  // Arrastar com mouse ou toque (Pointer Events)
  let arrastando = false;
  let offsetX = 0;
  let offsetY = 0;
  handle.addEventListener("pointerdown", (e) => {
    arrastando = true;
    handle.setPointerCapture(e.pointerId);
    handle.style.cursor = "grabbing";
    const r = pill.getBoundingClientRect();
    offsetX = e.clientX - r.left;
    offsetY = e.clientY - r.top;
    pill.style.bottom = "auto";
    pill.style.right = "auto";
    pill.style.left = r.left + "px";
    pill.style.top = r.top + "px";
    e.preventDefault();
  });
  handle.addEventListener("pointermove", (e) => {
    if (!arrastando) return;
    pill.style.left = e.clientX - offsetX + "px";
    pill.style.top = e.clientY - offsetY + "px";
    manterNaTela();
  });
  function soltar() {
    if (!arrastando) return;
    arrastando = false;
    handle.style.cursor = "grab";
    const pos = manterNaTela();
    if (pos) armazenamento.gravar("Pos", JSON.stringify(pos));
  }
  handle.addEventListener("pointerup", soltar);
  handle.addEventListener("pointercancel", soltar);

  // Em tela cheia só o player aparece: leva a pílula para dentro dele.
  ouvir(document, "fullscreenchange", () => {
    const alvo = document.fullscreenElement || document.body;
    if (pill.parentNode !== alvo) alvo.appendChild(pill);
    manterNaTela();
  });

  // ---------------------------------------------------------------------------
  // Aviso rápido (substitui o alert, que travava a página)
  // ---------------------------------------------------------------------------
  function aviso(texto) {
    const t = document.createElement("div");
    t.textContent = texto;
    Object.assign(t.style, {
      position: "fixed",
      left: "50%",
      bottom: "24px",
      transform: "translateX(-50%)",
      zIndex: "2147483647",
      background: "rgba(18,18,18,0.92)",
      color: "#fff",
      padding: "8px 14px",
      borderRadius: "8px",
      font: "13px Roboto, Arial, sans-serif",
      pointerEvents: "none",
      transition: "opacity .4s",
    });
    document.body.appendChild(t);
    setTimeout(() => (t.style.opacity = "0"), 1600);
    setTimeout(() => t.remove(), 2100);
  }

  // ---------------------------------------------------------------------------
  // Desligar: desfaz tudo e devolve o vídeo ao normal
  // ---------------------------------------------------------------------------
  function desligar(opcoes) {
    const video = obterVideo(obterPlayer());
    if (video) {
      if (anuncioAtivo) video.muted = estavaMudoAntes;
      definirVelocidade(video, 1);
    }
    while (limpezas.length) {
      try {
        limpezas.pop()();
      } catch (_) {}
    }
    delete window.__ytSkipper;
    if (!(opcoes && opcoes.silencioso)) aviso("YouTube Helper desligado");
  }

  window.__ytSkipper = {
    versao: VERSAO,
    desligar,
    estado: () => ({
      anuncioAtivo,
      velocidadeAlvo,
      anunciosAcelerados,
      panicoAtivo,
      nivel,
      velAnuncio: NIVEIS[nivel].vel,
      cobrir,
    }),
  };

  conectar();
  aviso("YouTube Helper " + VERSAO + " ativo (rode de novo para desligar)");
  console.log("✅ YouTube Helper " + VERSAO + " ativado (sem cliques)");
})();
