import { extractAssetId } from "./parse-code.js";
import { assetCardHtml, bindAssetCard } from "./asset-card.js";
import { escapeHtml } from "./ui.js";

export function createScanner({ getAssets, setAssets, pendingId, onScan }) {
  const root = document.getElementById("view-scanner");
  let stream = null;
  let cameras = [];
  let currentCam = "";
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
          <p style="color:#475569">Opsional. Scanner USB tidak perlu halaman ini: scan di halaman mana pun, data tampil otomatis. Kamera di sini hanya cadangan.</p>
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
    const id = extractAssetId(raw);
    if (!id) return;
    if (fromScan) {
      const now = Date.now();
      if (id === lastText && now - lastAt < 1500) return;
      lastText = id;
      lastAt = now;
      onScan?.(id);
      return;
    }
    const manual = root.querySelector("#manual-id");
    if (manual) manual.value = id;
    renderPanel(id);
  }

  function renderPanel(id) {
    const panel = root.querySelector("#detail-panel");
    if (!panel) return;
    const item = getAssets().find((row) => row.asset_id.toUpperCase() === id.toUpperCase());
    if (!item) {
      panel.innerHTML = `<div class="card" style="padding:16px"><strong>${escapeHtml(id)}</strong> tidak ditemukan di data lokal.</div>`;
      return;
    }
    panel.innerHTML = `<div class="card" style="padding:16px">${assetCardHtml(item)}</div>`;
    bindAssetCard(panel, item, {
      getAssets,
      setAssets,
      onSaved(next) {
        renderPanel(next.asset_id);
      },
    });
  }

  return { render, stopCamera, lookup };
}
