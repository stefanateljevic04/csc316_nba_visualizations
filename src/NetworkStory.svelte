<script>
  import { onMount, tick } from 'svelte';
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
  const scenes = ['More contributors', 'Repeated partnerships', 'Assist concentration'];
  const EXPLORE = 3;
  const empty = { teamId: null, playerId: null, partnerId: null, direction: 'made' };
  // One player at a time across both maps, so a single detail panel can explain them.
  let selection = $state({ ...empty });
  let playerDetails = $state(null);
  let sectionRoot = $state(null);
  let modeBar = $state(null);
  let headerOffset = $state(0);
  let lastStoryScene = $state(scene < EXPLORE ? scene : 0);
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
  const surname = player => player.name.split(' ').at(-1);
  onMount(() => {
    const header = document.querySelector('.site-header');
    const update = () => { headerOffset = Math.ceil(header?.getBoundingClientRect().height ?? 0) + 6; };
    update();
    const observer = new ResizeObserver(update);
    if (header) observer.observe(header);
    return () => observer.disconnect();
  });
  function choose(index) {
    selection = { ...empty };
    showAll = false;
    scene = index;
    lastStoryScene = index;
  }
  function enterExplore() {
    if (!exploring) {
      lastStoryScene = scene;
      showAll = false;
    }
    scene = EXPLORE;
  }
  async function openExplorer() {
    enterExplore();
    await tick();
    modeBar?.querySelector('.comparison-return')?.focus({ preventScroll: true });
  }
  async function returnToStory() {
    choose(lastStoryScene);
    await tick();
    const controls = sectionRoot?.querySelector('.comparison-controls');
    if (!controls) return;
    const top = (modeBar?.getBoundingClientRect().bottom ?? headerOffset) + 12;
    const bounds = controls.getBoundingClientRect();
    if (bounds.top < top || bounds.bottom > window.innerHeight - 16) {
      window.scrollBy({ top: bounds.top - top, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    }
    controls.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
  }
  async function selectPlayer(teamId, playerId, { keyboard = false } = {}) {
    if (playerId != null) enterExplore();
    const direction = selection.direction;
    selection = playerId == null ? { ...empty, direction } : { ...empty, direction, teamId, playerId };
    await tick();
    if (playerId != null && selection.teamId === teamId && selection.playerId === playerId) {
      if (keyboard) playerDetails?.focusTitle();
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
    selection = { ...empty, direction: selection.direction };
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

<div class="network-comparison" bind:this={sectionRoot} style:--assist-header-offset="{headerOffset}px">
  <div class="comparison-modebar" class:is-exploring={exploring} bind:this={modeBar} role="group" aria-label="Playmaking mode">
    <div class="comparison-mode-title" aria-live="polite" aria-atomic="true">
      <strong>{exploring ? 'Explore players' : 'The story'}</strong>
      {#if !exploring || selectedPlayer}
        <span>{exploring ? `Exploring: ${selectedPlayer.name}` : `Finding ${scene + 1} of ${scenes.length}`}</span>
      {/if}
    </div>
    <h3 class="comparison-chart-title">Assists in the Finals</h3>
    {#if exploring}
      <button class="comparison-return" onclick={returnToStory}>Back to the story</button>
    {:else}
      <button class="comparison-explore" onclick={openExplorer}>Explore players</button>
    {/if}
  </div>
  {#if !exploring}
    <div class="comparison-controls" role="group" aria-label="Story findings">
      {#each scenes as label, i}
        <button class="comparison-view" aria-pressed={scene === i} aria-controls="passing-comparison" onclick={() => choose(i)}><span class="comparison-view-number">{i + 1}</span>{label}</button>
      {/each}
    </div>
  {/if}
  <div class="comparison-beat" aria-live="polite">
    {#if exploring}
      <h3>{selectedPlayer ? selection.direction === 'made' ? `Who did ${surname(selectedPlayer)} set up?` : `Who set up ${surname(selectedPlayer)}’s baskets?` : 'Follow a player’s connections.'}</h3>
      <p>{selectedPlayer ? 'Switch between assists made and received below. Select a group of basketballs to trace that connection on the map.' : "Select a portrait to explore that player's assists"}</p>
    {:else}
      <div class="comparison-story-copy">
        {#each steps.slice(0, scenes.length) as finding, i}
          <h3 class:is-active={scene === i}>{finding.title}</h3>
          <p class:is-active={scene === i}>{finding.text}{#if finding.emphasis}<strong>{finding.emphasis}</strong>{finding.tail ?? ''}{/if}{#if finding.takeaway}<span class="comparison-takeaway">{finding.takeaway}</span>{/if}</p>
        {/each}
      </div>
      <div class="comparison-story-actions" role="group" aria-label="Finding navigation">
        <button class="comparison-back" disabled={scene === 0} onclick={() => choose(scene - 1)}>Back</button>
        <button class="comparison-next" onclick={() => scene === scenes.length - 1 ? openExplorer() : choose(scene + 1)}>{scene === scenes.length - 1 ? 'Explore the players' : 'Next finding'}</button>
      </div>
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
          onselect={(id, interaction) => selectPlayer(team.id, id, interaction)} />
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
    {#if exploring && selectedPlayer}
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
    <p>The first finding shows every connection as a faint web and outlines the players with at least five assists. Repeated partnerships and Assist concentration draw only the connections they describe. In Explore players, “Show all connections” adds the rest as faded context around the selected player. In Assist concentration, the bars show each team’s five highest-assist connections as a share of all its tracked assists, on a 0–100% scale. Ties are ordered alphabetically by passer, then scorer; selecting a different tied connection would not change the percentage.</p>
    <p>Selecting a portrait from any story view switches to Explore players and opens the player’s assist details. Hovering in a story view preserves its highlighted connections. The map draws one direction at a time; select a teammate’s group of basketballs to isolate that directed connection. Each basketball represents one assist; basketballs are grouped by teammate. Switch between assists made and received, then select a group to isolate that connection. Team totals and percentages stay fixed while a player is selected. Portrait positions are a layout, not actual locations on the court.</p>
  </details>
</div>
