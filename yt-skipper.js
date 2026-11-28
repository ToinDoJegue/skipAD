(function () {
  if (window.__ytSkipperAtivo) {
    alert("YouTube Ad Skipper já está ativo nesta aba!");
    return;
  }
  window.__ytSkipperAtivo = true;

  let estavaMudoAntes = false;
  let anuncioAtivo = false;
  let velocidadeAlvo = parseFloat(localStorage.getItem("__ytSkipperSpeed")) || 1;
  let recolhido = localStorage.getItem("__ytSkipperCollapsed") === "1";
  let panicoAtivo = localStorage.getItem("__ytSkipperPanic") === "1";
  let miraAtiva = localStorage.getItem("__ytSkipperTarget") === "1";

  const velocidades = [1, 1.5, 2, 2.5, 3];
  const botoesVel = [];

  // --- Modo Pânico (ESC 3x rápido) ---
  let escContagem = 0;
  let escTimer = null;

  window.addEventListener(
    "keydown",
    (e) => {
      if (!panicoAtivo || e.key !== "Escape") return;
      escContagem++;
      clearTimeout(escTimer);

      if (escContagem >= 3) {
        escContagem = 0;
        const v = document.querySelector("video.html5-main-video");
        if (v) {
          v.muted = true;
          v.pause();
        }
        window.close();
        setTimeout(() => window.location.replace("https://www.google.com"), 100);
        return;
      }

      escTimer = setTimeout(() => {
        escContagem = 0;
      }, 700);
    },
    true
  );

  // --- Bolinha "invisível" arrastável (Mira de clique) ---
  const dot = document.createElement("div");
  dot.id = "yt-skipper-dot";
  dot.textContent = "+";

  function obterPosicaoSegura() {
    const posSalva = (localStorage.getItem("__ytSkipperTargetPos") || "").split(",");
    let x = parseFloat(posSalva[0]);
    let y = parseFloat(posSalva[1]);
    if (!isFinite(x) || x < 0 || x > window.innerWidth - 30) {
      x = Math.round(window.innerWidth / 2 - 16);
    }
    if (!isFinite(y) || y < 0 || y > window.innerHeight - 30) {
      y = Math.round(window.innerHeight / 2 - 16);
    }
    return { x, y };
  }

  const posInicial = obterPosicaoSegura();

  Object.assign(dot.style, {
    position: "fixed",
    left: posInicial.x + "px",
    top: posInicial.y + "px",
    width: "32px",
    height: "32px",
    borderRadius: "50%",
    border: "2px solid #ff3b30",
    background: "rgba(255, 59, 48, 0.35)",
    color: "#fff",
    fontSize: "18px",
    fontWeight: "700",
    lineHeight: "28px",
    textAlign: "center",
    zIndex: "2147483646",
    cursor: "grab",
    opacity: "0.2",
    transition: "opacity 0.25s",
    display: miraAtiva ? "block" : "none",
    boxSizing: "border-box",
    userSelect: "none",
    boxShadow: "0 0 8px rgba(255, 59, 48, 0.8)",
  });
  dot.title = "Arraste para cima do botão Pular";

  let fadeTimer = null;
  function destacarBolinha() {
    clearTimeout(fadeTimer);
    dot.style.opacity = "0.95";
    fadeTimer = setTimeout(() => {
      if (!arrastandoDot) dot.style.opacity = "0.2";
    }, 3000);
  }

  dot.addEventListener("mouseenter", () => {
    clearTimeout(fadeTimer);
    dot.style.opacity = "0.95";
  });
  dot.addEventListener("mouseleave", () => {
    if (!arrastandoDot) dot.style.opacity = "0.2";
  });

  let arrastandoDot = false;
  let dotOx = 0;
  let dotOy = 0;

  dot.addEventListener("mousedown", (e) => {
    arrastandoDot = true;
    dot.style.cursor = "grabbing";
    dot.style.opacity = "0.95";
    const r = dot.getBoundingClientRect();
    dotOx = e.clientX - r.left;
    dotOy = e.clientY - r.top;
    e.stopPropagation();
  });

  document.addEventListener("mousemove", (e) => {
    if (!arrastandoDot) return;
    dot.style.left = e.clientX - dotOx + "px";
    dot.style.top = e.clientY - dotOy + "px";
  });

  document.addEventListener("mouseup", () => {
    if (!arrastandoDot) return;
    arrastandoDot = false;
    dot.style.cursor = "grab";
    const r = dot.getBoundingClientRect();
    localStorage.setItem("__ytSkipperTargetPos", `${Math.round(r.left)},${Math.round(r.top)}`);
    destacarBolinha();
  });

  document.body.appendChild(dot);

  // --- Menu em pílula arrastável ---
  function criarMenuPilula() {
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
      background: "rgba(18, 18, 18, 0.88)",
      backdropFilter: "blur(6px)",
      padding: "4px 7px",
      borderRadius: "999px",
      border: "1px solid rgba(255, 255, 255, 0.2)",
      boxShadow: "0 4px 12px rgba(0, 0, 0, 0.45)",
      fontFamily: "Roboto, Arial, sans-serif",
      userSelect: "none",
      color: "#fff",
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
    Object.assign(container.style, {
      display: "flex",
      alignItems: "center",
      gap: "4px",
    });

    function atualizarEstiloBotoes() {
      botoesVel.forEach(({ btn, val }) => {
        const ativo = val === velocidadeAlvo;
        btn.style.background = ativo ? "#ff0000" : "transparent";
        btn.style.color = ativo ? "#fff" : "#ccc";
        btn.style.fontWeight = ativo ? "700" : "400";
      });
    }

    velocidades.forEach((val) => {
      const btn = document.createElement("button");
      btn.textContent = val + "x";
      Object.assign(btn.style, {
        border: "none",
        borderRadius: "999px",
        padding: "4px 7px",
        fontSize: "12px",
        cursor: "pointer",
      });

      btn.addEventListener("click", () => {
        velocidadeAlvo = val;
        localStorage.setItem("__ytSkipperSpeed", String(val));
        atualizarEstiloBotoes();
        atualizarBotaoToggle();
        const v = document.querySelector("video.html5-main-video");
        if (v && !anuncioAtivo) v.playbackRate = velocidadeAlvo;
      });

      botoesVel.push({ btn, val });
      container.appendChild(btn);
    });

    // Botão da Mira (Bolinha)
    const btnMira = document.createElement("button");
    btnMira.textContent = "🎯";
    Object.assign(btnMira.style, {
      border: "none",
      borderRadius: "999px",
      padding: "3px 6px",
      fontSize: "12px",
      cursor: "pointer",
      marginLeft: "2px",
    });

    function atualizarBotaoMira(ativandoAgora) {
      btnMira.style.background = miraAtiva ? "#1a73e8" : "rgba(255,255,255,0.1)";
      btnMira.style.opacity = miraAtiva ? "1" : "0.5";
      btnMira.title = miraAtiva
        ? "Mira ATIVA (arraste a bolinha sobre o botão Pular)"
        : "Mira DESATIVADA (clique para ativar)";
      dot.style.display = miraAtiva ? "block" : "none";
      if (miraAtiva && ativandoAgora) {
        const p = obterPosicaoSegura();
        dot.style.left = p.x + "px";
        dot.style.top = p.y + "px";
        destacarBolinha();
      }
    }

    btnMira.addEventListener("click", () => {
      miraAtiva = !miraAtiva;
      localStorage.setItem("__ytSkipperTarget", miraAtiva ? "1" : "0");
      atualizarBotaoMira(true);
    });

    // Botão do Modo Pânico
    const btnPanico = document.createElement("button");
    btnPanico.textContent = "🚨";
    Object.assign(btnPanico.style, {
      border: "none",
      borderRadius: "999px",
      padding: "3px 6px",
      fontSize: "12px",
      cursor: "pointer",
    });

    function atualizarBotaoPanico() {
      btnPanico.style.background = panicoAtivo ? "#d93025" : "rgba(255,255,255,0.1)";
      btnPanico.style.opacity = panicoAtivo ? "1" : "0.5";
      btnPanico.title = panicoAtivo
        ? "Modo Pânico ATIVO (ESC 3x fecha a guia)"
        : "Modo Pânico DESATIVADO";
    }

    btnPanico.addEventListener("click", () => {
      panicoAtivo = !panicoAtivo;
      localStorage.setItem("__ytSkipperPanic", panicoAtivo ? "1" : "0");
      atualizarBotaoPanico();
    });

    container.appendChild(btnMira);
    container.appendChild(btnPanico);
    pill.appendChild(container);

    // Botão de recolher
    const btnToggle = document.createElement("button");
    Object.assign(btnToggle.style, {
      border: "none",
      borderRadius: "999px",
      padding: "3px 7px",
      fontSize: "11px",
      fontWeight: "700",
      cursor: "pointer",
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
      localStorage.setItem("__ytSkipperCollapsed", recolhido ? "1" : "0");
      atualizarBotaoToggle();
    });

    pill.appendChild(btnToggle);

    atualizarEstiloBotoes();
    atualizarBotaoMira(false);
    atualizarBotaoPanico();
    atualizarBotaoToggle();
    document.body.appendChild(pill);

    let arrastando = false;
    let offsetX = 0;
    let offsetY = 0;

    handle.addEventListener("mousedown", (e) => {
      arrastando = true;
      handle.style.cursor = "grabbing";
      const rect = pill.getBoundingClientRect();
      offsetX = e.clientX - rect.left;
      offsetY = e.clientY - rect.top;
      pill.style.bottom = "auto";
      pill.style.right = "auto";
      pill.style.left = rect.left + "px";
      pill.style.top = rect.top + "px";
    });

    document.addEventListener("mousemove", (e) => {
      if (!arrastando) return;
      pill.style.left = e.clientX - offsetX + "px";
      pill.style.top = e.clientY - offsetY + "px";
    });

    document.addEventListener("mouseup", () => {
      if (!arrastando) return;
      arrastando = false;
      handle.style.cursor = "grab";
    });
  }

  criarMenuPilula();

  // --- Cliques e controle de anúncios ---
  function dispararClique(el, x, y) {
    const opts = { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y };
    ["pointerdown", "mousedown", "pointerup", "mouseup", "click"].forEach((tipo) => {
      el.dispatchEvent(new MouseEvent(tipo, opts));
    });
    if (typeof el.click === "function") el.click();
  }

  function clicarNaMira() {
    if (!miraAtiva || arrastandoDot) return;
    const r = dot.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;

    dot.style.pointerEvents = "none";
    const alvo = document.elementFromPoint(cx, cy);
    dot.style.pointerEvents = "auto";

    if (alvo && alvo !== document.body && alvo !== document.documentElement) {
      dispararClique(alvo, cx, cy);
    }
  }

  setInterval(() => {
    const player = document.querySelector("#movie_player");
    const video = document.querySelector("video.html5-main-video");
    if (!player || !video) return;

    const temAnuncio =
      player.classList.contains("ad-showing") ||
      player.classList.contains("ad-interrupting");

    if (temAnuncio) {
      if (!anuncioAtivo) {
        estavaMudoAntes = video.muted;
        anuncioAtivo = true;
      }
      if (!video.muted) video.muted = true;
      if (video.playbackRate !== 16) {
        try { video.playbackRate = 16; } catch (e) { video.playbackRate = 4; }
      }
      if (isFinite(video.duration) && video.duration > 0) {
        video.currentTime = video.duration;
      }

      clicarNaMira();

      document
        .querySelectorAll(
          ".ytp-skip-ad-button, .ytp-ad-skip-button-modern, .ytp-ad-skip-button, .ytp-skip-ad-button__text"
        )
        .forEach((btn) => {
          if (btn.offsetParent !== null) {
            const rc = btn.getBoundingClientRect();
            dispararClique(btn, rc.left + rc.width / 2, rc.top + rc.height / 2);
          }
        });
    } else {
      if (anuncioAtivo) {
        video.muted = estavaMudoAntes;
        anuncioAtivo = false;
      }
      if (video.playbackRate !== velocidadeAlvo) {
        video.playbackRate = velocidadeAlvo;
      }
    }
  }, 150);

  console.log("✅ YouTube Ad Skipper v7.1 ativado!");
})();
