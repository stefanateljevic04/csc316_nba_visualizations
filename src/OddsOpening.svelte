<script>
  import { onMount } from 'svelte';
  import { flip } from 'svelte/animate';
  import { fade } from 'svelte/transition';
  import { format, scaleLinear } from 'd3';
  import odds from '../data/reference/championship_odds.json';

  const percent = format('.1%');
  const headlinePercent = format('.1~%');
  const width = scaleLinear().domain([0, 1]).range([0, 100]);
  const american = value => value > 0 ? `+${value}` : `−${Math.abs(value)}`;
  const probability = value => value > 0 ? 100 / (value + 100) : Math.abs(value) / (Math.abs(value) + 100);
  let checkpointId = $state('playoffs');
  let reducedMotion = $state(true);
  let checkpoint = $derived(odds.checkpoints.find(item => item.id === checkpointId));
  let rows = $derived(checkpoint.teams
    .map(team => ({ ...team, probability: probability(team.american_odds) }))
    .sort((a, b) => b.probability - a.probability || a.name.localeCompare(b.name))
    .map((team, _, teams) => ({
      ...team,
      rank: teams.findIndex(other => other.probability === team.probability) + 1,
    })));
  let knicks = $derived(rows.find(team => team.id === 'NYK'));

  onMount(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotion = preference.matches;
    const update = () => { reducedMotion = preference.matches; };
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  });
</script>

<section id="story" class="odds-opening wrap" aria-labelledby="odds-title">
  <p class="kicker">The expectations</p>
  <h2 id="odds-title">Who thought that the Knicks would win?</h2>
  <p class="odds-deck">At playoff entry, the Knicks ranked <strong>7th out of 16 teams</strong>, with just a <strong>4.3% odds-implied chance</strong> of winning the title.
    <a class="odds-jump" href="#odds-caption">See how this changed throughout the season <span aria-hidden="true">↓</span></a></p>

  <figure class="odds-figure" aria-labelledby="odds-caption">
    <figcaption id="odds-caption">NBA championship odds · BetMGM · 2025–26</figcaption>
    <div class="odds-controls" role="group" aria-label="Championship odds checkpoint">
      {#each odds.checkpoints as item (item.id)}
        <button type="button" aria-pressed={checkpointId === item.id}
          aria-controls="odds-ranking" onclick={() => { checkpointId = item.id; }}>
          {item.label}
        </button>
      {/each}
    </div>
    <div class="odds-scene" aria-live="polite">
      <p class="odds-date">{checkpoint.date_label}</p>
      <h3>{checkpoint.title} <strong>{headlinePercent(knicks.probability)} implied chance.</strong></h3>
      <p class="odds-knicks-summary">
        <strong>Knicks #{knicks.rank} of {rows.length}</strong>
        <span>American odds {american(knicks.american_odds)}</span>
      </p>
    </div>
    <div class="odds-ranking-header" aria-hidden="true">
      <span>Rank / Team</span><span>Implied title probability</span><span>Odds</span>
    </div>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex (The scrollable ranking needs keyboard access.) -->
    <div class="odds-ranking" id="odds-ranking" role="region" tabindex="0"
      aria-label="{checkpoint.label}, {rows.length} teams ranked by odds-implied championship probability. Scroll for all teams.">
      <div class="odds-axis" aria-hidden="true">
        <span></span><div>{#each [0, 25, 50, 75, 100] as tick}<span style:left="{tick}%">{tick}%</span>{/each}</div><span></span>
      </div>
      <ol class="odds-rows" aria-label="Ranked teams">
        {#each rows as team (team.id)}
          <li class:odds-knicks={team.id === 'NYK'} animate:flip={{duration: reducedMotion ? 0 : 650}}
            transition:fade={{duration: reducedMotion ? 0 : 220}}>
            <span class="odds-team"><span class="odds-rank">{team.rank}</span><strong>{team.name}</strong></span>
            <span class="odds-track">
              <span class="odds-fill" style:width="{width(team.probability)}%"></span>
              <span class="odds-probability" style:left="{width(team.probability)}%">{percent(team.probability)}</span>
            </span>
            <span class="odds-american">{american(team.american_odds)}</span>
          </li>
        {/each}
      </ol>
    </div>
    <p class="odds-context">{rows.length} teams. Scroll for the full field. Blue highlights New York.</p>
    <p class="odds-source">Source — <a href={checkpoint.source_url}>{checkpoint.source}</a></p>
    <details class="odds-method">
      <summary>Snapshot definitions and probability calculation</summary>
      <p>{checkpoint.source_note}</p>
      <p>Each checkpoint uses one matched BetMGM table or column for every team shown.
        For positive American odds, implied probability = 100 ÷ (odds + 100).
        For negative odds, it is |odds| ÷ (|odds| + 100).
        Percentages include bookmaker margin, so the field can sum to more than 100%.
        They are market prices, rounded to one decimal place.</p>
      <p>The field narrows from 30 teams to 16 to 2. These snapshots describe expectations at each stage;
        they do not measure why a team won. Equal prices share a rank.</p>
    </details>
  </figure>
  <p class="odds-bridge">New York won the title. <strong>Now look at how close the Finals were.</strong></p>
</section>
