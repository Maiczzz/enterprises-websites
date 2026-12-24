// Photo galleries: the arrows under the picture, swiping, and the "2 / 3" counter.
for (const gallery of document.querySelectorAll('.gallery:has(.arrows)')) {
  const strip = gallery.querySelector('.strip'), count = gallery.querySelector('.count');
  const total = strip.children.length;
  let index = 0, settled;
  const show = (i) => {
    index = i;
    const label = `${i + 1} / ${total}`;
    if (count.textContent !== label) count.textContent = label;
  };
  // Clicks count from the photo asked for, not the one still sliding past, so quick clicks add up.
  gallery.addEventListener('click', (e) => {
    const by = Number(e.target.closest('[data-slide]')?.dataset.slide);
    if (!by) return;
    show((index + by + total) % total); // after the last photo comes the first
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    strip.scrollTo({ left: index * strip.clientWidth, behavior: calm ? 'auto' : 'smooth' });
  });
  // After a swipe, read the position once the photo has stopped.
  strip.addEventListener('scroll', () => {
    clearTimeout(settled);
    settled = setTimeout(() => show(Math.round(strip.scrollLeft / strip.clientWidth)), 120);
  }, { passive: true });
}
