<script>
  import { scaleLinear, scalePoint, line, format, group, min, max } from 'd3';
  let { data, scene } = $props();
  const pct = format('.1%');
  let selected = $state('team');
  let previousScene = $state(-1);
  $effect(() => {
    if (scene !== previousScene) { selected = scene === 2 ? 'stars' : 'team'; previousScene = scene; }
  });
  let x = $derived(scalePoint().domain(data.stages).range([100, 510]));
  let playerGroups = $derived([...group(data.players, d => d.player_id)].map(([id, rows]) => ({ id, name: rows[0].player_name, rows: data.stages.map(stage => rows.find(r => r.stage === stage) ?? {stage, pct2: null, fga2: 0}) })));
  let series = $derived([
    { name: 'Spurs team', color: '#737d87', rows: data.team },
    ...playerGroups.filter(p => selected === 'stars' ? ["De'Aaron Fox", 'Victor Wembanyama'].includes(p.name) : String(p.id) === selected)
      .map((p, i) => ({ ...p, color: i === 0 ? '#175bb5' : '#b45324' })),
  ]);
  let values = $derived(series.flatMap(s => s.rows).filter(d => d.pct2 != null).map(d => d.pct2));
  let y = $derived(scaleLinear().domain([Math.min(.2, min(values)), Math.max(.8, max(values))]).nice().range([310, 40]));
  let path = $derived(line().defined(d => d.pct2 != null).x(d => x(d.stage)).y(d => y(d.pct2)));
  let decline = $derived((data.team[0].pct2 - data.team[2].pct2) * 100);
</script>
<div class="chart-panel shooting-story">
  <div class="panel-heading"><div><p class="chart-kicker">San Antonio · 2025–26</p><h3>Spurs two-point shooting</h3></div><span class="chart-index">FIG. 03</span></div>
  <div class="chart-tools"><div class="legend">{#each series as s}<span><i style:background={s.color}></i>{s.name === 'Spurs team' ? 'Spurs' : s.name.split(' ').at(-1)}</span>{/each}</div><label class="sr-only" for="shooting-player">Compare Spurs player</label><select id="shooting-player" bind:value={selected}><option value="team">Whole team</option><option value="stars">Fox + Wembanyama</option>{#each playerGroups as player}<option value={String(player.id)}>{player.name}</option>{/each}</select></div>
  <svg class="story-svg" viewBox="0 0 610 405" role="img" aria-label="Season stage on the horizontal axis; two-point shooting percentage on the vertical axis. San Antonio two-point shooting: {data.team.map(d => `${d.stage} ${pct(d.pct2)}`).join(', ')}">
    <rect class="shooting-band" class:emphasized={scene > 0} x="464" y="28" width="92" height="292" rx="3" />
    {#each y.ticks(6) as tick}<line class="shooting-axis-line" x1="65" x2="70" y1={y(tick)} y2={y(tick)} /><text class="axis-label" x="58" y={y(tick) + 4} text-anchor="end">{format('.0%')(tick)}</text>{/each}
    <line class="shooting-axis-line" x1="70" x2="70" y1="40" y2="310" />
    <line class="shooting-axis-line" x1="70" x2="562" y1="310" y2="310" />
    <text class="shooting-axis-title" transform="translate(22 175) rotate(-90)" text-anchor="middle">Two-point shooting (%)</text>
    <text class="shooting-axis-title" x="316" y="385" text-anchor="middle">Season stage</text>
    {#each data.stages as stage}<line class="shooting-axis-line" x1={x(stage)} x2={x(stage)} y1="310" y2="316" />{/each}
    {#each data.stages as stage}<text class="axis-label" x={x(stage)} y="344" text-anchor="middle">{stage === 'Playoffs' ? 'All playoffs*' : stage}</text>{/each}
    {#each series as s}
      <path class="data-line" d={path(s.rows)} stroke={s.color} stroke-dasharray={s.name === 'Spurs team' && selected !== 'team' ? '6 5' : undefined} />
      {#each s.rows.filter(d => d.pct2 != null) as d}
        <circle class="chart-dot" cx={x(d.stage)} cy={y(d.pct2)} r="6" fill={d.fga2 < 25 ? '#fff' : s.color} style:stroke={s.color} stroke-width="2"><title>{s.name}, {d.stage}: {pct(d.pct2)}, {d.fgm2} / {d.fga2} two-point attempts{d.fga2 < 25 ? ' (small sample)' : ''}</title></circle>
        {#if selected === 'team'}<text class="shooting-value" x={x(d.stage)} y={y(d.pct2) - 20} text-anchor="middle">{pct(d.pct2)}</text>{/if}
      {/each}
    {/each}
  </svg>
  <div class="shooting-performance" aria-live="polite">
    <h3 class="shooting-summary-heading">Spurs team: <span class="shooting-comparison-value"><span class="shooting-period">Regular season</span> {pct(data.team[0].pct2)}</span> · <span class="shooting-comparison-value"><span class="shooting-period">Finals</span> {pct(data.team[2].pct2)}</span></h3>
    <p>Down {decline.toFixed(1)} percentage points.</p>
  </div>
  <p class="chart-note">*All playoffs includes the Finals. Hollow dots mean fewer than 25 attempts. Percentages use total makes ÷ attempts.</p>
  <details class="data-details"><summary>View shooting percentages & sample sizes</summary><div class="table-scroll"><table><caption>Two-point makes / attempts (percentage)</caption><thead><tr><th>Series</th>{#each data.stages as stage}<th>{stage}</th>{/each}</tr></thead><tbody>{#each series as s}<tr><th>{s.name}</th>{#each s.rows as d}<td>{d.pct2 == null ? 'No attempts' : `${d.fgm2}/${d.fga2} (${pct(d.pct2)})`}</td>{/each}</tr>{/each}</tbody></table></div></details>
</div>
