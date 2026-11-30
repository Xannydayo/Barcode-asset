import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PORT = Number(process.env.PORT) || 8787;
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = path.join(ROOT, "data", "assets.json");
const MAX_BODY = 8 * 1024 * 1024;

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/plain; charset=utf-8",
};

function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const net of list || []) {
      if (net.internal || (net.family !== "IPv4" && net.family !== 4)) continue;
      out.push(net.address);
    }
  }
  return out;
}

const server = http.createServer((req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
  if (url.pathname === "/api/info") {
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(
      JSON.stringify({
        port: PORT,
        urls: lanAddresses().map((ip) => `http://${ip}:${PORT}`),
      })
    );
    return;
  }
  if (url.pathname === "/api/assets" && req.method === "GET") {
    fs.readFile(DATA_FILE, "utf8", (err, data) => {
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(err ? "[]" : data);
    });
    return;
  }
  if (url.pathname === "/api/assets" && req.method === "PUT") {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        res.writeHead(413);
        res.end("Too large");
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const text = Buffer.concat(chunks).toString("utf8");
        const parsed = JSON.parse(text);
        if (!Array.isArray(parsed)) throw new Error("invalid");
        fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
        fs.writeFileSync(DATA_FILE, JSON.stringify(parsed, null, 2));
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end('{"ok":true}');
      } catch {
        res.writeHead(400);
        res.end("Invalid JSON");
      }
    });
    return;
  }
  let rel = decodeURIComponent(url.pathname);
  if (rel === "/") rel = "/index.html";
  const file = path.resolve(ROOT, "." + rel.replace(/\\/g, "/"));
  const rootWithSep = ROOT.endsWith(path.sep) ? ROOT : ROOT + path.sep;
  if (file !== ROOT && !file.startsWith(rootWithSep)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(err.code === "ENOENT" ? 404 : 500);
      res.end("Not found");
      return;
    }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
    res.end(data);
  });
});

server.listen(PORT, "0.0.0.0", () => {
  const lans = lanAddresses();
  console.log("");
  console.log("  IT Asset Tracker");
  console.log(`  PC     → http://127.0.0.1:${PORT}`);
  if (lans.length) {
    for (const ip of lans) console.log(`  HP     → http://${ip}:${PORT}`);
    console.log("  HP harus satu WiFi dengan PC ini.");
  } else {
    console.log("  Tidak ketemu IP WiFi. Cek koneksi jaringan PC.");
  }
  console.log("  Data tidak diunggah ke internet. Tutup jendela ini untuk mematikan server.");
  console.log("");
});
