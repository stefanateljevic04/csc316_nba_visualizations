<script>
  import { scaleLinear, scalePoint, line, format } from 'd3';
  let { data } = $props();
  const pct = format('.1%');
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
  ].map(panel => ({ ...panel, decline: (panel.rows[0].pct2 - panel.rows.at(-1).pct2) * 100 })));
</script>

<div class="shooting-comparison">
  <p class="shooting-reading-key">Same scale in every chart. Small numbers show makes / attempts.</p>
  <div class="shooting-panels">
    {#each panels as panel}
      <figure class="shooting-card" aria-labelledby="shooting-{panel.id}-title">
        <h3 id="shooting-{panel.id}-title">{panel.title}</h3>
        <svg class="shooting-small-chart" viewBox="0 0 400 355" role="img" aria-label="{panel.name}: {panel.rows.map(d => `${stageLabel(d.stage)}, ${pct(d.pct2)}, ${d.fgm2} made out of ${d.fga2} attempts`).join('; ')}. Down {panel.decline.toFixed(1)} percentage points from regular season to Finals.">
          <rect class="shooting-finals-band" x="305" y="39" width="88" height="235" rx="4" />
          <text class="shooting-small-axis-title" transform="translate(19 162.5) rotate(-90)" text-anchor="middle">Two-point shooting (%)</text>
          <line class="shooting-axis-line" x1="76" x2="76" y1="60" y2="265" />
          <line class="shooting-axis-line" x1="76" x2="393" y1="265" y2="265" />
          {#each y.ticks(3) as tick}
            <line class="shooting-axis-line" x1="71" x2="76" y1={y(tick)} y2={y(tick)} />
            <text class="shooting-small-tick" x="64" y={y(tick) + 5} text-anchor="end">{format('.0%')(tick)}</text>
          {/each}
          <path class="shooting-small-line" d={path(panel.rows)} />
          {#each panel.rows as row}
            <circle class="shooting-small-dot" class:is-finals={row.stage === 'Finals'} cx={x(row.stage)} cy={y(row.pct2)} r="5.5" />
            <text class="shooting-small-value" class:is-finals={row.stage === 'Finals'} x={x(row.stage)} y={y(row.pct2) - 32} text-anchor="middle">{pct(row.pct2)}</text>
            <text class="shooting-small-attempts" x={x(row.stage)} y={y(row.pct2) - 12} text-anchor="middle">{row.fgm2} / {row.fga2}</text>
            <line class="shooting-axis-line" x1={x(row.stage)} x2={x(row.stage)} y1="265" y2="271" />
            <text class="shooting-small-stage" class:is-finals={row.stage === 'Finals'} x={x(row.stage)} y="294" text-anchor="middle">
              {#if row.stage === 'Regular Season'}<tspan x={x(row.stage)}>Regular</tspan><tspan x={x(row.stage)} dy="19">season</tspan>
              {:else if row.stage === 'Playoffs'}<tspan x={x(row.stage)}>All</tspan><tspan x={x(row.stage)} dy="19">playoffs</tspan>
              {:else}<tspan x={x(row.stage)}>Finals</tspan><tspan x={x(row.stage)} dy="19">only</tspan>{/if}
            </text>
          {/each}
          <text class="shooting-small-axis-title" x="234" y="345" text-anchor="middle">Season stage</text>
        </svg>
        <figcaption class="shooting-card-summary"><strong>−{panel.decline.toFixed(1)} <span>percentage points</span></strong><span>Regular season to Finals</span></figcaption>
      </figure>
    {/each}
  </div>
  <div class="shooting-overview-notes">
    <p>Finals figures cover five games. Percentages use total makes ÷ attempts.</p>
    <p>Source — <a href="https://www.nba.com/stats/team/1610612759/traditional" target="_blank" rel="noreferrer">NBA.com Stats</a></p>
  </div>
  <details class="data-details shooting-data-table">
    <summary>View shooting percentages & sample sizes</summary>
    <div class="table-scroll"><table><caption>Two-point makes / attempts (percentage)</caption><thead><tr><th scope="col">Team / player</th>{#each data.stages as stage}<th scope="col">{stageLabel(stage)}</th>{/each}</tr></thead><tbody>{#each panels as panel}<tr><th scope="row">{panel.name}</th>{#each panel.rows as row}<td>{row.fgm2} / {row.fga2} ({pct(row.pct2)})</td>{/each}</tr>{/each}</tbody></table></div>
  </details>
</div>
