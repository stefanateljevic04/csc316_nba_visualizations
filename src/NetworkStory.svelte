<script>
  import { max, scaleLinear, scaleSequential, interpolateBlues, interpolateGreys } from 'd3';
  import TeamNetwork from './TeamNetwork.svelte';
  import { topConnections, connectionShare } from './network-metrics.js';
  let { data, steps, scene = $bindable(0) } = $props();
  const teams = [
    { id: 'NYK', city: 'New York', name: 'Knicks', color: '#175bb5', light: '#eaf0fa' },
    { id: 'SAS', city: 'San Antonio', name: 'Spurs', color: '#636d78', light: '#eef0f2' },
  ];
  const scenes = ['Shared creation', 'Repeated connections', 'Assist concentration'];
  let selectedPlayer = $state(null);
  let assistMax = $derived(max(teams.flatMap(team => data.teams[team.id].links), link => link.ast));
  let strokeWidth = $derived(scaleLinear().domain([0, assistMax]).range([0, 6]));
  let colors = $derived({
    NYK: scaleSequential(t => interpolateBlues(.35 + .6 * t)).domain([1, assistMax]).clamp(true),
    SAS: scaleSequential(t => interpolateGreys(.4 + .5 * t)).domain([1, assistMax]).clamp(true),
  });
  let beat = $derived(steps[scene]);
  function choose(index) { selectedPlayer = null; scene = index; }
  function metric(id) {
    const team = data.teams[id];
    return scene === 0 ? `${team.summary.assist_pairs} connections · ${team.summary.players_5plus_ast} players highlighted`
      : scene === 1 ? `${max(team.links, link => link.ast)} assists in the strongest connection`
      : `${Math.round(connectionShare(team)*100)}% from five connections (${topConnections(team).reduce((sum, link) => sum + link.ast, 0)} of ${team.summary.total_ast} assists)`;
  }
</script>

<div class="network-comparison">
  <div class="comparison-controls" role="group" aria-label="Playmaking comparison">
    {#each scenes as label, i}<button aria-pressed={scene === i} aria-controls="passing-comparison" onclick={() => choose(i)}>{label}</button>{/each}
    <button class="comparison-reset" disabled={selectedPlayer === null} onclick={() => {selectedPlayer = null;}}>Clear player</button>
  </div>
  <div class="comparison-beat" aria-live="polite">
    <h3>{beat.title}</h3>
    <p>{beat.text}{#if beat.emphasis}<strong>{beat.emphasis}</strong>{beat.tail ?? ''}{/if}</p>
  </div>
  <p class="comparison-interaction">Select a portrait to inspect a player.</p>
  <div class="comparison-legend">
    <p>Arrows point to the scorer. Darker, thicker lines mean more assists. Both teams use the same assist range.</p>
    {#each teams as team}
      <div class="comparison-color-key"><span>{team.name}</span>
        <svg viewBox="0 0 210 28" role="img" aria-label="{team.name}: sequential colour and line width for 1, 5 and {assistMax} assists">
          {#each [1,5,assistMax] as n,i}<line x1={i*70+4} x2={i*70+34} y1="12" y2="12" stroke={colors[team.id](n)} stroke-width={strokeWidth(n)} /><text x={i*70+40} y="16">{n}</text>{/each}
        </svg>
      </div>
    {/each}
  </div>
  <div id="passing-comparison" class="comparison-networks">
    {#each teams as team}
      <section class="comparison-team" aria-labelledby="comparison-{team.id}">
        <header><h3 id="comparison-{team.id}">{team.name}</h3><p>{metric(team.id)}</p>
          <div class="comparison-share" class:is-visible={scene === 2} aria-hidden="true"><span style:width="{connectionShare(data.teams[team.id])*100}%" style:background={team.color}></span></div>
        </header>
        <TeamNetwork {team} network={data.teams[team.id]} minimum={1} {strokeWidth} strokeColor={colors[team.id]} comparison {scene} bind:pinnedId={selectedPlayer} />
      </section>
    {/each}
  </div>
  <p class="comparison-closing">The Spurs recorded more assists overall. <strong>The Knicks spread theirs across more connections and contributors.</strong></p>

  <p class="comparison-note">Finals Games 1–5 · Tracked assists: Knicks {data.teams.NYK.summary.total_ast}, Spurs {data.teams.SAS.summary.total_ast}. All connections remain in view; faded lines provide context.</p>
  <details class="comparison-method"><summary>How connections are counted</summary>
    <p>A connection is one passer-to-scorer pair with at least one tracked assist in Finals Games 1–5. The concentration bars show each team’s five highest-assist connections as a share of all its tracked assists, on a 0–100% scale. With no player selected, exactly five connections are highlighted per team; ties are ordered alphabetically by passer, then scorer. Selecting a different tied connection would not change the percentage. Selecting a player highlights their connections; the percentages and team totals stay fixed.</p>
  </details>
</div>
