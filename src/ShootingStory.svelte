<script>
  import { scaleLinear, scalePoint, line, format } from 'd3';
  import ShotChart from './ShotChart.svelte';
  import { shotsFor } from './shot-chart-data.js';
  let { data, shots = null, shotDetails = null } = $props();
  const pct = format('.1%');
  const stageLabel = stage => stage === 'Playoffs' ? 'All playoffs' : stage === 'Finals' ? 'Finals only' : stage;
  // Sentence-case version for the stage buttons and the shot chart, matching the chart's stage ticks.
  const filterLabel = stage => stage === 'Regular Season' ? 'Regular season' : stageLabel(stage);
  const courtSubtitles = {
    'Regular Season': 'Shots against the Knicks highlighted · other opponents shown in gray.',
    Playoffs: 'All playoff opponents · includes the Finals.',
    Finals: 'Finals vs. the Knicks.',
  };
  // Shared scales keep identical percentages at identical heights in every panel.
  const y = scaleLinear().domain([.2, .8]).range([265, 60]);
  let x = $derived(scalePoint().domain(data.stages).range([126, 350]));
  let path = $derived(line().defined(d => d.pct2 != null).x(d => x(d.stage)).y(d => y(d.pct2)));
  let panels = $derived([
    { id: 'team', name: 'Spurs overall', rows: data.team },
    ...["De'Aaron Fox", 'Victor Wembanyama'].map(name => ({
      id: name.includes('Fox') ? 'fox' : 'wembanyama', name,
      rows: data.stages.map(stage => data.players.find(d => d.player_name === name && d.stage === stage)),
    })),
  ].map(panel => ({ ...panel, playerId: panel.id === 'team' ? null : panel.rows[0].player_id })));

  // Shared filter state for the linked shot chart. Owners: the stage filter bar (selectedStage) and a
  // click on a panel (selectedPanel). The slope chart never filters itself: every stage stays visible
  // and the selected stage is highlighted. The shot chart is filtered.
  let selectedStage = $state('Finals');
  let selectedPanel = $state('team');
  let activePanel = $derived(panels.find(d => d.id === selectedPanel));
  let filteredShots = $derived(shotsFor(shots, selectedStage, activePanel.playerId));

  function choosePanel(id) {
    selectedPanel = id;
  }
</script>

<div class="shooting-comparison">
  <div class="shooting-dashboard">
  <div class="shooting-sidebar">
  <div class="shooting-stage-filter">
    <div class="segmented" role="group" aria-label="Season stage shown in the shot chart">
      {#each data.stages as stage}
        <button type="button" aria-pressed={selectedStage === stage} onclick={() => selectedStage = stage}>{filterLabel(stage)}</button>
      {/each}
    </div>
  </div>
  <div class="shooting-chart-heading">
    <p class="shooting-chart-scope">Two-point shooting percentage against all opponents.</p>
    <p class="shooting-chart-instruction">Select a team or player chart to filter the court.</p>
  </div>
  <div class="shooting-panels">
    <svg class="shooting-shared-y-axis" viewBox="0 0 76 325" aria-hidden="true">
      <text class="shooting-small-axis-title" transform="translate(19 162.5) rotate(-90)" text-anchor="middle">Two-point shooting (%)</text>
      <line class="shooting-axis-line" x1="76" x2="76" y1="60" y2="265" />
      {#each y.ticks(3) as tick}
        <line class="shooting-axis-line" x1="71" x2="76" y1={y(tick)} y2={y(tick)} />
        <text class="shooting-small-tick" x="64" y={y(tick) + 5} text-anchor="end">{format('.0%')(tick)}</text>
      {/each}
    </svg>
    <div class="shooting-axis-divider" aria-hidden="true"></div>
    <div class="shooting-shared-baseline" aria-hidden="true"></div>
    {#each panels as panel, index}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (Mouse shortcut; the title button is the keyboard control.) -->
      <figure class="shooting-card" class:is-selected={selectedPanel === panel.id} style:--panel-column={index + 3} aria-labelledby="shooting-{panel.id}-title" onclick={() => choosePanel(panel.id)}>
        <h3 id="shooting-{panel.id}-title"><button type="button" class="shooting-card-select" aria-pressed={selectedPanel === panel.id} onclick={event => { event.stopPropagation(); choosePanel(panel.id); }}>{panel.name}<span class="sr-only"> two-point shooting decline</span></button></h3>
        <svg class="shooting-small-chart" viewBox="0 30 400 295" role="img" aria-label="{panel.name}: {panel.rows.map(d => `${stageLabel(d.stage)}, ${pct(d.pct2)}, ${d.fgm2} made out of ${d.fga2} attempts`).join('; ')}.">
          <rect class="shooting-finals-band" x={x(selectedStage) - 45} y="39" width="88" height="235" rx="4" />
          <g class="shooting-y-axis">
            <text class="shooting-small-axis-title" transform="translate(19 162.5) rotate(-90)" text-anchor="middle">Two-point shooting (%)</text>
            <line class="shooting-axis-line" x1="76" x2="76" y1="60" y2="265" />
            {#each y.ticks(3) as tick}
              <line class="shooting-axis-line" x1="71" x2="76" y1={y(tick)} y2={y(tick)} />
              <text class="shooting-small-tick" x="64" y={y(tick) + 5} text-anchor="end">{format('.0%')(tick)}</text>
            {/each}
          </g>
          <line class="shooting-axis-line shooting-local-baseline" x1="76" x2="393" y1="265" y2="265" />
          <path class="shooting-small-line" d={path(panel.rows)} />
          <path class="shooting-finals-line" d={path(panel.rows.slice(1))} />
          {#each panel.rows as row}
            <circle class="shooting-small-dot" class:is-finals={row.stage === selectedStage} cx={x(row.stage)} cy={y(row.pct2)} r={row.stage === selectedStage ? 7.5 : 5.5} />
            {#if row.stage === selectedStage}
              <rect class="shooting-finals-value-background" x={x(row.stage) - 42} y={y(row.pct2) - 52} width="84" height="42" rx="5" />
            {/if}
            <text class="shooting-small-value" class:is-finals={row.stage === selectedStage} x={x(row.stage)} y={y(row.pct2) - (row.stage === selectedStage ? 20 : 16)} text-anchor="middle">{pct(row.pct2)}</text>
            <line class="shooting-axis-line" x1={x(row.stage)} x2={x(row.stage)} y1="265" y2="271" />
            <text class="shooting-small-stage" class:is-finals={row.stage === selectedStage} x={x(row.stage)} y="294" text-anchor="middle">
              {#if row.stage === 'Regular Season'}<tspan x={x(row.stage)}>Regular</tspan><tspan x={x(row.stage)} dy="19">season</tspan>
              {:else if row.stage === 'Playoffs'}<tspan x={x(row.stage)}>All</tspan><tspan x={x(row.stage)} dy="19">playoffs</tspan>
              {:else}<tspan x={x(row.stage)}>Finals</tspan><tspan x={x(row.stage)} dy="19">only</tspan>{/if}
            </text>
          {/each}
        </svg>
        <p class="shooting-local-stage-label">Season stage</p>
      </figure>
    {/each}
    <p class="shooting-shared-stage-label">Season stage</p>
  </div>
  </div>
  <ShotChart shots={filteredShots} shotData={shots} details={shotDetails} available={shots != null} stageLabel={filterLabel(selectedStage)} focusOpponent={selectedStage === 'Regular Season' ? 'NYK' : null}
    subtitle={courtSubtitles[selectedStage]}
    title={activePanel.id === 'team' ? 'Where the Spurs took their two-point shots' : `Where ${activePanel.name} took his two-point shots`} />
  </div>
  <p class="chart-note"><a class="chart-note-link" href="#appendix-shooting">How the shooting charts and shot map work ↓</a></p>
</div>
