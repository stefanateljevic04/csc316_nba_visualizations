<script>
  import { format, scaleLinear } from 'd3';
  import odds from '../data/reference/championship_odds.json';

  const percent = format('.1%');
  const barWidth = scaleLinear().domain([0, 1]).range([0, 100]);
  const checkpoints = odds.checkpoints.map(checkpoint => ({
    ...checkpoint,
    probability: 100 / (checkpoint.american_odds + 100),
    dateLabel: new Date(checkpoint.date + 'T12:00:00').toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
    }),
  }));
</script>

<section id="story" class="odds-opening wrap" aria-labelledby="odds-title">
  <p class="kicker">Before the first tip</p>
  <h2 id="odds-title">A 4.3% implied title chance.<br />Then came the playoffs.</h2>
  <p class="odds-deck">New York entered the postseason at +2200 to win the championship.
    Even at the start of the Finals, the Knicks were the underdogs.</p>

  <figure class="odds-figure" aria-labelledby="odds-caption">
    <figcaption id="odds-caption">Knicks championship odds at three checkpoints · BetMGM</figcaption>
    <ol class="odds-checkpoints">
      {#each checkpoints as checkpoint, index (checkpoint.date)}
        <li class:playoff-checkpoint={index === 1}>
          <p class="odds-stage">{checkpoint.stage}</p>
          <time datetime={checkpoint.date}>{checkpoint.dateLabel}</time>
          <p class="odds-value">{percent(checkpoint.probability)}</p>
          <p class="odds-unit">implied title chance</p>
          <div class="odds-bar" aria-hidden="true">
            <span style:width="{barWidth(checkpoint.probability)}%"></span>
          </div>
          <div class="odds-scale" aria-hidden="true"><span>0%</span><span>100%</span></div>
          <p class="odds-price">American odds <strong>+{checkpoint.american_odds}</strong></p>
        </li>
      {/each}
    </ol>
    <p class="odds-context">These are three snapshots as the field narrowed. The Finals price is for
      beating San Antonio to win the title.</p>
    <details class="odds-method">
      <summary>Source and how to read the odds</summary>
      <p>BetMGM championship prices, attributed to Sports Odds History in the supplied project reference.
        <a href={odds.source_url}>Read the archived Sports Odds History report</a>.</p>
      <p>For positive American odds, implied probability = 100 ÷ (odds + 100).
        Percentages are rounded to one decimal place and include the bookmaker’s margin.
        These prices reflect the market at each checkpoint.
        Dates follow the project reference.</p>
    </details>
  </figure>
  <p class="odds-bridge">The Knicks won anyway. <strong>How did they turn those expectations into a title?</strong></p>
</section>
