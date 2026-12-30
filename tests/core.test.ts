import { describe, expect, it } from 'vitest';
import { addDays, at, iso, num, parts, rel, span } from '../src/core/date.ts';
import { applyFlow, detectOvulation, endPeriod, resolve, startPeriod, tempShift, toggleDay } from '../src/core/cycles.ts';
import { buildModel, status } from '../src/core/model.ts';
import { lengthModel, window80 } from '../src/core/predict.ts';
import { defaults, type State } from '../src/core/types.ts';
import { packInfo } from '../src/core/contraception.ts';
import { pregInfo, laborCheck } from '../src/core/pregnancy.ts';
import { norms, periodScore, pillAdvice, lateReport } from '../src/core/health.ts';
import { bestDates, packBag, stockNeed } from '../src/core/planner.ts';
import { moonPhase, moonTest } from '../src/core/moon.ts';
import { parse, parseDates } from '../src/core/parse.ts';
import { inRule, plan, templates } from '../src/core/notify.ts';
import { alerts } from '../src/core/alerts.ts';
import { dejaVu, evaluate, links, pmsSignature, recap, reliability, remedyRanks } from '../src/core/insights.ts';
import { outlook, outlooks } from '../src/core/forecast.ts';
import { T0, gauss, log, rng, withCycles } from './helpers.ts';

describe('dates', () => {
  it('aller-retour, années bissextiles, changement d’heure', () => {
    for (let n = num('2023-12-25'); n < num('2029-01-05'); n++) expect(num(iso(n))).toBe(n);
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(parts(num('2026-12-30'))).toEqual({ y: 2026, m: 11, d: 30, w: 3 });
    expect(new Date(at(num('2027-03-28'), '09:00')).getHours()).toBe(9);
    expect(rel(T0 + 1, T0)).toBe('demain'); expect(span(T0, T0 + 3)).toBe('du 30 déc. au 2 janv.');
  });
});

describe('règles et cycles', () => {
  it('début, fin, fusion', () => {
    const st = withCycles([28, 28], { elapsed: 2 });
    st.periods = startPeriod(st, T0, 5, T0);
    expect(st.periods).toHaveLength(3); // déjà en règles : rien n'est dupliqué
    const st2 = withCycles([28, 28], { elapsed: 29 });
    st2.periods = startPeriod(st2, T0, 5, T0);
    expect(st2.periods).toHaveLength(4); expect(st2.periods[3]).toEqual({ s: iso(T0), e: null });
    st2.periods = endPeriod(st2, T0 + 3, 5, T0 + 3);
    expect(st2.periods[3]).toEqual({ s: iso(T0), e: iso(T0 + 3) });
  });
  it('des règles ouvertes se ferment seules', () => {
    const st = defaults(); st.periods = [{ s: iso(T0 - 20), e: null }];
    const [p] = resolve(st.periods, T0, 5); expect(p.open).toBe(false); expect(p.e - p.s + 1).toBe(5);
    const m = buildModel(st, T0); expect(m.cur!.onPeriod).toBe(false); expect(m.cur!.day).toBe(21);
  });
  it('le flux noté crée, prolonge ou reste un saignement hors règles', () => {
    let st = withCycles([28], { elapsed: 28 }); st.periods.pop();
    st.periods = applyFlow(st, T0, 3, 5, T0); expect(st.periods[1]).toEqual({ s: iso(T0), e: null });
    st = withCycles([28], { elapsed: 9 });
    const n = st.periods.length; st.periods = applyFlow(st, T0, 3, 5, T0); expect(st.periods).toHaveLength(n);
    st = withCycles([28], { elapsed: 5 }); st.periods = applyFlow(st, T0, 2, 5, T0); expect(st.periods[1].e).toBe(iso(T0));
    st = defaults(); st.periods = [{ s: iso(T0 - 3), e: null }]; st.periods = applyFlow(st, T0, 0, 5, T0); expect(st.periods[0].e).toBe(iso(T0 - 1));
  });
  it('édition au calendrier', () => {
    const st = withCycles([], { elapsed: 10 });
    st.periods = toggleDay(st, T0 - 5, 5, T0); expect(st.periods[0].e).toBe(iso(T0 - 5));
    st.periods = toggleDay(st, T0 - 10, 5, T0); expect(st.periods[0].s).toBe(iso(T0 - 9));
    for (let d = T0 - 9; d <= T0 - 5; d++) st.periods = toggleDay(st, d, 5, T0);
    expect(st.periods).toHaveLength(0);
  });
});

describe('prévisions', () => {
  it('cycle régulier : date exacte et marge étroite', () => {
    const m = buildModel(withCycles([28, 28, 29, 28, 27, 28, 28, 29], { elapsed: 10, profile: { regularity: 'reg' } }), T0);
    expect(m.next!.days).toBeGreaterThanOrEqual(17); expect(m.next!.days).toBeLessThanOrEqual(19);
    expect(m.next!.hi - m.next!.lo).toBeLessThanOrEqual(4); expect(m.next!.conf).not.toBe('basse');
  });
  it('sans historique : prévision large mais présente', () => {
    const st = defaults(); st.periods = [{ s: iso(T0 - 4), e: null }];
    const m = buildModel(st, T0); expect(m.next).not.toBeNull(); expect(m.next!.hi - m.next!.lo).toBeGreaterThan(5);
  });
  it('cycles irréguliers : marge plus large', () => {
    const a = buildModel(withCycles([25, 38, 29, 44, 31, 27], { profile: { regularity: 'irr' } }), T0), b = buildModel(withCycles([28, 28, 28, 28, 28, 28], {}), T0);
    expect(a.next!.hi - a.next!.lo).toBeGreaterThan((b.next!.hi - b.next!.lo) * 2);
  });
  it('les probabilités sont cohérentes', () => {
    const m = buildModel(withCycles([28, 30, 27, 29], {}), T0);
    const s = lengthModel([28, 30, 27, 29], defaults().profile, { method: 'none' }).pmf.reduce((a, b) => a + b, 0);
    expect(s).toBeCloseTo(1, 5);
    for (let d = T0; d < T0 + 300; d++) { expect(m.bleedAt(d)).toBeGreaterThanOrEqual(0); expect(m.bleedAt(d)).toBeLessThanOrEqual(1); expect(m.fertAt(d)).toBeLessThanOrEqual(1); }
    expect(m.starts.length).toBeGreaterThanOrEqual(8);
    for (let i = 1; i < m.starts.length; i++) expect(m.starts[i] - m.starts[i - 1]).toBeGreaterThan(24);
  });
  it('retard : la date glisse, jamais dans le passé', () => {
    for (const e of [28, 30, 34, 45, 70, 118]) {
      const m = buildModel(withCycles([28, 28, 28, 28, 28], { elapsed: e }), T0);
      expect(m.next!.mode).toBeGreaterThanOrEqual(T0); expect(m.next!.lo).toBeGreaterThanOrEqual(T0);
      if (e > 29) expect(m.late).toBeGreaterThan(0);
      expect(status(m).big.length).toBeGreaterThan(0);
    }
    expect(buildModel(withCycles([28, 28, 28, 28, 28], { elapsed: 40 }), T0).lateOut).toBe(true);
  });
  it('un test d’ovulation positif recale la date des règles', () => {
    const st = withCycles([28, 28, 28, 28], { elapsed: 21 });
    log(st, T0 - 1, l => { l.sel.tests = ['lh_pos']; });
    const m = buildModel(st, T0);
    expect(m.ovu).toEqual({ d: T0, src: 'lh', sure: true }); expect(m.next!.days).toBeGreaterThanOrEqual(12); expect(m.next!.days).toBeLessThanOrEqual(14);
    expect(m.info(T0).ovu).toBe(true);
  });
  it('la fenêtre des 80 % contient bien 80 % des cycles simulés', () => {
    const r = rng(7); let ok = 0, tot = 0, err = 0;
    for (let k = 0; k < 160; k++) {
      const mu = 29 + gauss(r) * 2.5, sd = 1.2 + r() * 2.5, L = Array.from({ length: 9 }, () => Math.round(Math.max(20, mu + gauss(r) * sd)));
      const model = lengthModel(L.slice(0, 8), defaults().profile, { method: 'none' }), [lo, hi] = window80(model.pmf);
      tot++; if (L[8] >= lo && L[8] <= hi) ok++; err += Math.abs(L[8] - model.mean);
    }
    expect(ok / tot).toBeGreaterThan(0.76); expect(ok / tot).toBeLessThan(0.97); expect(err / tot).toBeLessThan(2.6);
  });
});

describe('ovulation', () => {
  it('règle des trois températures', () => {
    const t = [36.4, 36.45, 36.35, 36.4, 36.5, 36.4, 36.45, 36.7, 36.75, 36.8, 36.8];
    expect(tempShift(t.map((x, i) => ({ d: i, t: x })))).toEqual({ d: 6, cover: 36.5 });
    expect(tempShift([36.4, 36.5, 36.4, 36.5, 36.4, 36.5, 36.6, 36.5, 36.6].map((x, i) => ({ d: i, t: x })))).toBeNull();
  });
  it('la fièvre est ignorée', () => {
    const st = defaults();
    [36.4, 36.4, 36.5, 36.4, 36.4, 36.5, 36.9, 37.0, 37.1].forEach((x, i) => log(st, T0 - 9 + i, l => { l.num.temp = x; if (i >= 6) l.sel.illness = ['fever']; }));
    expect(detectOvulation(st.logs, T0 - 12, T0)).toBeNull();
  });
});

describe('contraception', () => {
  it('plaquette 21 + 7', () => {
    const c = { method: 'pill', pill: 'coc', on: 21, off: 7, start: iso(T0 - 20) } as const;
    expect(packInfo(c, T0)).toMatchObject({ day: 21, pause: false }); expect(packInfo(c, T0 + 1)!.pause).toBe(true); expect(packInfo(c, T0 + 3)!.bleed).toBe(true); expect(packInfo(c, T0 + 8)!.day).toBe(1);
  });
  it('pas de fertilité affichée sous pilule', () => {
    const st = withCycles([28, 28], {}); st.contra = { method: 'pill', pill: 'coc', on: 21, off: 7, start: iso(T0 - 5) };
    const m = buildModel(st, T0); expect(m.mode).toBe('hormonal'); expect(m.fertility).toBe(false); for (let d = T0; d < T0 + 40; d++) { expect(m.info(d).fertile).toBe(false); expect(m.fertAt(d)).toBe(0); }
    expect(status(m).big).toContain('sur 21');
  });
  it('oubli de pilule : seuils par type', () => {
    expect(pillAdvice({ type: 'coc', hours: 11, many: false, left: 10, sex: true }).safe).toBe(true);
    expect(pillAdvice({ type: 'lng', hours: 4, many: false, left: 10, sex: false }).safe).toBe(false);
    expect(pillAdvice({ type: 'drsp', hours: 20, many: false, left: 10, sex: false }).safe).toBe(true);
    const a = pillAdvice({ type: 'coc', hours: 20, many: false, left: 4, sex: true }).steps.map(s => s.t).join('|');
    expect(a).toContain('urgence'); expect(a).toContain('Pas de pause'); expect(a).toContain('Préservatif');
    expect(pillAdvice({ type: 'des', hours: 20, many: false, left: 4, sex: false }).steps.some(s => s.t.includes('pause'))).toBe(false);
  });
});

describe('grossesse', () => {
  it('semaines, terme français, échographie', () => {
    const i = pregInfo({ start: iso(T0 - 84) }, T0, 41); expect(i.sa).toBe(12); expect(i.day).toBe(0); expect(i.due).toBe(T0 - 84 + 287); expect(i.tri).toBe(1);
    expect(pregInfo({ start: iso(T0 - 84), due: iso(T0 + 200) }, T0, 41).total).toBe(87);
    expect(pregInfo({ start: iso(T0 - 210) }, T0, 41).tri).toBe(3);
  });
  it('contractions régulières', () => {
    const min = 60000, l = Array.from({ length: 13 }, (_, i) => ({ s: i * 5 * min, e: i * 5 * min + 60000 }));
    expect(laborCheck(l)!.go).toBe(false); expect(laborCheck(l.slice(0, 3))).toBeNull();
    const long = Array.from({ length: 12 }, (_, i) => ({ s: i * 5 * min, e: i * 5 * min + 60000 })); expect(laborCheck(long, 1)!.go).toBe(true);
  });
  it('le mode grossesse suspend les prévisions de règles', () => {
    const st = withCycles([28, 28], { elapsed: 60 }); st.pregnancy = { start: iso(T0 - 60) };
    const m = buildModel(st, T0); expect(m.mode).toBe('pregnant'); expect(m.next).toBeNull(); expect(m.info(T0 + 5).pred).toBe(false);
  });
});

describe('repères de santé', () => {
  it('score de Higham', () => {
    const st = withCycles([28], { elapsed: 3 });
    for (let i = 0; i < 4; i++) log(st, T0 - 3 + i, l => { l.pads = [{ k: 'pad', s: 3 }, { k: 'pad', s: 2 }, { k: 'tampon', s: 2 }]; });
    expect(periodScore(st, T0 - 3, T0)).toBe(120); expect(norms(st, buildModel(st, T0)).find(n => n.id === 'flow')!.state).toBe('talk');
  });
  it('normes adulte et adolescente', () => {
    const y = new Date().getFullYear();
    expect(norms(withCycles([42, 43, 41], { profile: { birthYear: y - 30 } }), buildModel(withCycles([42, 43, 41], {}), T0)).find(n => n.id === 'len')!.state).toBe('talk');
    expect(norms(withCycles([42, 43, 41], { profile: { birthYear: y - 14, menarche: 12 } }), buildModel(withCycles([42, 43, 41], {}), T0)).find(n => n.id === 'len')!.state).toBe('ok');
  });
  it('retard : facteurs et date de test', () => {
    const st = withCycles([28, 28, 28, 28], { elapsed: 32 }); log(st, T0 - 20, l => { l.sel.life = ['stress']; l.sel.sex = ['unprotected']; });
    const r = lateReport(st, buildModel(st, T0)); expect(r.risky).toBe(T0 - 20); expect(r.factors.some(f => f.l.includes('Stress'))).toBe(true); expect(r.testFrom).toBeLessThanOrEqual(T0);
  });
});

describe('se projeter', () => {
  it('bon moment et valise', () => {
    const st = withCycles([28, 28, 28, 28, 28, 28], { elapsed: 10, profile: { products: ['tampon', 'cup'], regularity: 'reg' } }), m = buildModel(st, T0);
    const best = bestDates(st, m, 'beach', T0, T0 + 40, 3)[0]; expect(best.p).toBeLessThan(0.1);
    expect(m.overlap(T0 + 17, T0 + 21)).toBeGreaterThan(0.85); expect(m.overlap(T0 + 2, T0 + 5)).toBeLessThan(0.05);
    expect(packBag(st, m, T0 + 16, T0 + 23).items.find(i => i.k === 'tampon')!.n).toBeGreaterThan(10); expect(packBag(st, m, T0 + 1, T0 + 4).days).toBe(0);
    st.stock = { tampon: 3 }; expect(stockNeed(st, m)[0].need).toBeGreaterThan(3);
  });
  it('lune', () => {
    expect(moonPhase(num('2026-08-12'))).toBeLessThan(0.05 + 0.95); // éclipse de Soleil du 12 août 2026 : nouvelle lune
    const p = moonPhase(num('2026-08-12')); expect(Math.min(p, 1 - p)).toBeLessThan(0.04);
    const q = moonPhase(num('2026-08-28')); expect(Math.abs(q - 0.5)).toBeLessThan(0.04); // éclipse de Lune du 28 août 2026
    expect(moonTest(Array.from({ length: 12 }, (_, i) => T0 + i * 25)).p).toBeGreaterThan(0.05);
  });
});

describe('saisie libre', () => {
  it('comprend une phrase', () => {
    const r = parse("Grosse fatigue, mal au ventre et mal de tête, 2 tampons pleins et 1 serviette, dormi 6h30, douleur 7/10, envie de chocolat");
    expect(r.log.sel.pain).toEqual(expect.arrayContaining(['cramps', 'head'])); expect(r.log.sel.energy).toEqual(['tired']); expect(r.log.num.sleep).toBe(390); expect(r.log.num.pain).toBe(7);
    expect(r.pads.filter(p => p.k === 'tampon' && p.s === 3)).toHaveLength(2); expect(r.pads.filter(p => p.k === 'pad')).toHaveLength(1); expect(r.log.sel.craving).toContain('choco');
  });
  it('un chiffre seul après la douleur', () => {
    const r = parse('mal au ventre 7, dormi 6 h, stressée'); expect(r.log.num.pain).toBe(7); expect(r.log.sel.pain).toContain('cramps'); expect(r.log.num.sleep).toBe(360);
    const q = parse('mal au ventre, 2 tampons'); expect(q.log.num.pain).toBe(4); expect(q.pads).toHaveLength(2); expect(parse('mal au ventre 2 tampons').pads).toHaveLength(2);
  });
  it('comprend la négation', () => {
    const r = parse("Pas de crampes aujourd'hui, pas mal à la tête, je suis heureuse et pas stressée"); expect(r.log.sel.pain ?? []).not.toContain('cramps'); expect(r.log.sel.mind ?? []).not.toContain('stressed'); expect(r.log.sel.mood).toContain('happy');
  });
  it('flux, température, sport', () => {
    const r = parse('Règles abondantes, 36,7°, couru et fait du yoga, bu 5 verres d’eau'); expect(r.flow).toBe(4); expect(r.log.num.temp).toBe(36.7); expect(r.log.sel.exercise).toEqual(expect.arrayContaining(['run', 'yoga'])); expect(r.log.num.water).toBe(5);
    expect(parse('j’ai mes règles').flow).toBe(3); expect(parse('').found).toHaveLength(0);
  });
  it('dates collées', () => {
    expect(parseDates('12/03/2026, 9 avril 2026 ; 2026-05-07 puis 4 juin', T0).map(iso)).toEqual(['2026-03-12', '2026-04-09', '2026-05-07', '2026-06-04']);
    expect(parseDates('1er novembre, 28/11 et 45/99/2026', T0).map(iso)).toEqual(['2026-11-01', '2026-11-28']);
  });
});

describe('notifications', () => {
  const now = at(T0, '12:00');
  it('programme trié, futur, sans doublon d’identifiant', () => {
    const st = withCycles([28, 28, 28, 28, 28], { elapsed: 20 }); st.settings.discreet = 0;
    const l = plan(st, buildModel(st, T0), now); expect(l.length).toBeGreaterThan(5); expect(l.every(x => x.at > now)).toBe(true); expect(new Set(l.map(x => x.id)).size).toBe(l.length);
    expect(l.find(x => x.group === 'arrival')!.actions![0].event).toMatchObject({ type: 'period' }); expect(l.some(x => x.group === 'soon')).toBe(true);
  });
  it('mode discret : aucun mot révélateur', () => {
    const st = withCycles([28, 28, 28, 28, 28], { elapsed: 20 }); st.contra = { method: 'pill', pill: 'des', time: '21:00' }; st.settings.discreet = 1;
    for (const x of plan(st, buildModel(st, T0), now)) expect(`${x.title} ${x.body} ${x.pub} ${x.actions?.map(a => a.label).join(' ')}`).not.toMatch(/r[èe]gles|pilule|fertil|ovul|grossesse|tampon|cycle/i);
  });
  it('pilule : rappels aux heures dites, pas pendant la pause', () => {
    const st = withCycles([28, 28], {}); st.settings.discreet = 0; st.contra = { method: 'pill', pill: 'coc', on: 21, off: 7, start: iso(T0 - 19), time: '21:00' };
    const l = plan(st, buildModel(st, T0), now), p = l.filter(x => x.group === 'pill'), days = Array.from({ length: 12 }, (_, k) => k).filter(k => inRule(p[0].rule!, T0 + k));
    expect(p).toHaveLength(1); expect(p[0].at).toBe(at(T0, '21:00')); expect(p[0].daily).toBe('21:00'); expect(days).toEqual([0, 1, 9, 10, 11]);
    expect(l.find(x => x.group === 'pack')!.at).toBe(at(T0 + 8, '19:00'));
    st.logs[iso(T0)] = { sel: { contra: ['pill_ok'] }, num: {} } as any; expect(plan(st, buildModel(st, T0), now).find(x => x.group === 'pill')!.at).toBe(at(T0 + 1, '21:00'));
  });
  it('pendant la pause, le rappel suivant tombe au premier comprimé', () => {
    const st = withCycles([28, 28], {}); st.contra = { method: 'pill', pill: 'coc', on: 21, off: 7, start: iso(T0 - 22), time: '21:00' };
    expect(plan(st, buildModel(st, T0), now).find(x => x.group === 'pill')!.at).toBe(at(T0 + 6, '21:00'));
  });
  it('numéros stables, uniques, et compatibles avec Android', () => {
    const st = withCycles([28, 28], {}); st.contra = { method: 'pill', pill: 'coc', on: 21, off: 7, start: iso(T0 - 4), time: '21:00' }; st.meds = [{ id: 'a', name: 'X', times: ['08:00', '20:00'] }] as any;
    const a = plan(st, buildModel(st, T0), now), b = plan(st, buildModel(st, T0), now + 60000); expect(new Set(a.map(x => x.id)).size).toBe(a.length); expect(b.map(x => x.id)).toEqual(a.map(x => x.id)); expect(Math.max(...a.map(x => x.id)) * 10 + 9).toBeLessThan(2 ** 31);
  });
  it('minuteur : relancé sans ouvrir l’app, avec les mêmes délais', () => {
    const st = withCycles([28, 28], {}); st.settings.discreet = 1; st.wear = { k: 'tampon', at: now - 3600000, h: 6 };
    const l = plan(st, buildModel(st, T0), now).filter(x => x.group === 'wear'), t = templates(st).wear; expect(l.map(x => x.at - st.wear!.at)).toEqual([4 * 3600000, 6 * 3600000]); expect(t.map(x => x.in)).toEqual([4 * 3600000, 6 * 3600000]); expect(t[0].actions![0].again).toBe('wear'); expect(t[1].title).toBe('Minuteur');
  });
});

describe('alertes', () => {
  const ids = (st: State) => alerts(st, buildModel(st, T0)).map(a => a.id);
  it('migraine avec aura et pilule combinée', () => { const st = withCycles([28], {}); st.profile.conditions = ['aura']; st.contra = { method: 'pill', pill: 'coc' }; expect(ids(st)).toContain('estro'); st.contra = { method: 'pill', pill: 'des' }; expect(ids(st)).not.toContain('estro'); });
  it('inducteur et contraception', () => { const st = withCycles([28], {}); st.meds = [{ id: 'a', name: 'Tégrétol', kb: 'inducers', times: [] }]; st.contra = { method: 'implant' }; expect(ids(st)).toContain('inducer'); st.contra = { method: 'iudh' }; expect(ids(st)).not.toContain('inducer'); });
  it('anti-inflammatoire après 24 SA', () => { const st = withCycles([28], {}); st.pregnancy = { start: iso(T0 - 180) }; log(st, T0, l => { l.sel.care = ['ibuprofen']; }); expect(alerts(st, buildModel(st, T0))[0]).toMatchObject({ id: 'nsaidpreg', level: 'urgent' }); });
  it('infection urinaire : fièvre = urgence', () => { const st = withCycles([28], {}); log(st, T0, l => { l.sel.urine = ['burn', 'often']; }); expect(alerts(st, buildModel(st, T0)).find(a => a.id === 'uti')!.level).toBe('soon'); log(st, T0, l => { l.sel.illness = ['fever']; }); expect(alerts(st, buildModel(st, T0)).find(a => a.id === 'uti')!.level).toBe('urgent'); });
  it('idées noires : soutien immédiat en premier', () => { const st = withCycles([28], {}); log(st, T0, l => { l.sel.mood = ['dark']; }); expect(alerts(st, buildModel(st, T0))[0]).toMatchObject({ id: 'dark', call: { tel: '3114' } }); });
  it('traitement dangereux et projet bébé', () => { const st = withCycles([28], {}); st.profile.goal = 'conceive'; st.meds = [{ id: 'a', name: 'Dépakine', kb: 'valproate', times: [] }]; expect(ids(st)).toContain('terato'); });
  it('rien à signaler par défaut', () => { expect(ids(withCycles([28, 28, 28, 28], { elapsed: 10 }))).toEqual([]); });
});

describe('ce que racontent les données', () => {
  const rich = () => {
    const st = withCycles([28, 29, 28, 27, 28, 29, 28], { elapsed: 24 }), m = buildModel(st, T0), r = rng(3);
    for (const c of m.cycles) { const L = c.len ?? 24; for (let i = 0; i < L; i++) { const d = c.s + i, left = (c.len ?? 28) - i; log(st, d, l => {
      const short = r() < 0.4; l.num.sleep = short ? 350 : 470;
      l.sel.mood = left <= 6 ? ['irritable', 'sad'] : ['happy']; l.sel.energy = [left <= 6 || i < 3 ? 'tired' : 'ok'];
      l.sel.pain = i < 3 ? ['cramps'] : (short ? r() < 0.6 : r() < 0.06) ? ['head'] : ['none']; l.num.pain = i < 3 ? 6 : 0;
    }); } }
    return st;
  };
  it('déjà-vu, SPM, liens, bilan, fiabilité', () => {
    const st = rich(), m = buildModel(st, T0);
    expect(dejaVu(st, m).map(x => x.s.id)).toEqual(expect.arrayContaining(['irrit', 'low']));
    const p = pmsSignature(st, m)!; expect(p.level).not.toBe('none'); expect(p.signs[0].pre).toBeGreaterThan(p.signs[0].post);
    const l = links(st, m); expect(l.some(x => x.s.id === 'head' && x.f.includes('6 h 30') && !x.better)).toBe(true);
    const rc = recap(st, m, m.done[m.done.length - 1])!; expect(rc.painMax).toBe(6); expect(rc.notes).toBeGreaterThan(20);
    expect(reliability(m)!.mean).toBeLessThan(2);
  });
  it('météo : orage avant les règles, soleil après', () => {
    const st = rich(), m = buildModel(st, T0), o = outlooks(st, m, 12), after = outlook(st, m, m.starts[0] + 9);
    expect(o[1].score).toBeLessThan(after.score); expect(o[1].mine).toBe(true); expect(o[1].top.map(t => t.s.id)).toContain('irrit');
  });
  it('remèdes et expériences', () => {
    const st = withCycles([28, 28, 28, 28], { elapsed: 8 });
    st.remedies = [{ id: '1', k: 'heat', at: 0, before: 7, after: 3 }, { id: '2', k: 'heat', at: 1, before: 6, after: 3 }, { id: '3', k: 'para', at: 2, before: 6, after: 5 }];
    expect(remedyRanks(st)[0]).toMatchObject({ k: 'heat', n: 2 });
    let m = buildModel(st, T0); m.cycles.forEach((c, i) => { for (let k = 0; k < 4; k++) log(st, c.s + k, l => { l.num.pain = i < 3 ? 7 : 3; }); }); m = buildModel(st, T0);
    const v = evaluate(st, m, { id: 'e', k: 'heat', title: '', metric: 'pain', start: iso(m.cycles[3].s), cycles: 2 }); expect(v.state).toBe('help');
  });
});
