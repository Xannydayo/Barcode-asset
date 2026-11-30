import { BACKUP_STATUSES, STATUSES } from "./sample-data.js";
import { getAsset, upsertAsset } from "./store.js";
import { backupBadge, escapeHtml, optionList, showToast, statusBadge, today } from "./ui.js";

export function createScanner({ getAssets, setAssets, pendingId }) {
  const root = document.getElementById("view-scanner");
  let stream = null;
  let cameras = [];
  let currentCam = "";
  let found = null;
  let raf = 0;
  let lastText = "";
  let lastAt = 0;
  let running = false;

  async function render() {
    await stopCamera();
    root.innerHTML = `
      <div class="scan-layout">
        <div class="card scan-controls no-print">
          <h3 style="margin-top:0">Scan QR / Barcode</h3>
          <p style="color:#475569">Arahkan kamera ke label. Kode cukup berisi <strong>asset_id</strong>. Jika kamera tidak tersedia, ketik ID secara manual.</p>
          <div id="reader">
            <video id="scan-video" playsinline muted autoplay></video>
            <canvas id="scan-canvas" hidden></canvas>
            <div class="scan-frame"></div>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px">
            <select class="select" id="camera-select" style="flex:1;min-width:180px"><option value="">Pilih kamera</option></select>
            <button class="btn btn-primary" id="start-cam">Mulai kamera</button>
            <button class="btn btn-ghost" id="stop-cam">Stop</button>
          </div>
          <p id="cam-status" style="color:#475569;margin:10px 0 0;font-size:13px">Tekan “Mulai kamera”, lalu izinkan akses kamera di browser.</p>
          <p id="cam-error" style="color:#b91c1c;display:none;margin:10px 0 0"></p>
          <div style="display:flex;gap:8px;margin-top:12px">
            <input class="input" id="manual-id" placeholder="Ketik asset_id, mis. 52G-IT-LPT-001">
            <button class="btn btn-outline" id="lookup">Cari</button>
          </div>
        </div>
        <div id="detail-panel"><div class="card" style="padding:16px">Belum ada aset dipindai.</div></div>
      </div>
    `;
    root.querySelector("#start-cam").addEventListener("click", startCamera);
    root.querySelector("#stop-cam").addEventListener("click", stopCamera);
    root.querySelector("#lookup").addEventListener("click", () => lookup(root.querySelector("#manual-id").value));
    root.querySelector("#manual-id").addEventListener("keydown", (e) => {
      if (e.key === "Enter") lookup(e.target.value);
    });
    root.querySelector("#camera-select").addEventListener("change", (e) => {
      currentCam = e.target.value;
    });
    const preset = pendingId();
    if (preset) lookup(preset);
  }

  function setError(message) {
    const err = root.querySelector("#cam-error");
    if (!err) return;
    err.style.display = message ? "block" : "none";
    err.textContent = message || "";
  }

  function setStatus(message) {
    const el = root.querySelector("#cam-status");
    if (el) el.textContent = message;
  }

  async function listCameras() {
    const select = root.querySelector("#camera-select");
    if (!navigator.mediaDevices?.enumerateDevices) {
      throw new Error("Browser ini tidak mendukung akses kamera.");
    }
    const devices = await navigator.mediaDevices.enumerateDevices();
    cameras = devices.filter((d) => d.kind === "videoinput");
    if (!cameras.length) {
      select.innerHTML = `<option value="">Tidak ada kamera</option>`;
      throw new Error("Tidak ada kamera terdeteksi.");
    }
    const back = cameras.find((c) => /back|rear|environment/i.test(c.label));
    if (!currentCam || !cameras.some((c) => c.deviceId === currentCam)) {
      currentCam = (back || cameras[0]).deviceId;
    }
    select.innerHTML = cameras
      .map((c, i) => {
        const label = c.label || `Kamera ${i + 1}`;
        return `<option value="${escapeHtml(c.deviceId)}" ${c.deviceId === currentCam ? "selected" : ""}>${escapeHtml(label)}</option>`;
      })
      .join("");
  }

  async function startCamera() {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Browser tidak mendukung kamera. Gunakan Chrome/Edge/Safari terbaru, dan buka lewat http://localhost (bukan file://).");
      return;
    }
    if (typeof window.jsQR !== "function") {
      setError("Library scanner tidak termuat. Muat ulang halaman.");
      return;
    }
    await stopCamera();
    try {
      const videoConstraints = currentCam
        ? { deviceId: { exact: currentCam }, width: { ideal: 1280 }, height: { ideal: 720 } }
        : { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } };
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: videoConstraints });
      await listCameras();
      const video = root.querySelector("#scan-video");
      video.setAttribute("playsinline", "true");
      video.muted = true;
      video.srcObject = stream;
      await video.play();
      running = true;
      setStatus("Kamera aktif. Arahkan ke QR/barcode.");
      scanLoop();
    } catch (error) {
      setError(cameraErrorMessage(error));
      setStatus("Kamera gagal. Gunakan input manual jika perlu.");
    }
  }

  function scanLoop() {
    const video = root.querySelector("#scan-video");
    const canvas = root.querySelector("#scan-canvas");
    if (!running || !video || !canvas) return;
    if (video.readyState >= 2 && video.videoWidth) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = window.jsQR(image.data, image.width, image.height, {
        inversionAttempts: "dontInvert",
      });
      if (code?.data) lookup(code.data, true);
      else if (window.BarcodeDetector) detectNative(canvas);
    }
    raf = requestAnimationFrame(scanLoop);
  }

  async function detectNative(canvas) {
    try {
      if (!detectNative.detector) {
        const formats = await window.BarcodeDetector.getSupportedFormats();
        detectNative.detector = new window.BarcodeDetector({
          formats: formats.filter((f) =>
            ["qr_code", "code_128", "code_39", "code_93", "codabar", "ean_13", "ean_8"].includes(f)
          ),
        });
      }
      const codes = await detectNative.detector.detect(canvas);
      if (codes[0]?.rawValue) lookup(codes[0].rawValue, true);
    } catch {
      /* native detector optional */
    }
  }

  async function stopCamera() {
    running = false;
    if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      stream = null;
    }
    const video = root.querySelector("#scan-video");
    if (video) video.srcObject = null;
    setStatus("Kamera berhenti.");
  }

  function cameraErrorMessage(error) {
    const name = error?.name || "";
    if (name === "NotAllowedError" || name === "PermissionDeniedError") {
      return "Izin kamera ditolak. Izinkan kamera di ikon gembok/kamera pada address bar, lalu tekan Mulai kamera lagi. Harus dibuka via http://localhost, bukan file://.";
    }
    if (name === "NotFoundError" || name === "OverconstrainedError") {
      return "Kamera tidak ditemukan, atau kamera yang dipilih tidak tersedia. Coba pilih kamera lain.";
    }
    if (name === "NotReadableError" || name === "TrackStartError") {
      return "Kamera sedang dipakai aplikasi lain. Tutup Zoom/Teams/kamera lain, lalu coba lagi.";
    }
    if (name === "SecurityError") {
      return "Browser memblokir kamera karena halaman tidak aman. Jalankan lewat http://localhost.";
    }
    return `Gagal membuka kamera: ${error?.message || error}. Gunakan input manual jika perlu.`;
  }

  function lookup(raw, fromScan = false) {
    const id = String(raw || "").trim();
    if (!id) return;
    if (fromScan) {
      const now = Date.now();
      if (id === lastText && now - lastAt < 1500) return;
      lastText = id;
      lastAt = now;
    }
    const manual = root.querySelector("#manual-id");
    if (manual && fromScan) manual.value = id;
    found = getAsset(getAssets(), id);
    const panel = root.querySelector("#detail-panel");
    if (!panel) return;
    if (!found) {
      panel.innerHTML = `<div class="card" style="padding:16px"><strong>${escapeHtml(id)}</strong> tidak ditemukan di data aset. Import CSV atau tambahkan aset baru.</div>`;
      return;
    }
    renderDetail(found);
  }

  function renderDetail(item) {
    const panel = root.querySelector("#detail-panel");
    panel.innerHTML = `
      <div class="card" style="padding:16px">
        <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">
          <div>
            <div style="color:#64748b;font-size:12px;font-weight:700">ASSET ID</div>
            <h2 style="margin:4px 0 8px">${escapeHtml(item.asset_id)}</h2>
            ${statusBadge(item.status)} ${backupBadge(item.backup_status)}
          </div>
        </div>
        <dl style="display:grid;grid-template-columns:120px 1fr;gap:8px;margin:16px 0">
          <dt>Kategori</dt><dd>${escapeHtml(item.category)}</dd>
          <dt>Model</dt><dd>${escapeHtml(item.brand_model)}</dd>
          <dt>Serial</dt><dd>${escapeHtml(item.serial_number)}</dd>
          <dt>Spek</dt><dd>${escapeHtml(item.specs)}</dd>
          <dt>User</dt><dd>${escapeHtml(item.assigned_user)}</dd>
          <dt>Dept</dt><dd>${escapeHtml(item.department)}</dd>
          <dt>Lokasi</dt><dd>${escapeHtml(item.location)}</dd>
          <dt>Dicek</dt><dd>${escapeHtml(item.last_checked)}</dd>
          <dt>Catatan</dt><dd>${escapeHtml(item.notes)}</dd>
        </dl>
        <form id="quick-form">
          <h4 style="margin:8px 0">Update cepat (tersimpan ke localStorage)</h4>
          <div class="form-grid">
            <label>Status<select class="select" name="status">${optionList(STATUSES, item.status)}</select></label>
            <label>Backup<select class="select" name="backup_status">${optionList(BACKUP_STATUSES, item.backup_status)}</select></label>
            <label>Assigned user<input class="input" name="assigned_user" value="${escapeHtml(item.assigned_user)}"></label>
            <label>Department<input class="input" name="department" value="${escapeHtml(item.department)}"></label>
            <label class="full">Lokasi<input class="input" name="location" value="${escapeHtml(item.location)}"></label>
            <label>Last checked<input class="input" type="date" name="last_checked" value="${escapeHtml(item.last_checked || today())}"></label>
            <label class="full">Catatan<textarea class="textarea" name="notes" rows="3">${escapeHtml(item.notes)}</textarea></label>
          </div>
          <button class="btn btn-primary" style="margin-top:12px" type="submit">Simpan perubahan</button>
        </form>
      </div>
    `;
    panel.querySelector("#quick-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const patch = Object.fromEntries(new FormData(e.target).entries());
      const next = { ...item, ...patch };
      setAssets(upsertAsset(getAssets(), next));
      found = getAsset(getAssets(), item.asset_id);
      showToast("Perubahan aset disimpan.");
      renderDetail(found);
    });
  }

  return { render, stopCamera, lookup };
}
