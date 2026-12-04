/*
 * Shared scroll-reveal transitions and desktop sticky header polish
 * for Discount Peptides (index, suppliers, about, privacy). (v2)
 */
(function () {
  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var observer = null;

  function showEl(el) {
    el.classList.add('is-visible');
    el.dataset.revealDone = '1';
  }

  function ensureObserver() {
    if (observer || reducedMotion || typeof IntersectionObserver === 'undefined') return observer;
    observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          showEl(entry.target);
          observer.unobserve(entry.target);
        }
      });
    }, {
      threshold: 0.08,
      rootMargin: '0px 0px -36px 0px'
    });
    return observer;
  }

  window.dpObserveReveals = function (root) {
    var scope = root || document;
    var nodes = scope.querySelectorAll('.reveal:not([data-reveal-bound])');
    if (!nodes.length) return;
    if (reducedMotion || typeof IntersectionObserver === 'undefined') {
      nodes.forEach(function (el) {
        el.dataset.revealBound = '1';
        showEl(el);
      });
      return;
    }
    var obs = ensureObserver();
    nodes.forEach(function (el) {
      el.dataset.revealBound = '1';
      obs.observe(el);
    });
  };

  function initStickyHeader() {
    var sticky = document.querySelector('.bc-sticky-nav');
    if (!sticky) return;
    var isScrolled = false;
    function onScroll() {
      var y = window.scrollY;
      if (!isScrolled && y > 120) {
        isScrolled = true;
        sticky.classList.add('is-scrolled');
      } else if (isScrolled && y < 20) {
        isScrolled = false;
        sticky.classList.remove('is-scrolled');
      }
    }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  function boot() {
    initStickyHeader();
    window.dpObserveReveals(document);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
