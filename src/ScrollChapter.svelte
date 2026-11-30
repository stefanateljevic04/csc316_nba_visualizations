<script>
  import { onMount } from 'svelte';
  let { id, number, label, title, intro, steps, active = $bindable(0), children } = $props();
  let section;
  let graphic;
  let canStick = $state(true);
  let graphicTop = $state(132);
  // How far (0–1) the reader has scrolled through each step, for the tracker above the chart.
  let fills = $state([]);
  onMount(() => {
    let frame;
    const placeGraphic = () => {
      const headerHeight = document.querySelector('.site-header')?.getBoundingClientRect().height ?? 76;
      const mobile = innerWidth < 760;
      const gap = mobile ? 28 : 48;
      let height = graphic.getBoundingClientRect().height;
      // On phones leave space for the narrative below the pinned chart as well.
      const available = mobile
        ? innerHeight - headerHeight - gap - Math.max(260, innerHeight * .35)
        : innerHeight - headerHeight - gap - 28;
      const quarterChart = graphic.querySelector('.quarter-story .story-svg');
      if (quarterChart) {
        const chromeHeight = height - quarterChart.getBoundingClientRect().height;
        const chartBudget = Math.floor(available - chromeHeight - 2);
        // Grow the plot within the pinned panel's actual remaining space.
        if (!mobile && chartBudget >= 220) graphic.style.setProperty('--quarter-chart-max', `${chartBudget}px`);
        else graphic.style.removeProperty('--quarter-chart-max');
        height = graphic.getBoundingClientRect().height;
      }
      canStick = height <= available;
      graphicTop = mobile ? headerHeight + gap
        : Math.max(headerHeight + gap, headerHeight + (innerHeight - headerHeight - height) / 2);
    };
    const sizeObserver = new ResizeObserver(placeGraphic);
    sizeObserver.observe(graphic);
    placeGraphic();
    const update = () => {
      frame = null;
      const nodes = [...section.querySelectorAll('[data-story-step]')];
      const target = innerHeight * (innerWidth < 760 ? .78 : .52);
      let closest = 0;
      let distance = Infinity;
      nodes.forEach((node, index) => {
        const bounds = node.getBoundingClientRect();
        const delta = Math.abs(bounds.top + bounds.height / 2 - target);
        if (delta < distance) { closest = index; distance = delta; }
      });
      active = closest;
      fills = nodes.map((node, index) => {
        const top = node.getBoundingClientRect().top;
        const end = nodes[index + 1]?.getBoundingClientRect().top ?? node.getBoundingClientRect().bottom;
        return Math.min(1, Math.max(0, (target - top) / Math.max(1, end - top)));
      });
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('resize', placeGraphic);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('resize', placeGraphic);
      sizeObserver.disconnect();
      cancelAnimationFrame(frame);
    };
  });
</script>

<section {id} class="story-chapter" bind:this={section} aria-labelledby="{id}-title">
  <header class="chapter-heading wrap">
    <p class="kicker"><span>{number}</span> {label}</p>
    <h2 id="{id}-title">{title}</h2>
    {#if intro}<p class="chapter-deck">{intro}</p>{/if}
  </header>
  <div class="chapter-layout wrap" class:graphic-in-flow={!canStick}>
    <div class="story-steps">
      {#each steps as step, i}
        <article class="story-step" class:is-active={active === i} data-story-step={i}>
          <div class="step-copy">
            <h3>{step.title}</h3>
            <p>{step.text}{#if step.emphasis}<strong>{step.emphasis}</strong>{step.tail ?? ''}{/if}</p>
            {#if step.stat}
              {@const marginValue = step.statSentence ? step.stat.match(/[+−-]\d+$/)?.[0] : null}
              <div class="step-stat" class:is-sentence={step.statSentence}>
                {#if marginValue}{step.stat.slice(0, -marginValue.length)}<span class="step-stat-number">{marginValue}</span>{:else}{step.stat}{/if}
                {#if step.caption}<span>{step.caption}</span>{/if}
              </div>
            {/if}
          </div>
        </article>
      {/each}
    </div>
    <div class="sticky-graphic" class:can-stick={canStick} bind:this={graphic} style:--graphic-top="{graphicTop}px">
      <div class="step-tracker" aria-hidden="true" style:--tracker-steps={steps.length}>
        {#each steps as step, i}
          <div class="step-tracker-segment" class:is-current={active === i} class:is-done={(fills[i] ?? 0) >= 1}>
            <span class="step-tracker-label">{step.label ?? `Step ${i + 1}`}</span>
            <span class="step-tracker-track"><span class="step-tracker-fill" style:transform="scaleX({fills[i] ?? 0})"></span></span>
          </div>
        {/each}
      </div>
      {@render children()}
    </div>
  </div>
</section>
