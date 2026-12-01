<script>
  import { onMount, tick } from 'svelte';
  import { sum, format } from 'd3';
  import { loadStory } from './story-data.js';
  import ScrollChapter from './ScrollChapter.svelte';
  import NetworkStory from './NetworkStory.svelte';
  import { connectionShare } from './network-metrics.js';
  import OddsOpening from './OddsOpening.svelte';
  import oddsReference from '../data/reference/championship_odds.json';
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
  const pct = format('.1%');
  const navigation = [{id:'playmaking', label:"Knicks’ Chemistry", short:'Assists'}, {id:'fourth-quarter', label:"Knicks’ Comebacks", short:'Comebacks'}, {id:'inside-the-arc', label:"Spurs’ Decline", short:'Shooting'}];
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
    {title:'More Knicks shared the playmaking.', text:'Players with at least five assists: ', emphasis:`${net.NYK.summary.players_5plus_ast} Knicks, ${net.SAS.summary.players_5plus_ast} Spurs.`, takeaway:'More playmakers gave New York more ways to set up a basket.'},
    {title:'San Antonio repeated its strongest connections.', text:'Fox and Castle each assisted Wembanyama ', emphasis:'10 times.', tail:' No Knicks pair produced more than six assists.', takeaway:'The Knicks had more partnerships they could turn to for a basket.'},
    {title:'Spurs assists were more concentrated.', text:'Share of assists from each team’s five strongest connections: ', emphasis:`${Math.round(connectionShare(net.SAS)*100)}% Spurs, ${Math.round(connectionShare(net.NYK)*100)}% Knicks.`, takeaway:'That broader spread may have helped New York sustain its offense.'},
  ] : []);
  let quarterSteps = $derived(data ? [
    {label:'Q1', title:'San Antonio owned the opening quarter.', text:'The Spurs won the first quarter in ', emphasis:'all five games.', stat:`Knicks first quarter margin: −${quarterTotals[0].SAS-quarterTotals[0].NYK}`, statSentence:true},
    {label:'Q2–Q3', title:'New York’s recovery started before the fourth.', text:`The Knicks gained ${quarterTotals[1].NYK-quarterTotals[1].SAS} points in Q2 and ${quarterTotals[2].NYK-quarterTotals[2].SAS} in Q3 across the series. `, emphasis:'The comeback was already underway.', stat:`Knicks second and third quarter margin: +${quarterTotals[1].NYK-quarterTotals[1].SAS+quarterTotals[2].NYK-quarterTotals[2].SAS}`, statSentence:true},
    {label:'Game 4', title:'The fourth quarter finished the last two comebacks.', text:`Now look at the individual games. In Game 4, down ${game4.deficit_entering_q4} entering the fourth, New York outscored San Antonio ${game4.q4_nyk}–${game4.q4_sas} to win `, emphasis:game4.final.replace('-', '–')+'.', stat:`Knicks fourth quarter margin in Game 4: +${game4.q4_nyk-game4.q4_sas}`, statSentence:true},
    {label:'Game 5', title:'Then they did it again in Game 5.', text:`Down ${game5.deficit_entering_q4} entering the fourth, the Knicks won the quarter ${game5.q4_nyk}–${game5.q4_sas} and clinched the title with a `, emphasis:game5.final.replace('-', '–')+' win.', stat:`Knicks fourth quarter margin in Game 5: +${game5.q4_nyk-game5.q4_sas}`, statSentence:true},
  ] : []);


  onMount(() => {
    const request = new AbortController();
    const initialHash = location.hash;
    loadStory(request.signal).then(async result => {
      data = result;
      // A hard reload reaches the fragment before data-backed sections exist.
      // Restore it after rendering and font layout, unless the reader navigated.
      await tick();
      if (request.signal.aborted || !initialHash || location.hash !== initialHash) return;
      let target;
      try { target = document.getElementById(decodeURIComponent(initialHash.slice(1))); }
      catch { return; }
      if (!target) return;
      if (target?.tagName === 'DETAILS') target.open = true;
      // Trigger layout so fonts used by the newly rendered story are included
      // in fonts.ready, then measure the final position on the next frame.
      target.getBoundingClientRect();
      await document.fonts.ready;
      await new Promise(resolve => requestAnimationFrame(resolve));
      if (request.signal.aborted || location.hash !== initialHash) return;
      const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      const header = document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0;
      window.scrollTo({ top: scrollY + target.getBoundingClientRect().top - Math.max(padding, header + 12), behavior: 'instant' });
    }).catch(() => { if (!request.signal.aborted) error = true; });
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
    const openAppendix = event => {
      const link = event.target.closest?.('a[href^="#appendix-"]');
      const target = link && document.getElementById(link.getAttribute('href').slice(1));
      if (target?.tagName === 'DETAILS') target.open = true;
    };
    document.addEventListener('click', openAppendix);
    window.addEventListener('scroll', schedule, {passive:true});
    window.addEventListener('resize', schedule);
    update();
    return () => { request.abort(); document.removeEventListener('click', openAppendix); window.removeEventListener('scroll', schedule); window.removeEventListener('resize', schedule); cancelAnimationFrame(frame); };
  });
</script>

<a class="skip-link" href="#story">Skip to the story</a>
<header class="site-header">
  <div class="nav-inner wrap">
    <a class="wordmark" href="#top" aria-label="Against the Odds, back to top"><span class="ball-mark" aria-hidden="true">✳</span> AGAINST THE ODDS<span class="wordmark-dot">.</span></a>
    <nav aria-label="Story chapters">{#each navigation as item, i}<a href="#{item.id}" aria-label="0{i + 1} {item.label}" class:active={chapter === item.id} aria-current={chapter === item.id ? 'location' : undefined}><span>0{i + 1}</span>{item.label}<b class="nav-short-label" aria-hidden="true">{item.short}</b></a>{/each}</nav>
    <a class="nav-end" href="#takeaway" aria-current={chapter === 'takeaway' ? 'location' : undefined}>The takeaway</a>
  </div>
  <div class="reading-progress" style:width="{progress}%"></div>
</header>
<main id="top" class="story-main">
  <section class="opening wrap" aria-labelledby="story-title">
    <div class="opening-copy">
      <h1 id="story-title">How did the Knicks win it all <em>against the odds?</em></h1>
      <p class="opening-deck">In the 2026 NBA Finals, New York beat San Antonio <strong>{data ? nykWins : '—'}–{data ? sasWins : '—'}.</strong></p>
      <p class="opening-description">They entered the Finals as the underdogs. Five games later, they were champions.</p>

      <p class="opening-transition">First, look at what people expected:</p>
    </div>
    <div class="hero-column">
    <a class="hero-graphic" href="#odds-title" aria-label="New York beat San Antonio {data ? nykWins : '—'}–{data ? sasWins : '—'} in the Finals. Scroll to find out how: start with the championship odds">
      <svg class="hero-court" viewBox="0 0 600 660" aria-hidden="true"><defs><pattern id="court-grid" width="28" height="28" patternUnits="userSpaceOnUse"><path d="M28 0H0V28" fill="none" stroke="currentColor" stroke-width=".5" /></pattern></defs><rect width="600" height="660" fill="url(#court-grid)" /><g fill="none" stroke="currentColor" stroke-width="1.5"><rect x="35" y="35" width="530" height="590" rx="2" /><path d="M35 330H565 M200 35V180H400V35 M200 625V480H400V625" /><circle cx="300" cy="330" r="72" /><circle cx="300" cy="180" r="55" /><circle cx="300" cy="480" r="55" /><path d="M68 35V120A232 232 0 0 0 532 120V35 M68 625V540A232 232 0 0 1 532 540V625" /></g></svg>
      <div class="hero-graphic-top"><span>THE FINALS</span><span>2026</span></div>
      <div class="series-result"><span class="series-team">NEW YORK KNICKS</span><div class="series-numbers">{data ? nykWins : '—'}<span>–</span>{data ? sasWins : '—'}</div><span class="series-team rival">SAN ANTONIO SPURS</span></div>
      <div class="hero-graphic-bottom"><span>KNICKS 4 WINS.<br />SPURS 1.</span></div>
      <span class="hero-sticker">NEW YORK.<br />NBA<br />CHAMPIONS.</span>
      <span class="hero-hover" aria-hidden="true"><span>Scroll to find out <span class="hero-hover-arrow">↓</span></span></span>
    </a>
    <a class="hero-cta" href="#odds-title">Scroll to find out! <span aria-hidden="true">↓</span></a>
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
          <h2 id="series-title">Four wins, scraped by with a {margin}-point margin.</h2>
          <p class="series-context">Every game was <strong>within five points in the final five minutes</strong>—a Finals first in 30 years of tracking.</p>
        </div>
        <div class="games-strip">
          {#each data.finals.games as game}
            <article class="game-tile" class:knicks-win={game.winner === 'NYK'} aria-label="Game {game.game}, Knicks {game.nyk_pts}, Spurs {game.sas_pts}">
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
      <header class="chapter-heading wrap"><p class="kicker"><span>01</span> Knicks’ Chemistry</p><h2 id="playmaking-title">Brunson had help.</h2><p class="chapter-deck">The Spurs had more assists. The Knicks had <strong>{net.NYK.summary.assist_pairs} passer-to-scorer connections</strong> to San Antonio’s <strong>{net.SAS.summary.assist_pairs}</strong>.</p></header>
      <div class="wrap comparison-wrap"><NetworkStory data={data.network} steps={networkSteps} bind:scene={networkScene} /></div>
    </section>
    <div class="chapter-transition"><p>Shared playmaking gave New York more than one way to score.<br /><em>When did it pay off?</em></p></div>
    <ScrollChapter id="fourth-quarter" number="02" label="Knicks’ Comebacks" title="The Spurs started strong. The Knicks fought back." intro="San Antonio won every opening quarter. Across the remaining three quarters combined, New York outscored the Spurs in every game." steps={quarterSteps} bind:active={quarterScene}>
      <QuarterStory data={data.quarters} scene={quarterScene} />
    </ScrollChapter>
    <div class="chapter-transition light"><p>While New York was finishing games,<br /><em>San Antonio was missing shots it usually made.</em></p></div>
    <section id="inside-the-arc" class="story-chapter shooting-chapter" aria-labelledby="inside-the-arc-title">
      <header class="chapter-heading wrap">
        <p class="kicker"><span>03</span> Spurs’ Decline</p>
        <h2 id="inside-the-arc-title">Fewer two-pointers went in.</h2>
        <p class="chapter-deck">San Antonio’s two-point shooting fell from <strong>{pct(shooting[0].pct2)} to {pct(shooting[2].pct2)}</strong>. Their two leading regular-season scorers, <strong>Victor Wembanyama and De’Aaron Fox</strong>, also finished below their regular-season shooting marks.</p>
      </header>
      <div class="shooting-overview wrap"><ShootingStory data={data.shooting} shots={data.shots} shotDetails={data.shotDetails} /></div>
    </section>
    <section id="takeaway" class="takeaway-section" aria-labelledby="takeaway-title"><div class="wrap">
      <h2 id="takeaway-title" class="takeaway-question">So why did New York win?</h2>
      <p class="takeaway-lead">New York won {nykWins}–{sasWins}, yet just <strong>{margin} points</strong> separated the teams across the series. The Knicks had more ways to set up a teammate, and twice they found the baskets they needed in the fourth.</p>
      <ul class="takeaway-bottom">
        <li>
          <h3 class="takeaway-term">Chemistry.</h3>
          <p>The Spurs had more assists. The Knicks spread theirs across <strong>{net.NYK.summary.assist_pairs} passer-to-scorer pairs</strong>, compared with San Antonio’s {net.SAS.summary.assist_pairs}.</p>
        </li>
        <li>
          <h3 class="takeaway-term">Comebacks.</h3>
          <p>New York entered the fourth quarter down <strong>{game4.deficit_entering_q4} in Game 4 and {game5.deficit_entering_q4} in Game 5</strong>. The Knicks won both games to close out the series.</p>
        </li>
        <li>
          <h3 class="takeaway-term rival-finding">A Spurs shooting slump.</h3>
          <p>San Antonio made <strong>{pct(shooting[0].pct2)}</strong> of its two-pointers in the regular season. In the Finals, that fell to <strong>{pct(shooting[2].pct2)}</strong>.</p>
        </li>
      </ul>
    </div></section>
    <section id="solutions" class="series-section" aria-labelledby="practice-title">
      <div class="wrap practice-layout">
        <h2 id="practice-title">What can teams learn from the Knicks?</h2>
        <div class="practice-lessons">
          <div>
            <h3>Share the playmaking</h3>
            <p>Give different players a turn running the same play. The more teammates learn each other’s cuts, the easier it is to spot the next pass.</p>
          </div>
          <div>
            <h3>Stay poised under pressure</h3>
            <p>Start a scrimmage down seven, just as New York started the fourth in Game 5. Give players practice reading the clock and deciding when there’s time for one more pass.</p>
          </div>
        </div>
      </div>
    </section>
    <section class="methods-section wrap" aria-labelledby="methods-title">
      <h2 id="methods-title">About the data</h2>
      <div class="methods-grid">
        <div>
          <h3>The data</h3>
          <p>NBA.com statistics for 2025–26. The three main charts cover Finals Games 1–5, with regular-season and playoff comparisons in the shooting chart.</p>
          <ul class="data-sources">
            <li><a href="https://www.nba.com/stats">NBA.com Stats — game, player, and team statistics</a></li>
            {#each oddsReference.checkpoints as snapshot}
              <li><a href={snapshot.source_url}>{snapshot.label}: {snapshot.source}</a></li>
            {/each}
            <li><a href="https://www.nba.com/news/2026-nba-finals-prove-historically-clutch">NBA.com — historical context on the close Finals games</a></li>
          </ul>
        </div>
      </div>
      <div class="closer-look" aria-labelledby="closer-look-title">
        <h2 id="closer-look-title">A Closer Look</h2>
        <details id="appendix-odds" class="source-notes">
          <summary>How the championship odds became probabilities</summary>
          <p>Each checkpoint uses one matched BetMGM table or column for every team shown.
            For positive American odds, implied probability = 100 ÷ (odds + 100).
            For negative odds, it is |odds| ÷ (|odds| + 100).
            Percentages include bookmaker margin, so the field can sum to more than 100%.
            They are market prices, rounded to one decimal place.</p>
          <p>The field narrows from 30 teams to 16 to 2. These snapshots describe expectations at each stage;
            they do not measure why a team won. Equal prices share a rank.</p>
        </details>
        <details id="appendix-connections" class="source-notes">
          <summary>How passing connections are counted</summary>
          <p>Finals Games 1–5 · Tracked assists: Knicks {net.NYK.summary.total_ast}, Spurs {net.SAS.summary.total_ast}. A connection is one passer-to-scorer pair with at least one tracked assist.</p>
          <p>The first finding shows every connection as a faint web and outlines the players with at least five assists. Repeated partnerships and Assist concentration draw only the connections they describe. In Assist concentration, the maps highlight each team’s five highest-assist connections, with their combined share of tracked assists reported above. Ties are ordered alphabetically by passer, then scorer; selecting a different tied connection would not change the percentage.</p>
        </details>
        <details id="appendix-explore" class="source-notes">
          <summary>How the Explore players view works</summary>
          <p>Selecting a portrait from any story view switches to Explore players and opens the player’s assist details. Hovering in a story view preserves its highlighted connections. The map draws one direction at a time; select a teammate’s group of basketballs to isolate that directed connection. Each basketball represents one assist; basketballs are grouped by teammate. Switch between assists made and received, then select a group to isolate that connection. Team totals and percentages stay fixed while a player is selected. Portrait positions are a layout, not actual locations on the court.</p>
        </details>
        <details id="appendix-shooting" class="source-notes">
          <summary>How the shooting charts and shot map work</summary>
          <p>Each mark is one Spurs two-point attempt at its NBA.com shot-chart location. Green circles are made shots; orange crosses are misses. Marks can overlap. Hover over a coloured mark for its shooter, shot type, game, and time remaining in the quarter. This is game time, not time remaining on the shot clock.</p>
          <p>Select Regular season, All playoffs, or Finals only to change the map. All playoffs includes the Finals. Selecting Spurs overall, De’Aaron Fox, or Victor Wembanyama filters the map to that team or player. In Regular season, only attempts against the Knicks are coloured and interactive; other opponents remain grey context. All playoff and Finals attempts are interactive.</p>
          <p>Select a shot to keep its details open and highlight that shooter’s attempts across every zone in the current map. Other players fade. The comparison below uses the selected shooter’s two-point attempts from the same NBA court zone against all opponents, including in the regular season. Percentages are made shots divided by attempts, with both counts shown. Small samples can vary widely. Clear selected shot restores the map.</p>
          <p>The three line charts also use made shots divided by attempts, across all opponents in each stage. They share a 20–80% vertical scale and remain visible when the map is filtered. Scroll over the court or use + and − to zoom from 1× to 8×; drag to pan. A disabled zoom control marks the limit. With the court focused, arrow keys browse shots, Enter selects, and Escape clears the selection.</p>
        </details>
        <details class="source-notes">
          <summary>Dataset notes</summary>
          {#each [data.network, data.quarters, data.shooting] as dataset}<p>{dataset.meta.notes}</p>{/each}
          <p><strong>Championship odds:</strong> {oddsReference.method}</p>
          {#each oddsReference.checkpoints as snapshot}<p><strong>{snapshot.label} · {snapshot.date_label}:</strong> {snapshot.source_note}</p>{/each}
        </details>
      </div>
    </section>
  {/if}
</main>
<footer class="site-footer wrap"><div><a class="wordmark" href="#top">AGAINST THE ODDS.</a><p>A CSC316 Data Story · Final Project Submission</p></div><p>Yanki Cer · Enver Azad Chowdhury<br />Tahmid Wasif Zaman · Stefan Ateljevic</p><a href="#top">Back to top ↑</a></footer>
