export function assertLocalAccess() {
  const host = location.hostname;
  const local = host === "127.0.0.1" || host === "localhost" || host === "[::1]";
  if (local) return true;
  document.body.innerHTML = `
    <main style="max-width:560px;margin:12vh auto;padding:24px;font-family:Segoe UI,sans-serif">
      <h1>Akses ditolak</h1>
      <p>Data aset perusahaan hanya boleh dibuka di komputer ini lewat <strong>http://127.0.0.1</strong>.</p>
      <p>Jalankan <code>start-local.bat</code>, lalu buka alamat yang muncul. Jangan bagikan aplikasi ke jaringan atau internet.</p>
    </main>`;
  return false;
}
