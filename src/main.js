import { mount } from 'svelte';
import App from './App.svelte';
import Playmaking from './Playmaking.svelte';

const params = new URLSearchParams(location.search);
const standalone = params.get('view') === 'playmaking';

// Experimental themes are opt-in only (?theme=knicks). Without the param the
// site renders with the original tokens, exactly as before.
const THEMES = ['default', 'knicks'];
const applyTheme = name => {
  if (name && name !== 'default') document.documentElement.dataset.theme = name;
  else delete document.documentElement.dataset.theme;
};
applyTheme(THEMES.includes(params.get('theme')) ? params.get('theme') : 'default');

mount(standalone ? Playmaking : App, { target: document.getElementById('app') });

// Dev-only theme switcher (stripped from `npm run build`).
if (import.meta.env.DEV) {
  const select = document.createElement('select');
  select.setAttribute('aria-label', 'Theme (dev only)');
  select.innerHTML = THEMES.map(t => `<option value="${t}">${t} theme</option>`).join('');
  select.value = document.documentElement.dataset.theme ?? 'default';
  Object.assign(select.style, {
    position: 'fixed', right: '12px', bottom: '12px', zIndex: 9999,
    font: '600 13px system-ui, sans-serif', padding: '6px 8px',
    borderRadius: '6px', border: '1px solid #888', background: '#fff', color: '#111',
  });
  select.addEventListener('change', () => {
    applyTheme(select.value);
    const url = new URL(location.href);
    if (select.value === 'default') url.searchParams.delete('theme');
    else url.searchParams.set('theme', select.value);
    history.replaceState(null, '', url);
  });
  document.body.append(select);
}
