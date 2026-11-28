<script>
  import { onMount } from 'svelte';
  import { sum, format } from 'd3';
  import { loadStory } from './story-data.js';
  import ScrollChapter from './ScrollChapter.svelte';
  import NetworkStory from './NetworkStory.svelte';
  import { connectionShare } from './network-metrics.js';
  import OddsOpening from './OddsOpening.svelte';
  import QuarterStory from './QuarterStory.svelte';
  import ShootingStory from './ShootingStory.svelte';
  import './playmaking.css';
  import './story.css';

  let data = $state(null);
  let error = $state(false);
  let progress = $state(0);
  let chapter = $state('opening');
  let networkScene = $state(0);
  let quarterScene = $state(0);
  let shootingScene = $state(0);
  const pct = format('.1%');
  const navigation = [{id:'playmaking', label:"Knicks’ Chemistry"}, {id:'fourth-quarter', label:"Knicks’ Comebacks"}, {id:'inside-the-arc', label:"Spurs’ Decline"}];
  let net = $derived(data?.network.teams);
  let quarterTotals = $derived(data ? [1,2,3,4].map(quarter => ({
    NYK: sum(data.quarters.rows.filter(row => row.team === 'NYK' && row.quarter === quarter), row => row.pts),
    SAS: sum(data.quarters.rows.filter(row => row.team === 'SAS' && row.quarter === quarter), row => row.pts),
  })) : []);
  let margin = $derived(data ? sum(data.finals.games, d => d.nyk_pts - d.sas_pts) : 0);
  let nykWins = $derived(data ? data.finals.games.filter(d => d.winner === 'NYK').length : 0);
  let sasWins = $derived(data ? data.finals.games.filter(d => d.winner === 'SAS').length : 0);
  let shooting = $derived(data?.shooting.team);
  let game4 = $derived(data?.quarters.annotations.find(d => d.game === 4));
  let game5 = $derived(data?.quarters.annotations.find(d => d.game === 5));
  let networkSteps = $derived(data ? [
    {title:'More combinations, more contributors.', text:'Highlighted portraits mark players with at least five assists. ', emphasis:'Chemistry goes a long way.'},
    {title:'The Spurs returned to familiar connections.', text:'Fox and Castle each assisted Wembanyama ', emphasis:'10 times.', tail:' No Knicks connection produced more than six assists.'},
    {title:'San Antonio’s assists were more concentrated.', text:`Five connections accounted for ${Math.round(connectionShare(net.SAS)*100)}% of Spurs assists, `, emphasis:`compared with ${Math.round(connectionShare(net.NYK)*100)}% for New York.`},
  ] : []);
  let quarterSteps = $derived(data ? [
    {title:'San Antonio owned the opening quarter.', text:'The Spurs won the first quarter in ', emphasis:'all five games.', stat:`Knicks first quarter margin: −${quarterTotals[0].SAS-quarterTotals[0].NYK}`, statSentence:true},
    {title:'New York’s recovery started before the fourth.', text:`The Knicks gained ${quarterTotals[1].NYK-quarterTotals[1].SAS} points in Q2 and ${quarterTotals[2].NYK-quarterTotals[2].SAS} in Q3 across the series. `, emphasis:'The comeback was already underway.', stat:`Knicks second and third quarter margin: +${quarterTotals[1].NYK-quarterTotals[1].SAS+quarterTotals[2].NYK-quarterTotals[2].SAS}`, statSentence:true},
    {title:'The fourth quarter finished the last two comebacks.', text:`Now look at the individual games. In Game 4, down ${game4.deficit_entering_q4} entering the fourth, New York outscored San Antonio ${game4.q4_nyk}–${game4.q4_sas} to win `, emphasis:game4.final.replace('-', '–')+'.', stat:`Knicks fourth quarter margin in Game 4: +${game4.q4_nyk-game4.q4_sas}`, statSentence:true},
    {title:'Then they did it again in Game 5.', text:`Down ${game5.deficit_entering_q4} entering the fourth, the Knicks won the quarter ${game5.q4_nyk}–${game5.q4_sas} and clinched the title with a `, emphasis:game5.final.replace('-', '–')+' win.', stat:`Knicks fourth quarter margin in Game 5: +${game5.q4_nyk-game5.q4_sas}`, statSentence:true},
  ] : []);
  let shootingSteps = $derived(data ? [
    {title:'Start with the regular season.', text:'The Spurs made ', emphasis:pct(shooting[0].pct2), tail:` of their two-pointers. Across all playoff games, that fell to ${pct(shooting[1].pct2)}.`},
    {title:'In the Finals, most missed.', text:'Against New York, San Antonio made ', emphasis:'fewer than half', tail:' of its two-point attempts.', stat:pct(shooting[2].pct2), caption:`Finals 2P% · down from ${pct(shooting[0].pct2)} in the regular season`},
    {title:'Fox and Wembanyama shot worse.', text:'Compare their percentages with the team. ', emphasis:'Check the attempts', tail:' in the table below the chart. Five Finals games are a small sample.'},
  ] : []);

  onMount(() => {
    const request = new AbortController();
    loadStory(request.signal).then(result => data = result).catch(() => { if (!request.signal.aborted) error = true; });
    let frame;
    const update = () => {
      frame = null;
      const height = document.documentElement.scrollHeight - innerHeight;
      progress = height > 0 ? Math.min(100, Math.max(0, scrollY / height * 100)) : 0;
      let current = 'opening';
      for (const id of [...navigation.map(item => item.id), 'takeaway']) {
        if (document.getElementById(id)?.getBoundingClientRect().top < innerHeight * .45) current = id;
      }
      chapter = current;
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    window.addEventListener('scroll', schedule, {passive:true});
    window.addEventListener('resize', schedule);
    update();
    return () => { request.abort(); window.removeEventListener('scroll', schedule); window.removeEventListener('resize', schedule); cancelAnimationFrame(frame); };
  });
</script>

<a class="skip-link" href="#story">Skip to the story</a>
<header class="site-header">
  <div class="nav-inner wrap">
    <a class="wordmark" href="#top" aria-label="The Extra Pass, back to top"><span class="ball-mark" aria-hidden="true">✳</span> THE EXTRA PASS<span class="wordmark-dot">.</span></a>
    <nav aria-label="Story chapters">{#each navigation as item, i}<a href="#{item.id}" class:active={chapter === item.id} aria-current={chapter === item.id ? 'location' : undefined}><span>0{i + 1}</span>{item.label}</a>{/each}</nav>
    <a class="nav-end" href="#takeaway">The takeaway <span aria-hidden="true">↗</span></a>
  </div>
  <div class="reading-progress" style:width="{progress}%"></div>
</header>
<main id="top" class="story-main">
  <section class="opening wrap" aria-labelledby="story-title">
    <div class="opening-copy">
      <h1 id="story-title">How did the Knicks win it all <em>against the odds?</em></h1>
      <p class="opening-deck">In the 2026 NBA Finals, New York beat San Antonio <strong>{data ? nykWins : '—'}–{data ? sasWins : '—'}.</strong></p>
      <p class="opening-description">They entered the Finals as the underdogs. Five games later, they were champions.</p>

      <a href="#story" class="start-link">See how it happened <span aria-hidden="true">↓</span></a>
    </div>
    <div class="hero-graphic" aria-label="New York versus San Antonio Finals series result">
      <svg class="hero-court" viewBox="0 0 600 660" aria-hidden="true"><defs><pattern id="court-grid" width="28" height="28" patternUnits="userSpaceOnUse"><path d="M28 0H0V28" fill="none" stroke="currentColor" stroke-width=".5" /></pattern></defs><rect width="600" height="660" fill="url(#court-grid)" /><g fill="none" stroke="currentColor" stroke-width="1.5"><rect x="35" y="35" width="530" height="590" rx="2" /><path d="M35 330H565 M200 35V180H400V35 M200 625V480H400V625" /><circle cx="300" cy="330" r="72" /><circle cx="300" cy="180" r="55" /><circle cx="300" cy="480" r="55" /><path d="M68 35V120A232 232 0 0 0 532 120V35 M68 625V540A232 232 0 0 1 532 540V625" /></g></svg>
      <div class="hero-graphic-top"><span>THE FINALS</span><span>2026</span></div>
      <div class="series-result"><span class="series-team">NEW YORK KNICKS</span><div class="series-numbers">{data ? nykWins : '—'}<span>–</span>{data ? sasWins : '—'}</div><span class="series-team rival">SAN ANTONIO SPURS</span></div>
      <div class="hero-graphic-bottom"><span>KNICKS 4 WINS.<br />SPURS 1.</span><span class="graphic-arrow">↘</span></div>
      <span class="hero-sticker">NEW YORK.<br />NBA<br />CHAMPIONS.</span>
    </div>
  </section>

  {#if error}
    <div class="load-notice wrap" role="alert"><h2>The data couldn’t load.</h2><p>Check your connection to the local server, then try again.</p><button class="primary-button" onclick={() => location.reload()}>Reload the story</button></div>
  {:else if !data}
    <p class="load-notice wrap" role="status">Loading the Finals data…</p>
  {:else}
    <OddsOpening />
    <section id="series-results" class="series-section" aria-labelledby="series-title">
      <div class="wrap">
        <div class="series-intro">
          <h2 id="series-title">Four wins, scrapped by with a {margin}-point margin.</h2>
          <p class="series-context">Every game was <strong>within five points in the final five minutes</strong>—<a href="https://www.nba.com/news/2026-nba-finals-prove-historically-clutch">a Finals first in 30 years of tracking</a>.</p>
        </div>
        <div class="games-strip">
          {#each data.finals.games as game}
            <article class="game-tile" aria-label="Game {game.game}, Knicks {game.nyk_pts}, Spurs {game.sas_pts}">
              <div class="game-top"><span>GAME 0{game.game}</span><span>{new Date(game.date+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'})}</span></div>
              <div class="game-score" class:winner={game.winner === 'NYK'}><span>NYK</span><strong>{game.nyk_pts}</strong></div>
              <div class="game-score" class:winner={game.winner === 'SAS'}><span>SAS</span><strong>{game.sas_pts}</strong></div>
              <div class="game-margin">{game.winner === 'NYK' ? 'Knicks' : 'Spurs'} +{Math.abs(game.nyk_pts-game.sas_pts)}</div>
            </article>
          {/each}
        </div>
      </div>
    </section>
    <div id="how-did-they-do-it" class="chapter-transition story-question">
      <h2><em>How did they do it?</em></h2>
    </div>
    <section id="playmaking" class="story-chapter" aria-labelledby="playmaking-title">
      <header class="chapter-heading wrap"><p class="kicker"><span>01</span> Knicks’ Chemistry</p><h2 id="playmaking-title">Brunson had help.</h2></header>
      <div class="wrap comparison-wrap"><NetworkStory data={data.network} steps={networkSteps} bind:scene={networkScene} /></div>
    </section>
    <div class="chapter-transition"><p>The assists tell us who set up the baskets.<br /><em>When did New York score them?</em></p></div>
    <ScrollChapter id="fourth-quarter" number="02" label="Knicks’ Comebacks" title="The Spurs started strong. The Knicks fought back." intro="San Antonio won every opening quarter. Across the remaining three quarters combined, New York outscored the Spurs in every game." steps={quarterSteps} bind:active={quarterScene}>
      <QuarterStory data={data.quarters} finals={data.finals} scene={quarterScene} />
    </ScrollChapter>
    <div class="chapter-transition light"><p>While New York was finishing games,<br /><em>San Antonio was missing shots it usually made.</em></p><span aria-hidden="true">↓</span></div>
    <ScrollChapter id="inside-the-arc" number="03" label="Spurs’ Decline" title="Fewer two-pointers went in." intro="How did the Spurs’ shooting hold up against New York?" steps={shootingSteps} bind:active={shootingScene}>
      <ShootingStory data={data.shooting} scene={shootingScene} />
    </ScrollChapter>
    <section id="takeaway" class="takeaway-section" aria-labelledby="takeaway-title"><div class="wrap">
      <p class="kicker">Why New York won</p><h2 id="takeaway-title">Look past<br />the <em>4–1.</em></h2>
      <div class="takeaway-bottom">
        <p>New York spread the playmaking across more teammates, outscored San Antonio after the first quarter, and faced a Spurs team whose two-point shooting fell to <strong>{pct(shooting[2].pct2)}.</strong></p>
        <p>The series ended in five games. <strong>Games 4 and 5 both required fourth-quarter comebacks.</strong> Those finishes belong in any explanation of the title.</p>
      </div>
    </div></section>
    <section class="further-section wrap" aria-labelledby="further-title"><div class="further-header"><p class="kicker">Go deeper</p><h2 id="further-title">Keep exploring.</h2><p>These charts cover the full season or playoffs.</p></div><div class="further-links"><a href="visualizations/insight_charts/insight1.html?theme=light"><span>ALL PLAYOFFS</span><h3>Shooting against the clock</h3><p>Where did New York’s shooting edge come from?</p><b aria-hidden="true">↗</b></a><a href="visualizations/insight_charts/insight2.html?theme=light"><span>ALL PLAYOFFS</span><h3>Shooting by position</h3><p>Compare shooting efficiency across position groups.</p><b aria-hidden="true">↗</b></a><a href="visualizations/shot_clock_pressure/index.html?theme=light"><span>REGULAR SEASON</span><h3>Five scorers, one shot clock</h3><p>Follow five scorers as the shot clock runs down.</p><b aria-hidden="true">↗</b></a></div></section>
    <section class="methods-section wrap" aria-labelledby="methods-title"><p class="kicker">About the data</p><h2 id="methods-title">Sources and definitions</h2><div class="methods-grid"><div><h3>The data</h3><p>NBA.com statistics for 2025–26. The three main charts cover Finals Games 1–5, with regular-season and playoff comparisons in the shooting chart.</p><a href="https://www.nba.com/stats">NBA.com Stats ↗</a></div><div><h3>What the charts measure</h3><p>A → B and B → A are separate assist connections. Quarter scores are totals. Shooting percentages use total makes ÷ attempts. All playoffs includes the Finals.</p></div><div><h3>Read with context</h3><p>Tracking assists can differ from box scores. These five games show patterns in playmaking and shooting. Chemistry, experience, and defensive pressure would need separate evidence.</p></div></div><details class="source-notes"><summary>Dataset notes</summary>{#each [data.network, data.quarters, data.shooting] as dataset}<p>{dataset.meta.notes}</p>{/each}</details></section>
  {/if}
</main>
<footer class="site-footer wrap"><div><a class="wordmark" href="#top">THE EXTRA PASS.</a><p>A CSC316 data story · Prototype 02</p></div><p>Yanki Cer · Enver Azad Chowdhury<br />Tahmid Wasif Zaman · Stefan Ateljevic</p><a href="#top">Back to top ↑</a></footer>
