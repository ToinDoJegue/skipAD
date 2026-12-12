/*
 * skipAD — controle remoto
 *
 * Roda em qualquer site que NÃO seja o YouTube. Controla a aba do YouTube que
 * abriu esta aba (botão 🎛 na pílula do skipAD). Por causa da proteção
 * Cross-Origin-Opener-Policy do YouTube, a ligação só existe nesse sentido:
 * o YouTube abre a outra aba, nunca o contrário.
 *
 * Nada aqui clica na página do YouTube: os comandos vão por postMessage e a
 * aba do YouTube usa a API do próprio player (playVideo, nextVideo, setVolume…).
 */
(function () {
  "use strict";

  const VERSAO = "r1";
  if (window.__skipadRemoto && typeof window.__skipadRemoto.desligar === "function") {
    const mesma = window.__skipadRemoto.versao === VERSAO;
    window.__skipadRemoto.desligar();
    if (mesma) return;
  }

  const ORIGEM_YT = "https://www.youtube.com";
  const PREFIXO_NOME = "skipad-remote:";
  const PREF = "__skipadRemoto";
  const FONTE = "Roboto, Arial, sans-serif";
  const VERMELHO = "#ff0000";

  const ler = (k) => {
    try {
      return localStorage.getItem(PREF + k);
    } catch (_) {
      return null;
    }
  };
  const gravar = (k, v) => {
    try {
      localStorage.setItem(PREF + k, v);
    } catch (_) {}
  };

  const nome = String(window.name || "");
  const token = nome.indexOf(PREFIXO_NOME) === 0 ? nome.slice(PREFIXO_NOME.length) : "";
  function alvo() {
    try {
      return token && window.opener && !window.opener.closed ? window.opener : null;
    } catch (_) {
      return null;
    }
  }

  const limpezas = [];
  function ouvir(obj, ev, fn, op) {
    obj.addEventListener(ev, fn, op);
    limpezas.push(() => obj.removeEventListener(ev, fn, op));
  }

  // --- Estado vindo da aba do YouTube ---
  let estado = null;
  let playlist = [];
  let plKey = "";
  let ultimaResposta = 0;
  let ultimoErro = "";
  let erroAte = 0;
  let minimizado = ler("Min") === "1";
  let mexendoVolume = 0;

  // ---------------------------------------------------------------------------
  // Elementos (all:initial para o CSS do site não bagunçar o player)
  // ---------------------------------------------------------------------------
  function el(tag, estilo, props) {
    const e = document.createElement(tag);
    Object.assign(
      e.style,
      {
        all: "initial",
        boxSizing: "border-box",
        fontFamily: FONTE,
        fontSize: "13px",
        lineHeight: "1.3",
        color: "#fff",
      },
      estilo || {}
    );
    if (props) {
      for (const k in props) {
        if (k === "texto") e.textContent = props[k];
        else e[k] = props[k];
      }
    }
    return e;
  }
  function botao(texto, titulo, estilo) {
    const b = el(
      "button",
      Object.assign(
        {
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
          borderRadius: "999px",
          padding: "4px 8px",
          userSelect: "none",
        },
        estilo || {}
      ),
      { texto, title: titulo || "", type: "button" }
    );
    return b;
  }
  function hover(e, cor) {
    const original = () => e.dataset.bg || "transparent";
    e.addEventListener("pointerenter", () => (e.style.background = cor));
    e.addEventListener("pointerleave", () => (e.style.background = original()));
  }
  function fundo(e, cor) {
    e.dataset.bg = cor;
    e.style.background = cor;
  }

  // --- Painel aberto ---
  const painel = el("div", {
    position: "fixed",
    right: "20px",
    bottom: "20px",
    zIndex: "2147483647",
    width: "300px",
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    padding: "10px 12px 12px",
    borderRadius: "14px",
    background: "rgba(24, 24, 24, 0.97)",
    border: "1px solid rgba(255, 255, 255, 0.12)",
    boxShadow: "0 8px 28px rgba(0, 0, 0, 0.5)",
    userSelect: "none",
    touchAction: "none",
  });
  painel.id = "skipad-remoto";

  const topo = el("div", { display: "flex", alignItems: "center", gap: "6px" });
  const pegador = el("span", { cursor: "grab", color: "#888", fontSize: "14px", padding: "0 2px" }, { texto: "⠿", title: "Arrastar" });
  const marca = el("span", { fontWeight: "700", fontSize: "12px", color: "#ff4e45" }, { texto: "skipAD" });
  const ponto = el("span", { width: "8px", height: "8px", borderRadius: "50%", background: "#666", display: "inline-block" });
  const espaco = el("span", { flex: "1", display: "block" });
  const btnMin = botao("–", "Minimizar", { fontSize: "16px", width: "24px", height: "24px", padding: "0" });
  const btnFechar = botao("✕", "Fechar o controle", { fontSize: "12px", width: "24px", height: "24px", padding: "0", color: "#aaa" });
  hover(btnMin, "rgba(255,255,255,.12)");
  hover(btnFechar, "rgba(255,255,255,.12)");
  topo.append(pegador, marca, ponto, espaco, btnMin, btnFechar);

  const titulo = el("div", {
    display: "-webkit-box",
    WebkitLineClamp: "2",
    WebkitBoxOrient: "vertical",
    overflow: "hidden",
    fontSize: "14px",
    fontWeight: "600",
  });
  const canal = el("div", { display: "block", fontSize: "12px", color: "#aaa", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" });
  const seloAnuncio = el("div", { display: "none", fontSize: "11px", color: "#fbbc04" }, { texto: "🔇 Anúncio tocando (silenciado)" });

  const barra = el("div", { display: "block", height: "4px", borderRadius: "2px", background: "#3a3a3a", overflow: "hidden" });
  const barraFill = el("div", { display: "block", height: "100%", width: "0%", background: VERMELHO });
  barra.appendChild(barraFill);
  const tempos = el("div", { display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#aaa" });
  const tempoAtual = el("span", { fontSize: "11px", color: "#aaa" }, { texto: "0:00" });
  const tempoTotal = el("span", { fontSize: "11px", color: "#aaa" }, { texto: "0:00" });
  tempos.append(tempoAtual, tempoTotal);

  const controles = el("div", { display: "flex", alignItems: "center", justifyContent: "center", gap: "16px" });
  const btnAnt = botao("⏮︎", "Música anterior", { fontSize: "18px", width: "36px", height: "36px", padding: "0" });
  const btnPlay = botao("▶︎", "Tocar / pausar", { fontSize: "18px", width: "44px", height: "44px", padding: "0" });
  fundo(btnPlay, VERMELHO);
  const btnProx = botao("⏭︎", "Próxima música", { fontSize: "18px", width: "36px", height: "36px", padding: "0" });
  hover(btnAnt, "rgba(255,255,255,.12)");
  hover(btnProx, "rgba(255,255,255,.12)");
  btnPlay.dataset.skipad = "play";
  btnAnt.dataset.skipad = "anterior";
  btnProx.dataset.skipad = "proxima";
  controles.append(btnAnt, btnPlay, btnProx);

  const linhaVolume = el("div", { display: "flex", alignItems: "center", gap: "8px" });
  const btnMudo = botao("🔊", "Mudo", { fontSize: "15px", width: "28px", height: "28px", padding: "0" });
  btnMudo.dataset.skipad = "mudo";
  hover(btnMudo, "rgba(255,255,255,.12)");
  const volume = el("input", {
    appearance: "auto",
    WebkitAppearance: "auto",
    flex: "1",
    display: "block",
    width: "100%",
    accentColor: VERMELHO,
    cursor: "pointer",
    margin: "0",
  });
  volume.type = "range";
  volume.min = "0";
  volume.max = "100";
  volume.step = "1";
  volume.title = "Volume";
  volume.dataset.skipad = "volume";
  const volumeTxt = el("span", { fontSize: "11px", color: "#aaa", width: "32px", textAlign: "right" }, { texto: "—" });
  linhaVolume.append(btnMudo, volume, volumeTxt);

  const cabLista = el("div", { display: "block", fontSize: "12px", color: "#aaa", marginTop: "2px" });
  const lista = el("div", {
    display: "flex",
    flexDirection: "column",
    gap: "2px",
    maxHeight: "220px",
    overflowY: "auto",
    overscrollBehavior: "contain",
  });
  lista.dataset.skipad = "lista";

  const mensagem = el("div", { display: "none", fontSize: "12px", color: "#fbbc04", lineHeight: "1.4" });

  painel.append(topo, titulo, canal, seloAnuncio, barra, tempos, controles, linhaVolume, cabLista, lista, mensagem);

  // --- Quadradinho minimizado ---
  const quadrado = el("div", {
    position: "fixed",
    right: "20px",
    bottom: "20px",
    zIndex: "2147483647",
    width: "46px",
    height: "46px",
    borderRadius: "10px",
    background: VERMELHO,
    boxShadow: "0 4px 14px rgba(0, 0, 0, 0.45)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    userSelect: "none",
    touchAction: "none",
  });
  quadrado.id = "skipad-remoto-mini";
  quadrado.title = "Tocar / pausar (arraste para mover)";
  const iconeMini = el("span", { fontSize: "20px", color: "#fff", lineHeight: "1" }, { texto: "▶︎" });
  const btnExpandir = botao("⤢", "Abrir o player", {
    position: "absolute",
    top: "-6px",
    right: "-6px",
    width: "18px",
    height: "18px",
    padding: "0",
    fontSize: "11px",
    background: "#222",
    border: "1px solid rgba(255,255,255,.35)",
  });
  btnExpandir.dataset.skipad = "expandir";
  quadrado.append(iconeMini, btnExpandir);

  // ---------------------------------------------------------------------------
  // Posição (compartilhada entre painel e quadrado) e arrastar
  // ---------------------------------------------------------------------------
  let pos = null;
  try {
    const p = JSON.parse(ler("Pos") || "null");
    if (p && typeof p.left === "number" && typeof p.top === "number") pos = p;
  } catch (_) {}

  function aplicarPos(e) {
    if (!pos) {
      e.style.left = "auto";
      e.style.top = "auto";
      e.style.right = "20px";
      e.style.bottom = "20px";
      return;
    }
    e.style.right = "auto";
    e.style.bottom = "auto";
    e.style.left = pos.left + "px";
    e.style.top = pos.top + "px";
    prender(e);
  }
  function prender(e) {
    if (e.style.left === "auto" || !e.isConnected) return;
    const r = e.getBoundingClientRect();
    const l = Math.min(Math.max(0, r.left), Math.max(0, window.innerWidth - r.width));
    const t = Math.min(Math.max(0, r.top), Math.max(0, window.innerHeight - r.height));
    e.style.left = l + "px";
    e.style.top = t + "px";
  }

  function arrastavel(caixa, pega, aoClicar) {
    let ativo = false;
    let moveu = false;
    let x0 = 0;
    let y0 = 0;
    let ox = 0;
    let oy = 0;
    pega.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      ativo = true;
      moveu = false;
      x0 = e.clientX;
      y0 = e.clientY;
      const r = caixa.getBoundingClientRect();
      ox = e.clientX - r.left;
      oy = e.clientY - r.top;
      pega.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    pega.addEventListener("pointermove", (e) => {
      if (!ativo) return;
      if (!moveu && Math.abs(e.clientX - x0) + Math.abs(e.clientY - y0) < 5) return;
      moveu = true;
      caixa.style.right = "auto";
      caixa.style.bottom = "auto";
      caixa.style.left = e.clientX - ox + "px";
      caixa.style.top = e.clientY - oy + "px";
      prender(caixa);
    });
    function fim() {
      if (!ativo) return;
      ativo = false;
      if (moveu) {
        const r = caixa.getBoundingClientRect();
        pos = { left: Math.round(r.left), top: Math.round(r.top) };
        gravar("Pos", JSON.stringify(pos));
      } else if (aoClicar) {
        aoClicar();
      }
    }
    pega.addEventListener("pointerup", fim);
    pega.addEventListener("pointercancel", () => {
      ativo = false;
    });
  }
  arrastavel(painel, pegador, null);
  arrastavel(quadrado, quadrado, () => enviar("alternar"));
  btnExpandir.addEventListener("pointerdown", (e) => e.stopPropagation());
  ouvir(window, "resize", () => prender(minimizado ? quadrado : painel));

  // Teclas no player não viram atalhos do site.
  painel.addEventListener("keydown", (e) => e.stopPropagation());

  function mostrar() {
    const atual = minimizado ? quadrado : painel;
    const outro = minimizado ? painel : quadrado;
    outro.remove();
    if (!atual.isConnected) document.body.appendChild(atual);
    aplicarPos(atual);
  }
  limpezas.push(() => {
    painel.remove();
    quadrado.remove();
  });

  btnMin.addEventListener("click", () => {
    minimizado = true;
    gravar("Min", "1");
    mostrar();
  });
  btnExpandir.addEventListener("click", (e) => {
    e.stopPropagation();
    minimizado = false;
    gravar("Min", "0");
    mostrar();
    render();
  });
  btnFechar.addEventListener("click", () => desligar());

  // ---------------------------------------------------------------------------
  // Conversa com a aba do YouTube
  // ---------------------------------------------------------------------------
  function enviar(cmd, arg) {
    const w = alvo();
    if (!w) {
      render();
      return;
    }
    try {
      w.postMessage({ skipad: "cmd", token, cmd, arg, plKey }, ORIGEM_YT);
    } catch (_) {}
    if (cmd !== "estado") setTimeout(() => enviar("estado"), 350);
  }

  ouvir(window, "message", (e) => {
    const d = e.data;
    if (e.origin !== ORIGEM_YT || !d || d.skipad !== "estado" || d.token !== token) return;
    ultimaResposta = Date.now();
    estado = d.data || null;
    if (estado && estado.playlist) {
      playlist = estado.playlist;
      plKey = estado.plKey || "";
      desenharLista();
    }
    if (d.erro) {
      ultimoErro = d.erro;
      erroAte = Date.now() + 3500;
    }
    render();
  });

  const intervalo = setInterval(() => {
    enviar("estado");
    render();
  }, 1000);
  limpezas.push(() => clearInterval(intervalo));

  btnPlay.addEventListener("click", () => enviar("alternar"));
  btnAnt.addEventListener("click", () => enviar("anterior"));
  btnProx.addEventListener("click", () => enviar("proxima"));
  btnMudo.addEventListener("click", () => enviar("mudo"));
  let volumeTimer = null;
  volume.addEventListener("input", () => {
    mexendoVolume = Date.now();
    volumeTxt.textContent = volume.value + "%";
    clearTimeout(volumeTimer);
    volumeTimer = setTimeout(() => enviar("volume", Number(volume.value)), 80);
  });

  // ---------------------------------------------------------------------------
  // Desenho
  // ---------------------------------------------------------------------------
  function fmt(s) {
    s = Math.max(0, Math.floor(s || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const ss = String(s % 60).padStart(2, "0");
    return h ? h + ":" + String(m).padStart(2, "0") + ":" + ss : m + ":" + ss;
  }

  let indiceDesenhado = -2;
  function desenharLista() {
    lista.replaceChildren();
    playlist.forEach((item, i) => {
      const linha = el("div", {
        display: "flex",
        alignItems: "center",
        gap: "8px",
        padding: "6px 8px",
        borderRadius: "8px",
        cursor: "pointer",
      });
      linha.dataset.indice = String(i);
      linha.title = item.t;
      const num = el("span", { width: "22px", textAlign: "right", fontSize: "11px", color: "#888", flexShrink: "0" }, { texto: String(i + 1) });
      const textos = el("span", { display: "flex", flexDirection: "column", minWidth: "0", flex: "1" });
      const t = el("span", { fontSize: "12px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", display: "block" }, { texto: item.t || "(sem título)" });
      textos.appendChild(t);
      if (item.c) {
        textos.appendChild(
          el("span", { fontSize: "11px", color: "#999", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", display: "block" }, { texto: item.c })
        );
      }
      linha.append(num, textos);
      hover(linha, "rgba(255,255,255,.08)");
      linha.addEventListener("click", () => enviar("tocar", i));
      lista.appendChild(linha);
    });
    indiceDesenhado = -2;
  }

  function marcarAtual(indice) {
    if (indice === indiceDesenhado) return;
    indiceDesenhado = indice;
    Array.from(lista.children).forEach((linha, i) => {
      const atual = i === indice;
      fundo(linha, atual ? "rgba(255,0,0,.22)" : "transparent");
      const num = linha.firstChild;
      num.textContent = atual ? "▶︎" : String(i + 1);
      num.style.color = atual ? "#ff4e45" : "#888";
    });
    // Rola só a lista (scrollIntoView rolaria a página do site também).
    const linha = lista.children[indice];
    if (linha) {
      const topoL = linha.offsetTop - lista.offsetTop;
      if (topoL < lista.scrollTop || topoL + linha.offsetHeight > lista.scrollTop + lista.clientHeight) {
        lista.scrollTop = Math.max(0, topoL - lista.clientHeight / 2 + linha.offsetHeight / 2);
      }
    }
  }

  function render() {
    const conectado = Date.now() - ultimaResposta < 3000;
    const tocando = !!(conectado && estado && estado.tocando);
    const icone = tocando ? "❚❚" : "▶︎";
    btnPlay.textContent = icone;
    iconeMini.textContent = icone;
    quadrado.style.opacity = conectado ? "1" : "0.55";
    if (minimizado) return;

    ponto.style.background = conectado ? "#2ecc71" : "#666";
    ponto.title = conectado ? "Conectado à aba do YouTube" : "Sem conexão";

    let aviso = "";
    if (!token) {
      aviso =
        "Esta aba não foi aberta pelo YouTube. Na aba do YouTube, ative o skipAD, clique em 🎛 na pílula, abra o site por lá e clique no favorito nessa aba nova.";
    } else if (!alvo()) {
      aviso =
        "A ligação com a aba do YouTube foi cortada: ela foi fechada ou este site bloqueia a ligação. Abra de novo pelo 🎛 no YouTube.";
    } else if (!conectado) {
      aviso = "Esperando a aba do YouTube… Se demorar, clique no favorito do skipAD lá para ativá-lo.";
    } else if (Date.now() < erroAte) {
      aviso = ultimoErro;
    }
    mensagem.textContent = aviso;
    mensagem.style.display = aviso ? "block" : "none";

    const e = conectado && estado ? estado : null;
    titulo.textContent = e ? e.titulo || "—" : "Nada tocando";
    canal.textContent = e ? e.canal || "" : "";
    seloAnuncio.style.display = e && e.anuncio ? "block" : "none";
    const dur = e ? e.duracao || 0 : 0;
    const t = e ? e.tempo || 0 : 0;
    barraFill.style.width = dur ? Math.min(100, (t / dur) * 100) + "%" : "0%";
    tempoAtual.textContent = fmt(t);
    tempoTotal.textContent = fmt(dur);

    [btnAnt, btnPlay, btnProx, btnMudo, volume].forEach((b) => {
      b.disabled = !e;
      b.style.opacity = e ? "1" : "0.4";
      b.style.cursor = e ? "pointer" : "default";
    });

    if (e && Date.now() - mexendoVolume > 1200) {
      const v = Math.round(e.volume);
      volume.value = String(v);
      volumeTxt.textContent = e.mudo ? "mudo" : v + "%";
    }
    btnMudo.textContent = e && (e.mudo || e.volume === 0) ? "🔇" : "🔊";

    const total = playlist.length;
    if (e && total) {
      cabLista.textContent = "Playlist · " + (e.indice >= 0 ? e.indice + 1 + "/" : "") + total;
      lista.style.display = "flex";
      marcarAtual(typeof e.indice === "number" ? e.indice : -1);
    } else {
      cabLista.textContent = e ? "Este vídeo não está numa playlist" : "";
      lista.style.display = "none";
    }
    cabLista.style.display = cabLista.textContent ? "block" : "none";
  }

  // ---------------------------------------------------------------------------
  function desligar() {
    while (limpezas.length) {
      try {
        limpezas.pop()();
      } catch (_) {}
    }
    delete window.__skipadRemoto;
  }
  window.__skipadRemoto = { versao: VERSAO, desligar, estado: () => estado };

  mostrar();
  render();
  enviar("estado");
  console.log("🎛 skipAD controle remoto " + VERSAO + (token ? " (pareado)" : " (sem pareamento)"));
})();
