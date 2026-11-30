<script>
  import { format } from 'd3';
  let { shot, detail, comparison, onreplay, onclear } = $props();
  const pct = format('.1%');
  const stageLabel = stage => stage === 'Regular Season' ? 'Regular season' : stage === 'Playoffs' ? 'All playoffs' : 'Finals only';
  const zoneLabel = zone => zone === 'In The Paint (Non-RA)' ? 'Paint outside the restricted area' : zone;
</script>

<section class="shot-inspector" class:has-selection={shot != null} aria-label="Selected shot and same-zone comparison" aria-live="polite">
  {#if shot}
    <div class="shot-inspector-heading">
      <div>
        <p class="shot-inspector-kicker">Selected shot · Illustrative shot path</p>
        <h4>{shot.player} <span class={shot.made ? 'shot-made-text' : 'shot-missed-text'}>{shot.made ? 'Made' : 'Missed'}</span></h4>
      </div>
      <div class="shot-inspector-actions">
        <button type="button" onclick={onreplay}>Replay illustration</button>
        <button type="button" onclick={onclear}>Clear selection</button>
      </div>
    </div>
    {#if detail}
      <p class="shot-inspector-event">{detail.shotType}{comparison?.distance != null ? ` · ${comparison.distance} ft` : ''}<br />{detail.game} · {detail.gameTime}</p>
    {/if}
    {#if comparison}
      <div class="shot-zone-comparison">
        <h5>How did {shot.player} shoot from this zone?</h5>
        <p class="shot-zone-label">{zoneLabel(comparison.zone)} · Two-point attempts against all opponents</p>
        <ol class="shot-zone-stages">
          {#each comparison.rows as row}
            <li class:is-shot-stage={row.stage === comparison.stage}>
              <p class="shot-zone-stage-name">{stageLabel(row.stage)}</p>
              <strong>{row.pct == null ? '—' : pct(row.pct)}</strong>
              <span>{row.made} / {row.attempts} made</span>
              <div class="shot-zone-bar" aria-hidden="true"><div style:width="{(row.pct ?? 0) * 100}%"></div></div>
            </li>
          {/each}
        </ol>
        <p class="shot-zone-footnote">All playoffs includes the Finals. Percentages use the same 0–100% scale; small samples can vary widely.</p>
      </div>
    {:else}
      <p class="shot-zone-footnote">Court-zone comparisons are unavailable for this shot.</p>
    {/if}
  {:else}
    <div class="shot-inspector-empty">
      <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="18" /><path d="M6 24H42M24 6V42M12 10C30 19 30 29 12 38M36 10C18 19 18 29 36 38" /></svg>
      <h4>Take a closer look at a shot.</h4>
      <p>Select a mark on the court to play its illustration and compare the shooter’s accuracy from the same zone.</p>
    </div>
  {/if}
</section>
