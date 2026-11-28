<script>
  import { max, scaleLinear, scaleSequential, interpolateBlues, interpolateGreys } from 'd3';
  import TeamNetwork from './TeamNetwork.svelte';
  let { data, steps, scene = $bindable(0) } = $props();
  const teams = [
    { id: 'NYK', city: 'New York', name: 'Knicks', color: '#175bb5', light: '#eaf0fa' },
    { id: 'SAS', city: 'San Antonio', name: 'Spurs', color: '#636d78', light: '#eef0f2' },
  ];
  const scenes = ['Shared creation', 'Leading passers', 'Repeated connections'];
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
    return scene === 0 ? `${team.summary.players_5plus_ast} players with 5+ assists`
      : scene === 1 ? [...team.nodes].sort((a,b) => b.ast-a.ast).slice(0,2).map(p => `${p.name.split(' ').at(-1)} ${p.ast}`).join(' · ')
      : `${max(team.links, link => link.ast)} assists in the strongest connection`;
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
  <div id="passing-comparison" class="comparison-networks">
    {#each teams as team}
      <section class="comparison-team" aria-labelledby="comparison-{team.id}">
        <header><h3 id="comparison-{team.id}">{team.name}</h3><p>{metric(team.id)}</p></header>
        <TeamNetwork {team} network={data.teams[team.id]} minimum={1} {strokeWidth} strokeColor={colors[team.id]} comparison {scene} bind:pinnedId={selectedPlayer} />
      </section>
    {/each}
  </div>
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
  <p class="comparison-note">Finals Games 1–5 · Tracked assists: Knicks {data.teams.NYK.summary.total_ast}, Spurs {data.teams.SAS.summary.total_ast}. All connections remain in view; faded lines provide context. Select a portrait to inspect a player.</p>
</div>
