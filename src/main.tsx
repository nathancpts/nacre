import { createRoot } from 'react-dom/client';
import './styles/app.css';
import { App } from './App.tsx';
import { drain } from './store.ts';

// Moteur web trop ancien : garde.js a déjà affiché le message.
if (!(window as any).__vieux) { drain(); createRoot(document.getElementById('root')!).render(<App />); }
