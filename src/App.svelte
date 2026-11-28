<script>
  import { onMount } from 'svelte';
  import { sum, format } from 'd3';
  import { loadStory } from './story-data.js';
  import ScrollChapter from './ScrollChapter.svelte';
  import NetworkStory from './NetworkStory.svelte';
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
  const navigation = [{id:'playmaking', label:'The connection'}, {id:'fourth-quarter', label:'The finish'}, {id:'inside-the-arc', label:'The decline'}];
  let net = $derived(data?.network.teams);
  let q4 = $derived(data ? Object.fromEntries(data.quarters.summary.filter(d => d.span === 'q4').map(d => [d.team, d.pts])) : {});
  let early = $derived(data ? Object.fromEntries(data.quarters.summary.filter(d => d.span === 'q1_q3').map(d => [d.team, d.pts])) : {});
  let margin = $derived(data ? sum(data.finals.games, d => d.nyk_pts - d.sas_pts) : 0);
  let nykWins = $derived(data ? data.finals.games.filter(d => d.winner === 'NYK').length : 0);
  let sasWins = $derived(data ? data.finals.games.filter(d => d.winner === 'SAS').length : 0);
  let closeWins = $derived(data ? data.finals.games.filter(d => d.winner === 'NYK' && d.nyk_pts - d.sas_pts <= 4).length : 0);
  let shooting = $derived(data?.shooting.team);
  let game4 = $derived(data?.quarters.annotations.find(d => d.game === 4));
  let game5 = $derived(data?.quarters.annotations.find(d => d.game === 5));
  let networkSteps = $derived(data ? [
    {title:'Follow the pass.', text:'Each arrow links a passer to a scorer. New York had more ', emphasis:'different connections', tail:' than San Antonio.', stat:`${net.NYK.summary.assist_pairs} vs ${net.SAS.summary.assist_pairs}`, caption:'passer-to-scorer pairs · Knicks / Spurs'},
    {title:'Hart was right behind Brunson.', text:`Brunson led New York with ${net.NYK.nodes.find(p => p.name === 'Jalen Brunson').ast} assists. `, emphasis:`Josh Hart had ${net.NYK.nodes.find(p => p.name === 'Josh Hart').ast}`, tail:`, and Bridges added ${net.NYK.nodes.find(p => p.name === 'Mikal Bridges').ast}.`, stat:String(net.NYK.summary.players_5plus_ast), caption:`Knicks with 5+ assists · Spurs had ${net.SAS.summary.players_5plus_ast}`},
    {title:'The Spurs still had more assists.', text:'New York’s edge was ', emphasis:'how widely the assists were shared', tail:'. San Antonio finished with the higher total.', stat:`${net.SAS.summary.total_ast} vs ${net.NYK.summary.total_ast}`, caption:'tracked assists · Spurs / Knicks'},
  ] : []);
  let quarterSteps = $derived(data ? [
    {title:'San Antonio led through three.', text:'Add up the first three quarters of every Finals game. ', emphasis:'The Spurs were ahead.', stat:`−${early.SAS - early.NYK}`, caption:`Knicks margin · Q1–Q3 totals, ${early.NYK}–${early.SAS}`},
    {title:'New York won the fourth.', text:`${q4.NYK} points to ${q4.SAS}. `, emphasis:'That’s where the scoring margin flipped.', stat:`+${q4.NYK - q4.SAS}`, caption:'Knicks margin · all five fourth quarters'},
    {title:'Game 4 needed a comeback.', text:`Down ${game4.deficit_entering_q4} entering Q4, New York won ${game4.final.replace('-', '–')}. In Game 5, they erased a ${game5.deficit_entering_q4}-point deficit to win ${game5.final.replace('-', '–')}.`, stat:String(data.quarters.annotations.length), caption:'wins after trailing entering Q4'},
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
      <p class="kicker"><span class="live-dot"></span> 2026 NBA Finals</p>
      <h1 id="story-title">How did the Knicks win it all <em>against the odds?</em></h1>
      <p class="opening-deck">In the 2026 NBA Finals, New York beat San Antonio <strong>{data ? nykWins : '—'}–{data ? sasWins : '—'}.</strong></p>
      <p class="opening-description">They entered the Finals as the underdogs. Five games later, they were champions.</p>

      <a href="#story" class="start-link">See how it happened <span aria-hidden="true">↓</span></a>
      <div class="opening-meta"><span>NEW YORK × SAN ANTONIO</span><span>CSC316 · PROTOTYPE 02</span></div>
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
        <div class="series-intro"><p class="kicker">The five games</p><h2 id="series-title">Four wins. A {margin}-point margin.</h2><p><strong>{closeWins} Knicks wins came by four points or fewer.</strong> Here’s how each game ended.</p></div>
        <div class="games-strip">{#each data.finals.games as game}<a href="#fourth-quarter" class="game-tile" aria-label="Game {game.game}, Knicks {game.nyk_pts}, Spurs {game.sas_pts}. Explore quarter scoring."><div class="game-top"><span>GAME 0{game.game}</span><span>{new Date(game.date+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'})}</span></div><div class="game-score" class:winner={game.winner === 'NYK'}><span>NYK</span><strong>{game.nyk_pts}</strong></div><div class="game-score" class:winner={game.winner === 'SAS'}><span>SAS</span><strong>{game.sas_pts}</strong></div><div class="game-margin">{game.winner === 'NYK' ? 'Knicks' : 'Spurs'} +{Math.abs(game.nyk_pts-game.sas_pts)} <span>↗</span></div></a>{/each}</div>
        <p class="series-bridge">Start with the pass before the basket.</p>
      </div>
    </section>
    <ScrollChapter id="playmaking" number="01" label="The connection" title="Brunson had help." intro="Look at who was setting up baskets for New York." steps={networkSteps} bind:active={networkScene}>
      <NetworkStory data={data.network} scene={networkScene} />
    </ScrollChapter>
    <div class="chapter-transition"><p>The assists tell us who set up the baskets.<br /><em>When did New York score them?</em></p><span aria-hidden="true">↓</span></div>
    <ScrollChapter id="fourth-quarter" number="02" label="The finish" title="The Knicks kept coming back." intro="In Games 4 and 5, San Antonio entered the fourth with the lead." steps={quarterSteps} bind:active={quarterScene}>
      <QuarterStory data={data.quarters} finals={data.finals} scene={quarterScene} />
    </ScrollChapter>
    <div class="chapter-transition light"><p>While New York was finishing games,<br /><em>San Antonio was missing shots it usually made.</em></p><span aria-hidden="true">↓</span></div>
    <ScrollChapter id="inside-the-arc" number="03" label="The decline" title="Fewer two-pointers went in." intro="How did the Spurs’ shooting hold up against New York?" steps={shootingSteps} bind:active={shootingScene}>
      <ShootingStory data={data.shooting} scene={shootingScene} />
    </ScrollChapter>
    <section id="takeaway" class="takeaway-section" aria-labelledby="takeaway-title"><div class="wrap">
      <p class="kicker">Why New York won</p><h2 id="takeaway-title">Look past<br />the <em>4–1.</em></h2>
      <div class="takeaway-bottom">
        <p>New York spread the playmaking across more teammates, outscored San Antonio in the fourth, and faced a Spurs team whose two-point shooting fell to <strong>{pct(shooting[2].pct2)}.</strong></p>
        <p>The series ended in five games. <strong>Games 4 and 5 both required fourth-quarter comebacks.</strong> Those finishes belong in any explanation of the title.</p>
      </div>
    </div></section>
    <section class="further-section wrap" aria-labelledby="further-title"><div class="further-header"><p class="kicker">Go deeper</p><h2 id="further-title">Keep exploring.</h2><p>These charts cover the full season or playoffs.</p></div><div class="further-links"><a href="visualizations/insight_charts/insight1.html?theme=light"><span>ALL PLAYOFFS</span><h3>Shooting against the clock</h3><p>Where did New York’s shooting edge come from?</p><b aria-hidden="true">↗</b></a><a href="visualizations/insight_charts/insight2.html?theme=light"><span>ALL PLAYOFFS</span><h3>Shooting by position</h3><p>Compare shooting efficiency across position groups.</p><b aria-hidden="true">↗</b></a><a href="visualizations/shot_clock_pressure/index.html?theme=light"><span>REGULAR SEASON</span><h3>Five scorers, one shot clock</h3><p>Follow five scorers as the shot clock runs down.</p><b aria-hidden="true">↗</b></a></div></section>
    <section class="methods-section wrap" aria-labelledby="methods-title"><p class="kicker">About the data</p><h2 id="methods-title">Sources and definitions</h2><div class="methods-grid"><div><h3>The data</h3><p>NBA.com statistics for 2025–26. The three main charts cover Finals Games 1–5, with regular-season and playoff comparisons in the shooting chart.</p><a href="https://www.nba.com/stats">NBA.com Stats ↗</a></div><div><h3>What the charts measure</h3><p>A → B and B → A are separate assist connections. Quarter scores are totals. Shooting percentages use total makes ÷ attempts. All playoffs includes the Finals.</p></div><div><h3>Read with context</h3><p>Tracking assists can differ from box scores. These five games show patterns in playmaking and shooting. Chemistry, experience, and defensive pressure would need separate evidence.</p></div></div><details class="source-notes"><summary>Dataset notes</summary>{#each [data.network, data.quarters, data.shooting] as dataset}<p>{dataset.meta.notes}</p>{/each}</details></section>
  {/if}
</main>
<footer class="site-footer wrap"><div><a class="wordmark" href="#top">THE EXTRA PASS.</a><p>A CSC316 data story · Prototype 02</p></div><p>Yanki Cer · Enver Azad Chowdhury<br />Tahmid Wasif Zaman · Stefan Ateljevic</p><a href="#top">Back to top ↑</a></footer>
