// Prépare update.json (lu par l'app) et le texte de la publication GitHub à partir des messages de commit.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
const arg = n => process.argv[process.argv.indexOf('--' + n) + 1], git = (...a) => { try { return execFileSync('git', a, { encoding: 'utf8' }).trim(); } catch { return ''; } };
const run = Number(arg('run')), repo = arg('repo'), apk = 'build/nacre.apk', [maj, min] = JSON.parse(readFileSync('package.json', 'utf8')).version.split('.').map(Number);
const name = `${maj}.${min}.${run}`, tag = `v${name}`, last = git('describe', '--tags', '--abbrev=0', '--match', 'v*');
// La note ne garde que ce qui change l'app : les commits « interne : » et ceux qui ne touchent qu'aux essais ou aux outils sont laissés de côté.
const lines = git('log', '--no-merges', '--format=%s', last ? `${last}..HEAD` : 'HEAD', '--', 'src', 'public', 'android', 'content').split('\n').map(s => s.trim()).filter(s => s && !/^interne\b/i.test(s));
const notes = (last ? [...new Set(lines)] : ['Première version de Nacre']).slice(0, 8), body = readFileSync(apk);
const info = { versionCode: maj * 10_000_000 + min * 100_000 + run, versionName: name, url: `https://github.com/${repo}/releases/download/${tag}/nacre.apk`, sha256: createHash('sha256').update(body).digest('hex'), size: statSync(apk).size, title: notes[0] ?? 'Mise à jour', notes, date: new Date().toISOString().slice(0, 10), minSdk: 26 };
writeFileSync('build/update.json', JSON.stringify(info, null, 2) + '\n');
writeFileSync('build/notes.md', `${notes.map(n => `- ${n}`).join('\n')}\n\nInstaller : télécharge \`nacre.apk\` ci-dessous et ouvre-le sur le téléphone. Si l'app est déjà installée, elle propose cette version d'elle-même.\n`);
writeFileSync('build/tag.txt', tag);
console.log(info);
