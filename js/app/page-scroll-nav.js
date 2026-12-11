/* Header navigation behaviour. */

/** Brand → home, nav dropdowns, and the floating scroll-to-top/bottom buttons. */
function initPageScrollNav() {
  const q = (s, r = document) => r.querySelector(s),
    qa = (s, r = document) => Array.from(r.querySelectorAll(s));
  function home() {
    const b = q('.workspace-nav [data-page="home"]');
    if (b) b.click();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  const brand = q('#brandHomeBtn');
  if (brand) {
    brand.onclick = home;
    brand.onkeydown = e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        home();
      }
    };
  }
  function close(except) {
    qa('.app-nav-group.open').forEach(g => {
      if (g !== except) g.classList.remove('open');
    });
  }
  qa('.app-nav-trigger').forEach(
    btn =>
      (btn.onclick = e => {
        e.preventDefault();
        e.stopPropagation();
        const g = btn.closest('.app-nav-group'),
          o = !g.classList.contains('open');
        close(g);
        g.classList.toggle('open', o);
        // On phones the menu is a fixed sheet: place it right under the nav row.
        g.querySelector('.app-nav-menu')?.style.setProperty(
          '--nav-menu-top',
          `${btn.getBoundingClientRect().bottom + 6}px`
        );
      })
  );
  const phoneNav = window.matchMedia('(max-width: 800px)');
  const closeOnPhone = () => phoneNav.matches && close();
  q('.app-nav')?.addEventListener('scroll', closeOnPhone, { passive: true });
  window.addEventListener('scroll', closeOnPhone, { passive: true });
  document.addEventListener('click', e => {
    if (!e.target.closest('.app-nav-group')) close();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') close();
  });
  qa('.app-nav-menu button').forEach(b => b.addEventListener('click', () => close()));
  function active() {
    const p = q('.workspace-page.active')?.id?.replace('page-', '');
    qa('.app-nav-group').forEach(g =>
      g.classList.toggle('child-active', !!p && !!g.querySelector(`[data-page="${p}"]`))
    );
  }
  document.addEventListener('click', e => {
    if (e.target.closest('[data-page]')) setTimeout(active, 0);
  });
  active();
  const up = q('#toTop'),
    down = q('#toBottom');
  function pos() {
    const max = Math.max(0, document.documentElement.scrollHeight - innerHeight),
      y = scrollY || 0,
      t = 18;
    if (max <= t) {
      up.hidden = down.hidden = true;
    } else if (y <= t) {
      up.hidden = true;
      down.hidden = false;
    } else if (y >= max - t) {
      up.hidden = false;
      down.hidden = true;
    } else {
      up.hidden = down.hidden = false;
    }
  }
  up.onclick = () => scrollTo({ top: 0, behavior: 'smooth' });
  down.onclick = () => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
  addEventListener('scroll', pos, { passive: true });
  addEventListener('resize', pos);
  new MutationObserver(() => requestAnimationFrame(pos)).observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['class', 'style']
  });
  pos();
}
