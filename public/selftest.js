// Vérifie le pont avec le téléphone. Embarqué seulement dans la version de test.
const N = window.NacreNative, res = [], waits = {};
const show = () => { document.getElementById('out').textContent = res.map(r => (r.ok ? 'OK  ' : 'KO  ') + r.name + (r.info ? '  ' + r.info : '')).join('\n'); };
const ok = (name, cond, info = '') => { res.push({ name, ok: !!cond, info: String(info).slice(0, 300) }); show(); };
const wait = ms => new Promise(r => setTimeout(r, ms));
window.__native = m => { const k = m.t + (m.id ? ':' + m.id : ''); (waits[k] || waits[m.t] || (() => {}))(m); };
const until = (k, ms = 30000) => new Promise(r => { const t = setTimeout(() => r(null), ms); waits[k] = m => { clearTimeout(t); r(m); }; });
(async () => {
  N.ready();
  const info = JSON.parse(N.info()); ok('info', info.version && info.sdk, JSON.stringify(info));
  const big = 'é日本 ' + 'nacre '.repeat(60000); N.save('essai', big); await wait(700); ok('stockage chiffré', N.load('essai') === big, big.length + ' caractères');
  N.save('essai', 'deux'); await wait(300); ok('réécriture', N.load('essai') === 'deux'); ok('fichier absent', N.load('rien') === '');
  let refused = false; try { N.load('../cle'); } catch (e) { refused = true; } ok('nom interdit refusé', refused);
  ok('file vide', N.events() === '[]');
  const g = until('http:readme'); N.http('readme', 'https://raw.githubusercontent.com/nathancpts/nacre/main/README.md'); const r = await g; ok('GitHub (fichier)', r && r.status > 0, r && r.status);
  const h = until('http:ko'); N.http('ko', 'https://example.com/'); const bad = await h; ok('serveur hors liste refusé', bad && bad.status === 0, bad && bad.body);
  const p = until('http:pm'); N.http('pm', 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&retmode=json&retmax=3&sort=relevance&term=' + encodeURIComponent('(fluoxetine) AND (menstruation OR "menstrual cycle")')); const pm = await p;
  let ids = []; try { ids = JSON.parse(pm.body).esearchresult.idlist; } catch (e) {} ok('PubMed recherche', ids.length, ids.join());
  if (ids.length) { const q = until('http:ps'); N.http('ps', 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=' + ids.join()); const s = await q; let t = ''; try { t = JSON.parse(s.body).result[ids[0]].title; } catch (e) {} ok('PubMed fiche', t, t); }
  const u = until('update'); N.checkUpdate(); const up = await u; ok('vérif. mise à jour répond', up, up && (up.state + ' ' + (up.message || '')));
  N.setIcon('IconNotes'); ok('icône Notes', JSON.parse(N.info()).icon === 'IconNotes'); N.setIcon('IconNacre'); ok('icône Nacre', JSON.parse(N.info()).icon === 'IconNacre');
  N.haptic('tick'); N.vibrate('[[40,120],[40,0],[40,200]]'); N.bars(true); N.bars(false); N.secure(true); N.secure(false); N.keepOn(true); N.keepOn(false); ok('vibreur, barres, écran', true);
  let fetched = false; try { await fetch('https://example.com/'); fetched = true; } catch (e) {} ok('aucun accès web direct', !fetched);
  N.notify(JSON.stringify({ id: 501, title: 'Essai immédiat', body: 'Notification avec boutons', ch: 'rappels', actions: [{ label: 'Oui', event: { type: 'essai' }, done: 'C\'est noté' }, { label: 'Dans 10 min', snooze: 10 }] }));
  N.schedule(JSON.stringify([{ id: 502, at: Date.now() + 6000, title: 'Essai programmé', body: 'Arrivée 6 s plus tard', ch: 'cycle', group: 'x' }, { id: 503, at: Date.now() + 86400000, daily: '08:30', title: 'Quotidien', body: '', ch: 'rappels' }]));
  ok('notifications envoyées', true);
  console.log('SELFTEST ' + JSON.stringify({ total: res.length, ko: res.filter(x => !x.ok) }));
  document.title = 'fini';
})().catch(e => { ok('exception', false, e.stack || e); console.log('SELFTEST ' + JSON.stringify({ total: res.length, ko: res.filter(x => !x.ok) })); document.title = 'fini'; });
