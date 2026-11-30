<script>
  import { shotAnimation } from './shot-animation.js';
  let { shot, detail, comparison, replayKey } = $props();
  let theatre = $state();
  let animation = $derived(shotAnimation({ shotType: detail?.shotType, distance: comparison?.distance, made: shot.made }));
  // Bring the illustration into view only when it is clipped or off screen.
  $effect(() => {
    replayKey;
    if (!theatre) return;
    // Wait until the click's focus handling and the new SVG layout have settled.
    const frame = requestAnimationFrame(() => {
      const rect = theatre.getBoundingClientRect();
      const delta = rect.top < 80 ? rect.top - 80 : Math.max(0, rect.bottom - window.innerHeight + 16);
      if (delta) window.scrollBy({ top: delta, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    });
    return () => cancelAnimationFrame(frame);
  });
</script>

<div class="shot-theatre" bind:this={theatre}>
  {#key replayKey}
    <svg class="shot-theatre-svg" viewBox="0 0 480 210" role="img" aria-label="Stylized {animation.category} animation for {shot.player}. {shot.made ? 'Made, two points.' : 'Missed.'} Based on the recorded shot type and distance." style:--hoop-flight-duration="{animation.durationMs}ms" style:--hoop-arrival="{animation.arrivalMs}ms">
      <defs>
        <radialGradient id="hoop-ball-colour" cx="30%" cy="25%" r="80%"><stop offset="0%" stop-color="#f6bd68" /><stop offset="100%" stop-color="#c76a24" /></radialGradient>
      </defs>
      <rect class="hoop-backdrop" width="480" height="210" rx="10" />
      <path class="hoop-floor" d="M0 180H480V200Q480 210 470 210H10Q0 210 0 200Z" />
      <path class="hoop-floor-line" d="M18 180H462M305 180L320 191H425L440 180" />
      <text class="hoop-category" x="20" y="28">{animation.category.toUpperCase()}</text>
      {#if comparison?.distance != null}<text class="hoop-distance" x="20" y="200">{comparison.distance} ft from the basket</text>{/if}
      <path class="hoop-support" d="M418 66H449V178H427M435 178H462" />
      <rect class="hoop-backboard" x="407" y="42" width="9" height="84" rx="2" />
      <path class="hoop-board-target" d="M404 81H410V108H404" />
      <ellipse class="hoop-rim-back" cx="380" cy="110" rx="25" ry="5" />
      <g class="hoop-net" class:hoop-net-made={shot.made}>
        <path d="M357 110L368 143H392L403 110M365 112L375 143M374 114L383 143M386 114L377 143M395 112L385 143M361 123H399M365 135H395" />
      </g>
      <circle class="hoop-release-marker" cx={animation.startX} cy={animation.startY} r="16" />
      <path class="hoop-flight-guide" d={animation.path} />
      <ellipse class="hoop-ball-shadow" cx={animation.startX} cy="179" rx="12" ry="3">
        <animate attributeName="cx" from={animation.startX} to={animation.endX} dur="{animation.durationMs}ms" fill="freeze" />
        <animate attributeName="rx" values="12;6;10" dur="{animation.durationMs}ms" fill="freeze" />
      </ellipse>
      <g class="hoop-ball-motion">
        <g>
          <circle class="hoop-ball" r="12" />
          <path class="hoop-ball-seams" d="M-12 0H12M0 -12V12M-8 -9Q8 0 -8 9M8 -9Q-8 0 8 9" />
          <animateTransform attributeName="transform" type="rotate" from="0" to="-540" dur="{animation.durationMs}ms" fill="freeze" />
        </g>
        <animateMotion path={animation.path} dur="{animation.durationMs}ms" fill="freeze" />
      </g>
      <circle class="hoop-rest-ball hoop-ball" cx={animation.endX} cy={animation.endY} r="12" />
      <!-- The front rim stays above the ball as it drops through the hoop. -->
      <path class="hoop-rim-front" d="M355 110A25 5 0 0 0 405 110" />
      <g class="hoop-result" class:hoop-result-made={shot.made}>
        <rect x="313" y="10" width="150" height="30" rx="15" />
        <text x="388" y="30" text-anchor="middle">{shot.made ? 'MADE · +2' : 'MISSED'}</text>
      </g>
    </svg>
  {/key}
</div>
