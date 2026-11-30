export function statusBadge(status) {
  const map = {
    Aktif: "badge-aktif",
    Perbaikan: "badge-perbaikan",
    Rusak: "badge-rusak",
    Cadangan: "badge-cadangan",
  };
  return `<span class="badge ${map[status] || "badge-na"}">${escapeHtml(status)}</span>`;
}

export function backupBadge(status) {
  const map = {
    "Sudah Backup": "badge-backup",
    Pending: "badge-pending",
    "N/A": "badge-na",
  };
  return `<span class="badge ${map[status] || "badge-na"}">${escapeHtml(status)}</span>`;
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function showToast(message) {
  const el = document.getElementById("toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove("show"), 2400);
}

export function optionList(values, selected) {
  return values
    .map(
      (value) =>
        `<option value="${escapeHtml(value)}" ${value === selected ? "selected" : ""}>${escapeHtml(value)}</option>`
    )
    .join("");
}

export function today() {
  return new Date().toISOString().slice(0, 10);
}
