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

await step('lancement', async () => { adb('shell', 'am', 'start', '-W', '-n', `${PKG}/.IconNacre`); await wait(5000); shot('lancement'); has(adb('shell', 'pidof', PKG).trim(), 'app arrêtée'); });
let page;
await step('connexion', async () => { page = await open(); return page.url() + ' ' + await page.evaluate(() => navigator.userAgent); });
await step('autotest', async () => {
  await page.goto('https://appassets.androidplatform.net/selftest.html');
  await page.waitForFunction(() => document.title === 'fini', null, { timeout: 120000 });
  const t = await page.textContent('#out'); console.log(t); shot('autotest');
  has(!/^KO/m.test(t), 'des contrôles ont échoué');
});
await step('notification programmée', async () => { await wait(9000); const d = adb('shell', 'dumpsys', 'notification', '--noredact'); has(/Essai programm/.test(d), 'non reçue'); has(/Essai imm/.test(d), 'immédiate absente'); adb('shell', 'cmd', 'statusbar', 'expand-notifications'); await wait(1500); shot('notifications'); });
await step('bouton de notification', async () => {
  const lire = () => { adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml'); return adb('shell', 'cat', '/sdcard/ui.xml'); }, B = 'bounds="\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]"', oui = x => x.match(new RegExp(`text="Oui"[^>]*${B}`, 'i'));
  let x = lire(), m = oui(x);
  // depuis Android 12, les boutons n'apparaissent qu'une fois la notification dépliée
  for (let k = 0; !m && k < 3; k++) { const e = [...x.matchAll(new RegExp(`resource-id="android:id/expand_button[^>]*${B}`, 'g'))][k]; if (!e) break; adb('shell', 'input', 'tap', String((+e[1] + +e[3]) / 2), String((+e[2] + +e[4]) / 2)); await wait(1500); x = lire(); m = oui(x); }
  shot('notification-depliee'); has(m, 'bouton introuvable : ' + [...x.matchAll(/ text="([^"]+)"/g)].map(y => y[1]).join(' / ').slice(0, 400));
  adb('shell', 'input', 'tap', String((+m[1] + +m[3]) / 2), String((+m[2] + +m[4]) / 2)); await wait(1500); shot('apres-bouton');
  adb('shell', 'cmd', 'statusbar', 'collapse'); await wait(500);
  const ev = await page.evaluate(() => window.NacreNative.events()); has(/essai/.test(ev), 'réponse perdue : ' + ev); return ev;
});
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
