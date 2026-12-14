(() => {
  // Anchor ids are shared across the localized homepages.
  const languageLinks = document.querySelectorAll('a.lang-btn');
  function updateLanguageFragments() {
    const fragment = location.hash.slice(1);
    const hash = fragment && document.getElementById(fragment) ? location.hash : '';
    languageLinks.forEach((link) => { link.hash = hash; });
  }
  updateLanguageFragments();
  window.addEventListener('hashchange', updateLanguageFragments);

  const carousel = document.querySelector('.info-list');
  const controls = document.querySelector('.article-carousel-controls');
  const cards = [...carousel.querySelectorAll('.article-link')];
  const dots = [...controls.querySelectorAll('.carousel-dot')];
  if (cards.length < 2) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let active = 0;
  let timer;
  let touchStartX = 0;

  function showArticle(index) {
    active = (index + cards.length) % cards.length;
    cards.forEach((card, position) => {
      card.classList.toggle('is-active', position === active);
    });
    dots.forEach((dot, position) => {
      const selected = position === active;
      dot.classList.toggle('is-active', selected);
      dot.setAttribute('aria-current', String(selected));
    });
  }

  function stopTimer() {
    window.clearInterval(timer);
  }

  function startTimer() {
    stopTimer();
    if (document.hidden || reducedMotion.matches ||
      carousel.matches(':focus-within') || controls.matches(':focus-within')) return;
    timer = window.setInterval(() => showArticle(active + 1), 5500);
  }

  controls.querySelector('.carousel-prev').addEventListener('click', () => {
    showArticle(active - 1);
    startTimer();
  });
  controls.querySelector('.carousel-next').addEventListener('click', () => {
    showArticle(active + 1);
    startTimer();
  });
  dots.forEach((dot, index) => dot.addEventListener('click', () => {
    showArticle(index);
    startTimer();
  }));

  [carousel, controls].forEach((region) => {
    region.addEventListener('mouseenter', stopTimer);
    region.addEventListener('mouseleave', startTimer);
    region.addEventListener('focusin', stopTimer);
    region.addEventListener('focusout', () => window.setTimeout(startTimer, 0));
  });
  carousel.addEventListener('touchstart', (event) => {
    touchStartX = event.changedTouches[0].clientX;
    stopTimer();
  }, { passive: true });
  carousel.addEventListener('touchend', (event) => {
    const distance = event.changedTouches[0].clientX - touchStartX;
    if (Math.abs(distance) > 45) showArticle(active + (distance < 0 ? 1 : -1));
    startTimer();
  }, { passive: true });
  carousel.addEventListener('touchcancel', startTimer);
  document.addEventListener('visibilitychange', startTimer);
  reducedMotion.addEventListener('change', startTimer);

  showArticle(0);
  carousel.classList.add('carousel-ready');
  controls.hidden = false;
  startTimer();
})();
