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
    {title:'Start with the connections.', text:`New York recorded assists across ${net.NYK.summary.assist_pairs} different passer-to-scorer pairs. San Antonio had ${net.SAS.summary.assist_pairs}. Every arrow is one route from a teammate’s pass to a made basket.`, stat:`${net.NYK.summary.assist_pairs} vs ${net.SAS.summary.assist_pairs}`, caption:'distinct assist connections · Knicks / Spurs'},
    {title:'The ball did not stop at one star.', text:`${net.NYK.summary.players_5plus_ast} Knicks made at least five assists, compared with ${net.SAS.summary.players_5plus_ast} Spurs. Josh Hart’s highlighted connections show what shared creation looks like. Select another player to follow their part in the network.`, stat:String(net.NYK.summary.players_5plus_ast), caption:'Knicks with 5+ tracked assists'},
    {title:'More routes. Not more assists.', text:`San Antonio actually recorded more tracked assists: ${net.SAS.summary.total_ast} to New York’s ${net.NYK.summary.total_ast}. The distinction is how widely the creation was shared. Team chemistry is an interpretation of this pattern, not a statistic this chart measures.`, stat:`+${net.NYK.summary.assist_pairs - net.SAS.summary.assist_pairs}`, caption:'more assist connections for New York'},
  ] : []);
  let quarterSteps = $derived(data ? [
    {title:'For three quarters, the Spurs had the edge.', text:`Add up the first three quarters of all five games and San Antonio led ${early.SAS}–${early.NYK}. A four-to-one series result hides how close the competition really was.`, stat:`−${early.SAS - early.NYK}`, caption:'Knicks scoring margin · Q1–Q3 combined'},
    {title:'Then the fourth quarter changed the story.', text:`New York outscored San Antonio ${q4.NYK}–${q4.SAS} across the five fourth quarters. That late advantage more than erased the deficit built over the first three periods.`, stat:`+${q4.NYK - q4.SAS}`, caption:'Knicks scoring margin · fourth quarters'},
    {title:'The comeback was the difference.', text:`In Game 4, the Knicks entered Q4 down ${game4.deficit_entering_q4}, then won ${game4.final.replace('-', '–')}. In Game 5, they entered down ${game5.deficit_entering_q4} and won ${game5.final.replace('-', '–')}. Switch games to see the two finishes.`, stat:String(data.quarters.annotations.length), caption:'wins after trailing entering the fourth'},
  ] : []);
  let shootingSteps = $derived(data ? [
    {title:'A strength began to fade.', text:`San Antonio made ${pct(shooting[0].pct2)} of its two-point attempts during the regular season. Across all playoff games, that fell to ${pct(shooting[1].pct2)}. The decline was already visible before isolating the Finals.`, stat:pct(shooting[0].pct2), caption:'Spurs two-point shooting · regular season'},
    {title:'In the Finals, fewer than half went in.', text:`Against New York, the Spurs shot ${pct(shooting[2].pct2)} inside the arc. Their made two-pointers fell from ${shooting[0].fgm2_per_game} per game in the regular season to ${shooting[2].fgm2_per_game} in the Finals.`, stat:pct(shooting[2].pct2), caption:'Spurs two-point shooting · Finals'},
    {title:'Look beyond the team average.', text:'Fox and Wembanyama both finished below their regular-season two-point percentages. Compare any Spurs player, and check the attempt counts: five Finals games are a much smaller sample than a full season.', stat:`${shooting[2].ppg.toFixed(1)}`, caption:`Spurs points per game · down from ${shooting[0].ppg}`},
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
      <p class="kicker"><span class="live-dot"></span> 2026 NBA Finals / A story in three plays</p>
      <h1 id="story-title">A title won<br />against the <em>odds.</em></h1>
      <p class="opening-deck">Five games. Two teams. One question.<br /><strong>How did the Knicks win it all?</strong></p>
      <p class="opening-description">Follow the passes, the final quarters, and the shots that stopped falling. The box score is only the beginning.</p>
      <a href="#story" class="start-link">Follow the story <span aria-hidden="true">↓</span></a>
      <div class="opening-meta"><span>NEW YORK × SAN ANTONIO</span><span>CSC316 · PROTOTYPE 01</span></div>
    </div>
    <div class="hero-graphic" aria-label="New York versus San Antonio Finals series result">
      <svg class="hero-court" viewBox="0 0 600 660" aria-hidden="true"><defs><pattern id="court-grid" width="28" height="28" patternUnits="userSpaceOnUse"><path d="M28 0H0V28" fill="none" stroke="currentColor" stroke-width=".5" /></pattern></defs><rect width="600" height="660" fill="url(#court-grid)" /><g fill="none" stroke="currentColor" stroke-width="1.5"><rect x="35" y="35" width="530" height="590" rx="2" /><path d="M35 330H565 M200 35V180H400V35 M200 625V480H400V625" /><circle cx="300" cy="330" r="72" /><circle cx="300" cy="180" r="55" /><circle cx="300" cy="480" r="55" /><path d="M68 35V120A232 232 0 0 0 532 120V35 M68 625V540A232 232 0 0 1 532 540V625" /></g></svg>
      <div class="hero-graphic-top"><span>THE FINALS</span><span>2026</span></div>
      <div class="series-result"><span class="series-team">NEW YORK KNICKS</span><div class="series-numbers">{data ? nykWins : '—'}<span>–</span>{data ? sasWins : '—'}</div><span class="series-team rival">SAN ANTONIO SPURS</span></div>
      <div class="hero-graphic-bottom"><span>THE RESULT WAS DECISIVE.<br />THE GAMES WERE NOT.</span><span class="graphic-arrow">↘</span></div>
      <span class="hero-sticker">EVERY<br />POSSESSION<br />COUNTS.</span>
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
        <div class="series-intro"><p class="kicker">First, the final scores</p><h2 id="series-title">Four wins. Just {margin} points apart.</h2><p>New York won the series {nykWins}–{sasWins}, but outscored San Antonio by only {margin} points in total. {closeWins} of those wins came by four points or fewer.</p></div>
        <div class="games-strip">{#each data.finals.games as game}<a href="#fourth-quarter" class="game-tile" aria-label="Game {game.game}, Knicks {game.nyk_pts}, Spurs {game.sas_pts}. Explore quarter scoring."><div class="game-top"><span>GAME 0{game.game}</span><span>{new Date(game.date+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'})}</span></div><div class="game-score" class:winner={game.winner === 'NYK'}><span>NYK</span><strong>{game.nyk_pts}</strong></div><div class="game-score" class:winner={game.winner === 'SAS'}><span>SAS</span><strong>{game.sas_pts}</strong></div><div class="game-margin">{game.winner === 'NYK' ? 'Knicks' : 'Spurs'} +{Math.abs(game.nyk_pts-game.sas_pts)} <span>↗</span></div></a>{/each}</div>
        <p class="series-bridge">So where was the difference made? <span>Start with who created the chances.</span></p>
      </div>
    </section>
    <ScrollChapter id="playmaking" number="01" label="The connection" title="One team. Many creators." intro="An assist is a made basket with a teammate’s fingerprints on it. Follow those fingerprints, and a team’s structure begins to emerge." steps={networkSteps} bind:active={networkScene}>
      <NetworkStory data={data.network} scene={networkScene} />
    </ScrollChapter>
    <div class="chapter-transition"><p>Sharing the ball created the chances.<br /><em>Finishing the games made them count.</em></p><span aria-hidden="true">↓</span></div>
    <ScrollChapter id="fourth-quarter" number="02" label="The finish" title="The game isn’t over at three." intro="The series turned in the final twelve minutes. Quarter-by-quarter scoring shows the part a final score leaves out." steps={quarterSteps} bind:active={quarterScene}>
      <QuarterStory data={data.quarters} finals={data.finals} scene={quarterScene} />
    </ScrollChapter>
    <div class="chapter-transition light"><p>New York found another gear.<br /><em>San Antonio lost a familiar strength.</em></p><span aria-hidden="true">↓</span></div>
    <ScrollChapter id="inside-the-arc" number="03" label="The decline" title="When the easy points got harder." intro="Inside the three-point line, San Antonio’s efficiency fell from the regular season to the Finals. It is a whole-team pattern, not just one player’s bad night." steps={shootingSteps} bind:active={shootingScene}>
      <ShootingStory data={data.shooting} scene={shootingScene} />
    </ScrollChapter>
    <section id="takeaway" class="takeaway-section" aria-labelledby="takeaway-title"><div class="wrap">
      <p class="kicker">The bigger picture</p><h2 id="takeaway-title">The extra pass.<br />The final push.<br /><em>The difference.</em></h2>
      <div class="takeaway-bottom"><p>The numbers tell a story of shared creation, stronger finishes, and a rival losing efficiency. Together, they help explain how New York won a series whose total scoring margin was so small.</p><p>The process book calls this <strong>team chemistry and pressure management.</strong> These charts show the patterns behind that interpretation; they do not establish chemistry, experience, or defense as a measured cause.</p></div>
      <div class="takeaway-actions"><article><span>01 / SHARE THE LOAD</span><h3>Broaden the playmaking.</h3><p>For San Antonio, examine how more players could create scoring opportunities, beyond the most-used connections.</p></article><article><span>02 / FINISH THE JOB</span><h3>Review the fourth quarters.</h3><p>Revisit the possessions that erased late leads, especially in Games 4 and 5.</p></article><article><span>03 / LOOK INSIDE</span><h3>Investigate the missing makes.</h3><p>Compare shot location and difficulty before attributing the two-point decline to any one cause.</p></article></div>
    </div></section>
    <section class="further-section wrap" aria-labelledby="further-title"><div class="further-header"><p class="kicker">Go deeper</p><h2 id="further-title">There’s more to the possession.</h2><p>Explore the team’s other working visualizations. These views use broader season or playoff samples, rather than just the Finals.</p></div><div class="further-links"><a href="visualizations/insight_charts/insight1.html?theme=light"><span>ALL PLAYOFFS</span><h3>Beat the shot clock.</h3><p>Where did New York’s shooting edge come from?</p><b aria-hidden="true">↗</b></a><a href="visualizations/insight_charts/insight2.html?theme=light"><span>ALL PLAYOFFS</span><h3>Every position matters.</h3><p>Compare shooting efficiency across position groups.</p><b aria-hidden="true">↗</b></a><a href="visualizations/shot_clock_pressure/index.html?theme=light"><span>REGULAR SEASON</span><h3>Under pressure.</h3><p>Follow five scorers as the shot clock runs down.</p><b aria-hidden="true">↗</b></a></div></section>
    <section class="methods-section wrap" aria-labelledby="methods-title"><p class="kicker">Behind the numbers</p><h2 id="methods-title">Sources, scope & definitions</h2><div class="methods-grid"><div><h3>The data</h3><p>Checked-in NBA.com data, collected through nba_api for the 2025–26 season. Finals views cover New York vs. San Antonio, Games 1–5. The website reads the project’s processed files; it does not request live statistics.</p><a href="https://www.nba.com/stats">NBA.com Stats ↗</a></div><div><h3>What the charts measure</h3><p>Assist connections are directional, not unique teammate pairs. Quarter points are totals, not averages. Two-point percentages divide total makes by total attempts; “all playoffs” includes the Finals.</p></div><div><h3>Read with context</h3><p>Tracking and box-score assists differ. The current passing dataset supersedes the earlier storyboard counts. Five Finals games cannot by themselves isolate the effects of experience, chemistry, or defense.</p></div></div><details class="source-notes"><summary>Read the original dataset notes</summary>{#each [data.network, data.quarters, data.shooting] as dataset}<p>{dataset.meta.notes}</p>{/each}</details></section>
  {/if}
</main>
<footer class="site-footer wrap"><div><a class="wordmark" href="#top">THE EXTRA PASS.</a><p>A CSC316 data story · Prototype 01</p></div><p>Yanki Cer · Enver Azad Chowdhury<br />Tahmid Wasif Zaman · Stefan Ateljevic</p><a href="#top">Back to top ↑</a></footer>
