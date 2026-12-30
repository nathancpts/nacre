// Installe la première version publiée sur GitHub, puis vérifie qu'elle trouve et installe la dernière d'elle-même, sans perdre le journal.
import { execFileSync, execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const PKG = 'fr.kuuro.nacre', REPO = process.env.GITHUB_REPOSITORY ?? 'nathancpts/nacre', DEPART = process.env.DEPART || 'v1.0.1';
mkdirSync('sortie', { recursive: true });
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 64e6, timeout: 120000 }), wait = ms => new Promise(r => setTimeout(r, ms));
let n = 0; const shot = x => writeFileSync(`sortie/${String(++n).padStart(2, '0')}-${x}.png`, execSync('adb exec-out screencap -p', { maxBuffer: 64e6, timeout: 60000 }));
const lire = () => { try { adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml'); return adb('shell', 'cat', '/sdcard/ui.xml'); } catch { return ''; } };
const textes = x => [...x.matchAll(/<node [^>]*>/g)].map(([k]) => ({ t: (k.match(/ text="([^"]*)"/)?.[1] || k.match(/content-desc="([^"]*)"/)?.[1] || '').trim(), b: k.match(/bounds="\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]"/)?.slice(1).map(Number) })).filter(k => k.t && k.b && k.b[3] > k.b[1]);
const [W, H] = adb('shell', 'wm', 'size').trim().split('\n').pop().match(/\d+/g).map(Number);
/** Attend un texte à l'écran, en faisant défiler si on le demande, puis le touche. */
async function touche(re, { essais = 14, defile = false, tape = true } = {}) {
  let vu = [];
  for (let k = 0; k < essais; k++) {
    vu = textes(lire()); if (vu.some(x => /isn't responding/.test(x.t))) { const w = vu.find(x => x.t === 'Wait'); if (w) adb('shell', 'input', 'tap', String((w.b[0] + w.b[2]) >> 1), String((w.b[1] + w.b[3]) >> 1)); await wait(1500); continue; }
    const c = vu.filter(x => re.test(x.t) && x.b[1] < H - 40).pop();
    if (c) { if (tape) { adb('shell', 'input', 'tap', String((c.b[0] + c.b[2]) >> 1), String((c.b[1] + Math.min(c.b[3], H - 20)) >> 1)); await wait(1500); } return c.t; }
    if (defile) adb('shell', 'input', 'swipe', String(W >> 1), String(Math.round(H * 0.7)), String(W >> 1), String(Math.round(H * 0.35)), '300');
    await wait(defile ? 1200 : 2500);
  }
  shot('introuvable'); throw new Error(`« ${re} » introuvable. À l'écran : ${vu.map(x => x.t).join(' / ').slice(0, 500)}`);
}
const version = () => adb('shell', 'dumpsys', 'package', PKG).match(/versionName=(\S+)/)?.[1];
let ko = 0; const step = async (t, f) => { if (ko) return; const t0 = Date.now(); try { const r = await f(); console.log(`OK  ${t}  (${Math.round((Date.now() - t0) / 1000)} s)${r ? '  ' + r : ''}`); } catch (e) { ko++; console.log(`KO  ${t}  ${e.message}`); try { shot('echec'); } catch {} } };

const der = await (await fetch(`https://github.com/${REPO}/releases/latest/download/update.json`)).json();
await step(`installer ${DEPART}`, async () => {
  try { adb('uninstall', PKG); } catch {}
  writeFileSync('build/depart.apk', Buffer.from(await (await fetch(`https://github.com/${REPO}/releases/download/${DEPART}/nacre.apk`)).arrayBuffer()));
  adb('install', '-g', 'build/depart.apk'); adb('shell', 'appops', 'set', PKG, 'REQUEST_INSTALL_PACKAGES', 'allow'); return version();
});
await step('ouvrir avec le journal d’exemple', async () => { adb('shell', 'am', 'start', '-W', '-n', `${PKG}/.IconNacre`); await wait(6000); shot('depart'); await touche(/^Découvrir$/); await touche(/^Découvrir$/); await wait(3000); shot('accueil'); });
await step('la nouvelle version est annoncée', async () => { const t = await touche(/est disponible/, { defile: true }); await wait(1500); shot('page-maj'); return t; });
await step('installer depuis l’app', async () => {
  await touche(/^Installer/); const vus = [];
  for (let k = 0; k < 40; k++) {
    await wait(2500); if (version() === der.versionName) return ['installée', ...vus].join(', ');
    const x = textes(lire()), b = [/^(Update|Install|Mettre à jour)$/, /^(Allow from this source|Autoriser cette source)$/, /^Autoriser$/].map(r => x.find(y => r.test(y.t))).find(Boolean);
    if (!b) continue;
    vus.push(b.t); shot('etape-' + vus.length); adb('shell', 'input', 'tap', String((b.b[0] + b.b[2]) >> 1), String((b.b[1] + b.b[3]) >> 1));
    if (/source/.test(b.t)) { await wait(1500); adb('shell', 'input', 'keyevent', 'BACK'); }
  }
  shot('bloquee'); throw new Error(`restée en ${version()}. Étapes : ${vus.join(', ')}. À l'écran : ${textes(lire()).map(x => x.t).join(' / ').slice(0, 400)}`);
});
await step('la version a changé', async () => { let v; for (let k = 0; k < 40; k++) { v = version(); if (v === der.versionName) return v; await wait(3000); } throw new Error(`restée en ${v}, attendu ${der.versionName}`); });
await step('une notification propose de revenir', async () => { if (DEPART < 'v1.0.4') return 'pas encore dans cette version'; let d = ''; for (let k = 0; k < 12 && !/Mise à jour install/.test(d); k++) { await wait(1500); d = adb('shell', 'dumpsys', 'notification', '--noredact'); } adb('shell', 'cmd', 'statusbar', 'expand-notifications'); await wait(1800); shot('notification'); adb('shell', 'cmd', 'statusbar', 'collapse'); await wait(600); if (!/Mise à jour install/.test(d)) throw new Error('absente'); });
await step('le journal est toujours là', async () => { await wait(3000); adb('shell', 'am', 'start', '-W', '-n', `${PKG}/.IconNacre`); await wait(6000); shot('apres'); return touche(/Camille$/, { tape: false }); });
await step('l’icône dans la liste des apps', async () => { adb('shell', 'input', 'keyevent', 'HOME'); await wait(1500); adb('shell', 'input', 'swipe', String(W >> 1), String(Math.round(H * 0.85)), String(W >> 1), String(Math.round(H * 0.2)), '250'); await wait(2500); shot('apps'); return touche(/^Nacre$/, { defile: true, tape: false }).finally(() => shot('icone')); });
console.log(ko ? 'Mise à jour en échec' : 'Tout est bon'); process.exit(ko ? 1 : 0);
