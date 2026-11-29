<script>
  import { scaleLinear } from 'd3';
  import { playerSummary } from './assist-explorer.js';

  // Detail panel for the one selected player, shown beneath both assist maps.
  let {
    team, network, playerId, partnerId = null, direction = 'made', maxValue = 1,
    onpairselect = () => {}, ondirectionchange = () => {}, onclose = () => {},
  } = $props();

  let byId = $derived(new Map(network.nodes.map(player => [player.id, player])));
  let selected = $derived(byId.get(playerId));
  let barScale = $derived(scaleLinear().domain([0, Math.max(1, maxValue)]).range([0, 100]).clamp(true));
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
  let made = $derived(groups[0].summary);
  let received = $derived(groups[1].summary);
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
</script>

<section class="player-detail" class:knicks={team.id === 'NYK'} aria-label="{selected.name} assist details" aria-live="polite">
  <div class="player-detail-top">
    <div class="player-detail-title">
      <h3>{selected.name}</h3>
      <p>{plural(made.total, 'assist')} made to {plural(made.partners, 'teammate')} · {received.total} received from {plural(received.partners, 'passer')}</p>
    </div>
    <button class="player-detail-close" type="button" onclick={onclose} aria-label="Close {selected.name} details">Close <span aria-hidden="true">✕</span></button>
  </div>
  <div class="player-detail-lists">
    {#each groups as group (group.direction)}
      <div class="player-detail-group" class:is-mapped={direction === group.direction}>
        <button class="player-detail-toggle" type="button" aria-pressed={direction === group.direction}
          onclick={() => ondirectionchange(group.direction)}>
          {group.label}{#if direction === group.direction}<span class="player-detail-mapped"> · on the map</span>{:else}<span class="player-detail-mapped"> · show on map</span>{/if}
        </button>
        {#if group.rows.length}
          <ul>
            {#each group.rows as row (row.id)}
              {@const isPair = direction === group.direction && partnerId === row.id}
              <li>
                <button class="player-detail-row" class:is-selected={isPair} type="button" aria-pressed={isPair}
                  aria-label="{group.direction === 'made' ? `${selected.name} to ${row.name}` : `${row.name} to ${selected.name}`}, {plural(row.value, 'assist')}"
                  onclick={() => onpairselect(group.direction, row.id)}>
                  <span class="player-detail-name">{row.name}</span>
                  <span class="player-detail-track" aria-hidden="true"><span style:width="{barScale(row.value)}%"></span></span>
                  <strong>{row.value}</strong>
                </button>
              </li>
            {/each}
          </ul>
        {:else}
          <p class="player-detail-empty">No {group.direction === 'made' ? 'assists made' : 'assists received'} in this series.</p>
        {/if}
      </div>
    {/each}
  </div>
  <p class="player-detail-hint">Select a row to isolate that connection on the map. Bars use the same scale for both teams.</p>
</section>

<style>
  .player-detail {
    --detail-ink:var(--sas);
    --detail-fill:var(--sas);
    margin-top:.6rem;
    background:var(--paper);
    border:1px solid var(--border);
    border-radius:.25rem;
    padding:.6rem .75rem .5rem;
  }
  .player-detail.knicks { --detail-ink:var(--orange-text); --detail-fill:var(--orange); }
  .player-detail-top { display:flex; flex-wrap:wrap; align-items:flex-start; justify-content:space-between; gap:.3rem 1rem; }
  .player-detail-title { display:flex; flex-wrap:wrap; align-items:baseline; gap:.1rem .7rem; }
  h3 { margin:0; font-family:'Barlow Condensed',Impact,sans-serif; font-size:1.2rem; line-height:1.1; color:var(--ink); }
  .player-detail-title p { margin:0; font-size:.6rem; line-height:1.4; color:var(--muted); }
  button { font:inherit; color:var(--ink); cursor:pointer; }
  .player-detail-close { min-height:44px; padding:0 .6rem; border:1px solid var(--border); border-radius:.2rem; background:var(--surface); font-size:.55rem; font-weight:650; }
  .player-detail-lists { display:flex; flex-wrap:wrap; gap:.4rem 1.6rem; margin-top:.35rem; }
  .player-detail-group { flex:1 1 14rem; min-width:0; }
  .player-detail-toggle { min-height:44px; padding:0; border:0; background:transparent; font-size:.6rem; font-weight:750; text-align:left; }
  .player-detail-mapped { font-weight:500; color:var(--muted); }
  .player-detail-toggle:not([aria-pressed=true]) { text-decoration:underline; text-decoration-color:var(--border); text-underline-offset:.2em; }
  ul { list-style:none; margin:0; padding:0; }
  .player-detail-row {
    width:100%; min-height:30px; margin:0; padding:2px 6px; border:0; border-radius:3px; background:transparent;
    display:grid; grid-template-columns:minmax(0,1.1fr) minmax(0,1fr) 1.2rem; align-items:center; column-gap:.4rem; text-align:left;
  }
  .player-detail-row:hover { background:color-mix(in srgb,var(--detail-fill) 9%,transparent); }
  .player-detail-row.is-selected { background:color-mix(in srgb,var(--detail-fill) 14%,transparent); box-shadow:inset 3px 0 var(--detail-fill); }
  .player-detail-group:not(.is-mapped) .player-detail-track > span { opacity:.45; }
  .player-detail-name { font-size:.55rem; line-height:1.25; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .player-detail-row.is-selected .player-detail-name { font-weight:750; }
  .player-detail-track { display:block; height:.3rem; background:var(--surface-band); }
  .player-detail-track > span { display:block; height:100%; background:var(--detail-fill); transition:width 220ms ease; }
  .player-detail-row strong { text-align:right; font-size:.55rem; color:var(--detail-ink); font-variant-numeric:tabular-nums; }
  .player-detail-empty,.player-detail-hint { margin:0; font-size:.5rem; line-height:1.4; color:var(--muted); }
  .player-detail-hint { margin-top:.35rem; }
  button:focus-visible { outline:3px solid var(--blue); outline-offset:2px; }
  @media(max-width:759px) {
    .player-detail { padding:.5rem; }
    .player-detail-name,.player-detail-row strong { font-size:.65rem; }
    .player-detail-title p,.player-detail-toggle,.player-detail-close { font-size:.65rem; }
    .player-detail-hint,.player-detail-empty { font-size:.6rem; }
  }
  @media(prefers-reduced-motion:reduce) { .player-detail-track > span { transition:none; } }
</style>
