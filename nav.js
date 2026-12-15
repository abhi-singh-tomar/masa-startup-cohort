// Top bar: reading progress, the link for the section on screen, and the mobile menu.
(() => {
  const bar = document.getElementById('progressBar');
  const nav = document.querySelector('.topnav');
  const btn = document.getElementById('menuBtn');
  const list = document.getElementById('navLinks');
  const links = [...list.querySelectorAll('a[href^="#"]:not(.btn)')];

  let ticking = false;
  const onScroll = () => {
    ticking = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? Math.min(scrollY / max, 1) : 0})`;
    nav.classList.toggle('scrolled', scrollY > 8);
    // The active section is the last one whose top has passed a line just under the bar.
    let current = null;
    for (const a of links) {
      const el = document.querySelector(a.getAttribute('href'));
      if (el && !el.closest('[hidden]') && el.getBoundingClientRect().top <= 120) current = a;
    }
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) current = links[links.length - 1];
    if (document.getElementById('apply')?.getBoundingClientRect().top <= 120) current = null;
    links.forEach(a => {
      a.classList.toggle('active', a === current);
      if (a === current) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  const setOpen = open => { list.classList.toggle('open', open); btn.setAttribute('aria-expanded', String(open)); };
  btn.addEventListener('click', () => setOpen(!list.classList.contains('open')));
  list.addEventListener('click', e => { if (e.target.closest('a')) setOpen(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && list.classList.contains('open')) { setOpen(false); btn.focus(); } });
})();
