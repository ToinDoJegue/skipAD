// Gera o bookmarklet (javascript:...) com as duas partes:
//  - yt-skipper.js: roda quando a aba é o YouTube (pílula, anúncios, 🎛)
//  - remote.js:     roda em qualquer outro site (player de controle remoto)
// Uso: npm install && npm run build
const fs = require("fs");
const path = require("path");
const { minify } = require("terser");

const ler = (f) => fs.readFileSync(path.join(__dirname, f), "utf8");

(async () => {
  const fonte =
    "(function(){if(/(^|\\.)youtube\\.com$/.test(location.hostname)){\n" +
    ler("yt-skipper.js") +
    "\n}else{\n" +
    ler("remote.js") +
    "\n}})();";
  const { code } = await minify(fonte, {
    compress: { passes: 2 },
    mangle: true,
    format: { comments: false, ascii_only: true },
  });
  const bookmarklet = "javascript:" + encodeURIComponent(code);
  fs.writeFileSync(path.join(__dirname, "bookmarklet.txt"), bookmarklet + "\n");
  console.log("bookmarklet.txt gerado (" + bookmarklet.length + " caracteres)");
})();
