// 개발용 서버: 파일을 저장하면 열려 있는 브라우저가 자동으로 새로고침됩니다.
// 실행: node dev-server.js   →  http://localhost:8090  (같은 Wi-Fi 휴대폰은 http://<PC IP>:8080)
const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 8090;
const BLOCK = ["tools", "docs"]; // 외부에 보여 주면 안 되는 폴더
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json", ".webmanifest": "application/manifest+json",
  ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".ico": "image/x-icon",
  ".wav": "audio/wav", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".md": "text/plain; charset=utf-8",
};
const RELOAD = `<script>(function(){var es=new EventSource("/__reload");es.onmessage=function(){location.reload()};})();</script>`;

const clients = new Set();
let timer = null;
fs.watch(ROOT, { recursive: true }, (ev, file) => {
  if (!file || file.startsWith(".git") || file.startsWith("tools") || file === "dev-server.js") return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    console.log(new Date().toLocaleTimeString(), "변경:", file, "→ 새로고침", clients.size + "개");
    for (const res of clients) res.write("data: reload\n\n");
  }, 150);
});

http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  if (url === "/__reload") {
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
    res.write(": ok\n\n");
    clients.add(res);
    req.on("close", () => clients.delete(res));
    return;
  }
  let file = path.normalize(path.join(ROOT, url === "/" ? "index.html" : url));
  const rel = path.relative(ROOT, file);
  if (rel.startsWith("..") || BLOCK.some(b => rel === b || rel.startsWith(b + path.sep)) || rel.startsWith(".git")) {
    res.writeHead(403); return res.end("forbidden");
  }
  send(res, file);
}).listen(PORT, "0.0.0.0", () => {
  console.log(`개발 서버 시작: http://localhost:${PORT}`);
  for (const list of Object.values(os.networkInterfaces()))
    for (const a of list || []) if (a.family === "IPv4" && !a.internal) console.log(`  같은 Wi-Fi 기기: http://${a.address}:${PORT}`);
  console.log("파일을 저장하면 열린 브라우저가 자동으로 새로고침됩니다. 끝내려면 Ctrl+C");
});

function send(res, file) {
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end("not found"); }
    const ext = path.extname(file).toLowerCase();
    const headers = { "Content-Type": TYPES[ext] || "application/octet-stream", "Cache-Control": "no-store" };
    if (ext === ".html") {
      let html = data.toString("utf8");
      html = html.includes("</body>") ? html.replace("</body>", RELOAD + "</body>") : html + RELOAD;
      data = Buffer.from(html, "utf8");
    }
    res.writeHead(200, headers);
    res.end(data);
  });
}
