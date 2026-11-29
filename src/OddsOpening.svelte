<script>
  import { onMount } from 'svelte';
  import { flip } from 'svelte/animate';
  import { fade } from 'svelte/transition';
  import { format, scaleLinear } from 'd3';
  import { Tween } from 'svelte/motion';
  import { cubicInOut } from 'svelte/easing';
  import odds from '../data/reference/championship_odds.json';

  const percent = format('.1%');
  const headlinePercent = format('.1~%');
  const width = scaleLinear().domain([0, 1]).range([0, 100]);
  const american = value => value > 0 ? `+${value}` : `−${Math.abs(value)}`;
  const probability = value => value > 0 ? 100 / (value + 100) : Math.abs(value) / (Math.abs(value) + 100);
  const rankedRows = snapshot => snapshot.teams
    .map(team => ({ ...team, probability: probability(team.american_odds) }))
    .sort((a, b) => b.probability - a.probability || a.name.localeCompare(b.name))
    .map((team, _, teams) => ({
      ...team,
      rank: teams.findIndex(other => other.probability === team.probability) + 1,
    }));
  const initialRows = rankedRows(odds.checkpoints[0]);
  let checkpointId = $state('season');
  let reducedMotion = $state(true);
  let transitioning = $state(false);
  let departing = $state([]);
  let rows = $state(initialRows);
  let rankingElement = $state();
  let checkpoint = $derived(odds.checkpoints.find(item => item.id === checkpointId));
  let knicks = $derived(rows.find(team => team.id === 'NYK'));
  // Keep every team key so the tween can interpolate even as the field narrows.
  let barValues = $state(Object.fromEntries(initialRows.map(team => [team.id, team.probability])));
  const displayedValues = Tween.of(() => barValues, {
    duration: () => reducedMotion ? 0 : 500, easing: cubicInOut,
  });
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  async function selectCheckpoint(id) {
    if (transitioning || id === checkpointId) return;
    const next = rankedRows(odds.checkpoints.find(item => item.id === id));
    rankingElement?.scrollTo({ top: 0, behavior: reducedMotion ? 'instant' : 'smooth' });
    if (reducedMotion) {
      rows = next; checkpointId = id;
      barValues = { ...barValues, ...Object.fromEntries(next.map(team => [team.id, team.probability])) };
      return;
    }
    transitioning = true;
    try {
      // Fade departures before moving retained teams into their new ranks.
      departing = rows.filter(team => !next.some(other => other.id === team.id)).map(team => team.id);
      if (departing.length) await pause(180);
      rows = next;
      checkpointId = id;
      departing = [];
      await pause(420);
      // Bar lengths and numerical labels share one tween and settle together.
      barValues = { ...barValues, ...Object.fromEntries(next.map(team => [team.id, team.probability])) };
      await pause(520);
    } finally {
      transitioning = false;
    }
  }

  onMount(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotion = preference.matches;
    const update = () => { reducedMotion = preference.matches; };
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  });
</script>

<section id="story" aria-labelledby="odds-title">
  <div class="chapter-transition story-question">
    <h2 id="odds-title"><em>Who thought that the Knicks would win?</em></h2>
  </div>
  <div class="odds-opening wrap">
  <div class="odds-copy">
    <div class="odds-scene" aria-live="polite" aria-atomic="true">
      {#key checkpointId}
        <p class="odds-deck" in:fade={{duration: reducedMotion ? 0 : 220}}>
          {#if checkpointId === 'season'}
            New York started <strong>fourth</strong> in the championship odds, with a <strong class="odds-chance">{headlinePercent(knicks.probability)} odds-implied chance.</strong>
          {:else if checkpointId === 'playoffs'}
            By the playoffs, they had slipped to <strong>seventh</strong>—even with fewer teams remaining. <strong class="odds-chance">Just {headlinePercent(knicks.probability)}.</strong>
          {:else}
            Only two teams remained. New York was still the underdog, with a <strong class="odds-chance">{headlinePercent(knicks.probability)} odds-implied chance.</strong>
          {/if}
        </p>
      {/key}
    </div>
  </div>

  <figure id="odds-chart" class="odds-figure" aria-label="NBA championship odds by checkpoint">
    <div class="odds-controls" role="group" aria-label="Championship odds checkpoint">
      {#each odds.checkpoints as item, i (item.id)}
        <button type="button" aria-pressed={checkpointId === item.id}
          aria-controls="odds-ranking" disabled={transitioning} onclick={() => selectCheckpoint(item.id)}>
          <span class="odds-checkpoint-number" aria-hidden="true">{i + 1}</span><span>{item.label}</span>
        </button>
      {/each}
    </div>
    <div class="odds-chart-axes">
      <span class="odds-y-label" aria-hidden="true">Rank / Team</span>
    <div class="odds-ranking-header" aria-hidden="true">
      <span></span><span>Implied title probability</span><span>Odds</span>
    </div>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex (The scrollable ranking needs keyboard access.) -->
    <div class="odds-ranking" id="odds-ranking" bind:this={rankingElement} role="region" tabindex="0" aria-busy={transitioning}
      aria-label="{checkpoint.label}, {rows.length} teams ranked by odds-implied championship probability. Scroll for all teams.">
      <div class="odds-axis" aria-hidden="true">
        <span></span><div>{#each [0, 25, 50, 75, 100] as tick}<span style:left="{tick}%">{tick}%</span>{/each}</div><span></span>
      </div>
      <ol class="odds-rows" aria-label="Ranked teams">
        {#each rows as team (team.id)}
          {@const drawnProbability = displayedValues.current[team.id]}
          <li class:odds-knicks={team.id === 'NYK'} class:odds-departing={departing.includes(team.id)}
            animate:flip={{duration: reducedMotion ? 0 : 400, easing: cubicInOut}}
            in:fade={{duration: reducedMotion ? 0 : 180}}>
            <span class="odds-team"><span class="odds-rank">{team.rank}</span><strong>{team.name}</strong></span>
            <span class="odds-track">
              <span class="odds-fill" style:width="{width(drawnProbability)}%"></span>
              <span class="odds-probability" style:left="{width(drawnProbability)}%">{percent(drawnProbability)}</span>
            </span>
            <span class="odds-american">{american(team.american_odds)}</span>
          </li>
        {/each}
      </ol>
    </div>
    </div>
    <details class="odds-method">
      <summary>Snapshot definitions and probability calculation</summary>
      <p>Each checkpoint uses one matched BetMGM table or column for every team shown.
        For positive American odds, implied probability = 100 ÷ (odds + 100).
        For negative odds, it is |odds| ÷ (|odds| + 100).
        Percentages include bookmaker margin, so the field can sum to more than 100%.
        They are market prices, rounded to one decimal place.</p>
      <p>The field narrows from 30 teams to 16 to 2. These snapshots describe expectations at each stage;
        they do not measure why a team won. Equal prices share a rank.</p>
    </details>
  </figure>
  </div>
  <div class="chapter-transition story-question">
    <h2><em>New York won the final best of 7 series 4-1, but it wasn't easy:</em></h2>
  </div>
</section>
