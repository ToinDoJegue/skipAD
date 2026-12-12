// Gera o bookmarklet (javascript:...) a partir de yt-skipper.js.
// Uso: npm install && npm run build
const fs = require("fs");
const path = require("path");
const { minify } = require("terser");

(async () => {
  const fonte = fs.readFileSync(path.join(__dirname, "yt-skipper.js"), "utf8");
  const { code } = await minify(fonte, {
    compress: { passes: 2 },
    mangle: true,
    format: { comments: false, ascii_only: true },
  });
  const bookmarklet = "javascript:" + encodeURIComponent(code);
  fs.writeFileSync(path.join(__dirname, "bookmarklet.txt"), bookmarklet + "\n");
  console.log("bookmarklet.txt gerado (" + bookmarklet.length + " caracteres)");
})();
