/* Page switching and back/forward history. */

let pageHistory = [],
  pageHistoryIndex = -1,
  historyMove = false;

function updateHistoryButtons() {
  const back = $('#appNavBack'),
    next = $('#appNavForward');
  if (back) back.disabled = pageHistoryIndex <= 0;
  if (next) next.disabled = pageHistoryIndex < 0 || pageHistoryIndex >= pageHistory.length - 1;
}

function movePageHistory(delta) {
  const next = pageHistoryIndex + delta;
  if (next < 0 || next >= pageHistory.length) return;
  pageHistoryIndex = next;
  historyMove = true;
  switchPage(pageHistory[next]);
  historyMove = false;
  updateHistoryButtons();
}

/** Sub-pages highlight their parent entry in the top navigation. */
const NAV_PARENT = {
  'actor-detail': 'actors',
  'actor-create': 'actors',
  'work-view': 'history',
  'work-detail': 'history'
};

/** What to (re)render when a page becomes visible. */
const PAGE_RENDERERS = {
  'work-detail': () => setTimeout(initWorkTabs, 0),
  player: () => setTimeout(playerBind, 0),
  history: () => renderHistoryPage(),
  actors: () => renderActorPage(),
  'relation-browser': () => renderRelationBrowser(),
  wre: () => setTimeout(wreRender, 0),
  collab: () => renderCollabPage(),
  stories: () => renderStoriesPage(),
  import: () => renderImportPreview(),
  templates: () => renderTemplatesPage(),
  system: () => renderSystemPage(),
  settings: () => renderSettingsPage(),
  cleanup: () => renderCleanupPage(),
  attributes: () => renderAttributeCenter(),
  audit: () => renderAuditRows()
};

/** Show one page, update nav state and the back/forward history. */
function switchPage(page) {
  if (!page || !document.getElementById('page-' + page)) return;
  const current = document.querySelector('.workspace-page.active')?.id?.replace('page-', '') || '';
  if (!historyMove && current !== page) {
    if (pageHistoryIndex < 0 && current) {
      pageHistory = [current];
      pageHistoryIndex = 0;
    }
    pageHistory = pageHistory.slice(0, pageHistoryIndex + 1);
    pageHistory.push(page);
    pageHistoryIndex = pageHistory.length - 1;
  }
  document.body.classList.toggle('actor-detail-active', page === 'actor-detail');
  document.querySelector('.app')?.classList.toggle('player-wide', page === 'player');
  $$('.workspace-page').forEach(p => {
    const on = p.id === 'page-' + page;
    p.classList.toggle('active', on);
    p.hidden = !on;
  });
  const navPage = NAV_PARENT[page] || page;
  $$('[data-page]').forEach(b => b.classList.toggle('active', b.dataset.page === navPage));
  $$('.app-nav-trigger').forEach(trigger => {
    const group = trigger.closest('.app-nav-group');
    trigger.classList.toggle('active', !!group?.querySelector(`[data-page="${navPage}"]`));
  });
  const onEnter = PAGE_RENDERERS[page];
  if (onEnter) onEnter();
  updateHistoryButtons();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
