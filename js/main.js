import { loadAssets, saveAssets } from "./store.js";
import { createDashboard } from "./dashboard.js";
import { createLabels } from "./labels.js";
import { createScanner } from "./scanner.js";

let assets = loadAssets();
let view = "assets";
let pendingScanId = "";

function getAssets() {
  return assets;
}

function setAssets(next) {
  assets = next;
  saveAssets(assets);
}

const dashboard = createDashboard({
  getAssets,
  setAssets,
  openScannerWith(id) {
    pendingScanId = id;
    setView("scanner");
  },
});

const labels = createLabels({ getAssets });
const scanner = createScanner({
  getAssets,
  setAssets,
  pendingId() {
    const id = pendingScanId;
    pendingScanId = "";
    return id;
  },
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
    assets: ["Daftar Aset", "Inventaris perangkat IT, import/export CSV, dan ringkasan status."],
    labels: ["Label Generator", "Cetak stiker QR/Barcode yang hanya berisi asset_id."],
    scanner: ["Web Scanner", "Pindai label di lapangan lalu update data aset."],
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

setView("assets");
