export const CURRENCY = "FCFA";

export const METHODS = { ESPECES: "Espèces", MOBILE_MONEY: "Mobile Money", CARTE: "Carte bancaire", AUTRE: "Autre" } as const;

export function money(value: number | string | null | undefined) {
  return `${Number(value ?? 0).toLocaleString("fr-FR")} ${CURRENCY}`;
}

/** Date locale au format AAAA-MM-JJ. */
export function isoDate(date: Date = new Date()) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseDate(value: string) {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
}

export function addDays(value: string, days: number) {
  const date = parseDate(value);
  date.setDate(date.getDate() + days);
  return isoDate(date);
}

export function frDate(value: string, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) {
  return parseDate(value).toLocaleDateString("fr-FR", options);
}

export const hhmm = (time: string) => time.slice(0, 5);

export function toMinutes(time: string) {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

/** Renvoie null si le rendez-vous dépasse minuit. */
export function addMinutes(time: string, minutes: number) {
  const total = toMinutes(time) + minutes;
  if (total >= 24 * 60) return null;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export function errorText(error: { code?: string; message: string }) {
  if (error.code === "23P01") return "Ce créneau est déjà réservé.";
  return error.message;
}

export const WEEKDAYS = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];

export function downloadCsv(name: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return false;
  const keys = Object.keys(rows[0]);
  const cell = (v: unknown) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // évite l'exécution de formules dans un tableur
    return `"${s.replace(/"/g, '""')}"`;
  };
  const csv = [keys.join(";"), ...rows.map(r => keys.map(k => cell(r[k])).join(";"))].join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
  link.download = `${name}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
  return true;
}

/** Numéro au format international pour WhatsApp (indicatif 237 ajouté aux numéros camerounais à 9 chiffres). */
export function intlPhone(phone: string) {
  const digits = phone.replace(/\D/g, "").replace(/^00/, "");
  return /^[26]\d{8}$/.test(digits) ? `237${digits}` : digits;
}
