// Dates en jours entiers (sans heure), pour éviter tout décalage de fuseau.
export type ISO = string; // AAAA-MM-JJ
const MS = 86_400_000;

export const num = (d: ISO): number => Math.round(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / MS);
export const iso = (n: number): ISO => new Date(n * MS).toISOString().slice(0, 10);
export const addDays = (d: ISO, n: number): ISO => iso(num(d) + n);
export const diffDays = (a: ISO, b: ISO): number => num(a) - num(b);
export const pad = (n: number) => String(n).padStart(2, '0');
export const isoOf = (t: Date): ISO => `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
export const hhmm = (t: Date) => `${pad(t.getHours())}:${pad(t.getMinutes())}`;
/** Instant local (ms) du jour n à HH:MM. */
export const at = (n: number, time = '09:00'): number => {
  const d = iso(n);
  return new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10), +time.slice(0, 2), +time.slice(3, 5)).getTime();
};

export const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const MONTHS_S = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
export const DAYS_S = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
export const DAYS_1 = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];

export const parts = (n: number) => {
  const d = new Date(n * MS);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), w: d.getUTCDay() };
};
export const fromYMD = (y: number, m: number, d: number) => Math.round(Date.UTC(y, m, d) / MS);
export const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const first = (d: number) => (d === 1 ? '1er' : String(d));

/** « 4 janv. » */
export const short = (n: number, year = false) => { const p = parts(n); return `${first(p.d)} ${MONTHS_S[p.m]}${year ? ' ' + p.y : ''}`; };
/** « lundi 4 janvier » */
export const long = (n: number, year = false) => { const p = parts(n); return `${DAYS[p.w]} ${first(p.d)} ${MONTHS[p.m]}${year ? ' ' + p.y : ''}`; };
/** « lun. 4 janv. » */
export const mid = (n: number) => `${DAYS_S[parts(n).w]} ${short(n)}`;
/** « du 4 au 7 janv. » */
export const span = (a: number, b: number) => {
  if (a === b) return `le ${short(a)}`;
  const p = parts(a), q = parts(b);
  return p.m === q.m && p.y === q.y ? `du ${first(p.d)} au ${short(b)}` : `du ${short(a)} au ${short(b)}`;
};
/** « entre le 1er et le 5 janv. » */
export const between = (a: number, b: number) => { const p = parts(a), q = parts(b); return p.m === q.m ? `entre le ${first(p.d)} et le ${short(b)}` : `entre le ${short(a)} et le ${short(b)}`; };
export const rel = (n: number, today: number): string => {
  const d = n - today;
  if (d === 0) return 'aujourd’hui';
  if (d === 1) return 'demain';
  if (d === 2) return 'après-demain';
  if (d === -1) return 'hier';
  if (d === -2) return 'avant-hier';
  return d > 0 ? `dans ${d} jours` : `il y a ${-d} jours`;
};
/** « 4 jours », espace insécable compris. */
export const plural = (n: number, s: string, p = s + 's') => `${n.toLocaleString('fr-FR')}\u00a0${Math.abs(n) < 2 ? s : p}`;
export const dur = (min: number) => { const h = Math.floor(min / 60), m = Math.round(min % 60); return h ? `${h} h${m ? ' ' + pad(m) : ''}` : `${m} min`; };
export const nf = (x: number, d = 1) => x.toLocaleString('fr-FR', { maximumFractionDigits: d, minimumFractionDigits: 0 });
/** « Irritable, triste » : majuscule au premier seulement, sigles intacts. */
export const listing = (l: string[]) => l.map((x, i) => (i && !/^[A-ZÉ]{2}/.test(x) ? x.charAt(0).toLowerCase() + x.slice(1) : x)).join(', ');
/** Ferme la phrase sans doubler le point d'une abréviation (« 5 janv. »). */
export const stop = (s: string) => (s.endsWith('.') ? s : s + '.');
/** Espaces insécables à la française, pour les textes chargés à l'exécution. */
export const typo = (s: string) => s.replace(/ ([:;?!%»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
export const strip = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/[’‘]/g, "'").toLowerCase();
