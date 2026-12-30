import { createRoot } from 'react-dom/client';
import './styles/app.css';
import { App } from './App.tsx';
import { demo } from './core/demo.ts';
import { APERCU } from './native/bridge.ts';
import { drain, getState, getToday, replaceState } from './store.ts';

// Moteur web trop ancien : garde.js a déjà affiché le message.
if (!(window as any).__vieux) { if (APERCU && !getState().onboarded) replaceState(demo(getToday(), 12)); drain(); createRoot(document.getElementById('root')!).render(<App />); }
