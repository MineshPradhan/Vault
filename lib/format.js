/**
 * Plain helpers, deliberately in their own file.
 *
 * These used to live in Vault.jsx, which ItemCard.jsx imported from — while
 * Vault.jsx imported ItemCard.jsx. That cycle broke the client bundle and
 * left every animated element stuck at its initial opacity of 0, so pages
 * rendered blank. Keep shared utilities out of component files.
 */

export function bytes(n) {
  n = Number(n) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${(n / 1024).toFixed(0)} KB`;
  if (n < 1073741824) return `${(n / 1048576).toFixed(1)} MB`;
  return `${(n / 1073741824).toFixed(2)} GB`;
}

export function ext(name) {
  const parts = String(name).split(".");
  return parts.length > 1 ? parts.pop().slice(0, 4).toUpperCase() : "FILE";
}

export function when(iso) {
  return new Date(iso).toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
