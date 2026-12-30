// Code de verrouillage : jamais stocké en clair, seulement une empreinte PBKDF2 salée.
const enc = new TextEncoder(), hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b as ArrayBuffer)].map(x => x.toString(16).padStart(2, '0')).join('');
export const newSalt = () => hex(crypto.getRandomValues(new Uint8Array(16)));
const derive = async (secret: string, salt: string, bits: number, rounds = 150000) => { const k = await crypto.subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveBits']); return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: rounds }, k, bits); };
export const hashPin = async (pin: string, salt: string) => hex(await derive(pin, salt, 256));

const b64 = (b: Uint8Array) => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
const un = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
/** Sauvegarde protégée par un mot de passe (AES-256-GCM). */
export async function sealBackup(text: string, pass: string): Promise<string> {
  const salt = newSalt(), iv = crypto.getRandomValues(new Uint8Array(12)), key = await crypto.subtle.importKey('raw', await derive(pass, salt, 256, 250000), 'AES-GCM', false, ['encrypt']);
  return JSON.stringify({ nacre: 1, salt, iv: b64(iv), data: b64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(text)))) });
}
export async function openBackup(box: string, pass: string): Promise<string> {
  const o = JSON.parse(box), key = await crypto.subtle.importKey('raw', await derive(pass, o.salt, 256, 250000), 'AES-GCM', false, ['decrypt']);
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un(o.iv) }, key, un(o.data)));
}
export const isSealed = (t: string) => { try { return JSON.parse(t).nacre === 1; } catch { return false; } };
