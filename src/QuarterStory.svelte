<script>
  import { onMount } from 'svelte';
  import { Tween } from 'svelte/motion';
  import { cubicInOut } from 'svelte/easing';
  import { scaleLinear, scalePoint, line, sum, max } from 'd3';
  let { data, finals, scene } = $props();
  let game = $state('all');
  let previousScene = $state(-1);
  $effect(() => {
    if (scene !== previousScene) { game = scene < 2 ? 'all' : scene === 2 ? '4' : '5'; previousScene = scene; }
  });
  const teams = [{ id: 'NYK', name: 'Knicks', color: 'var(--orange)' }, { id: 'SAS', name: 'Spurs', color: 'var(--sas-line)' }];
  const x = scalePoint().domain([1, 2, 3, 4]).range([90, 550]);
  let series = $derived(teams.map(team => ({ ...team, values: [1, 2, 3, 4].map(quarter => ({
    quarter, pts: sum(data.rows.filter(row => row.team === team.id && row.quarter === quarter && (game === 'all' || row.game === +game)), row => row.pts),
  })) })));
  // Use one scale for all individual games so Game 4 -> Game 5 is comparable.
  let y = $derived(scaleLinear().domain([0, (game === 'all'
    ? max(series.flatMap(team => team.values), d => d.pts)
    : max(data.rows, row => row.pts)) * 1.25]).nice().range([310, 45]));
  let reducedMotion = $state(true);
  onMount(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => { reducedMotion = preference.matches; };
    update(); preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  });
  const positions = Tween.of(() => series.map(team => team.values.map(point => y(point.pts))), {
    duration: () => reducedMotion ? 0 : 700, easing: cubicInOut,
  });
  let drawnSeries = $derived(series.map((team, ti) => ({...team,
    values: team.values.map((point, qi) => ({...point, plotY: positions.current[ti][qi]})),
  })));
  let path = $derived(line().x(d => x(d.quarter)).y(d => d.plotY));
  let highlightedQuarters = $derived(scene === 0 ? [1] : scene === 1 ? [2,3] : [4]);
  let periodLabel = $derived(scene === 0 ? 'Q1' : scene === 1 ? 'Q2–Q3' : 'Q4');
  let nyk = $derived(sum(series[0].values.filter(point => highlightedQuarters.includes(point.quarter)), point => point.pts));
  let sas = $derived(sum(series[1].values.filter(point => highlightedQuarters.includes(point.quarter)), point => point.pts));
  const quarterNames = ['First quarter', 'Second quarter', 'Third quarter', 'Fourth quarter'];
  let performanceLabel = $derived(scene === 0 ? quarterNames[0] : scene === 1 ? 'Second and third quarter' : quarterNames[3]);
  let chartScope = $derived(game === 'all' ? 'all five games' : `Game ${game}`);

  function labelY(team, point) {
    const opponent = drawnSeries.find(other => other.id !== team.id).values[point.quarter - 1];
    // Put labels outside the pair of points, including a consistent split for ties.
    const above = point.plotY < opponent.plotY || (point.plotY === opponent.plotY && team.id === 'NYK');
    return point.plotY + (above ? -15 : 25);
  }

  function gapBracket(quarter) {
    // Inset the caps from the sloping lines at the bracket's actual horizontal position.
    const bounds = drawnSeries.map(team => {
      const point = team.values[quarter - 1];
      const next = team.values[quarter];
      return [14, 20].map(offset => point.plotY + (next
        ? (next.plotY - point.plotY) * offset / (x(quarter + 1) - x(quarter)) : 0));
    });
    const upper = drawnSeries[0].values[quarter - 1].plotY <= drawnSeries[1].values[quarter - 1].plotY ? 0 : 1;
    const top = Math.max(...bounds[upper]) + 6;
    const bottom = Math.min(...bounds[1 - upper]) - 6;
    // Keep the value visible when the lines are too close to fit a bracket cleanly.
    return bottom - top >= 4 ? { top, bottom } : null;
  }

  function gapLabel(quarter) {
    // Account for both slopes across the label's width, rather than centering at the dots.
    const boundsAt = offset => drawnSeries.map(team => {
      const point = team.values[quarter - 1];
      const next = team.values[quarter];
      return [offset, offset + 34].map(dx => point.plotY + (next
        ? (next.plotY - point.plotY) * dx / (x(quarter + 1) - x(quarter)) : 0));
    });
    const upper = drawnSeries[0].values[quarter - 1].plotY <= drawnSeries[1].values[quarter - 1].plotY ? 0 : 1;
    let offset = 30;
    let bounds = boundsAt(offset);
    const tight = Math.min(...bounds[1 - upper]) - Math.max(...bounds[upper]) < 24;
    if (tight && quarter < 4) {
      const shifted = boundsAt(54);
      if (Math.min(...shifted[1 - upper]) - Math.max(...shifted[upper]) > Math.min(...bounds[1 - upper]) - Math.max(...bounds[upper])) {
        offset = 54;
        bounds = shifted;
      }
    }
    return { x: x(quarter) + offset, y: (Math.max(...bounds[upper]) + Math.min(...bounds[1 - upper])) / 2, tight };
  }
</script>
<div class="chart-panel quarter-story">
  <div class="panel-heading"><div><h3>Total points scored across <mark class="quarter-game-scope">{chartScope}</mark></h3></div><label class="quarter-game-control"><span class="sr-only">Quarter chart game</span><select aria-label="Quarter chart game" bind:value={game}><option value="all">All 5 games</option>{#each finals.games as g}<option value={String(g.game)}>Game {g.game}</option>{/each}</select></label></div>
  <div class="chart-tools"><div class="legend"><span><i class="nyk"></i>Knicks</span><span><i class="sas"></i>Spurs</span></div></div>
  <svg class="story-svg" viewBox="0 0 610 405" role="img" aria-label="Quarter on the horizontal axis; points scored {game === 'all' ? 'in each quarter, summed across five Finals games' : `in each quarter of Game ${game}`} on the vertical axis. Highlighted {periodLabel}: Knicks {nyk}, Spurs {sas}.">
    {#each highlightedQuarters as quarter (quarter)}
      <rect class="quarter-band emphasized" class:spurs-advantage={series[0].values[quarter - 1].pts < series[1].values[quarter - 1].pts} x={x(quarter)-46} y="28" width="92" height="292" rx="3" />
    {/each}
    {#each y.ticks(4) as tick}<line class="quarter-axis-line" x1="65" x2="70" y1={y(tick)} y2={y(tick)} /><text class="axis-label" x="58" y={y(tick) + 4} text-anchor="end">{tick}</text>{/each}
    <line class="quarter-axis-line" x1="70" x2="70" y1="45" y2="310" />
    <line class="quarter-axis-line" x1="70" x2="574" y1="310" y2="310" />
    <text class="quarter-axis-title" transform="translate(22 178) rotate(-90)" text-anchor="middle">Points scored ({game === 'all' ? '5-game total' : `Game ${game}`})</text>
    <text class="quarter-axis-title" x="322" y="385" text-anchor="middle">Quarter</text>
    {#each [1,2,3,4] as q}<line class="quarter-axis-line" x1={x(q)} x2={x(q)} y1="310" y2="316" />{/each}
    {#each [1, 2, 3, 4] as q}<text class="axis-label" class:quarter-active-label={highlightedQuarters.includes(q)} class:spurs-quarter={highlightedQuarters.includes(q) && series[0].values[q - 1].pts < series[1].values[q - 1].pts} x={x(q)} y="345" text-anchor="middle">Q{q}</text>{/each}
    {#each drawnSeries as team}
      <path class="data-line" d={path(team.values)} style:stroke={team.color} stroke-dasharray={team.id === 'SAS' ? '6 5' : undefined} />
      {#each team.values as d}
        <circle class="chart-dot" cx={x(d.quarter)} cy={d.plotY} r={highlightedQuarters.includes(d.quarter) ? 7 : 5} style:fill={team.color} />
      {/each}
    {/each}
    <!-- Render labels above both lines, so crossing paths cannot cover the numbers. -->
    {#each drawnSeries as team}
      {#each team.values as d}
        <text class="point-label" x={x(d.quarter)} y={labelY(team, d)} text-anchor="middle" style:fill={team.id === 'NYK' ? 'var(--orange-text)' : team.color}>{d.pts}</text>
      {/each}
    {/each}
    {#each highlightedQuarters as quarter (quarter)}
      {@const nykPoint = drawnSeries[0].values[quarter - 1]}
      {@const sasPoint = drawnSeries[1].values[quarter - 1]}
      {@const gap = nykPoint.pts - sasPoint.pts}
      {@const bracket = gapBracket(quarter)}
      {@const label = gapLabel(quarter)}
      <g class="quarter-gap" class:spurs-gap={gap < 0} data-quarter={quarter} aria-hidden="true">
        {#if bracket}<path d="M{x(quarter) + 14} {bracket.top}h6V{bracket.bottom}h-6" />{/if}
        <text class:tight-gap-label={label.tight} x={label.x} y={label.y} dominant-baseline="central">{gap > 0 ? '+' : gap < 0 ? '−' : ''}{Math.abs(gap)}</text>
      </g>
    {/each}
  </svg>
  <div class="quarter-performance" aria-live="polite">
    <h3 class="quarter-summary-heading">{#if game !== 'all'}Game {game},{' '}{/if}{#each performanceLabel.split(' ') as word, i}{#if i > 0}{' '}{/if}{#if /^(first|second|third|fourth|quarter)$/i.test(word)}<span class="quarter-word">{word}</span>{:else}{word}{/if}{/each}{game === 'all' ? ' totals across all five games' : ''}: <span class="quarter-performance-scores">Spurs {sas} · <span class="quarter-nyk-score">Knicks {nyk}</span></span></h3>
  </div>
  <details class="data-details"><summary>Read the chart as a table</summary><table><caption>{game === 'all' ? 'Series totals' : `Game ${game}`} · points by quarter</caption><thead><tr><th>Team</th>{#each [1,2,3,4] as q}<th>Q{q}</th>{/each}</tr></thead><tbody>{#each series as team}<tr><th>{team.name}</th>{#each team.values as d}<td>{d.pts}</td>{/each}</tr>{/each}</tbody></table></details>
</div>
