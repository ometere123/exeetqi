// Local static server that mimics Netlify's compression and caching, for honest Lighthouse runs. Usage: node scripts/serve.mjs [port]
import { createServer } from "node:http"; import { existsSync, readFileSync, statSync } from "node:fs"; import { gzipSync, brotliCompressSync } from "node:zlib"; import path from "node:path";
import { walletCheck } from "./wallet-check.mjs";
import { openAgreements } from "./agreements.mjs";
const out = path.resolve(import.meta.dirname, "../out"); const port = Number(process.argv[2] ?? 4173);
const agreements = process.env.EXEETQI_WALLET_CHECK === "1" && process.env.EXEETQI_WORKSPACE_DB
  ? await openAgreements(process.env.EXEETQI_WORKSPACE_DB) : undefined;
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2", ".png": "image/png", ".svg": "image/svg+xml", ".txt": "text/plain", ".md": "text/plain", ".ico": "image/x-icon" };
createServer((req, res) => {
  let p;
  try { p = decodeURIComponent(new URL(req.url, "http://x").pathname); }
  catch { res.writeHead(400); return res.end("Invalid path"); }
  if (p.startsWith("/api/wallet-check/") && process.env.EXEETQI_WALLET_CHECK === "1") {
    void walletCheck(req, res, p, `http://127.0.0.1:${port}`, agreements);
    return;
  }
  let f = path.resolve(out, "." + p);
  if ((f !== out && !f.startsWith(out + path.sep)) || /[\\:\x00]/.test(p)) {
    res.writeHead(404); return res.end("nf");
  }
  if (existsSync(f) && statSync(f).isDirectory()) f = path.join(f, "index.html");
  if (!existsSync(f)) { res.writeHead(404); return res.end("nf"); }
  const ext = path.extname(f); let body = readFileSync(f); const h = { "content-type": types[ext] ?? "application/octet-stream" };
  h["cache-control"] = /^\/(_next\/static|fonts)\//.test(p) ? "public, max-age=31536000, immutable" : "public, max-age=0, must-revalidate";
  if (/\.(html|js|css|json|svg|txt)$/.test(ext) && body.length > 1024) { const ae = String(req.headers["accept-encoding"] ?? ""); if (ae.includes("br")) { body = brotliCompressSync(body); h["content-encoding"] = "br"; } else if (ae.includes("gzip")) { body = gzipSync(body); h["content-encoding"] = "gzip"; } }
  res.writeHead(200, h); res.end(body);
}).listen(port, "127.0.0.1", () => console.log("serving", out, "on", port));
