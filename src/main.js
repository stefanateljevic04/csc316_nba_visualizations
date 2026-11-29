import { mount } from 'svelte';
import App from './App.svelte';
import Playmaking from './Playmaking.svelte';

const params = new URLSearchParams(location.search);
const standalone = params.get('view') === 'playmaking';

// Use the integrated Knicks theme by default; ?theme=default retains the plain view.
const requestedTheme = params.get('theme');
if (requestedTheme !== 'default') document.documentElement.dataset.theme = 'knicks';
else delete document.documentElement.dataset.theme;

mount(standalone ? Playmaking : App, { target: document.getElementById('app') });
