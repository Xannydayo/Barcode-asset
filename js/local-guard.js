function isAllowedHost(hostname) {
  const host = String(hostname || "")
    .replace(/^\[|\]$/g, "")
    .toLowerCase();
  if (!host) return false;
  if (host === "localhost" || host === "127.0.0.1" || host === "::1") return true;
  if (host.endsWith(".local")) return true;
  if (/^10(?:\.\d{1,3}){3}$/.test(host)) return true;
  if (/^192\.168(?:\.\d{1,3}){2}$/.test(host)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])(?:\.\d{1,3}){2}$/.test(host)) return true;
  return false;
}

export function assertLocalAccess() {
  if (isAllowedHost(location.hostname)) return true;
  document.body.innerHTML = `
    <main style="max-width:560px;margin:12vh auto;padding:24px;font-family:Segoe UI,sans-serif">
      <h1>Akses ditolak</h1>
      <p>Aplikasi ini hanya untuk komputer ini dan HP di <strong>WiFi kantor yang sama</strong> (IP 192.168… / 10…).</p>
      <p>Di PC, jalankan <code>start-local.bat</code>, lalu di HP buka alamat LAN yang tercetak di jendela server — bukan internet publik.</p>
    </main>`;
  return false;
}
