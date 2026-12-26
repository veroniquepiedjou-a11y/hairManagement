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
