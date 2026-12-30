// Construit l'APK avec les seuls outils officiels du SDK Android (aapt2, d8, zipalign, apksigner) et javac.
// Usage : node android/build.mjs [--debug] [--code 12] [--name 1.0.12] [--repo compte/depot] [--out nacre.apk]
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const A = join(ROOT, 'android');
const OUT = join(ROOT, 'build', 'android');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const debug = process.argv.includes('--debug');
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const [maj, min] = pkg.version.split('.').map(Number);
const run = Number(arg('run', 0));
const name = arg('name', `${maj}.${min}.${run}`);
const code = Number(arg('code', maj * 10_000_000 + min * 100_000 + run));
const repo = arg('repo', process.env.GITHUB_REPOSITORY || 'nathancpts/nacre');
const apk = resolve(arg('out', join(ROOT, 'build', debug ? 'nacre-test.apk' : 'nacre.apk')));

const SDK = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
if (!SDK) throw new Error("ANDROID_HOME n'est pas défini");
const latest = (dir, re, max = Infinity) => readdirSync(join(SDK, dir)).filter(f => re.test(f))
  .map(f => ({ f, v: f.match(/\d+(\.\d+)*/)[0].split('.').map(Number) })).filter(x => x.v[0] <= max)
  .sort((a, b) => a.v[0] - b.v[0] || (a.v[1] || 0) - (b.v[1] || 0) || (a.v[2] || 0) - (b.v[2] || 0)).pop()?.f;
const platform = latest('platforms', /^android-\d+(\.\d+)?$/, 36);
const tools = join(SDK, 'build-tools', latest('build-tools', /^\d+\.\d+\.\d+$/, 36));
const androidJar = join(SDK, 'platforms', platform, 'android.jar');
const sh = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: 'inherit', ...opts });
const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]);
console.log(`Nacre ${name} (${code}) | ${platform} | ${tools.split('/').pop()} | ${repo}${debug ? ' | test' : ''}`);

rmSync(OUT, { recursive: true, force: true });
for (const d of ['assets/www', 'gen', 'classes', 'dex', 'res']) mkdirSync(join(OUT, d), { recursive: true });
if (!existsSync(join(ROOT, 'dist', 'index.html'))) throw new Error('Lance « npm run build » avant.');
cpSync(join(ROOT, 'dist'), join(OUT, 'assets/www'), { recursive: true });
if (!debug) for (const f of ['selftest.html', 'selftest.js']) rmSync(join(OUT, 'assets/www', f), { force: true });
cpSync(join(A, 'res'), join(OUT, 'res'), { recursive: true });
writeFileSync(join(OUT, 'res/values/build.xml'),
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <string name="update_repo" translatable="false">${repo.replace(/[^\w./-]/g, '')}</string>\n</resources>\n`);

sh(join(tools, 'aapt2'), ['compile', '--dir', join(OUT, 'res'), '-o', join(OUT, 'res.zip')]);
sh(join(tools, 'aapt2'), ['link', '-o', join(OUT, 'base.apk'), '-I', androidJar, '--manifest', join(A, 'AndroidManifest.xml'),
  '-A', join(OUT, 'assets'), '--java', join(OUT, 'gen'), '--min-sdk-version', '26', '--target-sdk-version', '36',
  '--version-code', String(code), '--version-name', name, '-0', 'woff2', ...(debug ? ['--debug-mode'] : []), join(OUT, 'res.zip')]);
const java = [...walk(join(A, 'java')), ...walk(join(OUT, 'gen'))].filter(f => f.endsWith('.java'));
sh('javac', ['-nowarn', '-encoding', 'UTF-8', '-source', '17', '-target', '17', '-classpath', androidJar, '-d', join(OUT, 'classes'), ...java]);
const classes = walk(join(OUT, 'classes')).filter(f => f.endsWith('.class'));
sh(join(tools, 'd8'), [debug ? '--debug' : '--release', '--min-api', '26', '--lib', androidJar, '--output', join(OUT, 'dex'), ...classes]);
sh('zip', ['-q', '-j', join(OUT, 'base.apk'), join(OUT, 'dex', 'classes.dex')]);
sh(join(tools, 'zipalign'), ['-f', '-p', '4', join(OUT, 'base.apk'), join(OUT, 'aligned.apk')]);

mkdirSync(dirname(apk), { recursive: true });
const ks = arg('ks', join(A, 'signature', 'nacre-release.p12'));
if (debug) {
  const tmp = join(OUT, 'test.p12');
  sh('keytool', ['-genkeypair', '-alias', 'nacre', '-keyalg', 'RSA', '-keysize', '2048', '-validity', '365', '-storetype', 'PKCS12',
    '-keystore', tmp, '-storepass', 'nacre-test', '-dname', 'CN=Nacre test'], { stdio: 'ignore' });
  sh(join(tools, 'apksigner'), ['sign', '--ks', tmp, '--ks-pass', 'pass:nacre-test', '--ks-key-alias', 'nacre', '--out', apk, join(OUT, 'aligned.apk')]);
} else {
  if (!process.env.NACRE_KEY) throw new Error('La clé NACRE_KEY est absente : ajoute-la dans Settings > Secrets and variables > Actions.');
  sh(join(tools, 'apksigner'), ['sign', '--ks', ks, '--ks-pass', 'env:NACRE_KEY', '--ks-key-alias', 'nacre', '--out', apk, join(OUT, 'aligned.apk')]);
}
sh(join(tools, 'apksigner'), ['verify', '--print-certs', apk]);
console.log(`OK : ${apk} (${(statSync(apk).size / 1024 / 1024).toFixed(1)} Mo)`);
