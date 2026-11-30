const ID_PATTERN = /52G-IT-[A-Z0-9]+-\d+/i;

export function extractAssetId(raw) {
  const text = String(raw || "").trim();
  if (!text) return "";

  const fromUrl = fromMaybeUrl(text);
  if (fromUrl) return fromUrl;

  const hashed = text.match(/#\/?(?:a|asset)\/([^/?#]+)/i);
  if (hashed) return decodeURIComponent(hashed[1]).trim();

  const patterned = text.match(ID_PATTERN);
  if (patterned) return patterned[0].toUpperCase();

  return text.replace(/[\r\n]+/g, "").trim();
}

function fromMaybeUrl(text) {
  if (!/^[a-z]+:\/\//i.test(text) && !text.startsWith("/") && !text.includes("?")) {
    return "";
  }
  try {
    const url = new URL(text, "http://127.0.0.1");
    const query = url.searchParams.get("asset") || url.searchParams.get("id");
    if (query) return query.trim();
    const hash = url.hash.replace(/^#\/?/, "");
    const hashId = hash.match(/^(?:a|asset)\/([^/?#]+)/i);
    if (hashId) return decodeURIComponent(hashId[1]).trim();
    const patterned = `${url.pathname}${url.hash}`.match(ID_PATTERN);
    if (patterned) return patterned[0].toUpperCase();
  } catch {
    return "";
  }
  return "";
}

export function idFromLocation() {
  const params = new URLSearchParams(location.search);
  const query = params.get("asset") || params.get("id");
  if (query) return query.trim();
  return extractAssetId(location.hash || "");
}

export function setAssetHash(assetId) {
  const next = assetId ? `#/a/${encodeURIComponent(assetId)}` : "#/";
  if (location.hash !== next) history.replaceState(null, "", next);
}
