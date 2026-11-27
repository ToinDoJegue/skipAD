(function () {
  if (window.__ytSkipperAtivo) {
    alert("YouTube Ad Skipper já está ativo nesta aba!");
    return;
  }
  window.__ytSkipperAtivo = true;

  let estavaMudoAntes = false;
  let anuncioAtivo = false;
  let velocidadeAlvo = parseFloat(localStorage.getItem("__ytSkipperSpeed")) || 1;
  const velocidades = [1, 1.5, 2, 2.5, 3];
  const botoesVel = [];

  // --- Cria o menu em pílula arrastável ---
  function criarMenuPilula() {
    const pill = document.createElement("div");
    pill.id = "yt-skipper-pill";
    Object.assign(pill.style, {
      position: "fixed",
      bottom: "80px",
      right: "20px",
      zIndex: "999999",
      display: "flex",
      alignItems: "center",
      gap: "4px",
      background: "rgba(18, 18, 18, 0.88)",
      backdropFilter: "blur(6px)",
      padding: "5px 10px",
      borderRadius: "999px",
      border: "1px solid rgba(255, 255, 255, 0.2)",
      boxShadow: "0 4px 12px rgba(0, 0, 0, 0.45)",
      fontFamily: "Roboto, Arial, sans-serif",
      userSelect: "none",
      color: "#fff",
    });

    // Alça para arrastar
    const handle = document.createElement("span");
    handle.textContent = "⠿";
    handle.title = "Arrastar menu";
    Object.assign(handle.style, {
      cursor: "grab",
      padding: "0 4px 0 2px",
      color: "#aaa",
      fontSize: "15px",
      lineHeight: "1",
    });
    pill.appendChild(handle);

    // Atualiza o visual do botão ativo
    function atualizarEstiloBotoes() {
      botoesVel.forEach(({ btn, val }) => {
        const ativo = val === velocidadeAlvo;
        btn.style.background = ativo ? "#ff0000" : "transparent";
        btn.style.color = ativo ? "#fff" : "#ccc";
        btn.style.fontWeight = ativo ? "700" : "400";
      });
    }

    // Botões de velocidade
    velocidades.forEach((val) => {
      const btn = document.createElement("button");
      btn.textContent = val + "x";
      Object.assign(btn.style, {
        border: "none",
        borderRadius: "999px",
        padding: "4px 8px",
        fontSize: "12px",
        cursor: "pointer",
        transition: "background 0.15s",
      });

      btn.addEventListener("click", () => {
        velocidadeAlvo = val;
        localStorage.setItem("__ytSkipperSpeed", String(val));
        atualizarEstiloBotoes();
        const v = document.querySelector("video.html5-main-video");
        if (v && !anuncioAtivo) v.playbackRate = velocidadeAlvo;
      });

      botoesVel.push({ btn, val });
      pill.appendChild(btn);
    });

    atualizarEstiloBotoes();
    document.body.appendChild(pill);

    // Lógica de arrastar livremente na tela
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

  // --- Lógica de pular anúncios e manter velocidade ---
  function clicarComCoordenadas(el) {
    const rect = el.getBoundingClientRect();
    const opts = {
      bubbles: true,
      cancelable: true,
      view: window,
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2,
    };
    ["pointerdown", "mousedown", "pointerup", "mouseup", "click"].forEach((tipo) => {
      el.dispatchEvent(new MouseEvent(tipo, opts));
    });
    el.click();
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

      document
        .querySelectorAll(
          ".ytp-skip-ad-button, .ytp-ad-skip-button-modern, .ytp-ad-skip-button, .ytp-skip-ad-button__text"
        )
        .forEach((btn) => {
          if (btn.offsetParent !== null) clicarComCoordenadas(btn);
        });
    } else {
      if (anuncioAtivo) {
        video.muted = estavaMudoAntes;
        anuncioAtivo = false;
      }

      // Garante que o vídeo principal fique sempre na velocidade escolhida na pílula
      if (video.playbackRate !== velocidadeAlvo) {
        video.playbackRate = velocidadeAlvo;
      }
    }
  }, 150);

  console.log("✅ YouTube Ad Skipper v4 (com menu de velocidade) ativado!");
})();
