<script>
  import { flushSync, onMount } from 'svelte';
  import { json, max, scaleLinear } from 'd3';
  import dataUrl from '../data/processed/pass_network.json?url';
  import TeamNetwork from './TeamNetwork.svelte';
  import './playmaking.css';

  const teams = [
    { id: 'NYK', city: 'New York', name: 'Knicks', color: '#1253a1', light: '#e3effc' },
    { id: 'SAS', city: 'San Antonio', name: 'Spurs', color: '#465664', light: '#e9edf0' },
  ];

  const views = [{ id: 'both', name: 'Both teams' }, ...teams];

  let view = $state('both');
  let data = $state(null);
  let error = $state(false);
  let minimum = $state(1);
  let assistMax = $derived(data ? max(teams.flatMap(({ id }) => data.teams[id].links), (link) => link.ast) : 1);
  let strokeWidth = $derived(scaleLinear().domain([1, assistMax]).range([1, 5]));

  function changeView(nextView) {
    if (nextView === view) return;

    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      view = nextView;
      return;
    }

    document.startViewTransition(() => {
      flushSync(() => { view = nextView; });
    });
  }

  onMount(() => {
    const request = new AbortController();
    json(dataUrl, { signal: request.signal })
      .then((result) => { data = result; })
      .catch(() => { if (!request.signal.aborted) error = true; });
    return () => request.abort();
  });
</script>

<header class="masthead">
  <div class="page-width masthead-inner">
    <span>CSC316 <span class="masthead-divider">/</span> NBA Finals</span>
    <span>Sketch 15 · Prototype V1</span>
  </div>
</header>

<main class="page-width">
  <div class="hero">
    <p class="eyebrow">2026 Finals · Playmaking</p>
    <h1>The Knicks shared<br class="desktop-break" /> the playmaking</h1>
    {#if data}
      <p class="lede">Across the Finals, the Knicks recorded assists across
        <strong>{data.teams.NYK.summary.assist_pairs} passer-to-scorer connections</strong>
        to the Spurs’ <strong>{data.teams.SAS.summary.assist_pairs}</strong>.
        San Antonio still finished with more tracked assists, {data.teams.SAS.summary.total_ast} to {data.teams.NYK.summary.total_ast}.</p>
    {/if}
  </div>

  {#if error}
    <p class="notice" role="alert">Couldn’t load the Finals passing data. Reload the page to try again.</p>
  {:else if !data}
    <p class="notice" role="status">Loading the Finals passing data…</p>
  {:else}
    <section aria-labelledby="network-title">
      <div class="chart-toolbar">
        <div>
          <h2 id="network-title">Who assisted whom?</h2>
          <p>Arrows run from passer to scorer. Thicker lines mean more assists.</p>
        </div>
        <div class="chart-controls">
          <div class="view-options" role="group" aria-label="Team view">
            {#each views as option (option.id)}
              <button type="button" aria-pressed={view === option.id} onclick={() => changeView(option.id)}>
                {option.name}
              </button>
            {/each}
          </div>
          <label class="filter">
            Minimum assists per pair
            <select bind:value={minimum}>
              {#each Array.from({ length: assistMax }, (_, i) => i + 1) as value}
                <option {value}>{value}+</option>
              {/each}
            </select>
          </label>
        </div>
      </div>

      <div class="team-grid" class:single-team={view !== 'both'}>
        {#each teams as team (team.id)}
          <div hidden={view !== 'both' && view !== team.id} style:view-transition-name="network-{team.id}">
            <TeamNetwork {team} network={data.teams[team.id]} {minimum} {strokeWidth} />
          </div>
        {/each}
      </div>
      <details class="source">
        <summary>Source and definitions</summary>
        <p>{data.meta.notes}</p>
        <p>Each connection is directional. An assist in the reverse direction counts as a separate connection. The filters change which links appear, while the team and player totals always cover the full series.</p>
        <p>Tracking data from {data.meta.source} ({data.meta.season}). Player portraits from NBA.com.</p>
      </details>
    </section>
  {/if}
</main>
