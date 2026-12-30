import { createRoot } from 'react-dom/client';
import './styles/app.css';
import { App } from './App.tsx';
import { drain } from './store.ts';

drain();
createRoot(document.getElementById('root')!).render(<App />);
