export function drawQr(host, text) {
  host.innerHTML = "";
  if (typeof window.QRCode !== "function") {
    host.innerHTML = `<div style="padding:24px;color:#b91c1c">Library QR tidak termuat. Muat ulang halaman.</div>`;
    return;
  }
  new window.QRCode(host, {
    text: String(text),
    width: 148,
    height: 148,
    colorDark: "#0f172a",
    colorLight: "#ffffff",
    correctLevel: window.QRCode.CorrectLevel.M,
  });
}

export function drawBarcode(host, text) {
  host.innerHTML = "";
  if (typeof window.JsBarcode !== "function") {
    host.innerHTML = `<div style="padding:24px;color:#b91c1c">Library barcode tidak termuat. Muat ulang halaman.</div>`;
    return;
  }
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  host.appendChild(svg);
  window.JsBarcode(svg, String(text), {
    format: "CODE128",
    displayValue: false,
    height: 56,
    margin: 4,
    width: 1.4,
  });
}
