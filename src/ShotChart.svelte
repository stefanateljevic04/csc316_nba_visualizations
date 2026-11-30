<script>
  import { Delaunay, select, zoom, zoomIdentity } from 'd3';
  import { tick } from 'svelte';
  import { shotDetail, shotLayers, selectedShotComparison } from './shot-chart-data.js';
  import ShotInspector from './ShotInspector.svelte';
  // Receives the FILTERED shots (selected stage and player) from ShootingStory; it owns no filter state.
  // Coordinates are NBA.com LOC_X / LOC_Y in tenths of a foot, basket at (0, 0), y away from the baseline.
  let { shots, shotData = null, details = null, available = true, title, stageLabel, focusOpponent = null } = $props();
  let layers = $derived(shotLayers(shots, details, focusOpponent));
  let made = $derived(layers.focus.filter(d => d.made).length);
  // Thousands of regular-season marks overlap, so larger samples are drawn more transparently.
  let opacity = $derived(layers.focus.length > 1500 ? .45 : layers.focus.length > 500 ? .65 : .9);
  let size = $derived(layers.focus.length > 1500 ? 3 : 4.5);

  // Hover: the pointer picks the nearest shot (within 2 ft), so dense, overlapping marks stay reachable.
  let courtSvg = $state();
  let courtPlot = $state();
  let courtWrap = $state();
  const courtBounds = [[-252, -55], [252, 265]];
  const minZoom = 1, maxZoom = 4;
  let courtTransform = $state(zoomIdentity);
  let isPanning = $state(false);
  let zoomBehavior;
  let atMinZoom = $derived(courtTransform.k <= minZoom + 1e-6);
  let atMaxZoom = $derived(courtTransform.k >= maxZoom - 1e-6);
  let tooltipWidth = $state(0);
  let tooltipHeight = $state(0);
  let hovered = $state(null);
  let selectedId = $state(null);
  let keyboardIndex = $state(-1);
  let selectedShot = $derived(layers.focus.find(shot => shot.id === selectedId) ?? null);
  let selectedDetail = $derived(selectedShot ? shotDetail(details, selectedId) : null);
  let comparison = $derived(selectedShot ? selectedShotComparison(shotData, details, selectedId) : null);
  let zoneShotIds = $derived(new Set(comparison?.shotIds ?? []));
  let delaunay = $derived(Delaunay.from(layers.focus, d => d.x, d => d.y));
  let detail = $derived(hovered ? shotDetail(details, hovered.shot.id) : null);
  let tooltipLeft = $derived(hovered ? Math.min(Math.max(hovered.left, tooltipWidth / 2 + 4), hovered.width - tooltipWidth / 2 - 4) : 0);
  let tooltipBelow = $derived(hovered ? hovered.top < tooltipHeight + 16 : false);
  $effect(() => { layers; hovered = null; selectedId = null; keyboardIndex = -1; });
  $effect(() => {
    if (!courtSvg) return;
    const svg = select(courtSvg);
    zoomBehavior = zoom()
      .scaleExtent([minZoom, maxZoom])
      .extent(courtBounds)
      .translateExtent(courtBounds)
      .clickDistance(4)
      .on('start', event => { isPanning = ['mousedown', 'touchstart'].includes(event.sourceEvent?.type); hovered = null; })
      .on('zoom', event => { courtTransform = event.transform; hovered = null; })
      .on('end', () => { isPanning = false; });
    svg.call(zoomBehavior).on('dblclick.zoom', null);
    return () => { svg.on('.zoom', null); };
  });

  function changeZoom(factor) {
    if (courtSvg && zoomBehavior) select(courtSvg).call(zoomBehavior.scaleBy, factor);
  }

  async function revealShot(shot) {
    const [x, y] = courtTransform.apply([shot.x, shot.y]);
    if (zoomBehavior && (x < -240 || x > 240 || y < -43 || y > 253)) {
      select(courtSvg).call(zoomBehavior.translateTo, shot.x, shot.y);
      await tick();
    }
  }

  function positionFor(shot) {
    const ctm = courtPlot?.getScreenCTM();
    if (!ctm) return null;
    const mark = new DOMPoint(shot.x, shot.y).matrixTransform(ctm);
    const box = courtWrap.getBoundingClientRect();
    return { shot, left: mark.x - box.left, top: mark.y - box.top, width: box.width };
  }

  function hitAt(event) {
    const ctm = courtPlot?.getScreenCTM();
    if (!ctm || !layers.focus.length) return null;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(ctm.inverse());
    const shot = layers.focus[delaunay.find(point.x, point.y)];
    const hitRadius = (event.pointerType === 'touch' ? 20 : 12) / Math.hypot(ctm.a, ctm.b);
    return Math.hypot(shot.x - point.x, shot.y - point.y) <= hitRadius ? positionFor(shot) : null;
  }
  function selectShot(shot) {
    selectedId = shot.id;
    keyboardIndex = layers.focus.findIndex(item => item.id === shot.id);
    hovered = null;
  }
  function clearSelection() { selectedId = null; hovered = null; }
  function selectAt(event) {
    const hit = hitAt(event);
    if (hit) selectShot(hit.shot);
  }
  async function navigateShots(event) {
    if (event.key === '+' || event.key === '=') { event.preventDefault(); changeZoom(1.25); return; }
    if (event.key === '-') { event.preventDefault(); changeZoom(1 / 1.25); return; }
    if (event.key === 'Escape') { clearSelection(); return; }
    if (!layers.focus.length) return;
    if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      const direction = ['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : -1;
      keyboardIndex = keyboardIndex < 0 ? (direction > 0 ? 0 : layers.focus.length - 1) : (keyboardIndex + direction + layers.focus.length) % layers.focus.length;
      await revealShot(layers.focus[keyboardIndex]);
      hovered = positionFor(layers.focus[keyboardIndex]);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const shot = layers.focus[Math.max(0, keyboardIndex)];
      await revealShot(shot);
      selectShot(shot);
    }
  }
  const miss = (x, y, s = 4) => `M${x - s},${y - s}L${x + s},${y + s}M${x + s},${y - s}L${x - s},${y + s}`;
</script>

<figure class="shooting-shots" aria-labelledby="shooting-shots-title">
  <h3 id="shooting-shots-title" aria-describedby={focusOpponent ? 'shooting-matchup-note' : undefined}>{title}{focusOpponent ? '*' : ''}</h3>
  {#if available}
    <p class="shooting-shots-status" aria-live="polite">{stageLabel}{focusOpponent ? ' vs Knicks' : ''}: {layers.focus.length.toLocaleString()} two-point attempts, <strong class="shot-made-text">{made.toLocaleString()} made</strong> and <strong class="shot-missed-text">{(layers.focus.length - made).toLocaleString()} missed</strong>.</p>
    <div class="shooting-shots-legend" aria-hidden="true">
      <span><svg viewBox="-6 -6 12 12"><circle class="shot-made" r="4.5" /></svg><strong class="shot-made-text">Made</strong></span>
      <span><svg viewBox="-6 -6 12 12"><path class="shot-missed" d={miss(0, 0, 4)} /></svg><strong class="shot-missed-text">Missed</strong></span>
      {#if focusOpponent}
        <span class="shot-context-key"><svg viewBox="-6 -6 12 12"><circle r="3" /></svg>Other opponents · {layers.context.length.toLocaleString()} attempts</span>
      {/if}
    </div>
    <p class="shot-interaction-hint" id="shot-interaction-hint">{selectedShot && comparison ? 'Highlighted: this player’s shots from the same zone in the current view.' : 'Select a coloured shot to explore its details and compare shooting from the same zone.'}<span class="sr-only"> Use arrow keys to move between shots, Enter to select, and Escape to clear.</span></p>
    <p class="court-navigation-hint" id="court-navigation-hint">Scroll to zoom · Drag to pan · 1–4× zoom<span class="sr-only"> Plus and minus keys also zoom the court.</span></p>
    <div class="shooting-court-wrap" bind:this={courtWrap}>
    <div class="court-zoom-controls" role="group" aria-label="Court zoom">
      <button type="button" aria-label="Zoom out court" title={atMinZoom ? 'Minimum zoom (1×)' : 'Zoom out'} disabled={atMinZoom} onclick={() => changeZoom(1 / 1.25)}>−</button>
      <span class="court-zoom-level" aria-label="Court zoom {courtTransform.k.toFixed(1)} times">{courtTransform.k.toFixed(1)}×</span>
      <button type="button" aria-label="Zoom in court" title={atMaxZoom ? 'Maximum zoom (4×)' : 'Zoom in'} disabled={atMaxZoom} onclick={() => changeZoom(1.25)}>+</button>
    </div>
    <svg class="shooting-court" class:is-zoomed={!atMinZoom} class:is-panning={isPanning} bind:this={courtSvg} onpointermove={event => { if (!isPanning) hovered = hitAt(event); }} onclick={selectAt} onkeydown={navigateShots} onpointerleave={() => hovered = null} tabindex="0" aria-describedby="shot-interaction-hint court-navigation-hint" aria-activedescendant={keyboardIndex >= 0 ? `court-shot-${layers.focus[keyboardIndex]?.id}` : undefined} viewBox="-252 -55 504 320" role="listbox" aria-label="Interactive shot court. {title}. {stageLabel}{focusOpponent ? ' vs Knicks' : ''}: {layers.focus.length} two-point attempts on a half court, {made} made and {layers.focus.length - made} missed.{focusOpponent ? ` ${layers.context.length} attempts against other opponents are greyed out and not interactive.` : ''}">
      <defs><clipPath id="shooting-court-clip"><rect x="-252" y="-55" width="504" height="320" /></clipPath></defs>
      <g clip-path="url(#shooting-court-clip)">
      <g class="court-zoom-plot" bind:this={courtPlot} transform={courtTransform.toString()}>
      <rect class="shooting-court-floor" x="-250" y="-47.5" width="500" height="307.5" />
      <g fill="none">
        <!-- Court cropped 26 ft from the baseline (every two-point attempt is inside 24 ft); the bottom line closes it. -->
        <path class="shooting-axis-line" d="M-250 -47.5H250V260H-250Z" />
        <path class="shooting-axis-line" d="M-220 -47.5V92.5A237.5 237.5 0 0 0 220 92.5V-47.5" />
        <path class="shooting-axis-line" d="M-80 -47.5V142.5H80V-47.5M-60 142.5A60 60 0 0 0 60 142.5M-40 -7.5V0A40 40 0 0 0 40 0V-7.5H-40M-30 -7.5H30" />
      </g>
      <g class="shot-context" aria-hidden="true">
        {#each layers.context as shot (shot.id)}
          {#if shot.made}<circle class="shot-made" cx={shot.x} cy={shot.y} r={3 / courtTransform.k} />
          {:else}<path class="shot-missed" style:stroke-width={1.75 / courtTransform.k} d={miss(shot.x, shot.y, 2.55 / courtTransform.k)} />{/if}
        {/each}
      </g>
      <g class="shot-focus" style:opacity={opacity} class:has-shot-selection={selectedShot != null}>
        {#each layers.focus as shot (shot.id)}
          {#if shot.made}<circle id="court-shot-{shot.id}" role="option" aria-selected={selectedId === shot.id} aria-label="{shot.player}, made two-point shot" class="shot-made" class:shot-outside-zone={selectedShot && !zoneShotIds.has(shot.id)} cx={shot.x} cy={shot.y} r={size / courtTransform.k} />
          {:else}<path id="court-shot-{shot.id}" role="option" aria-selected={selectedId === shot.id} aria-label="{shot.player}, missed two-point shot" class="shot-missed" class:shot-outside-zone={selectedShot && !zoneShotIds.has(shot.id)} style:stroke-width={1.75 / courtTransform.k} d={miss(shot.x, shot.y, size * .85 / courtTransform.k)} />{/if}
        {/each}
      </g>
      {#if selectedShot}
        <g class="shot-spotlight" aria-hidden="true">
          <circle class="shot-selected-ring" style:stroke-width={2.5 / courtTransform.k} cx={selectedShot.x} cy={selectedShot.y} r={(size + 5) / courtTransform.k} />
        </g>
      {/if}
      {#if hovered}<circle class="shot-hover-ring" style:stroke-width={2.5 / courtTransform.k} cx={hovered.shot.x} cy={hovered.shot.y} r={(size + 5) / courtTransform.k} />{/if}
      </g>
      </g>
    </svg>
    {#if hovered && hovered.shot.id !== selectedId}
      <div class="shot-tooltip" class:below={tooltipBelow} style:left="{tooltipLeft}px" style:top="{hovered.top}px" bind:clientWidth={tooltipWidth} bind:clientHeight={tooltipHeight} aria-hidden="true">
        <p class="shot-tooltip-head"><strong class={hovered.shot.made ? 'shot-made-text' : 'shot-missed-text'}>{hovered.shot.made ? 'Made' : 'Missed'}</strong>{hovered.shot.player}</p>
        {#if detail}
          <dl>
            <dt>Shot type</dt><dd>{detail.shotType}</dd>
            <dt>Game</dt><dd>{detail.game}</dd>
            <dt>Game time</dt><dd>{detail.gameTime}</dd>
          </dl>
        {/if}
      </div>
    {/if}
    </div>
    <ShotInspector shot={selectedShot} detail={selectedDetail} {comparison} onclear={clearSelection} />
    <p class="shooting-sample-note">Each mark is one two-point attempt, placed at its NBA.com shot-chart location. Hover over a {focusOpponent ? 'coloured ' : ''}mark for its shot type, game, and game time. Shot-clock times are not published per shot, so they are not shown.</p>
    {#if focusOpponent}
      <p id="shooting-matchup-note" class="shooting-sample-note shooting-matchup-note">* Spurs vs Knicks games emphasized. All other games greyed out.</p>
    {/if}
  {:else}
    <p class="shooting-sample-note">Shot locations are not built yet. Run <code>python -m pipeline.extract</code>, then <code>python -m pipeline.transform</code>.</p>
  {/if}
</figure>
