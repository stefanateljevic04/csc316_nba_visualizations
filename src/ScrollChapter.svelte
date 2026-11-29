<script>
  import { onMount } from 'svelte';
  let { id, number, label, title, intro, steps, active = $bindable(0), children } = $props();
  let section;
  let graphic;
  let canStick = $state(true);
  let graphicTop = $state(132);
  onMount(() => {
    let frame;
    const placeGraphic = () => {
      const headerHeight = document.querySelector('.site-header')?.getBoundingClientRect().height ?? 76;
      const mobile = innerWidth < 760;
      const gap = mobile ? 28 : 48;
      const height = graphic.getBoundingClientRect().height;
      // On phones leave space for the narrative below the pinned chart as well.
      const available = mobile
        ? innerHeight - headerHeight - gap - Math.max(260, innerHeight * .35)
        : innerHeight - headerHeight - gap - 28;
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
      {@render children()}
      <div class="scene-progress" aria-label="Story scene {active + 1} of {steps.length}">
        {#each steps as step, i}<span class:current={active === i}></span>{/each}
        <span class="scene-label">Scroll to continue ↓</span>
      </div>
    </div>
  </div>
</section>
