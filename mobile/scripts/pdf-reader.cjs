const fs = require("node:fs");
const path = require("node:path");
// Package PDF.js with no CDN, network, file access or external worker.
function script(name) {
  const source = fs.readFileSync(
    require.resolve("pdfjs-dist/legacy/build/" + name + ".min.mjs"),
    "utf8",
  );
  return (
    '<script type="module">' +
    source.replace(/<\/script/gi, "<\\/script") +
    "</script>"
  );
}
const reader = fs
  .readFileSync(path.join(__dirname, "read-pages.mjs"), "utf8")
  .replace("export async", "async");
const html =
  '<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'">' +
  script("pdf.worker") +
  script("pdf") +
  '<script type="module">' +
  reader +
  `
const send = msg => window.ReactNativeWebView.postMessage(JSON.stringify(msg));
window.readStatement = async data => {
 try { await readPages(pdfjsLib,Uint8Array.from(atob(data),c=>c.charCodeAt(0)),send); }
 catch(e) { send({error:e.name === "PasswordException"?"Unlock your statement first.":"Use a readable text PDF with up to 30 pages."}); }
};
send({ready:true});
</script>`;
fs.writeFileSync(
  path.join(__dirname, "../src/pdf.generated.js"),
  "module.exports=" + JSON.stringify(html) + ";\n",
);
