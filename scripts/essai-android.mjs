// Pilote l'app installée sur le téléphone virtuel, avec captures d'écran.
import { execFileSync, execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { _android as android } from 'playwright-core';

const PKG = 'fr.kuuro.nacre', api = Number(process.argv[process.argv.indexOf('--api') + 1]);
mkdirSync('sortie', { recursive: true });
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 64e6, timeout: 90000 });
const wait = ms => new Promise(r => setTimeout(r, ms));
let shots = 0, failed = 0;
const shot = n => { const f = `sortie/${String(++shots).padStart(2, '0')}-${n}.png`; writeFileSync(f, execSync('adb exec-out screencap -p', { maxBuffer: 64e6, timeout: 60000 })); };
const limite = (p, s) => Promise.race([p, new Promise((_, non) => setTimeout(() => non(new Error(`plus de ${s} secondes`)), s * 1000))]);
const step = async (n, f) => { const t0 = Date.now(); console.log('..  ' + n); try { const r = await limite(f(), 300); console.log(`OK  ${n}  (${Math.round((Date.now() - t0) / 1000)} s)${r ? '  ' + r : ''}`); } catch (e) { failed++; console.log('KO  ' + n + '  ' + (e.message || e)); try { shot('echec'); } catch {} } };
const has = (cond, msg) => { if (!cond) throw new Error(msg); };

adb('install', '-r', '-g', 'build/nacre-test.apk');
adb('logcat', '-c');
const [device] = await android.devices();
device.setDefaultTimeout(30000);
const open = async () => { const w = await device.webView({ pkg: PKG }, { timeout: 60000 }); return w.page(); };

/** La fleur est-elle bien peinte ? On mesure la couleur du haut de l'écran sur la capture, pas dans la page. */
const vivacite = n => Number(execSync(`convert sortie/${String(shots).padStart(2, '0')}-${n}.png -gravity North -crop 80%x42%+0+80 +repage -colorspace HSV -channel G -separate -format "%[fx:mean]" info:`, { encoding: 'utf8' }));
for (const [mode, echelle] of [['avec animations', 1], ['sans animations', 0]]) await step('premier lancement ' + mode, async () => {
  for (const k of ['window_animation_scale', 'transition_animation_scale', 'animator_duration_scale']) adb('shell', 'settings', 'put', 'global', k, String(echelle));
  adb('shell', 'pm', 'clear', PKG); adb('shell', 'am', 'start', '-W', '-n', `${PKG}/.IconNacre`); await wait(7000);
  const n = 'premier-' + (echelle ? 'anime' : 'fixe'); shot(n); const v = vivacite(n); if (api >= 34) has(v > 0.12, 'fleur absente, couleur ' + v.toFixed(3)); return 'couleur ' + v.toFixed(3);
});
adb('install', '-r', '-g', 'build/nacre-test.apk');
await step('lancement', async () => { adb('shell', 'am', 'start', '-W', '-n', `${PKG}/.IconNacre`); await wait(5000); shot('lancement'); has(adb('shell', 'pidof', PKG).trim(), 'app arrêtée'); });
let page;
await step('connexion', async () => { page = await open(); return page.url() + ' ' + await page.evaluate(() => navigator.userAgent); });
await step('autotest', async () => {
  await page.goto('https://appassets.androidplatform.net/selftest.html');
  await page.waitForFunction(() => document.title === 'fini', null, { timeout: 120000 });
  const t = await page.textContent('#out'); console.log(t); shot('autotest');
  has(!/^KO/m.test(t), 'des contrôles ont échoué');
});
await step('notification programmée', async () => { let d = ''; for (let k = 0; k < 20 && !/Essai programm/.test(d); k++) { await wait(3000); d = adb('shell', 'dumpsys', 'notification', '--noredact'); } has(/Essai programm/.test(d), 'non reçue en une minute'); has(/Essai imm/.test(d), 'immédiate absente'); adb('shell', 'cmd', 'statusbar', 'expand-notifications'); await wait(1500); shot('notifications'); });
await step('bouton de notification', async () => { try {
  const lire = () => { adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml'); return adb('shell', 'cat', '/sdcard/ui.xml'); }, B = 'bounds="\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]"', oui = x => x.match(new RegExp(`text="Oui"[^>]*${B}`, 'i'));
  let x = lire(), m = oui(x);
  // depuis Android 12, il faut déplier le groupe, puis la notification, pour voir ses boutons
  const large = Number(adb('shell', 'wm', 'size').trim().split('\n').pop().match(/\d+(?=x)/)[0]), tape = async (px, py) => { adb('shell', 'input', 'tap', String(Math.round(px)), String(Math.round(py))); await wait(1600); x = lire(); m = oui(x); };
  if (!m) { const e = x.match(new RegExp(`resource-id="android:id/expand_button[^>]*${B}`)); if (e) await tape((+e[1] + +e[3]) / 2, (+e[2] + +e[4]) / 2); }
  for (const dx of [0.892, 0.9, 0.87]) { if (m) break; const t = x.match(new RegExp(`text="Essai immédiat"[^>]*${B}`)); if (t) await tape(large * dx, (+t[2] + +t[4]) / 2 + 12); }
  shot('notification-depliee'); has(m, 'bouton introuvable : ' + [...x.matchAll(/ text="([^"]+)"/g)].map(y => y[1]).join(' / ').slice(0, 400));
  adb('shell', 'input', 'tap', String((+m[1] + +m[3]) / 2), String((+m[2] + +m[4]) / 2)); await wait(1500); shot('apres-bouton');
  adb('shell', 'cmd', 'statusbar', 'collapse'); await wait(500);
  const ev = await page.evaluate(() => window.NacreNative.events()); has(/essai/.test(ev), 'réponse perdue : ' + ev); return ev;
} finally { adb('shell', 'cmd', 'statusbar', 'collapse'); await wait(800); } });
await step('alarme quotidienne posée', async () => { const d = adb('shell', 'dumpsys', 'alarm'); has(d.includes(PKG), 'aucune alarme'); });
await step('données gardées après arrêt', async () => {
  await page.evaluate(() => window.NacreNative.save('essai', 'gardé')); await wait(500);
  adb('shell', 'am', 'force-stop', PKG); await wait(800); adb('shell', 'am', 'start', '-W', '-n', `${PKG}/.IconNacre`); await wait(4000);
  page = await open(); const v = await page.evaluate(() => window.NacreNative.load('essai')); has(v === 'gardé', 'lu : ' + v);
});
if (process.env.NACRE_PARCOURS !== '0') {
  let run; try { ({ default: run } = await import('./parcours.mjs')); } catch (e) { console.log('(pas de parcours : ' + e.code + ')'); }
  if (run) await run({ page, step, shot, has, wait, adb, device, open, PKG, api });
}
await step('aucun plantage', async () => { const l = adb('logcat', '-d', '-b', 'crash'); has(!l.includes(PKG), l.slice(0, 1500)); });
await device.close();
console.log(failed ? `${failed} étape(s) en échec` : 'Tout est bon');
process.exit(failed ? 1 : 0);
