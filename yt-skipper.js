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
    line
