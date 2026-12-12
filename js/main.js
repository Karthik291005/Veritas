(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Footer year */
  var y = document.getElementById('year');
  if (y) y.textContent = new Date().getFullYear();

  /* Sticky header shadow */
  var header = document.querySelector('.site-header');
  function onScroll() { header.classList.toggle('scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Mobile navigation */
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('primary-nav');
  function setNav(open) {
    nav.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  toggle.addEventListener('click', function () { setNav(!nav.classList.contains('open')); });
  nav.addEventListener('click', function (e) { if (e.target.closest('a')) setNav(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('open')) { setNav(false); toggle.focus(); }
  });

  /* Reveal on scroll */
  var reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    reveals.forEach(function (el, i) {
      el.style.transitionDelay = (i % 3) * 70 + 'ms';
      io.observe(el);
    });
  } else {
    reveals.forEach(function (el) { el.classList.add('in'); });
  }

  /* Expandable services */
  document.querySelectorAll('[data-service]').forEach(function (card) {
    var btn = card.querySelector('.service-toggle');
    var total = card.querySelectorAll('.service-list li').length;
    btn.addEventListener('click', function () {
      var open = card.classList.toggle('open');
      btn.setAttribute('aria-expanded', String(open));
      btn.firstChild.nodeValue = open ? 'Show fewer ' : 'View all ' + total + ' services ';
    });
  });

  /* Stat counters */
  var counters = document.querySelectorAll('.count');
  function runCount(el) {
    var target = parseInt(el.getAttribute('data-count'), 10), start = null, dur = 1400;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min((ts - start) / dur, 1);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    }
    el.textContent = '0';
    requestAnimationFrame(step);
  }
  if ('IntersectionObserver' in window && !reduce) {
    var co = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { runCount(en.target); co.unobserve(en.target); }
      });
    }, { threshold: 0.6 });
    counters.forEach(function (c) { co.observe(c); });
  }

  /* ---------- Carousels: slides change every 3 seconds ----------
     Arrows, dots, left / right keys and touch swipe; auto-play pauses on hover or focus.
     The clients strip scrolls continuously with CSS only (see .marquee in style.css). */
  var INTERVAL = 3000;

  function autoplay(root, advance) {
    var timer = null, hover = false, focus = false;
    function sync() {
      if (timer) { clearInterval(timer); timer = null; }
      if (!reduce && !hover && !focus && !document.hidden) timer = setInterval(advance, INTERVAL);
    }
    root.addEventListener('mouseenter', function () { hover = true; sync(); });
    root.addEventListener('mouseleave', function () { hover = false; sync(); });
    root.addEventListener('focusin', function () { focus = true; sync(); });
    root.addEventListener('focusout', function () { focus = false; sync(); });
    document.addEventListener('visibilitychange', sync);
    sync();
    return { restart: sync };
  }

  function swipe(el, prev, next) {
    var x0 = null;
    el.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    el.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) (dx < 0 ? next : prev)();
    }, { passive: true });
    el.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { prev(); } else if (e.key === 'ArrowRight') { next(); }
    });
  }

  /* Our Ethos (home hero) */
  document.querySelectorAll('[data-ethos]').forEach(function (root) {
    var slides = Array.prototype.slice.call(root.querySelectorAll('.ethos-slide'));
    var dotsBox = root.querySelector('.ethos-dots');
    if (slides.length < 2 || !dotsBox) return;
    var idx = 0, dots = [], ap;
    function show(i) {
      idx = (i + slides.length) % slides.length;
      slides.forEach(function (s, n) { s.classList.toggle('is-active', n === idx); });
      dots.forEach(function (d, n) { if (n === idx) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
    }
    function step(d) { show(idx + d); if (ap) ap.restart(); }
    slides.forEach(function (s, n) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', 'Show ' + s.querySelector('h2').textContent);
      b.addEventListener('click', function () { show(n); if (ap) ap.restart(); });
      dotsBox.appendChild(b); dots.push(b);
    });
    root.querySelectorAll('[data-dir]').forEach(function (btn) {
      btn.addEventListener('click', function () { step(parseInt(btn.getAttribute('data-dir'), 10)); });
    });
    swipe(root, function () { step(-1); }, function () { step(1); });
    show(0);
    ap = autoplay(root, function () { show(idx + 1); });
  });

  /* Testimonials (services page): endless loop. The first cards are cloned after the last one, so after
     the last slide the track keeps sliding in the same direction into the first slide, then resets silently. */
  document.querySelectorAll('[data-carousel]').forEach(function (root) {
    var viewport = root.querySelector('.tc-viewport');
    var track = root.querySelector('.tc-track');
    var prev = root.querySelector('.tc-prev'), next = root.querySelector('.tc-next');
    var dotsBox = root.querySelector('.tc-dots');
    var cards = Array.prototype.slice.call(track.children);
    var n = cards.length, idx = 0, dots = [], ap;
    cards.slice(0, Math.min(2, n)).forEach(function (c) {
      var k = c.cloneNode(true);
      k.setAttribute('aria-hidden', 'true');
      track.appendChild(k);
    });
    function stepPx() { return cards[0].getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap || 22); }
    function place(animate) {
      track.style.transition = animate ? '' : 'none';
      track.style.transform = 'translateX(' + (-idx * stepPx()) + 'px)';
      if (!animate) { void track.offsetWidth; track.style.transition = ''; }
      var c = ((idx % n) + n) % n;
      dots.forEach(function (d, i) { if (i === c) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
    }
    function move(d) {
      if (d < 0 && idx <= 0) { idx = n; place(false); }
      idx += d; place(true);
    }
    track.addEventListener('transitionend', function (e) {
      if (e.target === track && idx >= n) { idx -= n; place(false); }
    });
    for (var i = 0; i < n; i++) {
      var b = document.createElement('button');
      b.type = 'button'; b.setAttribute('aria-label', 'Show testimonial ' + (i + 1));
      (function (k) { b.addEventListener('click', function () { idx = k; place(true); if (ap) ap.restart(); }); })(i);
      dotsBox.appendChild(b); dots.push(b);
    }
    function step(d) { move(d); if (ap) ap.restart(); }
    prev.addEventListener('click', function () { step(-1); });
    next.addEventListener('click', function () { step(1); });
    swipe(viewport, function () { step(-1); }, function () { step(1); });
    window.addEventListener('resize', function () { place(false); });
    place(false);
    ap = autoplay(root, function () { move(1); });
  });

  /* Leadership "more partners" carousel: shows 3 at a time (2 on tablet, 1 on phone) and keeps moving
     in one direction. The first cards are cloned after the last, then the track resets silently. */
  document.querySelectorAll('[data-pcarousel]').forEach(function (root) {
    var viewport = root.querySelector('.pc-viewport');
    var track = root.querySelector('.pc-track');
    var prev = root.querySelector('.pc-prev'), next = root.querySelector('.pc-next');
    var cards = Array.prototype.slice.call(track.children);
    var n = cards.length, idx = 0, ap;
    if (n < 2) return;
    cards.slice(0, Math.min(3, n)).forEach(function (c) {
      var k = c.cloneNode(true);
      k.setAttribute('aria-hidden', 'true');
      track.appendChild(k);
    });
    function stepPx() { return cards[0].getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap || 22); }
    function place(animate) {
      track.style.transition = animate ? '' : 'none';
      track.style.transform = 'translateX(' + (-idx * stepPx()) + 'px)';
      if (!animate) { void track.offsetWidth; track.style.transition = ''; }
    }
    function move(d) {
      if (d < 0 && idx <= 0) { idx = n; place(false); }
      idx += d; place(true);
    }
    track.addEventListener('transitionend', function (e) {
      if (e.target === track && idx >= n) { idx -= n; place(false); }
    });
    function step(d) { move(d); if (ap) ap.restart(); }
    prev.addEventListener('click', function () { step(-1); });
    next.addEventListener('click', function () { step(1); });
    swipe(viewport, function () { step(-1); }, function () { step(1); });
    window.addEventListener('resize', function () { place(false); });
    place(false);
    ap = autoplay(root, function () { move(1); });
  });

  /* Enquiry form – posts to contact.php; works without JavaScript too */
  var form = document.getElementById('enquiry-form');
  if (form) {
    var status = form.querySelector('.form-status');
    function say(msg, ok) { status.textContent = msg; status.className = 'form-status ' + (ok ? 'ok' : 'err'); }
    form.addEventListener('submit', function (e) {
      var bad = false;
      form.querySelectorAll('[required]').forEach(function (f) {
        var invalid = !f.value.trim() || (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.value.trim()));
        f.classList.toggle('invalid', invalid);
        f.setAttribute('aria-invalid', String(invalid));
        if (invalid && !bad) { f.focus(); bad = true; }
      });
      if (bad) { e.preventDefault(); say('Please complete the highlighted fields with valid details.', false); return; }
      if (!window.fetch || !window.FormData) return;     // fall back to normal form submission
      e.preventDefault();
      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true; say('Sending…', true);
      fetch(form.getAttribute('action'), { method: 'POST', body: new FormData(form), headers: { 'Accept': 'application/json', 'X-Requested-With': 'fetch' } })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok && j.ok, j: j }; }); })
        .then(function (res) {
          if (res.ok) { window.location.href = 'thanks.html'; return; }
          say((res.j && res.j.error) || 'We could not send your enquiry. Please email reachus@veritasol.com or call +91 8096339339.', false);
          btn.disabled = false;
        })
        .catch(function () {
          say('We could not send your enquiry. Please email reachus@veritasol.com or call +91 8096339339.', false);
          btn.disabled = false;
        });
    });
  }
})();
