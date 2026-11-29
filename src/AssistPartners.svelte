<script>
  import { tick } from 'svelte';
  import { scaleLinear } from 'd3';
  import { playerSummary } from './assist-explorer.js';

  let {
    team, network, playerId = null, partnerId = null, direction = 'made',
    maxValue = 1, rowSlots = 12,
    onplayerselect = () => {}, onpartnerselect = () => {}, ondirectionchange = () => {},
  } = $props();
  let explorerRoot;

  async function selectRow(row) {
    if (selected) {
      onpartnerselect(partnerId === row.id ? null : row.id);
      return;
    }
    onplayerselect(row.id);
    await tick();
    explorerRoot?.querySelector('.partner-return')?.focus();
  }
  async function returnToTeam() {
    const previous = playerId;
    onplayerselect(null);
    await tick();
    explorerRoot?.querySelector(`[data-player-id="${previous}"]`)?.focus();
  }
  async function clearPair() {
    const previous = partnerId;
    onpartnerselect(null);
    await tick();
    explorerRoot?.querySelector(`[data-player-id="${previous}"]`)?.focus();
  }

  let byId = $derived(new Map(network.nodes.map(player => [player.id, player])));
  let selected = $derived(byId.get(playerId));
  let summary = $derived(selected ? playerSummary(network, playerId, direction) : null);
  let rows = $derived((selected
    ? summary.links.map(link => ({
      id: direction === 'made' ? link.target : link.source,
      name: byId.get(direction === 'made' ? link.target : link.source).name,
      value: link.ast,
    }))
    : network.nodes.map(player => ({
      id: player.id, name: player.name,
      value: direction === 'made' ? player.ast : player.ast_received,
    })))
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name)));
  let selectedPartner = $derived(selected ? rows.find(row => row.id === partnerId) : null);
  let barScale = $derived(scaleLinear().domain([0, Math.max(1, maxValue)]).range([0, 100]).clamp(true));
  let ticks = $derived([0, Math.max(1, maxValue) / 2, Math.max(1, maxValue)]);
  const surname = player => player.name.split(' ').at(-1);
  let question = $derived(selected
    ? direction === 'made' ? `Who did ${surname(selected)} assist?` : `Who assisted ${surname(selected)}?`
    : 'Select a player to see their partners.');
  let pairText = $derived(selectedPartner
    ? `${direction === 'made' ? selected.name : selectedPartner.name} → ${direction === 'made' ? selectedPartner.name : selected.name}`
    : null);
</script>

<section class="assist-partners" data-team={team.id} class:knicks={team.id === 'NYK'}
  bind:this={explorerRoot} style:--partner-row-slots={rowSlots} aria-label="{team.name} assist explorer">
  <div class="partner-direction" role="group" aria-label="{team.name} assist direction">
    <button type="button" aria-pressed={direction === 'made'} onclick={() => ondirectionchange('made')}>Assists made</button>
    <button type="button" aria-pressed={direction === 'received'} onclick={() => ondirectionchange('received')}>Assists received</button>
  </div>

  <div class="partner-heading" aria-live="polite" aria-atomic="true">
    <div class="partner-heading-top">
      <h4>{selected ? selected.name : `${team.name} playmakers`}</h4>
      {#if selected}<button class="partner-return" type="button" onclick={returnToTeam}>Return to team</button>{/if}
    </div>
    <p class="partner-question">{question}</p>
    <p class="partner-summary">
      {#if selected}
        <strong class="partner-reach">{summary.partners} {summary.partners === 1 ? 'teammate' : 'teammates'} {direction === 'made' ? 'reached' : 'provided assists'}</strong>
        <span class="partner-assist-total">{summary.total} assists {direction === 'made' ? 'made' : 'received'}</span>
      {:else}
        <strong>{network.summary.total_ast}</strong> tracked assists · Finals Games 1–5
      {/if}
    </p>
  </div>

  <div class="partner-axis" aria-hidden="true">
    <span></span><div>{#each ticks as tick, index}<span style:left="{index * 50}%">{Number.isInteger(tick) ? tick : tick.toFixed(1)}</span>{/each}</div><span></span>
  </div>
  <div class="partner-rows" role="group" aria-label="{team.name}: {selected ? question : `player assists ${direction}`}">
    {#each rows as row (row.id)}
      <button class="partner-row" class:is-selected={selected && partnerId === row.id} type="button" data-player-id={row.id}
        aria-pressed={selected ? partnerId === row.id : false}
        aria-label={selected
          ? `${team.name}: ${direction === 'made' ? selected.name : row.name} to ${direction === 'made' ? row.name : selected.name}, ${row.value} ${row.value === 1 ? 'assist' : 'assists'}`
          : `${team.name}: select ${row.name}, ${row.value} assists ${direction}`}
        onclick={() => selectRow(row)}>
        <span class="partner-name" title={row.name} aria-hidden="true"><span class="partner-name-full">{row.name}</span><span class="partner-name-short">{surname(row)}</span></span>
        <span class="partner-track" aria-hidden="true"><span class="partner-fill" style:width="{barScale(row.value)}%"></span></span>
        <strong class="partner-value">{row.value}</strong>
      </button>
    {:else}
      <p class="partner-empty">No {direction === 'made' ? 'assists made' : 'assists received'} in this series.</p>
    {/each}
  </div>
  <p class="partner-axis-title">Assists · same scale for both teams</p>

  <div class="partner-pair" aria-live="polite" aria-atomic="true">
    {#if selectedPartner}
      <p aria-label="{pairText}, {selectedPartner.value} {selectedPartner.value === 1 ? 'assist' : 'assists'} in the series"><strong>{direction === 'made' ? surname(selected) : surname(selectedPartner)} → {direction === 'made' ? surname(selectedPartner) : surname(selected)}</strong> · {selectedPartner.value} {selectedPartner.value === 1 ? 'assist' : 'assists'}</p>
      <button class="partner-return" type="button" onclick={clearPair}>Show all partners</button>
    {:else}
      <p>{selected ? rows.length ? 'Select a partner bar to isolate that connection in the map.' : 'Choose another portrait or return to the team to keep exploring.' : 'Select a bar or portrait to explore a player.'}</p>
    {/if}
  </div>
</section>

<style>
  .assist-partners {
    --partner-ink:var(--sas);
    --partner-fill:var(--sas);
    border-top:1px solid var(--border);
    padding-top:10px;
    min-width:0;
    container-type:inline-size;
  }
  .assist-partners.knicks { --partner-ink:var(--orange-text); --partner-fill:var(--orange); }
  .partner-direction { display:flex; flex-wrap:wrap; gap:6px; margin-bottom:6px; }
  .partner-direction button {
    border:1px solid var(--border);
    border-radius:4px;
    background:var(--surface);
    color:var(--ink);
    font-size:14px;
    font-weight:650;
    line-height:1.2;
    padding:5px 9px;
    min-height:29px;
    cursor:pointer;
  }
  .partner-direction button[aria-pressed=true] { background:var(--ink); border-color:var(--ink); color:var(--paper); }
  .partner-heading { min-height:86px; }
  .partner-heading-top { display:flex; align-items:baseline; justify-content:space-between; gap:6px; }
  h4 { color:var(--ink); font-size:18px; line-height:1.25; margin:0; }
  .partner-question { color:var(--ink); font-size:14px; line-height:1.3; margin-top:3px; }
  .partner-summary { color:var(--muted); font-size:14px; line-height:1.3; margin-top:3px; }
  .partner-summary strong { color:var(--partner-ink); }
  .partner-summary .partner-reach { display:block; font-size:18px; line-height:1.3; font-weight:750; }
  .partner-assist-total { display:block; }
  .partner-return { flex-shrink:0; border:0; padding:3px 0; color:var(--ink); background:transparent; font-size:14px; line-height:1.2; font-weight:650; text-decoration:underline; cursor:pointer; }
  .partner-axis,.partner-row { display:grid; grid-template-columns:minmax(0,1.15fr) minmax(0,1fr) 25px; column-gap:8px; align-items:center; }
  .partner-axis { padding-inline:4px; height:18px; color:var(--muted); }
  .partner-axis > div { position:relative; height:100%; }
  .partner-axis > div > span { position:absolute; top:0; transform:translateX(-50%); font-size:14px; line-height:1.2; font-variant-numeric:tabular-nums; }
  .partner-rows { min-height:calc(var(--partner-row-slots) * 24px); }
  .partner-row {
    width:100%;
    height:24px;
    margin:0;
    padding:2px 4px;
    border:0;
    border-radius:3px;
    background:transparent;
    color:var(--ink);
    font:inherit;
    text-align:left;
    cursor:pointer;
  }
  .partner-row:hover { background:color-mix(in srgb,var(--partner-fill) 9%,transparent); }
  .partner-row.is-selected { background:color-mix(in srgb,var(--partner-fill) 13%,transparent); box-shadow:inset 3px 0 var(--partner-fill); }
  .partner-name { font-size:14px; line-height:1.25; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .partner-name-short { display:none; }
  .partner-track { display:block; height:7px; border-inline-start:1px solid var(--border); }
  .partner-fill { display:block; height:100%; background:var(--partner-fill); transition:width 220ms ease; }
  .partner-value { text-align:right; color:var(--partner-ink); font-size:14px; line-height:1.25; font-variant-numeric:tabular-nums; }
  .partner-row.is-selected .partner-name { font-weight:750; }
  .partner-axis-title { margin-top:3px; text-align:center; color:var(--muted); font-size:14px; line-height:1.3; }
  .partner-empty { color:var(--muted); font-size:14px; line-height:1.4; padding:7px 4px; }
  .partner-pair { min-height:49px; display:flex; flex-wrap:wrap; justify-content:space-between; align-content:flex-start; align-items:baseline; gap:3px 7px; border-top:1px solid var(--border); padding-top:6px; margin-top:5px; }
  .partner-pair p { color:var(--muted); font-size:14px; line-height:1.3; margin:0; }
  .partner-pair strong { color:var(--partner-ink); font-weight:650; }
  button:focus-visible { outline:3px solid var(--blue); outline-offset:2px; }
  @container(min-width:420px) {
    .partner-direction { gap:8px; margin-bottom:10px; }
    .partner-direction button { font-size:16px; min-height:34px; padding:6px 12px; }
    .partner-heading { min-height:104px; }
    h4 { font-size:22px; }
    .partner-question,.partner-summary,.partner-return { font-size:16px; }
    .partner-summary .partner-reach { font-size:21px; }
    .partner-axis { height:22px; }
    .partner-axis > div > span,.partner-axis-title,.partner-pair p { font-size:16px; }
    .partner-axis,.partner-row { grid-template-columns:minmax(0,1.15fr) minmax(0,1fr) 32px; column-gap:12px; }
    .partner-rows { min-height:calc(var(--partner-row-slots) * 28px); }
    .partner-row { height:28px; padding:3px 5px; }
    .partner-name,.partner-value { font-size:18px; }
    .partner-track { height:9px; }
    .partner-pair { min-height:52px; padding-top:9px; margin-top:8px; }
  }
  @container(max-width:380px) {
    .partner-axis,.partner-row { grid-template-columns:minmax(0,.8fr) minmax(0,1fr) 24px; column-gap:7px; }
    .partner-name-full { display:none; }
    .partner-name-short { display:inline; }
    h4 { font-size:16px; }
    .partner-summary .partner-reach { font-size:17px; }
  }
  @media(prefers-reduced-motion:reduce) { .partner-fill { transition:none; } }
</style>
