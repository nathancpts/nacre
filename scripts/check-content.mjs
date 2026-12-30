// Vérifie content/articles.json avant publication : au moins trois sources recoupées, liens valides, textes complets.
import { readFileSync } from 'node:fs';
const file = process.argv[2] ?? 'content/articles.json', bad = [], say = (id, m) => bad.push(`${id} : ${m}`);
let d; try { d = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { console.error(`${file} n'est pas un JSON valide : ${e.message}`); process.exit(1); }
const day = s => /^\d{4}-\d{2}-\d{2}$/.test(s ?? '') && !Number.isNaN(Date.parse(s)), web = u => { try { return new URL(u).protocol === 'https:'; } catch { return false; } }, txt = (s, n = 1) => typeof s === 'string' && s.trim().length >= n;
const KIND = ['Nouveauté', 'Étude', 'Tendance', 'Repère'], CHART = { people: ['n', 'on'], split: ['parts'], bars: ['rows'], range: ['rows', 'max'], diverge: ['rows'], steps: ['rows'], gauge: ['min', 'max', 'v', 'ref'] }, CONF = ['élevée', 'moyenne', 'à confirmer'];
if (d.version !== 1) say('fichier', 'version attendue : 1');
if (!day(d.updated)) say('fichier', '« updated » doit être une date AAAA-MM-JJ');
if (!Array.isArray(d.articles) || !d.articles.length) say('fichier', 'aucun article');
const ids = new Set();
for (const a of d.articles ?? []) {
  const id = a.id ?? '(sans id)';
  if (!/^[a-z0-9-]{3,48}$/.test(a.id ?? '')) say(id, 'id en minuscules, chiffres et tirets');
  if (ids.has(a.id)) say(id, 'id en double'); ids.add(a.id);
  if (!KIND.includes(a.kind)) say(id, `type inconnu : ${a.kind}`);
  if (!txt(a.title, 8) || a.title.length > 90) say(id, 'titre de 8 à 90 caractères');
  for (const k of ['deck', 'limits', 'you']) if (!txt(a[k], 12)) say(id, `« ${k} » manque`);
  if (!day(a.date) || !day(a.checked)) say(id, 'dates « date » et « checked » AAAA-MM-JJ');
  if (!Array.isArray(a.tags) || !a.tags.length) say(id, 'au moins un thème');
  if (!txt(a.cover?.v) || !txt(a.cover?.l)) say(id, 'chiffre de couverture manquant');
  if (!Array.isArray(a.key) || a.key.length < 2) say(id, 'au moins deux points clés');
  if (!Array.isArray(a.body) || !a.body.every(b => txt(b.h) && txt(b.p, 20))) say(id, 'résumé incomplet');
  if (!txt(a.source?.l) || !web(a.source?.url)) say(id, 'lien vers l’article d’origine manquant');
  if (!Array.isArray(a.checks) || a.checks.length < 3) say(id, 'trois sources de vérification au minimum');
  const hosts = new Set(); for (const c of a.checks ?? []) { if (!txt(c.l) || !web(c.url) || !txt(c.c)) say(id, `source mal remplie : ${c.l ?? '?'}`); else hosts.add(new URL(c.url).hostname.replace(/^www\./, '')); }
  if (hosts.size < 2) say(id, 'les vérifications doivent venir d’au moins deux sites différents');
  if (!CONF.includes(a.confidence)) say(id, `confiance inconnue : ${a.confidence}`);
  for (const c of a.charts ?? []) { if (!CHART[c.t]) say(id, `graphique inconnu : ${c.t}`); else for (const k of CHART[c.t]) if (c[k] === undefined) say(id, `graphique « ${c.t} » : il manque « ${k} »`); if (!txt(c.title)) say(id, 'graphique sans titre'); }
  if (/[A-Za-zÀ-ÿ]'[A-Za-zÀ-ÿ]/.test(JSON.stringify([a.title, a.deck, a.key, a.body, a.limits, a.you]))) say(id, 'apostrophe droite dans le texte, utilise ’');
}
if (bad.length) { console.error(`${bad.length} problème(s) :\n- ` + bad.join('\n- ')); process.exit(1); }
console.log(`${d.articles.length} articles valides, ${d.articles.reduce((n, a) => n + a.checks.length, 0)} sources recoupées, mis à jour le ${d.updated}`);
