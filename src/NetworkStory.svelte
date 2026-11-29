<script>
  import { max, scaleLinear, scaleSequential, interpolateOranges, interpolateGreys } from 'd3';
  import TeamNetwork from './TeamNetwork.svelte';
  import AssistPartners from './AssistPartners.svelte';
  import { playerSummary } from './assist-explorer.js';
  import { connectionShare } from './network-metrics.js';
  let { data, steps, scene = $bindable(0) } = $props();
  const teams = [
    { id: 'NYK', city: 'New York', name: 'Knicks', color: 'var(--nyk)', light: 'var(--nyk-light)' },
    { id: 'SAS', city: 'San Antonio', name: 'Spurs', color: 'var(--sas)', light: 'var(--sas-light)' },
  ];
  const scenes = ['Shared creation', 'Repeated connections', 'Assist concentration'];
  let selections = $state({
    NYK: { playerId: null, partnerId: null, direction: 'made' },
    SAS: { playerId: null, partnerId: null, direction: 'made' },
  });
  let exploring = $derived(teams.some(team => selections[team.id].playerId != null));
  let rowSlots = $derived(max(teams, team => data.teams[team.id].nodes.length));
  let barMax = $derived(max(teams.flatMap(team => {
    const selection = selections[team.id];
    const network = data.teams[team.id];
    return selection.playerId == null
      ? network.nodes.map(player => selection.direction === 'made' ? player.ast : player.ast_received)
      : playerSummary(network, selection.playerId, selection.direction).links.map(link => link.ast);
  })) || 1);
  let assistMax = $derived(max(teams.flatMap(team => data.teams[team.id].links), link => link.ast));
  let strokeWidth = $derived(scaleLinear().domain([0, assistMax]).range([0, 6]));
  let colors = $derived({
    NYK: scaleSequential(t => interpolateOranges(.35 + .6 * t)).domain([1, assistMax]).clamp(true),
    SAS: scaleSequential(t => interpolateGreys(.4 + .5 * t)).domain([1, assistMax]).clamp(true),
  });
  let beat = $derived(steps[scene]);
  const contributors = id => data.teams[id].nodes.filter(player => player.ast >= 5);
  function choose(index) {
    for (const team of teams) selections[team.id] = { playerId: null, partnerId: null, direction: 'made' };
    scene = index;
  }
  function selectPlayer(teamId, playerId) {
    selections[teamId] = { ...selections[teamId], playerId, partnerId: null };
  }
  function selectPartner(teamId, partnerId) {
    selections[teamId].partnerId = partnerId;
  }
  function changeDirection(teamId, direction) {
    selections[teamId] = { ...selections[teamId], direction, partnerId: null };
  }
  function metric(id) {
    const team = data.teams[id];
    return scene === 0 ? `${team.summary.assist_pairs} passer-to-scorer connections`
      : scene === 1 ? `Strongest connection: ${max(team.links, link => link.ast)} assists`
      : `Top five connections: ${Math.round(connectionShare(team)*100)}% of assists`;
  }
</script>

<div class="network-comparison">
  <div class="comparison-controls" role="group" aria-label="Playmaking comparison views">
    {#each scenes as label, i}
      <button class="comparison-view" aria-pressed={scene === i} aria-controls="passing-comparison" onclick={() => choose(i)}><span class="comparison-view-number">{i + 1}</span>{label}</button>
    {/each}
    <div class="comparison-navigation">
      <span class="comparison-progress" aria-live="polite">{scene + 1} of {scenes.length}</span>
      <button class="comparison-next" aria-controls="passing-comparison" onclick={() => choose((scene + 1) % scenes.length)}>{scene === scenes.length - 1 ? 'Restart' : 'Next view'}</button>
    </div>
  </div>
  <div class="comparison-beat" aria-live="polite">
    <h3>{exploring ? 'More Knicks shared the playmaking.' : beat.title}</h3>
    {#if exploring}<p>Compare the teammates each player assisted, or the passers who set up their baskets.</p>
    {:else}<p>{beat.text}{#if beat.emphasis}<strong>{beat.emphasis}</strong>{beat.tail ?? ''}{/if} Select a portrait or a player bar to explore.</p>{/if}
  </div>
  <div class="comparison-breadth" role="group" aria-label="Team involvement across all five Finals games">
    <div class="breadth-label"><strong>Players with 5+ assists</strong><span>Across all five games</span></div>
    {#each teams as team}
      <div class="breadth-team" class:knicks={team.id === 'NYK'}>
        <p><span>{team.name}</span><strong>{data.teams[team.id].summary.players_5plus_ast}</strong></p>
        <div class="breadth-people" aria-hidden="true">
          {#each contributors(team.id) as player (player.id)}<span class:is-selected={selections[team.id].playerId === player.id} title="{player.name}{selections[team.id].playerId === player.id ? ' (selected)' : ''}"></span>{/each}
        </div>
      </div>
    {/each}
  </div>
  <div id="passing-comparison" class="comparison-networks">
    {#each teams as team}
      <section class="comparison-team" aria-labelledby="comparison-{team.id}">
        <header><h3 id="comparison-{team.id}">{team.name}</h3><p>{metric(team.id)}</p>
          <div class="comparison-share" class:is-visible={scene === 2 && selections[team.id].playerId == null} aria-hidden="true"><span style:width="{connectionShare(data.teams[team.id])*100}%" style:background={team.color}></span></div>
        </header>
        <div class="comparison-team-body">
        <TeamNetwork {team} network={data.teams[team.id]} minimum={1} {strokeWidth} strokeColor={colors[team.id]} legendMax={assistMax} comparison {scene}
          pinnedId={selections[team.id].playerId} partnerId={selections[team.id].partnerId} direction={selections[team.id].direction}
          onselect={id => selectPlayer(team.id, id)} />
        <AssistPartners {team} network={data.teams[team.id]} playerId={selections[team.id].playerId}
          partnerId={selections[team.id].partnerId} direction={selections[team.id].direction} maxValue={barMax} {rowSlots}
          onplayerselect={id => selectPlayer(team.id, id)} onpartnerselect={id => selectPartner(team.id, id)}
          ondirectionchange={value => changeDirection(team.id, value)} />
        </div>
      </section>
    {/each}
  </div>
  <details class="comparison-method"><summary>How connections are counted</summary>
    <p>Finals Games 1–5 · Tracked assists: Knicks {data.teams.NYK.summary.total_ast}, Spurs {data.teams.SAS.summary.total_ast}. All connections remain in view; faded lines provide context.</p>
    <p>A connection is one passer-to-scorer pair with at least one tracked assist. In Assist concentration, the bars show each team’s five highest-assist connections as a share of all its tracked assists, on a 0–100% scale. With no player selected in that view, exactly five connections are highlighted per team; ties are ordered alphabetically by passer, then scorer. Selecting a different tied connection would not change the percentage. Selecting a player highlights their connections; the percentages and team totals stay fixed.</p>
    <p>Each team keeps its own player selection. Partner bars show tracked assists made to, or received from, teammates. Select a bar to isolate that directed connection. The bar charts share a zero-based scale; their common maximum updates for the two views currently shown. The involvement strip always covers all five games: one person mark per player with at least five assists, with a blue outline on the current selection. This team-wide comparison stays fixed while player summaries change. Portrait positions are a layout, not actual locations on the court.</p>
  </details>
</div>
