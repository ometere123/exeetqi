// Meridian Billing: the vendor's tiny billing service (Node built-ins only).
// GET /health -> {"status":"ok"}   GET /invoices/INV-001 -> invoice from data.json   anything else -> 404
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(readFileSync(join(here, "data.json"), "utf8"));
const port = Number(process.env.PORT ?? 18180);

const send = (res, status, body) => {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
};

createServer((req, res) => {
  if (req.method !== "GET") return send(res, 405, { error: "method not allowed" });
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/health") return send(res, 200, { status: "ok" });
  const m = /^\/invoices\/([A-Z0-9-]{1,32})$/.exec(url.pathname);
  const invoice = m && data.invoices.find((i) => i.id === m[1]);
  if (invoice) return send(res, 200, invoice);
  return send(res, 404, { error: "not found" });
}).listen(port, "127.0.0.1", () => console.log(`meridian-billing listening on 127.0.0.1:${port}`));
