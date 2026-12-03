import 'katex/dist/katex.min.css';
import { registerSW } from 'virtual:pwa-register';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Google Maps Platform auto-provisioned quota / auth listener (must run before createRoot)
(window as Window & { gm_authFailure?: () => void }).gm_authFailure = () => {
  window.dispatchEvent(new Event('gmp-quota-exceeded'));
};

const origConsoleError = console.error;
console.error = (...args: unknown[]) => {
  const joined = args.map((a) => String(a ?? '')).join(' ');
  if (
    joined.includes('Quota') ||
    joined.includes('OVER_QUERY_LIMIT') ||
    joined.includes('RESOURCE_EXHAUSTED') ||
    joined.includes('gm_authFailure')
  ) {
    window.dispatchEvent(new Event('gmp-quota-exceeded'));
  }
  origConsoleError.apply(console, args);
};

registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(<App />);
