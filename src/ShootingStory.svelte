<script>
  import { scaleLinear, scalePoint, line, format } from 'd3';
  let { data } = $props();
  const pct = format('.1%');
  let viewportWidth = $state(0);
  let stacked = $derived(viewportWidth <= 1050);
  const stageLabel = stage => stage === 'Playoffs' ? 'All playoffs' : stage === 'Finals' ? 'Finals only' : stage;
  // Shared scales keep identical percentages at identical heights in every panel.
  const y = scaleLinear().domain([.2, .8]).range([265, 60]);
  let x = $derived(scalePoint().domain(data.stages).range([126, 350]));
  let path = $derived(line().defined(d => d.pct2 != null).x(d => x(d.stage)).y(d => y(d.pct2)));
  let panels = $derived([
    { id: 'team', name: 'Spurs overall', title: 'Spurs overall shooting decline', rows: data.team },
    ...["De'Aaron Fox", 'Victor Wembanyama'].map(name => ({
      id: name.includes('Fox') ? 'fox' : 'wembanyama', name, title: `${name}’s shooting decline`,
      rows: data.stages.map(stage => data.players.find(d => d.player_name === name && d.stage === stage)),
    })),
  ]);
</script>

<svelte:window bind:innerWidth={viewportWidth} />

<div class="shooting-comparison">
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
      <figure class="shooting-card" style:--panel-column={index + 3} aria-labelledby="shooting-{panel.id}-title">
        <h3 id="shooting-{panel.id}-title">{panel.title}</h3>
        <svg class="shooting-small-chart" viewBox={stacked ? '0 0 400 325' : '76 0 324 325'} role="img" aria-label="{panel.name}: {panel.rows.map(d => `${stageLabel(d.stage)}, ${pct(d.pct2)}, ${d.fgm2} made out of ${d.fga2} attempts`).join('; ')}.">
          <rect class="shooting-finals-band" x="305" y="39" width="88" height="235" rx="4" />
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
            <circle class="shooting-small-dot" class:is-finals={row.stage === 'Finals'} cx={x(row.stage)} cy={y(row.pct2)} r={row.stage === 'Finals' ? 7.5 : 5.5} />
            {#if row.stage === 'Finals'}
              <rect class="shooting-finals-value-background" x={x(row.stage) - 42} y={y(row.pct2) - 52} width="84" height="42" rx="5" />
            {/if}
            <text class="shooting-small-value" class:is-finals={row.stage === 'Finals'} x={x(row.stage)} y={y(row.pct2) - (row.stage === 'Finals' ? 20 : 16)} text-anchor="middle">{pct(row.pct2)}</text>
            <line class="shooting-axis-line" x1={x(row.stage)} x2={x(row.stage)} y1="265" y2="271" />
            <text class="shooting-small-stage" class:is-finals={row.stage === 'Finals'} x={x(row.stage)} y="294" text-anchor="middle">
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
  <details class="data-details shooting-data-table">
    <summary>View shooting percentages & sample sizes</summary>
    <p class="shooting-sample-note">Finals figures cover five games.</p>
    <div class="table-scroll"><table><caption>Two-point makes / attempts (percentage)</caption><thead><tr><th scope="col">Team / player</th>{#each data.stages as stage}<th scope="col">{stageLabel(stage)}</th>{/each}</tr></thead><tbody>{#each panels as panel}<tr><th scope="row">{panel.name}</th>{#each panel.rows as row}<td>{row.fgm2} / {row.fga2} ({pct(row.pct2)})</td>{/each}</tr>{/each}</tbody></table></div>
  </details>
</div>
