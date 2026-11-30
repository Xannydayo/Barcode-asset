import { assertLocalAccess } from "./local-guard.js";
import { loadAssets, saveAssets } from "./store.js";
import { createDashboard } from "./dashboard.js";
import { createLabels } from "./labels.js";
import { createScanner } from "./scanner.js";
import { createAssetOverlay } from "./asset-card.js";
import { installWedgeListener } from "./wedge.js";
import { idFromLocation } from "./parse-code.js";

if (!assertLocalAccess()) {
  throw new Error("Akses non-lokal ditolak");
}

let assets = loadAssets();
let view = "assets";

function getAssets() {
  return assets;
}

function setAssets(next) {
  assets = next;
  saveAssets(assets);
}

const overlay = createAssetOverlay({
  getAssets,
  setAssets,
  onSaved() {
    if (view === "assets") dashboard.render();
  },
});

function openAsset(raw) {
  overlay.show(raw);
}

const dashboard = createDashboard({
  getAssets,
  setAssets,
  openAsset,
});

const labels = createLabels({ getAssets });
const scanner = createScanner({
  getAssets,
  setAssets,
  pendingId() {
    return "";
  },
  onScan: openAsset,
});

function setView(name) {
  view = name;
  document.querySelectorAll("[data-view]").forEach((el) => {
    el.classList.toggle("active", el.dataset.view === name);
  });
  document.querySelectorAll(".view").forEach((el) => {
    el.hidden = el.id !== `view-${name}`;
  });
  const titles = {
    assets: ["Daftar Aset", "Inventaris lokal. Scan barcode USB di halaman mana pun untuk membuka data."],
    labels: ["Label Generator", "Cetak stiker QR/Barcode yang hanya berisi asset_id."],
    scanner: ["Kamera", "Opsional: pindai dengan kamera perangkat. Scanner USB tidak perlu halaman ini."],
  };
  document.getElementById("page-title").textContent = titles[name][0];
  document.getElementById("page-sub").textContent = titles[name][1];
  if (name !== "scanner") scanner.stopCamera();
  if (name === "assets") dashboard.render();
  if (name === "labels") labels.render();
  if (name === "scanner") scanner.render();
}

document.querySelectorAll("[data-view]").forEach((btn) => {
  btn.addEventListener("click", () => setView(btn.dataset.view));
});

installWedgeListener(openAsset);
window.addEventListener("hashchange", () => {
  const id = idFromLocation();
  if (id) openAsset(id);
});

setView("assets");
const initial = idFromLocation();
if (initial) openAsset(initial);
