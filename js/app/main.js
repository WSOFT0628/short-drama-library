/**
 * Startup sequence. Every module above only declares functions and state;
 * this file decides when things run.
 */
function runStartupStep(name, fn) {
  try {
    fn();
  } catch (err) {
    console.error('[startup] ' + name + ' failed:', err);
  }
}

// 1) Global listeners that must exist before the page is ready (order matters).
bindWorkSourceListeners();
bindAuditListeners();
initPageScrollNav();
bindCastEditorListeners();

// 2) Page initialisation once the DOM is parsed.
function startApp() {
  runStartupStep('home overview', libraryInit);
  safeBoot();
  runStartupStep('storage meter', storageInit);
  runStartupStep('library paging', initLibraryPaging);
  runStartupStep('smart paste guide', initSmartPasteGuide);
  runStartupStep('ranking migration', initRankingMigration);
}
if (document.readyState === 'loading')
  document.addEventListener('DOMContentLoaded', startApp, { once: true });
else startApp();
