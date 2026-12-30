import type { ISO } from './date.ts';

export type Flow = 0 | 1 | 2 | 3 | 4 | 5; // rien, traces, léger, moyen, abondant, très abondant
export type PadKind = 'tampon' | 'pad' | 'liner' | 'cup' | 'panty' | 'disc' | 'free';
/** Une protection utilisée : s = remplissage (1 peu, 2 moitié, 3 plein). */
export interface PadUse { k: PadKind; s: 1 | 2 | 3; t?: string }

export interface DayLog {
  flow?: Flow;
  sel: Record<string, string[]>; // catégorie -> choix
  num: Record<string, number>; // mesures : pain, temp, weight, sleep, sleepq, water, pleasure, exmin, medmin...
  zones?: Record<string, number>; // carte de la douleur : zone -> intensité 1-3
  pads?: PadUse[];
  meds?: string[]; // « idMédicament@HH:MM » pris
  note?: string;
  tags?: string[];
}

/** e = null : règles en cours, fin pas encore notée. */
export interface Period { s: ISO; e: ISO | null }

export type Goal = 'track' | 'conceive' | 'avoid' | 'pregnant' | 'post' | 'peri';
export type Regularity = 'reg' | 'var' | 'irr' | '?';

export interface Profile {
  name: string;
  birthYear?: number;
  menarche?: number;
  goal: Goal;
  avgCycle?: number;
  avgPeriod?: number;
  regularity: Regularity;
  usualFlow?: Flow;
  padEvery?: number; // change de protection toutes les n heures les jours forts
  usualPain?: number;
  painImpact: string[];
  pms: string[];
  pmsImpact?: number; // 0 aucun à 3 fort
  moodBase?: number; // 1 à 5
  products: PadKind[];
  sexlife?: 'yes' | 'no' | 'skip';
  conditions: string[];
  otherConditions?: string;
  family: string[];
  smoker?: 'no' | 'some' | 'daily';
  alcohol?: 'no' | 'some' | 'often';
  sport?: 0 | 1 | 2 | 3;
  sleepBase?: number;
  stress?: number;
  height?: number;
  weight?: number;
  doubts: string[];
  births?: number;
}

export type Method = 'none' | 'pill' | 'patch' | 'ring' | 'implant' | 'iudh' | 'iudc' | 'shot' | 'condom' | 'diaphragm' | 'withdrawal' | 'natural' | 'steril';
export interface Contra {
  method: Method;
  pill?: 'coc' | 'des' | 'lng' | 'drsp'; // combinée, désogestrel, lévonorgestrel microdosé, drospirénone seule
  gen?: 'low' | 'mid' | 'high'; // risque veineux selon le progestatif (classement ANSM)
  on?: number; // jours actifs
  off?: number; // jours de pause (ou placebo)
  start?: ISO; // premier jour de la plaquette, du patch ou de l'anneau en cours
  time?: string; // heure de prise
  placed?: ISO; // pose du stérilet / de l'implant, dernière injection
  years?: number; // durée d'action annoncée
}

export interface Med { id: string; name: string; kb?: string; dose?: string; times: string[]; since?: ISO; note?: string }

export interface Pregnancy {
  start: ISO; // premier jour des dernières règles (théorique)
  due?: ISO; // terme donné par l'échographie
  born?: ISO;
  baby?: string;
  count?: number;
  weight0?: number;
}

export interface Remedy { id: string; k: string; at: number; before: number; after?: number; afterAt?: number }
export interface Experiment { id: string; k: string; title: string; metric: string; start: ISO; cycles: number; done?: boolean }
export interface Capsule { id: string; text: string; day: number; from: 'start' | 'end'; made: ISO; last?: ISO }
export interface Agenda { id: string; k: 'rdv' | 'voyage' | 'event'; title: string; d: ISO; end?: ISO; time?: string; note?: string; cat?: string }
export interface Dose { name: string; at: number; every: number; max: number }

export interface Notif {
  soon: boolean; soonDays: number; arrival: boolean; late: boolean;
  fertile: boolean; ovulation: boolean; pms: boolean; weather: boolean;
  log: boolean; logAt: string; pill: boolean; meds: boolean; water: boolean; temp: boolean; tempAt: string;
  capsules: boolean; stock: boolean; recap: boolean; pregWeek: boolean; checkups: boolean; appts: boolean;
}

export interface Settings {
  theme: 'auto' | 'light' | 'dark';
  notif: Notif;
  discreet: 0 | 1 | 2; // clair, discret, phrase codée
  code: string;
  lock: boolean;
  pin?: string; // empreinte salée du code
  salt?: string;
  decoy?: string;
  bio: boolean;
  secure: boolean;
  hideWeight: boolean;
  hidden: string[]; // catégories masquées
  fav: string[]; // catégories en tête
  pins?: string[]; // modules épinglés
  term: 41 | 40;
  online: boolean;
  autoUpdate: boolean;
  icon: string;
}

export interface State {
  v: 1;
  created: number;
  onboarded: boolean;
  profile: Profile;
  periods: Period[];
  excluded: ISO[];
  logs: Record<ISO, DayLog>;
  agenda: Agenda[];
  meds: Med[];
  contra: Contra;
  pregnancy: Pregnancy | null;
  past: { start: ISO; end: ISO; how: 'birth' | 'stop' }[];
  remedies: Remedy[];
  experiments: Experiment[];
  capsules: Capsule[];
  stock: Partial<Record<PadKind, number>>;
  wear: { k: PadKind; at: number; h: number } | null;
  doses: Dose[];
  questions: { id: string; text: string; done?: boolean }[];
  tags: string[];
  comfort: string[];
  contractions: { s: number; e?: number }[];
  kicks: { s: number; e?: number; n: number }[];
  checks: Record<string, string[]>;
  liked: string[];
  read: string[];
  settings: Settings;
}

export const emptyLog = (): DayLog => ({ sel: {}, num: {} });

export const defaults = (): State => ({
  v: 1, created: Date.now(), onboarded: false,
  profile: { name: '', goal: 'track', regularity: '?', painImpact: [], pms: [], products: [], conditions: [], family: [], doubts: [] },
  periods: [], excluded: [], logs: {}, agenda: [], meds: [], contra: { method: 'none' }, pregnancy: null, past: [],
  remedies: [], experiments: [], capsules: [], stock: {}, wear: null, doses: [], questions: [], tags: [], comfort: [],
  contractions: [], kicks: [], checks: {}, liked: [], read: [],
  settings: {
    theme: 'light', discreet: 1, code: 'Les Anglais débarquent bientôt', lock: false, bio: false, secure: false, hideWeight: false,
    hidden: [], fav: [], term: 41, online: true, autoUpdate: true, icon: 'IconNacre',
    notif: {
      soon: true, soonDays: 2, arrival: true, late: true, fertile: true, ovulation: true, pms: true, weather: true,
      log: true, logAt: '20:30', pill: true, meds: true, water: false, temp: false, tempAt: '07:00',
      capsules: true, stock: true, recap: true, pregWeek: true, checkups: true, appts: true,
    },
  },
});
