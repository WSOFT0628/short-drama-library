/* Settings page. */

function renderSettingsPage() {
  if (!$('#settingTheme')) return;
  $('#settingTheme').value = settings.theme || 'light';
  $('#settingFavFirst').checked = !!settings.favorite_first;
  $('#settingAutoTraditionalNames').checked = settings.auto_traditional_names !== false;
  $('#settingDefaultMode').value = settings.default_mode || 'full';
  $('#settingDefaultConv').value = settings.default_conv || 'none';
  $('#settingAutoHistory').checked = settings.auto_history !== false;
  $('#settingQuickActors').checked = settings.quick_actors !== false;
  $('#settingRestoreDraft').checked = settings.restore_draft !== false;
  $('#settingResetAfterCopy').checked = !!settings.reset_after_copy;
  $('#settingWorkView').value = settings.work_view || 'cards';
  $('#settingBackupImages').checked = settings.backup_images !== false;
}

function applySettingsToHome() {
  mode = settings.default_mode || 'full';
  conv = settings.default_conv || 'none';
  $$('#mode button').forEach(b => b.classList.toggle('active', b.dataset.v === mode));
  $$('#conv button').forEach(b => b.classList.toggle('active', b.dataset.v === conv));
  document.body.classList.toggle('dark', settings.theme === 'dark');
  renderQuickActors();
  update();
}
