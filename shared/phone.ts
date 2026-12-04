// Telefon numaraları E.164 biçiminde saklanır (ör. +905321234567).

/** Kullanıcının yazdığı numarayı E.164'e çevirir; geçersizse null. Türkiye numaraları için 0/90 önekleri tamamlanır. */
export function normalizePhone(input: string): string | null {
  const raw = input.trim();
  const digits = raw.replace(/\D/g, "");
  if (!digits) return null;
  let d = digits;
  if (raw.startsWith("+")) {
    // uluslararası biçim, olduğu gibi
  } else if (d.startsWith("00")) {
    d = d.slice(2);
  } else if (d.length === 11 && d.startsWith("0")) {
    d = `90${d.slice(1)}`;
  } else if (d.length === 10 && d.startsWith("5")) {
    d = `90${d}`;
  }
  if (d.startsWith("90") && !/^905\d{9}$/.test(d)) return null; // Türkiye cep numarası
  if (d.length < 8 || d.length > 15) return null;
  return `+${d}`;
}

/** Görüntüleme: +90 532 123 45 67 */
export function formatPhone(e164: string): string {
  const m = /^\+90(\d{3})(\d{3})(\d{2})(\d{2})$/.exec(e164);
  return m ? `+90 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : e164;
}
