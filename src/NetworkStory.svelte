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
  <div class="comparison-controls" role="group" aria-label="Playmaking comparison views">
    {#each scenes as label, i}
      <button class="comparison-view" aria-pressed={scene === i} aria-controls="passing-comparison" onclick={() => choose(i)}><span class="comparison-view-number">{i + 1}</span>{label}</button>
    {/each}
    <div class="comparison-navigation">
      <span class="comparison-progress" aria-live="polite">{scene + 1} of {scenes.length}</span>
      <button class="comparison-next" aria-controls="passing-comparison" disabled={scene === scenes.length - 1} onclick={() => choose(scene + 1)}>Next view</button>
      <button class="comparison-reset" disabled={selectedPlayer === null} onclick={() => {selectedPlayer = null;}}>Clear player</button>
    </div>
  </div>
  <div class="comparison-beat" aria-live="polite">
    <h3>{beat.title}</h3>
    <p>{beat.text}{#if beat.emphasis}<strong>{beat.emphasis}</strong>{beat.tail ?? ''}{/if}</p>
  </div>
  <div id="passing-comparison" class="comparison-networks">
    {#each teams as team}
      <section class="comparison-team" aria-labelledby="comparison-{team.id}">
        <header><h3 id="comparison-{team.id}">{team.name}</h3><p>{metric(team.id)}</p>
          <div class="comparison-share" class:is-visible={scene === 2} aria-hidden="true"><span style:width="{connectionShare(data.teams[team.id])*100}%" style:background={team.color}></span></div>
        </header>
        <TeamNetwork {team} network={data.teams[team.id]} minimum={1} {strokeWidth} strokeColor={colors[team.id]} legendMax={assistMax} comparison {scene} bind:pinnedId={selectedPlayer} />
      </section>
    {/each}
  </div>
  <details class="comparison-method"><summary>How connections are counted</summary>
    <p>Finals Games 1–5 · Tracked assists: Knicks {data.teams.NYK.summary.total_ast}, Spurs {data.teams.SAS.summary.total_ast}. All connections remain in view; faded lines provide context.</p>
    <p>A connection is one passer-to-scorer pair with at least one tracked assist. The concentration bars show each team’s five highest-assist connections as a share of all its tracked assists, on a 0–100% scale. With no player selected, exactly five connections are highlighted per team; ties are ordered alphabetically by passer, then scorer. Selecting a different tied connection would not change the percentage. Selecting a player highlights their connections; the percentages and team totals stay fixed.</p>
  </details>
</div>
