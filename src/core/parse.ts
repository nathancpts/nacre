// Saisie libre : « mal au ventre, crevée, 2 tampons, dormi 6h30, douleur 7/10 » -> cases cochées. Tout se passe dans le téléphone.
import { CATS } from '../data/catalog.ts';
import { strip } from './date.ts';
import type { DayLog, Flow, PadKind, PadUse } from './types.ts';

export interface Parsed { log: DayLog; found: { cat: string; id: string }[]; nums: string[]; flow?: Flow; pads: PadUse[] }
const NEG = /\b(pas|aucun|aucune|plus|sans|jamais|ni)\b(\s+(de|d'|du|des|la|le|les|trop|vraiment|eu|mal))*\s*(a\s+(la|l'|le)\s*)?$/;

interface Key { k: string; cat: string; id: string }
const KEYS: Key[] = CATS.flatMap(c => c.items.flatMap(i => i.kw.map(k => ({ k: strip(k), cat: c.id, id: i.id })))).sort((a, b) => b.k.length - a.k.length);
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function parse(text: string): Parsed {
  let t = ' ' + strip(text).replace(/\s+/g, ' ') + ' ';
  const log: DayLog = { sel: {}, num: {} }, found: Parsed['found'] = [], nums: string[] = [], pads: PadUse[] = [];
  let flow: Flow | undefined;
  const eat = (re: RegExp, f: (m: RegExpMatchArray) => void) => { const m = t.match(re); if (m) { f(m); t = t.replace(m[0], ' '.repeat(3)); } };
  const val = (s: string) => parseFloat(s.replace(',', '.'));

  // Mesures
  eat(/(?:dormi|sommeil|nuit de)\s*(?:de\s*)?(\d{1,2})\s*(?:h|heures?)\s*(\d{1,2}|et demie)?/, m => { log.num.sleep = +m[1] * 60 + (m[2] ? (m[2] === 'et demie' ? 30 : +m[2]) : 0); nums.push('Sommeil'); });
  eat(/(\d{1,2})\s*(?:h|heures?)\s*(\d{1,2})?\s*(?:de sommeil|dormies?)/, m => { log.num.sleep = +m[1] * 60 + (m[2] ? +m[2] : 0); nums.push('Sommeil'); });
  eat(/\b(3[5-9][.,]\d{1,2})\s*(?:°|degres?|c\b)?/, m => { log.num.temp = val(m[1]); nums.push('Température'); if (log.num.temp >= 38) add('illness', 'fever'); });
  eat(/\b(\d{2,3}(?:[.,]\d)?)\s*(?:kg|kilos?)\b/, m => { const v = val(m[1]); if (v > 30 && v < 250) { log.num.weight = v; nums.push('Poids'); } });
  eat(/(?:douleur|mal|crampes?)?\s*(?:a|:)?\s*\b(10|\d)\s*(?:\/|sur)\s*10\b/, m => { log.num.pain = +m[1]; nums.push('Douleur'); t += ' '; if (/mal|douleur/.test(m[0])) t += ''; });
  // « mal au ventre 7 » : un chiffre seul, juste après la douleur, sans unité derrière.
  const seul = log.num.pain === undefined && t.match(/\b(?:douleurs?|mal|crampes?|migraine)\b(?: [a-z']+){0,3} ?:? ?(10|\d)(?=\s*(?:[,;]|\.(?!\d)|$))/);
  if (seul) { log.num.pain = +seul[1]; nums.push('Douleur'); t = t.replace(seul[0], seul[0].replace(/\d+$/, ' ')); }
  eat(/(\d{1,2})\s*verres?\s*d'eau/, m => { log.num.water = +m[1]; nums.push('Eau'); });
  eat(/(\d(?:[.,]\d)?)\s*(?:l|litres?)\s*d'eau/, m => { log.num.water = Math.round(val(m[1]) * 4); nums.push('Eau'); });

  // Protections
  const N: Record<string, number> = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8 };
  const kinds: [RegExp, PadKind][] = [[/tampons?/, 'tampon'], [/serviettes?/, 'pad'], [/protege[- ]slips?/, 'liner'], [/culottes? menstruelles?|culottes? de regles/, 'panty'], [/coupes?(?: menstruelles?)?|\bcup\b/, 'cup'], [/disques?/, 'disc']];
  for (const [re, k] of kinds) eat(new RegExp(`(\\d{1,2}|un|une|deux|trois|quatre|cinq|six|sept|huit)\\s+(?:gros\\s+|grosses\\s+)?(?:${re.source})\\s*(pleins?|pleines?|trempes?|a moitie|presque vides?)?`), m => {
    const n = Math.min(15, N[m[1]] ?? +m[1]), q = m[2] ?? '', s = /plein|tremp/.test(q) ? 3 : /vide/.test(q) ? 1 : 2;
    for (let i = 0; i < n; i++) pads.push({ k, s: s as 1 | 2 | 3 });
  });

  // Flux
  const FL: [RegExp, Flow][] = [
    [/\b(pas de regles|pas de sang|regles finies|plus de sang|regles terminees)\b/, 0], [/\b(tres abondante?s?|hemorragi\w*|enormement de sang|flux enorme)\b/, 5],
    [/\b(flux|regles?|saignements?)\s+(tres\s+)?(abondante?s?|forte?s?|gros|grosses)\b|\bbeaucoup de sang\b/, 4], [/\b(flux|regles?|saignements?)\s+(moyen(?:ne)?s?|normale?s?|normaux)\b/, 3],
    [/\b(flux|regles?|saignements?)\s+(tres\s+)?(legere?s?|faibles?)\b|\bpeu de sang\b/, 2], [/\b(spotting|traces? de sang|quelques gouttes)\b/, 1],
    [/\b(j'ai mes regles|regles (?:ont )?(?:commence\w*|arrivee?s?|debarquee?s?)|premier jour des regles|mes regles sont la)\b/, 3],
  ];
  for (const [re, v] of FL) if (flow === undefined && re.test(t)) { flow = v; t = t.replace(re, '   '); }

  function add(cat: string, id: string) {
    const c = CATS.find(x => x.id === cat)!, cur = log.sel[cat] ?? [];
    if (cur.includes(id)) return;
    log.sel[cat] = c.one ? [id] : [...cur.filter(x => x !== c.none), id];
    found.push({ cat, id });
  }
  for (const { k, cat, id } of KEYS) {
    const re = new RegExp(`(^|[^a-z0-9])(${esc(k)})(?=$|[^a-z0-9])`);
    let m: RegExpMatchArray | null, guard = 0;
    while ((m = t.match(re)) && guard++ < 4) {
      const i = m.index! + m[1].length, before = t.slice(Math.max(0, i - 26), i);
      const neg = !/^(pas|aucun|plus|peu|sans)/.test(k) && NEG.test(before);
      if (!neg && !(c1(cat) && log.sel[cat]?.length)) add(cat, id);
      t = t.slice(0, i) + ' '.repeat(k.length) + t.slice(i + k.length);
    }
  }
  if (log.num.pain === undefined && log.sel.pain?.some(x => x !== 'none')) {
    const s = strip(text);
    log.num.pain = /atroce|insupportable|horrible|enorme|pliee en deux/.test(s) ? 8 : /tres mal|fort|grosse?s? (crampe|douleur|migraine)|super mal/.test(s) ? 6 : /un peu|leger|legere|petit/.test(s) ? 2 : 4;
  }
  return { log, found, nums, flow, pads };
}
const c1 = (id: string) => !!CATS.find(c => c.id === id)?.one;

/** Dates collées depuis n'importe où : « 12/03/2026, 9 avril, 2026-05-07… » -> débuts de règles. */
export function parseDates(text: string, today: number): number[] {
  const M = ['jan', 'fev', 'mar', 'avr', 'mai', 'juin', 'juil', 'aou', 'sep', 'oct', 'nov', 'dec'], s = strip(text), out = new Set<number>();
  const y0 = new Date(today * 86_400_000).getUTCFullYear();
  const put = (y: number, m: number, d: number) => { if (m < 0 || m > 11 || d < 1 || d > 31) return; if (y < 100) y += 2000; const n = Math.round(Date.UTC(y, m, d) / 86_400_000); if (n <= today && n > today - 3650) out.add(n); };
  let r = s.replace(/(\d{4})-(\d{1,2})-(\d{1,2})/g, (_, y, m, d) => { put(+y, +m - 1, +d); return ' '; });
  r = r.replace(/(\d{1,2})[/.](\d{1,2})[/.](\d{2,4})/g, (_, d, m, y) => { put(+y, +m - 1, +d); return ' '; });
  r = r.replace(/(\d{1,2})(?:er)?\s+(jan|fev|mar|avr|mai|juin|juil|aou|sep|oct|nov|dec)[a-z.]*\s*(\d{4})?/g, (_, d, m, y) => { const mi = M.indexOf(m); if (y) put(+y, mi, +d); else { const n = Math.round(Date.UTC(y0, mi, +d) / 86_400_000); put(n > today ? y0 - 1 : y0, mi, +d); } return ' '; });
  r.replace(/(\d{1,2})[/.](\d{1,2})(?!\d)/g, (_, d, m) => { const n = Math.round(Date.UTC(y0, +m - 1, +d) / 86_400_000); put(n > today ? y0 - 1 : y0, +m - 1, +d); return ' '; });
  return [...out].sort((a, b) => a - b);
}
