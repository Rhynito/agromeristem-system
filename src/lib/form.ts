export function str(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}
export function strOrNull(fd: FormData, key: string): string | null {
  return str(fd, key) || null;
}
export function num(fd: FormData, key: string, fallback = 0): number {
  const raw = str(fd, key).replace(/\s/g, "").replace(",", ".");
  const n = Number(raw);
  return raw === "" || !Number.isFinite(n) ? fallback : n;
}
export function numOrNull(fd: FormData, key: string): number | null {
  const raw = str(fd, key);
  if (!raw) return null;
  const n = num(fd, key, NaN);
  return Number.isFinite(n) ? n : null;
}
export function intOrNull(fd: FormData, key: string): number | null {
  const n = numOrNull(fd, key);
  return n === null ? null : Math.trunc(n);
}
export function bool(fd: FormData, key: string): boolean {
  const v = fd.get(key);
  return v === "on" || v === "1" || v === "true";
}
export const round2 = (n: number) => Math.round(n * 100) / 100;
