const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export function arabicNumber(n: number) {
  return String(n).replace(/\d/g, (d) => AR_DIGITS[Number(d)]);
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toLocaleUpperCase("tr"))
    .join("");
}

const rtf = new Intl.RelativeTimeFormat("tr", { numeric: "auto" });
export function relativeTime(ts: number) {
  const diff = (ts - Date.now()) / 1000;
  const abs = Math.abs(diff);
  if (abs < 60) return "az önce";
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), "day");
  return new Date(ts).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
}

/** Takvim tarihi, ör. "3 Aralık 2026". */
export function formatDate(ts: number) {
  return new Date(ts).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
}

/** Kullanıcıya sabit, canlı bir renk tonu ata. */
export function userHue(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  const hues = [128, 60, 230, 20, 300, 95, 350, 200];
  return hues[h % hues.length];
}

export function greeting(d = new Date()) {
  const h = d.getHours();
  if (h < 5) return "Hayırlı geceler";
  if (h < 11) return "Hayırlı sabahlar";
  if (h < 17) return "Hayırlı günler";
  if (h < 21) return "Hayırlı akşamlar";
  return "Hayırlı geceler";
}

export function firstName(name: string) {
  return name.split(/\s+/)[0] ?? name;
}
