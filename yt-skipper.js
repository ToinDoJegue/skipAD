(function () {
  if (window.__ytSkipperAtivo) {
    alert("YouTube Helper já está ativo nesta aba!");
    return;
  }
  window.__ytSkipperAtivo = true;

  let estavaMudoAntes = false;
  let anuncioAtivo = false;
  let velocidadeAlvo = parseFloat(localStorage.getItem("__ytSkipperSpeed")) || 1;
  let recolhido = localStorage.getItem("__ytSkipperCollapsed") === "1";
  let panicoAtivo = localStorage.getItem("__ytSkipperPanic") === "1";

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

    const btnPanico = document.createElement("button");
    btnPanico.textContent = "🚨";
    Object.assign(btnPanico.style, {
      border: "none",
      borderRadius: "999px",
      padding: "3px 6px",
      fontSize: "12px",
      cursor: "pointer",
      marginLeft: "2px",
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

    container.appendChild(btnPanico);
    pill.appendChild(container);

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

  // --- Mudo automático em anúncios + trava de velocidade no vídeo ---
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
    } else {
      if (anuncioAtivo) {
        video.muted = estavaMudoAntes;
        anuncioAtivo = false;
      }
      if (video.playbackRate !== velocidadeAlvo) {
        video.playbackRate = velocidadeAlvo;
      }
    }
  }, 500);

  console.log("✅ YouTube Helper v8 (sem modo clique) ativado!");
})();
