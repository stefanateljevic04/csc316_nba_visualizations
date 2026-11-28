<script>
  import { scaleLinear, scalePoint, line, format, group, min, max } from 'd3';
  let { data, scene } = $props();
  const pct = format('.1%');
  let selected = $state('team');
  let previousScene = $state(-1);
  $effect(() => {
    if (scene !== previousScene) { selected = scene === 2 ? 'stars' : 'team'; previousScene = scene; }
  });
  let x = $derived(scalePoint().domain(data.stages).range([84, 516]));
  let playerGroups = $derived([...group(data.players, d => d.player_id)].map(([id, rows]) => ({ id, name: rows[0].player_name, rows: data.stages.map(stage => rows.find(r => r.stage === stage) ?? {stage, pct2: null, fga2: 0}) })));
  let series = $derived([
    { name: 'Spurs team', color: 'var(--sas-line)', rows: data.team },
    ...playerGroups.filter(p => selected === 'stars' ? ["De'Aaron Fox", 'Victor Wembanyama'].includes(p.name) : String(p.id) === selected)
      .map((p, i) => ({ ...p, color: i === 0 ? 'var(--sas-player-1)' : 'var(--sas-player-2)' })),
  ]);
  let values = $derived(series.flatMap(s => s.rows).filter(d => d.pct2 != null).map(d => d.pct2));
  let y = $derived(scaleLinear().domain([Math.min(.2, min(values)), Math.max(.8, max(values))]).nice().range([310, 40]));
  let path = $derived(line().defined(d => d.pct2 != null).x(d => x(d.stage)).y(d => y(d.pct2)));
  // Direct labels at each line's last point, nudged apart so they never overlap.
  let endLabels = $derived.by(() => {
    const labels = series.map(s => {
      const last = s.rows.findLast(d => d.pct2 != null);
      return last && { name: s.name === 'Spurs team' ? 'Spurs' : s.name.split(' ').at(-1), color: s.color, x: x(last.stage), y: y(last.pct2) };
    }).filter(Boolean).sort((a, b) => a.y - b.y);
    for (let i = 1; i < labels.length; i++) labels[i].y = Math.max(labels[i].y, labels[i - 1].y + 15);
    return labels;
  });
  let decline = $derived((data.team[0].pct2 - data.team[2].pct2) * 100);
</script>
<div class="chart-panel shooting-story">
  <div class="panel-heading"><div><p class="chart-kicker">San Antonio · 2025–26</p><h3>Less efficient inside the arc</h3></div><span class="chart-index">FIG. 03</span></div>
  <div class="chart-tools"><div class="legend">{#each series as s}<span><i style:background={s.color}></i>{s.name === 'Spurs team' ? 'Spurs' : s.name.split(' ').at(-1)}</span>{/each}</div><label class="sr-only" for="shooting-player">Compare Spurs player</label><select id="shooting-player" bind:value={selected}><option value="team">Whole team</option><option value="stars">Fox + Wembanyama</option>{#each playerGroups as player}<option value={String(player.id)}>{player.name}</option>{/each}</select></div>
  <svg class="story-svg" viewBox="0 0 610 370" role="img" aria-label="San Antonio two-point shooting: {data.team.map(d => `${d.stage} ${pct(d.pct2)}`).join(', ')}">
    <rect class="q4-band" class:emphasized={scene > 0} x="470" y="28" width="92" height="292" rx="3" />
    <text class="axis-title" x="60" y="18">TWO-POINT FIELD GOAL %</text>
    {#each y.ticks(6) as tick}<line class="grid-line" x1="60" x2="562" y1={y(tick)} y2={y(tick)} /><text class="axis-label" x="46" y={y(tick) + 4} text-anchor="end">{format('.0%')(tick)}</text>{/each}
    {#each data.stages as stage}<text class="axis-label" x={x(stage)} y="344" text-anchor="middle">{stage === 'Playoffs' ? 'All playoffs*' : stage}</text>{/each}
    {#each series as s}
      <path class="data-line" d={path(s.rows)} style:stroke={s.color} stroke-dasharray={s.name === 'Spurs team' && selected !== 'team' ? '6 5' : undefined} />
      {#each s.rows.filter(d => d.pct2 != null) as d}
        <circle class="chart-dot" class:hollow={d.fga2 < 25} cx={x(d.stage)} cy={y(d.pct2)} r="6" style:--dot={s.color} style:fill={d.fga2 < 25 ? 'var(--dot-hollow)' : s.color} stroke={s.color} stroke-width="2"><title>{s.name}, {d.stage}: {pct(d.pct2)}, {d.fgm2} / {d.fga2} two-point attempts{d.fga2 < 25 ? ' (small sample)' : ''}</title></circle>
        {#if selected === 'team'}<text class="shooting-value" x={x(d.stage)} y={y(d.pct2) - 20} text-anchor="middle">{pct(d.pct2)}</text>{/if}
      {/each}
    {/each}
    {#each endLabels as label}<text class="end-label" x={label.x + 13} y={label.y + 4} style:fill={label.color}>{label.name}</text>{/each}
  </svg>
  <div class="chart-summary"><strong>−{decline.toFixed(1)}<small> percentage points</small></strong><span>Regular season → Finals · whole-team 2P%</span></div>
  <p class="chart-note">*All playoffs includes the Finals. Percentages use total makes ÷ attempts. Hollow dots: fewer than 25 attempts. The y-axis spans {format('.0%')(y.domain()[0])}–{format('.0%')(y.domain()[1])}; it expands for players outside the team’s range.</p>
  <details class="data-details"><summary>View shooting percentages & sample sizes</summary><div class="table-scroll"><table><caption>Two-point makes / attempts (percentage)</caption><thead><tr><th>Series</th>{#each data.stages as stage}<th>{stage}</th>{/each}</tr></thead><tbody>{#each series as s}<tr><th>{s.name}</th>{#each s.rows as d}<td>{d.pct2 == null ? 'No attempts' : `${d.fgm2}/${d.fga2} (${pct(d.pct2)})`}</td>{/each}</tr>{/each}</tbody></table></div></details>
</div>
