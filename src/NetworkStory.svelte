<script>
  import { max, scaleLinear } from 'd3';
  import TeamNetwork from './TeamNetwork.svelte';
  let { data, scene } = $props();
  const teams = [
    { id: 'NYK', city: 'New York', name: 'Knicks', color: 'var(--nyk)', light: 'var(--nyk-light)' },
    { id: 'SAS', city: 'San Antonio', name: 'Spurs', color: 'var(--sas)', light: 'var(--sas-light)' },
  ];
  let selected = $state('NYK');
  let minimum = $state(1);
  let previousScene = $state(-1);
  $effect(() => {
    if (scene !== previousScene) {
      selected = scene === 2 ? 'SAS' : 'NYK';
      minimum = 1;
      previousScene = scene;
    }
  });
  let team = $derived(teams.find(team => team.id === selected));
  let assistMax = $derived(max(teams.flatMap(team => data.teams[team.id].links), link => link.ast));
  let strokeWidth = $derived(scaleLinear().domain([1, assistMax]).range([1, 5]));
  let focusId = $derived(scene === 1 && selected === 'NYK'
    ? data.teams.NYK.nodes.find(player => player.name === 'Josh Hart')?.id : null);
</script>

<div class="chart-panel network-story">
  <div class="panel-heading"><div><p class="chart-kicker">Finals · Games 1–5</p><h3>The playmaking web</h3></div><span class="chart-index">FIG. 01</span></div>
  <div class="network-controls">
    <div class="segmented" role="group" aria-label="Choose passing team">
      {#each teams as option}<button aria-pressed={selected === option.id} onclick={() => selected = option.id}>{option.name}</button>{/each}
    </div>
    <label>Min. assists <select bind:value={minimum}>{#each Array.from({length: assistMax}, (_, i) => i + 1) as value}<option {value}>{value}+</option>{/each}</select></label>
  </div>
  {#key selected}<TeamNetwork {team} network={data.teams[selected]} {minimum} {strokeWidth} {focusId} />{/key}
  <p class="chart-note">Arrows: passer → scorer. Width: assists. Hover, tap, or tab to a player. Both teams use the same scale.</p>
</div>
