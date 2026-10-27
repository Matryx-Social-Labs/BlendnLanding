import { createRoot, hydrateRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'

// A page built by scripts/prerender.mjs arrives with its HTML in #root, marked with its path:
// hydrate it, so what is on screen stays put and its entrance animations do not run twice.
// Any other path served that file (an unknown URL falls back to index.html) renders afresh.
const root = document.getElementById("root")!;
const here = window.location.pathname.replace(/(.)\/$/, "$1");
if (root.dataset.path === here) {
  hydrateRoot(root, <App />);
} else {
  root.replaceChildren();
  createRoot(root).render(<App />);
}
