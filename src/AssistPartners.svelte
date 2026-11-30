<script>
  import { playerSummary } from './assist-explorer.js';

  // Detail panel for the one selected player, shown beneath both assist maps.
  let {
    team, network, playerId, partnerId = null, direction = 'made',
    onpairselect = () => {}, ondirectionchange = () => {}, onclose = () => {},
  } = $props();
  let panel;

  export function focusTitle() {
    panel?.querySelector('h3')?.focus({ preventScroll: true });
  }

  export function revealIfNeeded() {
    if (!panel) return;
    const bounds = panel.getBoundingClientRect();
    const top = Math.max(0, document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0,
      panel.closest('.network-comparison')?.querySelector('.comparison-modebar')?.getBoundingClientRect().bottom ?? 0) + 12;
    const bottom = window.innerHeight - 16;
    if (bounds.top >= top - 1 && bounds.bottom <= bottom + 1) return;
    // Move only as far as needed. For unusually short screens, show the panel's start.
    const offset = bounds.height > bottom - top || bounds.top < top
      ? bounds.top - top : bounds.bottom - bottom;
    window.scrollBy({ top: offset, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }

  let byId = $derived(new Map(network.nodes.map(player => [player.id, player])));
  let selected = $derived(byId.get(playerId));
  let groups = $derived(['made', 'received'].map(groupDirection => {
    const summary = playerSummary(network, playerId, groupDirection);
    return {
      direction: groupDirection,
      label: groupDirection === 'made' ? 'Assisted' : 'Assisted by',
      summary,
      rows: summary.links.map(link => {
        const teammate = byId.get(groupDirection === 'made' ? link.target : link.source);
        return { id: teammate.id, name: teammate.name, value: link.ast };
      }).sort((a, b) => b.value - a.value || a.name.localeCompare(b.name)),
    };
  }));
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
</script>

<section class="player-detail" bind:this={panel} class:knicks={team.id === 'NYK'} aria-label="{selected.name} assist details" aria-live="polite">
  <div class="player-detail-top">
    <div class="player-detail-title">
      <h3 tabindex="-1">{selected.name}</h3>
    </div>
    <button class="player-detail-close" type="button" onclick={onclose} aria-label="Close {selected.name} details" title="Close player details"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6L18 18M18 6L6 18" /></svg></button>
  </div>
  <div class="unit-controls" role="group" aria-label="Assist direction">
    {#each groups as group}
      <button class="player-detail-toggle" type="button" aria-pressed={direction === group.direction}
        onclick={() => ondirectionchange(group.direction)}>{group.label} · {group.summary.total}</button>
    {/each}
  </div>
  {#each groups.filter(group => group.direction === direction) as group (group.direction)}
    <div class="unit-scroll" role="region" aria-label="{group.label}: {group.summary.total} assists, grouped by teammate">
      <div class="unit-line">
        {#each group.rows as row (row.id)}
          <button class="unit-segment" class:is-selected={partnerId === row.id} type="button"
            aria-pressed={partnerId === row.id} title="{row.name}: {plural(row.value, 'assist')}"
            aria-label="{group.direction === 'made' ? `${selected.name} to ${row.name}` : `${row.name} to ${selected.name}`}, {plural(row.value, 'assist')}"
            onclick={() => onpairselect(group.direction, row.id)}>
            <span class="unit-label">{row.name.split(' ').at(-1)} <strong>{row.value}</strong></span>
            {#each Array(row.value) as _}
              <svg class="assist-unit" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
                <circle cx="10" cy="10" r="9.25" />
                <path class="assist-ball-seams" d="M.75 10H19.25M10 .75V19.25M3.5 3.5C13 6 13 14 3.5 16.5M16.5 3.5C7 6 7 14 16.5 16.5" />
              </svg>
            {/each}
          </button>
        {:else}
          <p class="player-detail-empty">No {group.direction === 'made' ? 'assists made' : 'assists received'} in this series.</p>
        {/each}
      </div>
    </div>
  {/each}
  <div class="unit-legend" role="group" aria-label="Assist basketball legend">
    <p class="unit-key" aria-label="1 basketball equals 1 assist">1 <svg class="assist-unit" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><circle cx="10" cy="10" r="9.25" /><path class="assist-ball-seams" d="M.75 10H19.25M10 .75V19.25M3.5 3.5C13 6 13 14 3.5 16.5M16.5 3.5C7 6 7 14 16.5 16.5" /></svg> = 1 assist</p>
    <p>Select a teammate’s basketballs to isolate that connection on the map.</p>
  </div>
</section>

<style>
  .player-detail {
    --detail-ink:var(--sas);
    --detail-fill:color-mix(in srgb,var(--sas) 55%,var(--sas-light));
    margin-top:.6rem;
    background:var(--paper);
    border:1px solid var(--border);
    border-radius:.25rem;
    padding:.6rem .75rem .5rem;
  }
  .player-detail.knicks { --detail-ink:color-mix(in srgb,var(--orange-text) 80%,#000); --detail-fill:var(--orange); }
  .player-detail-top { position:relative; display:flex; align-items:center; justify-content:center; min-height:44px; padding-inline:90px; }
  .player-detail-title { text-align:center; }
  h3 { margin:0; font-family:'Barlow Condensed',Impact,sans-serif; font-size:1.2rem; line-height:1.1; color:var(--ink); }
  button { font:inherit; color:var(--ink); cursor:pointer; }
  .player-detail-close { position:absolute; right:0; top:0; display:grid; place-items:center; width:44px; height:44px; padding:0; border:0; border-radius:50%; background:transparent; }
  .player-detail-close svg { width:22px; height:22px; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; }
  .player-detail-close:hover { background:color-mix(in srgb,var(--ink) 8%,transparent); }
  .unit-controls { display:flex; align-items:center; justify-content:center; flex-wrap:wrap; gap:8px 16px; margin-top:10px; }
  .player-detail-toggle { padding:6px 12px; border:1px solid var(--border); border-radius:4px; background:transparent; font-size:15px; font-weight:650; }
  .player-detail-toggle[aria-pressed=true] { background:var(--ink); color:var(--paper); }
  .unit-scroll { overflow-x:auto; padding:0 4px 8px; }
  .unit-line { display:flex; align-items:flex-end; gap:22px; padding:90px 70px 4px; min-height:24px; width:max-content; margin-inline:auto; }
  .unit-segment { position:relative; display:flex; gap:2px; flex-shrink:0; padding:0; border:0; background:transparent; }
  .unit-label { position:absolute; bottom:30px; left:4px; white-space:nowrap; transform:rotate(-40deg); transform-origin:left bottom; font-size:14px; color:var(--ink); }
  .assist-unit { display:block; flex:none; width:20px; height:20px; pointer-events:none; }
  .assist-unit circle { fill:var(--detail-fill); stroke:var(--detail-ink); stroke-width:.9; }
  .assist-ball-seams { fill:none; stroke:var(--detail-ink); stroke-width:.8; stroke-linecap:round; }
  .unit-segment:hover .assist-unit { filter:brightness(.85); }
  .unit-segment.is-selected { outline:3px solid var(--blue); outline-offset:3px; }
  .unit-segment.is-selected .unit-label { font-weight:750; }
  .player-detail-empty { margin:0; font-size:.5rem; line-height:1.4; color:var(--muted); }
  .unit-legend { display:grid; gap:4px; margin-top:.35rem; text-align:center; }
  .unit-legend p { margin:0; font-size:14px; line-height:1.4; color:var(--muted); }
  .unit-key { display:flex; align-items:center; justify-content:center; gap:5px; }
  button:focus-visible { outline:3px solid var(--blue); outline-offset:2px; }
  @media(max-width:759px) {
    .player-detail { padding:.5rem; }
    .player-detail-top { padding-inline:50px; }
    .player-detail-toggle { font-size:.65rem; }
    .player-detail-empty { font-size:.6rem; }
  }
</style>
