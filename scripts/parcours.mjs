// Parcours complet sur le téléphone virtuel : questionnaire, accueil, puis chaque écran et chaque feuille.
export default async function ({ page: p0, step, shot, has, wait, adb, open, PKG }) {
  let page = p0; const errs = [];
  const watch = () => page.on('pageerror', e => errs.push(e.message));
  const fini = async f => { await wait(700); has(!(await page.locator('text=Cet écran n’a pas pu s’afficher').count()), f + ' en erreur'); };
  await page.goto('https://appassets.androidplatform.net/index.html'); await wait(1500);
  if (await page.evaluate(() => window.__vieux === true)) return step('moteur web trop ancien : le téléphone est guidé vers la mise à jour', async () => { shot('moteur-ancien'); has(await page.locator('text=Une mise à jour est nécessaire').count(), 'message absent'); });
  await step('questionnaire', async () => {
    await page.evaluate(() => window.NacreNative.wipe()); await page.goto('https://appassets.androidplatform.net/index.html'); watch(); await wait(1500); shot('bienvenue');
    await page.locator('button', { hasText: 'Commencer' }).click(); await page.locator('input').first().fill('Inès'); shot('clavier');
    for (let i = 0; i < 20 && !(await page.locator('button', { hasText: 'Ouvrir mon journal' }).count()); i++) { await page.locator('button', { hasText: 'Continuer' }).last().click(); await wait(420); }
    shot('pret'); await page.locator('button', { hasText: 'Ouvrir mon journal' }).click(); await wait(1200); shot('accueil');
  });
  await step('exemple', async () => { await page.evaluate(() => window.__nav.demo()); await wait(1200); shot('accueil-exemple'); });
  await step('onglets', async () => { for (const t of ['calendar', 'analyses', 'articles', 'tools', 'home']) { await page.evaluate(x => window.__nav.go(x), t); await fini(t); shot('onglet-' + t); } });
  await step('écrans', async () => {
    const need = { article: { id: 'choc-toxique' }, metric: { k: 'pain' }, week: { w: 20 }, guide: { id: 'uti' }, contra: { id: 'pill' }, med: { kb: 'nsaid' } };
    for (const r of await page.evaluate(() => window.__nav.routes)) { await page.evaluate(([x, q]) => window.__nav.go(x, q), [r, need[r] ?? {}]); await fini(r); if (['sos', 'timer', 'moon', 'recap', 'dossier', 'carte', 'privacy', 'update', 'article', 'infection'].includes(r)) shot('ecran-' + r); await page.evaluate(() => window.__back()); await wait(330); }
  });
  await step('feuille de notes', async () => { await page.evaluate(() => window.__nav.openSheet('log')); await wait(800); shot('notes'); await page.locator('.moods button').first().click(); await wait(300); adb('shell', 'input', 'keyevent', 'BACK'); await wait(700); has(!(await page.locator('.sheet:not(.out)').count()), 'le bouton retour ne ferme pas la feuille'); });
  await step('mode sombre', async () => { await page.evaluate(() => window.__nav.go('settings')); await wait(700); const t = () => page.evaluate(() => document.documentElement.dataset.theme); await page.locator('button', { hasText: /^Sombre$/ }).first().click(); await wait(900); const a = await t(); await page.evaluate(() => window.__nav.go('home')); await wait(900); shot('sombre'); await page.evaluate(() => window.__nav.go('settings')); await wait(700); await page.locator('button', { hasText: /^Clair$/ }).first().click(); await wait(700); const b = await t(); has(a === 'dark' && b === 'light', `thème : ${a} puis ${b}`); });
  await step('journal gardé', async () => { adb('shell', 'am', 'force-stop', PKG); await wait(700); adb('shell', 'am', 'start', '-W', '-n', `${PKG}/.IconNacre`); await wait(4000); page = await open(); has(await page.locator('.who strong').count(), 'accueil absent après redémarrage'); shot('reouverture'); });
  await step('raccourci', async () => { adb('shell', 'am', 'start', '-a', 'fr.kuuro.nacre.OPEN', '-d', 'nacre://open/sos', '-n', `${PKG}/.IconNacre`); await wait(1500); shot('raccourci'); });
  await step('mises à jour', async () => { await page.evaluate(() => window.__nav.go('update')); await wait(5000); shot('mise-a-jour'); });
  await step('aucune erreur JavaScript', async () => has(!errs.length, errs.slice(0, 5).join(' | ')));
}
