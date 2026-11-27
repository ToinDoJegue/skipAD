(function () {
  if (window.__ytSkipperAtivo) {
    alert("YouTube Ad Skipper já está ativo nesta aba!");
    return;
  }
  window.__ytSkipperAtivo = true;

  let estavaMudoAntes = false;
  let velocidadeAntes = 1;
  let anuncioAtivo = false;

  setInterval(() => {
    const player = document.querySelector("#movie_player");
    const video = document.querySelector("video.html5-main-video");

    if (!player || !video) return;

    const temAnuncio =
      player.classList.contains("ad-showing") ||
      player.classList.contains("ad-interrupting");

    if (temAnuncio) {
      if (!anuncioAtivo) {
        // Salva o estado original do áudio e da velocidade
        estavaMudoAntes = video.muted;
        velocidadeAntes = video.playbackRate;
        anuncioAtivo = true;
      }

      // Coloca no mudo
      if (!video.muted) {
        video.muted = true;
      }

      // Acelera o anúncio para o máximo suportado (16x)
      if (video.playbackRate !== 16) {
        try {
          video.playbackRate = 16;
        } catch (e) {
          video.playbackRate = 4; // Fallback caso o navegador limite a velocidade
        }
      }

      // Clica no botão de pular se ele existir
      const botaoPular = document.querySelector(
        ".ytp-skip-ad-button, .ytp-ad-skip-button, .ytp-ad-skip-button-modern"
      );

      if (botaoPular) {
        botaoPular.click();
      }
    } else if (anuncioAtivo) {
      // O anúncio acabou: restaura áudio e velocidade originais
      video.muted = estavaMudoAntes;
      video.playbackRate = velocidadeAntes;
      anuncioAtivo = false;
    }
  }, 300);

  console.log("✅ YouTube Ad Skipper (com acelerador 16x) ativado!");
})();
