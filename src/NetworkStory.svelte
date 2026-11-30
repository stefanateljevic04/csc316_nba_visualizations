<script>
  import { tick } from 'svelte';
  import { max, scaleLinear, scaleSequential, interpolateOranges, interpolateGreys } from 'd3';
  import TeamNetwork from './TeamNetwork.svelte';
  import AssistPartners from './AssistPartners.svelte';
  import { connectionShare } from './network-metrics.js';
  let { data, steps, scene = $bindable(0) } = $props();
  const teams = [
    { id: 'NYK', city: 'New York', name: 'Knicks', color: 'var(--nyk)', light: 'var(--nyk-light)' },
    { id: 'SAS', city: 'San Antonio', name: 'Spurs', color: 'var(--sas)', light: 'var(--sas-light)' },
  ];
  // The first three views narrate; the last one hands the maps to the reader.
  const scenes = ['Shared creation', 'Repeated connections', 'Assist concentration'];
  const EXPLORE = 3;
  const empty = { teamId: null, playerId: null, partnerId: null, direction: 'made' };
  // One player at a time across both maps, so a single detail panel can explain them.
  let selection = $state({ ...empty });
  let playerDetails = $state(null);
  let showAll = $state(false);
  let selectedTeam = $derived(teams.find(team => team.id === selection.teamId));
  let selectedPlayer = $derived(selectedTeam ? data.teams[selectedTeam.id].nodes.find(player => player.id === selection.playerId) : null);
  let totalConnections = $derived(teams.reduce((sum, team) => sum + data.teams[team.id].links.length, 0));
  let assistMax = $derived(max(teams.flatMap(team => data.teams[team.id].links), link => link.ast));
  let strokeWidth = $derived(scaleLinear().domain([0, assistMax]).range([0, 6]));
  let colors = $derived({
    NYK: scaleSequential(t => interpolateOranges(.35 + .6 * t)).domain([1, assistMax]).clamp(true),
    SAS: scaleSequential(t => interpolateGreys(.4 + .5 * t)).domain([1, assistMax]).clamp(true),
  });
  let exploring = $derived(scene === EXPLORE);
  let beat = $derived(steps[scene]);
  const surname = player => player.name.split(' ').at(-1);
  function choose(index) {
    selection = { ...empty };
    scene = index;
  }
  async function selectPlayer(teamId, playerId) {
    if (playerId != null) scene = EXPLORE;
    selection = playerId == null ? { ...empty } : { ...empty, teamId, playerId };
    await tick();
    if (playerId != null && selection.teamId === teamId && selection.playerId === playerId) {
      playerDetails?.revealIfNeeded();
    }
  }
  // A row in the detail panel maps one direction; selecting it again shows all partners.
  function focusPair(direction, partnerId) {
    const same = selection.direction === direction && selection.partnerId === partnerId;
    selection = { ...selection, direction, partnerId: same ? null : partnerId };
  }
  function changeDirection(direction) {
    selection = { ...selection, direction, partnerId: null };
  }
  async function closeDetail() {
    const { teamId, playerId } = selection;
    selection = { ...empty };
    await tick();
    document.querySelector(`#comparison-section-${teamId} [data-player-id="${playerId}"]`)?.focus();
  }
  function metric(id) {
    const team = data.teams[id];
    return scene === EXPLORE ? `${team.summary.assist_pairs} connections · ${team.summary.total_ast} tracked assists`
      : scene === 0 ? `${team.summary.assist_pairs} connections · ${team.summary.players_5plus_ast} players with 5+ assists`
      : scene === 1 ? `Strongest connection: ${max(team.links, link => link.ast)} assists`
      : `Top five connections: ${Math.round(connectionShare(team)*100)}% of assists`;
  }
</script>

<div class="network-comparison">
  <div class="comparison-controls" role="group" aria-label="Playmaking comparison views">
    {#each scenes as label, i}
      <button class="comparison-view" aria-pressed={scene === i} aria-controls="passing-comparison" onclick={() => choose(i)}><span class="comparison-view-number">{i + 1}</span>{label}</button>
    {/each}
    <button class="comparison-view comparison-explore" aria-pressed={exploring} aria-controls="passing-comparison" onclick={() => choose(EXPLORE)}>Explore players</button>
  </div>
  <div class="comparison-beat" aria-live="polite">
    {#if selectedPlayer}
      <h3>Exploring {selectedPlayer.name}</h3>
      <p>The {selectedTeam.name} map now shows only {surname(selectedPlayer)}’s connections. The {teams.find(team => team !== selectedTeam).name} map remains available for comparison.</p>
    {:else if exploring}
      <h3>See the chemistry player by player.</h3>
      <p>Select any player to see how many teammates they set up and who set up their baskets. <strong>Hover a portrait for a quick look.</strong></p>
    {:else}
      <h3>{beat.title}</h3>
      <p>{beat.text}{#if beat.emphasis}<strong>{beat.emphasis}</strong>{beat.tail ?? ''}{/if}</p>
    {/if}
  </div>
  <div id="passing-comparison" class="comparison-networks">
    {#each teams as team}
      <section id="comparison-section-{team.id}" class="comparison-team" aria-labelledby="comparison-{team.id}">
        <header><h3 id="comparison-{team.id}">{team.name}</h3><p>{selection.teamId === team.id ? `${surname(selectedPlayer)}’s ${selection.direction === 'made' ? 'assists made' : 'assists received'}` : metric(team.id)}</p>
          <div class="comparison-share" class:is-visible={scene === 2 && selection.teamId !== team.id} aria-hidden="true"><span style:width="{connectionShare(data.teams[team.id])*100}%" style:background={team.color}></span></div>
        </header>
        <TeamNetwork {team} network={data.teams[team.id]} minimum={1} {strokeWidth} strokeColor={colors[team.id]} comparison {scene} {showAll}
          pinnedId={selection.teamId === team.id ? selection.playerId : null} partnerId={selection.partnerId} direction={selection.direction}
          onselect={id => selectPlayer(team.id, id)} />
      </section>
    {/each}
  </div>
  <div class="comparison-footer">
    <div class="assist-arrow-legend" role="group" aria-label="Assist arrow legend">
      <div class="assist-arrow-direction"><span>Passer</span><svg viewBox="0 0 72 20" aria-hidden="true"><path d="M2 10H62" fill="none" stroke="currentColor" stroke-width="2" /><path d="M62 6L70 10L62 14Z" fill="currentColor" /></svg><span>Scorer</span><span class="assist-arrow-note">Thicker arrows = more assists</span></div>
      {#each teams as team}
        <div class="assist-arrow-scale">
          <strong>{team.name}</strong>
          {#each [1, 5, assistMax] as count}
            <div class="assist-arrow-sample">
              <svg viewBox="0 0 72 20" aria-hidden="true"><path d="M2 10H62" fill="none" stroke={colors[team.id](count)} stroke-width={strokeWidth(count)} /><path d="M62 6L70 10L62 14Z" fill={colors[team.id](count)} /></svg>
              <span>{count} {count === 1 ? 'assist' : 'assists'}</span>
            </div>
          {/each}
        </div>
      {/each}
      <p><strong>{exploring ? 'Select a player for details.' : 'Select any player to enter Explore players.'}</strong></p>
    </div>
    {#if scene === 1 || scene === 2 || selectedPlayer}
      <label class="comparison-show-all"><input type="checkbox" bind:checked={showAll} />Show all {totalConnections} connections</label>
    {/if}
  </div>
  {#if selectedPlayer}
    <AssistPartners bind:this={playerDetails} team={selectedTeam} network={data.teams[selectedTeam.id]} playerId={selection.playerId}
      partnerId={selection.partnerId} direction={selection.direction}
      onpairselect={focusPair} ondirectionchange={changeDirection} onclose={closeDetail} />
  {/if}
  <details class="comparison-method"><summary>How connections are counted</summary>
    <p>Finals Games 1–5 · Tracked assists: Knicks {data.teams.NYK.summary.total_ast}, Spurs {data.teams.SAS.summary.total_ast}. A connection is one passer-to-scorer pair with at least one tracked assist.</p>
    <p>Shared creation shows every connection as a faint web and outlines the players with at least five assists. Repeated connections and Assist concentration draw only the connections they describe; “Show all connections” adds the rest as faded context. In Assist concentration, the bars show each team’s five highest-assist connections as a share of all its tracked assists, on a 0–100% scale. Ties are ordered alphabetically by passer, then scorer; selecting a different tied connection would not change the percentage.</p>
    <p>Selecting a portrait from any story view switches to Explore players and opens the player’s assist details. Hovering in a story view preserves its highlighted connections. The map draws one direction at a time; select a teammate’s group of squares to isolate that directed connection. Each square represents one assist; squares are grouped by teammate. Switch between assists made and received, then select a group to isolate that connection. Team totals and percentages stay fixed while a player is selected. Portrait positions are a layout, not actual locations on the court.</p>
  </details>
</div>
