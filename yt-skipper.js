(function () {
  if (window.__ytSkipperAtivo) {
    alert("YouTube Ad Skipper já está ativo nesta aba!");
    return;
  }
  window.__ytSkipperAtivo = true;

  let estavaMudoAntes = false;
  let velocidadeAntes = 1;
  let anuncioAtivo = false;

  function simularCliqueReal(elemento) {
    const eventos = ["pointerdown", "mousedown", "pointerup", "mouseup", "click"];
    eventos.forEach((tipo) => {
      elemento.dispatchEvent(
        new MouseEvent(tipo, {
          bubbles: true,
          cancelable: true,
          view: window,
        })
      );
    });
  }

  function encontrarBotaoPular() {
    // 1. Tenta pelos seletores conhecidos do YouTube
    const seletores = [
      ".ytp-skip-ad-button",
      ".ytp-ad-skip-button-modern",
      ".ytp-ad-skip-button",
      'button[id^="skip-button"]',
      'button[class*="skip-ad"]',
    ];

    for (const sel of seletores) {
      const btn = document.querySelector(sel);
      if (btn && btn.offsetParent !== null) return btn;
    }

    // 2. Fallback: procura qualquer botão visível no player com "Pular" ou "Skip"
    const botoes = document.querySelectorAll("#movie_player button");
    for (const btn of botoes) {
      const texto = (btn.innerText || btn.textContent || "").trim().toLowerCase();
      if (
        btn.offsetParent !== null &&
        (texto.includes("pular") || texto.includes("skip"))
      ) {
        return btn;
      }
    }

    return null;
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
        velocidadeAntes = video.playbackRate;
        anuncioAtivo = true;
      }

      if (!video.muted) video.muted = true;

      // Acelera para 16x
      if (video.playbackRate !== 16) {
        try {
          video.playbackRate = 16;
        } catch (e) {
          video.playbackRate = 4;
        }
      }

      // Tenta pular direto para o final do anúncio
      if (isFinite(video.duration) && video.duration > 0 && video.currentTime < video.duration - 0.5) {
        video.currentTime = video.duration - 0.1;
      }

      // Procura e clica no botão de pular com clique simulado
      const botaoPular = encontrarBotaoPular();
      if (botaoPular) {
        simularCliqueReal(botaoPular);
      }
    } else if (anuncioAtivo) {
      video.muted = estavaMudoAntes;
      video.playbackRate = velocidadeAntes;
      anuncioAtivo = false;
    }
  }, 150);

  console.log("✅ YouTube Ad Skipper v2 ativado!");
})();
