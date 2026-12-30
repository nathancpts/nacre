import { useEffect, useMemo, useState } from 'react';
import { cap, MONTHS, num, parts, strip, typo } from '../core/date.ts';
import type { State } from '../core/types.ts';
import { condition } from '../data/conditions.ts';
import { med, pubmedTerm } from '../data/meds.ts';
import bundled from '../../content/articles.json';
import { act, useStore } from '../store.ts';
import { get, isNative, native } from '../native/bridge.ts';
import { ArticleChart } from '../ui/charts.tsx';
import { Btn, Chip, Empty, H2, Icon, Page, cx, vars } from '../ui/kit.tsx';
import { back, go, toast } from '../ui/nav.ts';
import { Perle, TONE, type Eyes, type Kind, type Mouth, type Tone } from '../ui/perle.tsx';

export interface Article { id: string; kind: string; title: string; deck: string; date: string; tags: string[]; cover: { v: string; l: string }; key: string[]; body: { h: string; p: string }[]; charts: any[]; limits: string; you: string; source: { l: string; url: string }; checks: { l: string; url: string; k: string; c: string }[]; confidence: string; read: number; checked: string }

const valid = (a: any): a is Article => a && typeof a.id === 'string' && typeof a.title === 'string' && Array.isArray(a.key) && Array.isArray(a.body) && Array.isArray(a.checks) && a.checks.length >= 3 && /^https:\/\//.test(a.source?.url ?? '') && a.checks.every((c: any) => /^https:\/\//.test(c.url)) && a.cover?.v;
const tidy = (l: any[]): Article[] => l.filter(valid).map(a => JSON.parse(typo(JSON.stringify(a))));
const load = (): { list: Article[]; updated: string } => {
  const base = bundled as any;
  try { const c = JSON.parse(native.load('articles') || 'null'); if (c?.updated > base.updated && Array.isArray(c.articles)) return { list: tidy(c.articles), updated: c.updated }; } catch { /* copie locale illisible : on garde la version embarquée */ }
  return { list: tidy(base.articles), updated: base.updated };
};
let cache = load(), subs: (() => void)[] = [], fetched = 0;
/** Récupère les nouveaux articles publiés sur GitHub (content/articles.json). */
export async function refreshArticles(force = false) {
  if (!isNative || (!force && Date.now() - fetched < 3 * 3600000)) return false;
  fetched = Date.now();
  const r = await get(`https://raw.githubusercontent.com/${native.info().repo}/main/content/articles.json`);
  if (r.status !== 200) return false;
  try { const j = JSON.parse(r.body), l = tidy(j.articles); if (l.length && j.updated >= cache.updated) { cache = { list: l, updated: j.updated }; native.save('articles', JSON.stringify({ updated: j.updated, articles: l })); subs.forEach(f => f()); return true; } } catch { /* fichier incomplet */ }
  return false;
}
export function useArticles() { const [, r] = useState(0); useEffect(() => { const f = () => r(x => x + 1); subs.push(f); return () => { subs = subs.filter(x => x !== f); }; }, []); return cache; }

export function interests(st: State): Set<string> {
  const p = st.profile, t = new Set<string>(p.conditions.flatMap(c => condition(c)?.tags ?? []));
  if (st.meds.length) t.add('médicaments'); for (const x of st.meds) if (med(x.kb)?.flags.some(f => f === 'serotonin' || f === 'prolactin')) t.add('humeur');
  if (st.contra.method !== 'none') t.add('contraception'); if (st.contra.method === 'pill') t.add('pilule'); if (p.goal === 'conceive') t.add('fertilité'); if (p.goal === 'pregnant' || st.pregnancy) t.add('grossesse'); if (p.goal === 'peri') t.add('ménopause');
  if ((p.usualPain ?? 0) >= 5) t.add('douleur'); if ((p.sport ?? 0) >= 2) t.add('sport'); if (p.products.some(x => x === 'tampon' || x === 'cup' || x === 'panty')) t.add('protections'); if (p.pms.length || (p.pmsImpact ?? 0) > 1) t.add('spm'); if ((p.moodBase ?? 5) <= 2) t.add('humeur');
  return t;
}
export const forYou = (l: Article[], st: State) => { const t = interests(st); return l.map((a, i) => ({ a, s: a.tags.filter(x => t.has(x)).length * 3 + (st.read.includes(a.id) ? -2 : 0) + (a.kind === 'Nouveauté' ? 1 : 0) - i * 0.05 })).sort((x, y) => y.s - x.s).map(x => x.a); };

type Cast = [Kind, Tone, Eyes, Mouth, string];
/** Chaque thème a son personnage et sa lumière. */
const CAST: [string, Cast][] = [['grossesse', ['duo', 'peach', 'happy', 'smile', '#ffe3d6,#ffc7d8']], ['post-partum', ['duo', 'peach', 'closed', 'tiny', '#ffe3d6,#ffd9ec']], ['fertilité', ['fleur', 'green', 'open', 'grin', '#d5f3df,#fff1c4']], ['ménopause', ['coquille', 'orange', 'closed', 'smile', '#ffe6c4,#ffd2e0']], ['humeur', ['nuage', 'blue', 'worried', 'tiny', '#dbe6ff,#ecdcff']], ['contraception', ['ovule', 'violet', 'open', 'smile', '#e9dcff,#ffd9e8']], ['endométriose', ['goutte', 'coral', 'worried', 'flat', '#ffddd2,#ffe9b8']], ['douleur', ['goutte', 'coral', 'closed', 'flat', '#ffddd2,#ffe3ee']], ['infections', ['perle', 'blue', 'up', 'o', '#d6ecff,#d9f5e6']], ['sopk', ['coquille', 'violet', 'open', 'smile', '#e6dcff,#d9ecff']], ['sport', ['pousse', 'blue', 'happy', 'grin', '#d8e9ff,#dff5d8']], ['nutrition', ['pousse', 'green', 'open', 'smile', '#e2f4d2,#fff0c0']], ['médicaments', ['perle', 'violet', 'open', 'smirk', '#e6dcff,#ffe0ea']], ['règles', ['goutte', 'rose', 'open', 'smile', '#ffdbe7,#ffe7cf']]];
const cast = (a: Article): Cast => CAST.find(([t]) => a.tags.includes(t))?.[1] ?? CAST[CAST.length - 1][1];
/** Couverture dessinée : le personnage du thème dans une lumière douce. */
function Cover({ a, children, size = 176 }: { a: Article; children: React.ReactNode; size?: number }) {
  const [k, t, e, m, g] = cast(a), [x, y] = g.split(',');
  return <div className="cov" style={{ background: `radial-gradient(90% 130% at 88% 110%, ${TONE[t][1]}, transparent 62%), linear-gradient(130deg, ${x}, ${y})` }}><Perle kind={k} tone={t} eyes={e} mouth={m} look={[-0.7, -0.2]} size={size} still shadow={false} style={{ position: 'absolute', right: -size * 0.12, bottom: -size * 0.2 }} /><div style={{ position: 'relative' }}>{children}</div></div>;
}
const when = (d: string) => { const p = parts(num(d)); return `${p.d} ${MONTHS[p.m]} ${p.y}`; };
export const Verified = ({ a }: { a: Article }) => <span className={cx('tag', a.confidence === 'à confirmer' ? 'warn' : 'good')}><Icon n="SealCheck" s={13} />{a.confidence === 'à confirmer' ? 'À confirmer' : `${a.checks.length} sources`}</span>;
export function ArticleCard({ a, sm, car }: { a: Article; sm?: boolean; car?: boolean }) {
  const st = useStore();
  return <button className={cx('art', sm && 'sm', car && 'car')} onClick={() => go('article', { id: a.id })}><Cover a={a} size={sm ? 104 : car ? 148 : 188}><strong>{a.cover.v}</strong><em>{a.cover.l}</em></Cover><div className="in"><h3>{a.title}</h3><p>{a.deck}</p><div className="meta"><span>{a.kind}</span><Verified a={a} />{st.liked.includes(a.id) && <Icon n="Heart" s={15} style={{ color: 'var(--period)' }} />}</div></div></button>;
}

const FILT: [string, string][] = [['you', 'Pour toi'], ['Nouveauté', 'Nouveautés'], ['Étude', 'Études'], ['Tendance', 'Tendances'], ['Repère', 'Repères'], ['liked', 'Favoris']];
export function Articles() {
  const st = useStore(), { list, updated } = useArticles(), [f, setF] = useState('you'), [q, setQ] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { if (st.settings.online) void refreshArticles(); }, [st.settings.online]);
  const l = useMemo(() => { const s = strip(q.trim()); let r = f === 'you' ? forYou(list, st) : f === 'liked' ? list.filter(a => st.liked.includes(a.id)) : list.filter(a => a.kind === f).sort((a, b) => (a.date < b.date ? 1 : -1)); if (s) r = list.filter(a => strip([a.title, a.deck, ...a.tags, ...a.key].join(' ')).includes(s)); return r; }, [list, st, f, q]);
  return (
    <Page title="Articles" tab wash right={isNative && <button className="ib" aria-label="Actualiser" onClick={async () => { setBusy(true); const ok = await refreshArticles(true); setBusy(false); toast(ok ? 'Articles à jour' : 'Rien de nouveau pour l’instant'); }}><Icon n="ArrowsClockwise" s={21} style={{ opacity: busy ? 0.4 : 1 }} /></button>}>
      <div className="search"><Icon n="MagnifyingGlass" s={17} /><input className="field" placeholder="Pilule, douleur, grossesse…" value={q} onChange={e => setQ(e.target.value)} /></div>
      <div className="hs" style={{ gap: 7, marginBlock: 13 }}>{FILT.map(([k, t]) => <button key={k} className="chip" style={vars({ '--c': 'var(--ink)', background: f === k && !q ? 'var(--ink)' : 'var(--card)', color: f === k && !q ? 'var(--bg)' : 'var(--ink)' })} onClick={() => { native.haptic('tick'); setF(k); setQ(''); }}>{t}</button>)}</div>
      {l.length ? <div className="gap">{l.map((a, i) => <ArticleCard key={a.id} a={a} sm={i > 0 && i !== 4} />)}</div> : <Empty t={f === 'liked' ? 'Aucun favori' : 'Aucun article'} d={f === 'liked' ? 'Touche le cœur d’un article pour le retrouver ici.' : 'Essaie un autre mot, ou cherche dans les études en direct.'} />}
      <H2>Études en direct</H2><p className="lead">Les dernières publications de PubMed, la base mondiale de la recherche médicale.</p>
      <div className="chips">{Object.keys(TOPICS).map(t => <Chip key={t} out set={() => go('studies', { t, q: TOPICS[t] })}>{t}</Chip>)}</div>
      <p className="foot">Rédigés avec l’aide d’une IA à partir des sources citées, puis recoupés un par un. Dernière vérification le {when(updated)}. Ils ne remplacent pas un avis médical.</p>
    </Page>
  );
}
const TOPICS: Record<string, string> = { Règles: 'menstruation[MeSH] OR "menstrual cycle"[ti]', Endométriose: 'endometriosis[ti]', 'SOPK / PMOS': '"polycystic ovary syndrome"[ti] OR "polyendocrine metabolic ovarian syndrome"[ti]', 'SPM et TDPM': '"premenstrual syndrome"[ti] OR "premenstrual dysphoric disorder"[ti]', Contraception: 'contraception[ti] AND women', Fertilité: 'fertility[ti] AND women', Grossesse: 'pregnancy outcome[MeSH] OR "pregnant women"[ti]', Ménopause: 'menopause[ti] OR perimenopause[ti]', 'Santé intime': '"bacterial vaginosis"[ti] OR "vaginal microbiome"[ti] OR "urinary tract infection"[ti]' };

export function ArticleView({ p }: { p: { id: string } }) {
  const st = useStore(), { list } = useArticles(), a = list.find(x => x.id === p.id), liked = st.liked.includes(p.id);
  useEffect(() => { if (a && !st.read.includes(a.id)) act(s => { s.read.push(a.id); }); }, [a?.id]);
  if (!a) return <Page title="Article"><Empty t="Cet article n’est plus disponible" /><Btn k="soft" on={() => back()}>Retour</Btn></Page>;
  return (
    <Page title={a.title} large={false} right={<><button className="ib" aria-label={liked ? 'Retirer des favoris' : 'Ajouter aux favoris'} onClick={() => { native.haptic('success'); act(s => { s.liked = liked ? s.liked.filter(x => x !== a.id) : [...s.liked, a.id]; }); }}><Icon n="Heart" s={23} style={{ color: liked ? 'var(--period)' : 'var(--ink3)' }} /></button><button className="ib" aria-label="Partager" onClick={() => native.share({ text: `${a.title}\n${a.source.url}`, title: a.title })}><Icon n="ShareNetwork" s={21} /></button></>}>
      <div className="art" style={{ boxShadow: 'none', background: 'none', borderRadius: 26 }}><Cover a={a}><strong>{a.cover.v}</strong><em style={{ display: 'block' }}>{a.cover.l}</em></Cover></div>
      <h1 style={{ fontSize: 29, lineHeight: 1.14, letterSpacing: '-.028em', margin: '20px 0 9px' }}>{a.title}</h1><p style={{ fontSize: 18, lineHeight: 1.42, color: 'var(--ink2)' }}>{a.deck}</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '15px 0 20px', alignItems: 'center' }}><Verified a={a} /><span className="small muted">{a.kind}, {when(a.date)}. {a.read} min</span></div>
      <div className="card"><div className="ch" style={vars({ '--c': 'var(--period-t)' })}><Icon n="ListChecks" s={18} /><span>En bref</span></div><ul className="pts" style={{ marginTop: 6 }}>{a.key.map((k, i) => <li key={i}>{k}</li>)}</ul></div>
      <div className="mt"><Btn k="period" ic="ArrowSquareOut" on={() => native.open(a.source.url)}>Lire la source</Btn><p className="small muted center" style={{ marginTop: 7 }}>{a.source.l}</p></div>
      {a.charts[0] && <div className="card mt2"><ArticleChart s={a.charts[0]} /></div>}
      <div className="prose sel mt2">{a.body.map((b, i) => <div key={i}><h3>{b.h}</h3><p>{b.p}</p></div>)}</div>
      {a.charts.slice(1).map((c, i) => <div key={i} className="card mt"><ArticleChart s={c} /></div>)}
      <div className="card mt2"><div className="ch" style={vars({ '--c': 'var(--fertile-t)' })}><Icon n="HandPointing" s={18} /><span>Et pour toi ?</span></div><p style={{ marginTop: 7 }}>{a.you}</p></div>
      <div className="card"><div className="ch" style={vars({ '--c': 'var(--luteal-t)' })}><Icon n="Question" s={18} /><span>Ce qu’on ne sait pas encore</span></div><p style={{ marginTop: 7 }}>{a.limits}</p></div>
      <H2>Comment on a vérifié</H2><p className="lead">{a.checks.length} références comparées le {when(a.checked)}. Touche une ligne pour l’ouvrir.</p>
      <div className="list">{a.checks.map((c, i) => <button key={i} className="row tap" onClick={() => native.open(c.url)}><Icon n="CheckCircle" s={23} style={{ color: 'var(--good)', flex: 'none' }} /><span className="t" style={{ fontSize: 15.5 }}>{c.l}<small>{cap(c.k)}. {c.c}</small></span><Icon n="ArrowSquareOut" s={16} /></button>)}</div>
    </Page>
  );
}

interface Study { id: string; title: string; journal: string; date: string; type: string }
const TYPES: Record<string, string> = { 'Meta-Analysis': 'Méta-analyse', 'Systematic Review': 'Revue systématique', 'Randomized Controlled Trial': 'Essai avec tirage au sort', Review: 'Revue', 'Practice Guideline': 'Recommandation', 'Clinical Trial': 'Essai clinique', 'Observational Study': 'Étude observationnelle', 'Case Reports': 'Cas isolé' };
export async function searchStudies(term: string, solid: boolean, recent: boolean): Promise<Study[]> {
  const base = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/', full = `(${term})${solid ? ' AND (meta-analysis[pt] OR systematic review[pt] OR randomized controlled trial[pt] OR practice guideline[pt])' : ''} AND humans[MeSH Terms]`;
  const a = await get(`${base}esearch.fcgi?db=pubmed&retmode=json&retmax=15&sort=${recent ? 'pub_date' : 'relevance'}&term=${encodeURIComponent(full)}`);
  if (a.status !== 200) throw new Error(a.status ? `PubMed a répondu ${a.status}` : 'Pas de connexion');
  const ids: string[] = JSON.parse(a.body).esearchresult?.idlist ?? [];
  if (!ids.length) return [];
  const b = await get(`${base}esummary.fcgi?db=pubmed&retmode=json&id=${ids.join(',')}`);
  if (b.status !== 200) throw new Error(`PubMed a répondu ${b.status}`);
  const r = JSON.parse(b.body).result;
  return ids.map(id => r[id]).filter(Boolean).map((x: any) => ({ id: x.uid, title: String(x.title).replace(/<[^>]+>/g, ''), journal: x.source, date: x.pubdate, type: (x.pubtype ?? []).map((t: string) => TYPES[t]).filter(Boolean)[0] ?? 'Étude' }));
}
export function Studies({ p }: { p: { t: string; q: string } }) {
  const st = useStore(), [solid, setSolid] = useState(true), [recent, setRecent] = useState(true), [l, setL] = useState<Study[] | null>(null), [err, setErr] = useState('');
  const run = () => { setL(null); setErr(''); searchStudies(p.q, solid, recent).then(setL).catch(e => { setErr(String(e.message ?? e)); setL([]); }); };
  useEffect(() => { if (st.settings.online) run(); else { setErr('L’accès en ligne est coupé dans Réglages, Confidentialité.'); setL([]); } }, [solid, recent, p.q]);
  const link = `https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(p.q)}`;
  return <Page title={p.t} sub="Études en direct"><div className="chips"><Chip on={solid} c="social" set={() => setSolid(!solid)}>Les plus solides</Chip><Chip on={recent} c="social" set={() => setRecent(!recent)}>Les plus récentes</Chip></div>
    <div className="mt2">{l === null ? <Empty t="Recherche en cours…" /> : err ? <Empty t={err}><Btn k="soft" on={run}>Réessayer</Btn></Empty> : !l.length ? <Empty t="Aucune étude trouvée" d="Enlève « Les plus solides » pour élargir." /> : <div className="list">{l.map(x => <button key={x.id} className="row tap" onClick={() => native.open(`https://pubmed.ncbi.nlm.nih.gov/${x.id}/`)}><span className="t" style={{ fontSize: 15.5, lineHeight: 1.36 }} lang="en">{x.title}<small lang="fr">{x.type}. {x.journal}, {x.date}</small></span><Icon n="ArrowSquareOut" s={16} /></button>)}</div>}</div>
    <p className="foot">Titres en anglais, comme sur PubMed. Une étude seule ne suffit jamais : les méta-analyses et revues résument l’ensemble.</p><div className="mt"><Btn k="soft" on={() => native.open(link)}>Ouvrir dans PubMed</Btn></div></Page>;
}
export { pubmedTerm };
