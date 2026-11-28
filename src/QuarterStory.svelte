<script>
  import { scaleLinear, scalePoint, line, sum, max } from 'd3';
  let { data, finals, scene } = $props();
  let game = $state('all');
  let previousScene = $state(-1);
  $effect(() => {
    if (scene !== previousScene) { game = scene < 2 ? 'all' : '4'; previousScene = scene; }
  });
  const teams = [{ id: 'NYK', name: 'Knicks', color: 'var(--nyk)' }, { id: 'SAS', name: 'Spurs', color: 'var(--sas-line)' }];
  const x = scalePoint().domain([1, 2, 3, 4]).range([66, 528]);
  let series = $derived(teams.map(team => ({ ...team, values: [1, 2, 3, 4].map(quarter => ({
    quarter, pts: sum(data.rows.filter(row => row.team === team.id && row.quarter === quarter && (game === 'all' || row.game === +game)), row => row.pts),
  })) })));
  let y = $derived(scaleLinear().domain([0, max(series.flatMap(team => team.values), d => d.pts) * 1.25]).nice().range([310, 45]));
  let path = $derived(line().x(d => x(d.quarter)).y(d => y(d.pts)));
  let nyk = $derived(series[0].values[3].pts);
  let sas = $derived(series[1].values[3].pts);
  let final = $derived(finals.games.find(d => d.game === +game));
  let hover = $state(null);

  function labelY(team, point) {
    const opponent = series.find(other => other.id !== team.id).values[point.quarter - 1];
    // Put labels outside the pair of points, including a consistent split for ties.
    const above = point.pts > opponent.pts || (point.pts === opponent.pts && team.id === 'NYK');
    return y(point.pts) + (above ? -15 : 25);
  }
</script>
<div class="chart-panel quarter-story">
  <div class="panel-heading"><div><p class="chart-kicker">{game === 'all' ? 'Finals · Series totals' : `Finals · Game ${game}`}</p><h3>The last twelve minutes</h3></div><span class="chart-index">FIG. 02</span></div>
  <div class="chart-tools"><div class="legend"><span><i class="nyk"></i>Knicks</span><span><i class="sas"></i>Spurs</span></div><label>Show <select aria-label="Quarter chart game" bind:value={game}><option value="all">All 5 games</option>{#each finals.games as g}<option value={String(g.game)}>Game {g.game}</option>{/each}</select></label></div>
  <svg class="story-svg" viewBox="0 0 610 370" role="img" aria-label="Points per quarter, {game === 'all' ? 'total across five Finals games' : `Game ${game}`} . Fourth quarter: Knicks {nyk}, Spurs {sas}.">
    <rect class="q4-band" class:emphasized={scene > 0 || game !== 'all'} x="482" y="28" width="92" height="292" rx="3" />
    {#each y.ticks(4) as tick}<line class="grid-line" x1="60" x2="574" y1={y(tick)} y2={y(tick)} /><text class="axis-label" x="46" y={y(tick) + 4} text-anchor="end">{tick}</text>{/each}
    <text class="axis-title" x="60" y="18">POINTS {game === 'all' ? '· SERIES TOTAL' : '· PER QUARTER'}</text>
    {#each [1, 2, 3, 4] as q}<text class="axis-label" class:q4-label={q === 4} x={x(q)} y="345" text-anchor="middle">Q{q}</text>{/each}
    {#each series as team}
      <path class="data-line" d={path(team.values)} style:stroke={team.color} stroke-dasharray={team.id === 'SAS' ? '6 5' : undefined} />
      {#each team.values as d}
        <circle class="chart-dot" cx={x(d.quarter)} cy={y(d.pts)} r={d.quarter === 4 && scene > 0 ? 7 : 5} style:fill={team.color} />
      {/each}
    {/each}
    <!-- Render labels above both lines, so crossing paths cannot cover the numbers. -->
    {#each series as team}
      {#each team.values as d}
        <text class="point-label" x={x(d.quarter)} y={labelY(team, d)} text-anchor="middle" style:fill={team.color}>{d.pts}</text>
      {/each}
    {/each}
    {#if scene > 0 || game !== 'all'}
      {@const top = y(Math.max(nyk, sas))}
      {@const bottom = y(Math.min(nyk, sas))}
      <g class="q4-gap" aria-hidden="true">
        <path d="M546 {top}h6V{bottom}h-6" />
        <text x="557" y={(top + bottom) / 2 + 4}>{nyk - sas > 0 ? '+' : ''}{nyk - sas}</text>
      </g>
    {/if}
    {#each [1, 2, 3, 4] as q}
      <rect x={x(q) - 32} y="28" width="64" height="292" fill="transparent" role="button" tabindex="0" aria-label="Q{q}: Knicks {series[0].values[q - 1].pts}, Spurs {series[1].values[q - 1].pts}" onmouseenter={() => hover = q} onmouseleave={() => hover = null} onfocus={() => hover = q} onblur={() => hover = null} onclick={() => hover = q} onkeydown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hover = q; } }} />
    {/each}
  </svg>
  <div class="chart-summary" aria-live="polite">
    {#if hover}<strong>Q{hover}: {series[0].values[hover - 1].pts}–{series[1].values[hover - 1].pts}</strong><span>Knicks – Spurs</span>
    {:else}<strong>{nyk - sas > 0 ? '+' : ''}{nyk - sas}<small> points in Q4</small></strong><span>{final ? `Final: Knicks ${final.nyk_pts} · Spurs ${final.sas_pts}` : `Knicks ${nyk} · Spurs ${sas} across five fourth quarters`}</span>{/if}
  </div>
  <p class="chart-note">Each point is a quarter’s scoring, not a cumulative score. Use the game selector to revisit every Finals game. Source: NBA team box scores.</p>
  <details class="data-details"><summary>Read the chart as a table</summary><table><caption>{game === 'all' ? 'Series totals' : `Game ${game}`} · points by quarter</caption><thead><tr><th>Team</th>{#each [1,2,3,4] as q}<th>Q{q}</th>{/each}</tr></thead><tbody>{#each series as team}<tr><th>{team.name}</th>{#each team.values as d}<td>{d.pts}</td>{/each}</tr>{/each}</tbody></table></details>
</div>
