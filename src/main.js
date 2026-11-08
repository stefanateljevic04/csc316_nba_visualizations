import { mount } from 'svelte';
import App from './App.svelte';
import Playmaking from './Playmaking.svelte';

const standalone = new URLSearchParams(location.search).get('view') === 'playmaking';
mount(standalone ? Playmaking : App, { target: document.getElementById('app') });
