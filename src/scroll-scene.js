// Keep the current explanation until it has left the reading area below the
// pinned chart. Using copy bounds (rather than tall article centres) makes
// these boundaries identical when scrolling down and back up.
export function narrowReadingScene(steps, readingTop, readingBottom) {
  const target = readingTop + Math.min(80, Math.max(0, readingBottom - readingTop) * .25);
  const visible = steps.findIndex(step => step.paragraphBottom > readingTop && step.paragraphTop < readingBottom);
  if (visible >= 0) return { active: visible, target };
  let active = 0;
  for (let index = 1; index < steps.length; index++) {
    if (steps[index].copyTop > target || steps[index - 1].paragraphBottom > readingTop) break;
    active = index;
  }
  return { active, target };
}
