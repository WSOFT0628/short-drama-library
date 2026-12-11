/* Initial wiring of all pages. */

function boot() {
  loadAttributeMaster();
  bindChinesePunctuationNormalization();
  loadData();
  historyData.forEach(syncWorkAttributeCodes);
  initOpenCC();
  historyData.forEach(normalizeExistingOriginalAuthor);
  loadStoryGroups();
  syncExistingRelationsToGenealogy();
  ensureStableIds();
  applySettingsToHome();

  $$('.workspace-nav [data-page]').forEach(b =>
    b.addEventListener('click', () => switchPage(b.dataset.page))
  );
  $('#appNavBack')?.addEventListener('click', () => movePageHistory(-1));
  $('#appNavForward')?.addEventListener('click', () => movePageHistory(1));
  $$('[data-go-page]').forEach(b => b.addEventListener('click', () => switchPage(b.dataset.goPage)));

  // V2.6.27: Attribute Center controls must be bound during normal app startup.
  $('#attrAddBtn')?.addEventListener('click', addAttribute);
  $('#attrAddBtnInline')?.addEventListener('click', addAttribute);
  $('#attrQuickSearch')?.addEventListener('input', e => {
    attrSearch = e.target.value;
    renderAttributeCenter();
  });
  $('#attrSaveBtn')?.addEventListener('click', saveCurrentAttribute);
  $('#attrDeleteBtn')?.addEventListener('click', deleteCurrentAttribute);
  $('#attrResetDefaults')?.addEventListener('click', restoreAttributeDefaults);
  $$('input[name="attrStatusFilter"]').forEach(r =>
    r.addEventListener('change', () => {
      attrNewDraft = null;
      attrFilter = r.value;
      renderAttributeCenter();
    })
  );

  document.addEventListener('click', () => $$('.more-wrap.open').forEach(x => x.classList.remove('open')));
  $('#cleanupSearch')?.addEventListener('input', renderCleanupPage);
  $('#cleanupRefresh')?.addEventListener('click', () => {
    renderCleanupPage();
    showToast('資料完整度已重新檢查');
  });
  $$('#cleanupFilters [data-cleanup-filter]').forEach(b =>
    b.addEventListener('click', () => {
      cleanupFilter = b.dataset.cleanupFilter;
      $$('#cleanupFilters [data-cleanup-filter]').forEach(x => x.classList.toggle('active', x === b));
      renderCleanupPage();
    })
  );

  $('#historyPageSearch').addEventListener('input', renderHistoryPage);
  $('#selectAllWorks').addEventListener('change', e => {
    batchFilteredWorks().forEach(w =>
      e.target.checked ? batchSelectedWorks.add(w.id) : batchSelectedWorks.delete(w.id)
    );
    renderHistoryPage();
  });
  $('#batchEdit').addEventListener('click', openBatchEdit);
  $('#batchEditClose').addEventListener('click', closeBatchEdit);
  $('#batchEditCancel').addEventListener('click', closeBatchEdit);
  $('#batchField').addEventListener('change', renderBatchValue);
  $('#batchEditApply').addEventListener('click', applyBatchEdit);
  $('#batchEditModal').addEventListener('click', e => {
    if (e.target === $('#batchEditModal')) closeBatchEdit();
  });
  $('#batchExport').addEventListener('click', exportSelected);
  $('#batchDelete').addEventListener('click', deleteSelected);
  $('#batchTraditionalize').addEventListener('click', traditionalizeSelected);

  $('#actorPageSearch').addEventListener('input', renderActorPage);
  $('#actorPageGender').addEventListener('change', renderActorPage);
  $('#actorPageIdentity').addEventListener('change', renderActorPage);
  $('#actorPageSort').addEventListener('change', renderActorPage);
  $('#actorPageFavTop').addEventListener('change', () => {
    settings.favorite_first = $('#actorPageFavTop').checked;
    saveData();
    renderActorPage();
    renderQuickActors();
  });
  $('#actorPageDirection').addEventListener('click', () => {
    actorPageState.direction *= -1;
    renderActorPage();
  });
  $('#actorViewCards')?.addEventListener('click', () => {
    settings.actor_view = 'cards';
    saveData();
    renderActorPage();
  });
  $('#actorViewTable')?.addEventListener('click', () => {
    settings.actor_view = 'table';
    saveData();
    renderActorPage();
  });
  $('#actorOpenCreate')?.addEventListener('click', openActorCreatePage);
  $('#actorCreateBack')?.addEventListener('click', () => switchPage('actors'));
  $('#actorCreateCancel')?.addEventListener('click', () => switchPage('actors'));
  $('#actorCreateSmart')?.addEventListener('click', openActorCreateSmart);
  $('#actorCreateSaveTop')?.addEventListener('click', saveActorCreate);
  $('#actorCreateSaveBottom')?.addEventListener('click', saveActorCreate);

  $('#systemExportBtn').addEventListener('click', exportBackup);
  $('#systemImportBtn').addEventListener('click', () => $('#restoreFile').click());
  $('#clearHistoryOnlyBtn').addEventListener('click', () => {
    clearAudit();
    renderSystemPage();
  });
  $('#clearWorksOnlyBtn').addEventListener('click', () => {
    if (!historyData.length) {
      showToast('目前沒有作品資料');
      return;
    }
    const count = historyData.length;
    if (
      !confirm(
        `即將刪除全部 ${count} 筆作品資料。\n\n此操作不等於清除異動紀錄，且無法復原。建議先匯出備份。\n\n確定繼續？`
      )
    )
      return;
    if (!confirm(`最後確認：真的要刪除 ${count} 筆作品資料嗎？`)) return;
    historyData = [];
    storyGroups = [];
    saveStoryGroups();
    saveData();
    renderRecent();
    renderHistoryPage();
    renderStoriesPage();
    renderRelationDashboard();
    renderSystemPage();
    showToast('全部作品資料已刪除');
  });
  $('#traditionalizeNamesBtn').addEventListener('click', traditionalizeExistingTitlesAndActors);
  $('#mergeActorDuplicatesBtn').addEventListener('click', mergeTraditionalSimplifiedActors);
  $('#clearActorsOnlyBtn').addEventListener('click', () => {
    if (actors.length && confirm('確定清除全部演員資料庫？')) {
      actors = [];
      selectedMale = [];
      selectedFemale = [];
      saveData();
      update();
      renderSystemPage();
    }
  });

  $('#settingTheme').addEventListener('change', e => {
    settings.theme = e.target.value;
    saveData();
    document.body.classList.toggle('dark', settings.theme === 'dark');
  });
  $('#settingFavFirst').addEventListener('change', e => {
    settings.favorite_first = e.target.checked;
    saveData();
    renderQuickActors();
  });
  $('#settingAutoTraditionalNames').addEventListener('change', e => {
    settings.auto_traditional_names = e.target.checked;
    saveData();
    showToast(e.target.checked ? '已啟用：新增資料自動轉繁體' : '已關閉自動繁體化');
  });
  $('#settingDefaultMode').addEventListener('change', e => {
    settings.default_mode = e.target.value;
    saveData();
  });
  $('#settingDefaultConv').addEventListener('change', e => {
    settings.default_conv = e.target.value;
    saveData();
  });
  $('#settingAutoHistory').addEventListener('change', e => {
    settings.auto_history = e.target.checked;
    saveData();
  });
  $('#settingQuickActors').addEventListener('change', e => {
    settings.quick_actors = e.target.checked;
    saveData();
    renderQuickActors();
  });
  $('#settingRestoreDraft').addEventListener('change', e => {
    settings.restore_draft = e.target.checked;
    if (!e.target.checked) localStorage.removeItem(KEY_DRAFT);
    saveData();
  });
  $('#settingResetAfterCopy').addEventListener('change', e => {
    settings.reset_after_copy = e.target.checked;
    saveData();
  });
  $('#settingWorkView').addEventListener('change', e => {
    settings.work_view = e.target.value;
    saveData();
    renderHistoryPage();
  });
  $('#settingBackupImages').addEventListener('change', e => {
    settings.backup_images = e.target.checked;
    saveData();
  });
  $('#homeTemplate').addEventListener('change', e => {
    settings.active_template = e.target.value;
    saveData();
    update();
  });
  $('#templateAdd').addEventListener('click', () => {
    const name = $('#templateName').value.trim(),
      format = $('#templateFormat').value.trim();
    if (!name || !format) return showToast('請輸入模板名稱與格式');
    if (!format.includes('{title}')) return showToast('模板至少要包含 {title}');
    templates.push({ id: 'tpl_' + Date.now(), name, format });
    $('#templateName').value = '';
    $('#templateFormat').value = '';
    saveData();
    renderTemplatesPage();
    showToast('模板已新增');
  });

  $('#workSmartPasteBtn').addEventListener('click', () => openSmartPaste(editingWorkId));
  $('#workSmartPasteFromViewBtn').addEventListener('click', () => openSmartPaste(viewingWorkId));
  $('#smartPasteClose').addEventListener('click', closeSmartPaste);
  $('#smartPasteClearBtn').addEventListener('click', () => {
    $('#smartPasteText').value = '';
    smartParsed = null;
    clearSmartImages('work');
    $('#smartPastePreview').innerHTML = '<div class="meta">尚未解析</div>';
    $('#smartPasteApplyBtn').disabled = true;
    $('#smartPasteApplyBlankBtn').disabled = true;
  });
  $('#smartPasteImagePick')?.addEventListener('click', () => $('#smartPasteImageInput').click());
  $('#smartPasteImageInput')?.addEventListener('change', e => {
    addSmartImages('work', e.target.files);
    e.target.value = '';
  });
  $('#smartPasteParseBtn').addEventListener('click', parseSmartPaste);
  $('#smartPasteApplyBtn').addEventListener('click', () => applySmartPaste('selected'));
  $('#smartPasteApplyBlankBtn').addEventListener('click', () => applySmartPaste('blank'));
  $('#smartPasteModal').addEventListener('click', e => {
    if (e.target === $('#smartPasteModal')) closeSmartPaste();
  });

  $$('#workViewTabs [data-work-view-tab]').forEach(btn => {
    btn.addEventListener('click', () => switchWorkViewTab(btn.dataset.workViewTab));
  });

  $('#workViewBackBtn').addEventListener('click', () => {
    if (workReturnActorId) {
      const id = workReturnActorId;
      workReturnActorId = null;
      openActorDetail(id);
    } else switchPage('history');
  });
  $('#workViewEditBtn').addEventListener('click', () => {
    if (viewingWorkId) openWorkDetail(viewingWorkId);
  });
  $('#roleModalClose')?.addEventListener('click', closeRoleModal);
  $('#roleModal')?.addEventListener('click', e => {
    if (e.target.id === 'roleModal') closeRoleModal();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('#roleModal')?.hidden) closeRoleModal();
  });
  $('#workViewOpenRelationBrowser')?.addEventListener('click', () => switchPage('relation-browser'));
  $('#mediaAdd')?.addEventListener('click', addMedia);
  $('#playAll')?.addEventListener('click', () => {
    if (viewingWorkId) playWork(viewingWorkId, 0);
  });
  $('#returnWork')?.addEventListener('click', () => {
    if (returnWorkId) openWorkView(returnWorkId);
  });
  $('#pickImages')?.addEventListener('click', () => $('#imageInput').click());
  $('#imageDropZone')?.addEventListener('click', () => $('#imageInput').click());
  $('#imageDropZone')?.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      $('#imageInput').click();
    }
  });
  $('#imageInput')?.addEventListener('change', e => {
    addImages(e.target.files);
    e.target.value = '';
  });
  const imageDrop = $('#imageDropZone');
  imageDrop?.addEventListener('dragover', e => {
    e.preventDefault();
    imageDrop.classList.add('drag');
  });
  imageDrop?.addEventListener('dragleave', () => imageDrop.classList.remove('drag'));
  imageDrop?.addEventListener('drop', e => {
    e.preventDefault();
    imageDrop.classList.remove('drag');
    addImages([...e.dataTransfer.files].filter(f => f.type.startsWith('image/')));
  });
  $('#editPickImages')?.addEventListener('click', () => $('#editImageInput').click());
  $('#imageEditImageDrop')?.addEventListener('click', () => $('#editImageInput').click());
  $('#imageEditImageDrop')?.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      $('#editImageInput').click();
    }
  });
  $('#editImageInput')?.addEventListener('change', e => {
    addImages(e.target.files, 'edit');
    e.target.value = '';
  });
  const editImageDrop = $('#imageEditImageDrop');
  editImageDrop?.addEventListener('dragover', e => {
    e.preventDefault();
    editImageDrop.classList.add('drag');
  });
  editImageDrop?.addEventListener('dragleave', () => editImageDrop.classList.remove('drag'));
  editImageDrop?.addEventListener('drop', e => {
    e.preventDefault();
    editImageDrop.classList.remove('drag');
    addImages(
      [...e.dataTransfer.files].filter(f => f.type.startsWith('image/')),
      'edit'
    );
  });
  $('#lightboxClose')?.addEventListener('click', imageViewerCloseLightbox);
  $('#lightboxPrev')?.addEventListener('click', () => imageViewerMoveLightbox(-1));
  $('#lightboxNext')?.addEventListener('click', () => imageViewerMoveLightbox(1));
  $('#imageViewerLightbox')?.addEventListener('click', e => {
    if (e.target === $('#imageViewerLightbox')) imageViewerCloseLightbox();
  });
  document.addEventListener('keydown', e => {
    if (!$('#imageViewerLightbox')?.classList.contains('show')) return;
    if (e.key === 'ArrowLeft') imageViewerMoveLightbox(-1);
    else if (e.key === 'ArrowRight') imageViewerMoveLightbox(1);
    else if (e.key === 'Escape') imageViewerCloseLightbox();
  });

  bindActorCombo('#workAddActorCombo', '#workAddActorSearch', '#workAddActorMenu', '#workAddActorSelect');
  bindActorCombo('#relationActorACombo', '#relationActorASearch', '#relationActorAMenu', '#relationActorA');
  bindActorCombo('#relationActorBCombo', '#relationActorBSearch', '#relationActorBMenu', '#relationActorB');

  $('#newWorkBtn').addEventListener('click', () => {
    editingWorkId = null;
    viewingWorkId = null;
    smartTargetWorkId = null;
    openWorkDetail(null);
  });
  $('#workBackBtn').addEventListener('click', () => switchPage('history'));
  $('#workReturnViewBtn')?.addEventListener('click', () => {
    if (editingWorkId) openWorkView(editingWorkId);
  });
  $('#workEditTitle')?.addEventListener('input', renderSameTitleNotice);
  $('#workEditFormat')?.addEventListener('change', renderSameTitleNotice);
  $('#addSeason')?.addEventListener('click', addSeason);
  $('#workEditCreationSource')?.addEventListener('change', syncCreationSourceUI);
  $('#workSaveBtn').addEventListener('click', saveWorkDetail);
  $('#workDeleteBtn').addEventListener('click', deleteCurrentWork);
  $('#workAddActorBtn').addEventListener('click', () => {
    let id = $('#workAddActorSelect').value;
    if (!id) {
      const typed = $('#workAddActorSearch').value.trim();
      const exact = findActorByEquivalentName(typed);
      if (exact) id = exact.id;
    }
    if (!id) {
      showToast('請先搜尋並選擇演員');
      return;
    }
    let w = editingWorkId ? workById(editingWorkId) : null;
    if (!w) {
      w = {
        id: makeId('work'),
        title: canonicalWorkTitle($('#workEditTitle').value),
        actor_ids: [],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        aliases: '',
        work_type: '',
        original_work: '',
        platform: '',
        premiere_date: '',
        episode_duration: ''
      };
      historyData.unshift(w);
      editingWorkId = w.id;
    }
    if (!(w.actor_ids || []).includes(id)) w.actor_ids.push(id);
    syncWorkLegacyFields(w);
    w.updated_at = new Date().toISOString();
    saveData();
    $('#workAddActorSelect').value = '';
    $('#workAddActorSearch').value = '';
    renderWorkActorsEditor(w);
    renderHistoryPage();
    showToast('演員已加入');
  });
  $$('#workEditRatings button').forEach(b =>
    b.addEventListener('click', () => {
      const v = b.dataset.v;
      editingWorkRatings = editingWorkRatings.includes(v)
        ? editingWorkRatings.filter(x => x !== v)
        : [...editingWorkRatings, v];
      const order = ['!', '#', '@', '@@'];
      editingWorkRatings.sort((a, b) => order.indexOf(a) - order.indexOf(b));
      $$('#workEditRatings button').forEach(x =>
        x.classList.toggle('active', editingWorkRatings.includes(x.dataset.v))
      );
    })
  );

  $('#actorBackBtn').addEventListener('click', () => {
    if (actorReturnWorkId) {
      const id = actorReturnWorkId,
        mode = actorReturnWorkMode;
      actorReturnWorkId = null;
      actorReturnWorkMode = 'view';
      mode === 'edit' ? openWorkDetail(id) : openWorkView(id);
    } else switchPage('actors');
  });
  $('#actorDetailSaveBtn').addEventListener('click', saveActorDetail);
  $('#actorSmartPasteBtn')?.addEventListener('click', openActorSmartPaste);
  $('#actorSmartPasteClose')?.addEventListener('click', closeActorSmartPaste);
  $('#actorSmartFormatBtn')?.addEventListener('click', () => showActorSmartGuide('format'));
  $('#actorSmartPromptBtn')?.addEventListener('click', () => showActorSmartGuide('prompt'));
  $('#actorSmartGuideCopy')?.addEventListener('click', copyActorSmartGuide);
  $('#actorSmartClearBtn')?.addEventListener('click', () => {
    $('#actorSmartPasteInput').value = '';
    actorSmartParsed = null;
    clearSmartImages('actor');
    $('#actorSmartPreview').innerHTML = '';
    $('#actorSmartStatus').className = 'actor-smart-status';
    $('#actorSmartStatus').textContent = '尚未解析';
    $('#actorSmartApplyBlankBtn').disabled = true;
    $('#actorSmartApplySelectedBtn').disabled = true;
  });
  $('#actorSmartImagePick')?.addEventListener('click', () => $('#actorSmartImageInput').click());
  $('#actorSmartImageInput')?.addEventListener('change', e => {
    addSmartImages('actor', e.target.files);
    e.target.value = '';
  });
  $('#actorSmartParseBtn')?.addEventListener('click', () => {
    actorSmartParsed = parseActorSmartText($('#actorSmartPasteInput').value);
    renderActorSmartPreview();
    if (smartImages.actor.length) $('#actorSmartApplySelectedBtn').disabled = false;
  });
  $('#actorSmartApplyBlankBtn')?.addEventListener('click', () =>
    actorCreateSmartMode ? applyActorSmartToCreate() : applyActorSmart('blank')
  );
  $('#actorSmartApplySelectedBtn')?.addEventListener('click', () =>
    actorCreateSmartMode ? applyActorSmartToCreate() : applyActorSmart('selected')
  );
  $('#actorSmartPasteModal')?.addEventListener('click', e => {
    if (e.target.id === 'actorSmartPasteModal') closeActorSmartPaste();
  });
  $('#actorEditToggle')?.addEventListener('click', () => toggleActorEdit(true));
  $('#actorEditCancel')?.addEventListener('click', () => toggleActorEdit(false));
  $('#actorEditReturnTop')?.addEventListener('click', () => toggleActorEdit(false));
  $('#actorEditBackLibraryTop')?.addEventListener('click', () => {
    toggleActorEdit(false);
    actorReturnWorkId = null;
    actorReturnWorkMode = 'view';
    switchPage('actors');
  });
  $('#actorSmartPasteEditTop')?.addEventListener('click', openActorSmartPaste);
  $('#actorDetailSaveTop')?.addEventListener('click', saveActorDetail);
  $('#actorDeleteTop')?.addEventListener('click', deleteCurrentActor);
  $('#actorOverviewAllWorks')?.addEventListener('click', () => switchActorTab('works'));
  $('#actorFavoriteBtn')?.addEventListener('click', () => {
    const a = actorById(editingActorId);
    if (!a) return;
    a.favorite = !a.favorite;
    saveData();
    openActorDetail(a.id);
    renderActorPage();
    renderQuickActors();
  });
  $('#actorPortraitPick')?.addEventListener('click', () => $('#actorPortraitInput').click());
  $('#actorPortraitInput')?.addEventListener('change', e => {
    const f = e.target.files?.[0];
    if (f) setPortrait(f);
    e.target.value = '';
  });
  $('#actorPortraitRemove')?.addEventListener('click', removePortrait);
  $('#actorGalleryAdd')?.addEventListener('click', () => $('#actorGalleryInput').click());
  $('#actorGalleryInput')?.addEventListener('change', e => {
    addActorImages(e.target.files, false);
    e.target.value = '';
  });
  $('#actorGalleryLightboxClose')?.addEventListener('click', closeLightbox);
  $('#actorGalleryPrev')?.addEventListener('click', () => moveLightbox(-1));
  $('#actorGalleryNext')?.addEventListener('click', () => moveLightbox(1));
  $('#actorGalleryLightbox')?.addEventListener('click', e => {
    if (e.target.id === 'actorGalleryLightbox') closeLightbox();
  });
  document.addEventListener('keydown', e => {
    if (!$('#actorGalleryLightbox')?.classList.contains('show')) return;
    if (e.key === 'ArrowLeft') moveLightbox(-1);
    else if (e.key === 'ArrowRight') moveLightbox(1);
    else if (e.key === 'Escape') closeLightbox();
  });
  $$('[data-actor-tab]').forEach(b => b.addEventListener('click', () => switchActorTab(b.dataset.actorTab)));

  $('#goStoryPageBtn')?.addEventListener('click', () => switchPage('stories'));
  $('#newStoryGroupBtn')?.addEventListener('click', () => openStoryGroupModal());
  $('#storySearch')?.addEventListener('input', renderStoriesPage);
  $('#storyGroupClose')?.addEventListener('click', closeStoryGroupModal);
  $('#storyGroupSave')?.addEventListener('click', saveStoryGroupEditor);
  $('#storyGroupDelete')?.addEventListener('click', deleteStoryGroup);
  $('#storyWorkSearch')?.addEventListener('input', () => {
    const g = storyGroupById(editingStoryGroupId);
    if (g) renderStoryWorkResults(g, $('#storyWorkSearch').value);
  });
  $('#storyGroupModal')?.addEventListener('click', e => {
    if (e.target === $('#storyGroupModal')) closeStoryGroupModal();
  });

  $('#wreRefresh')?.addEventListener('click', () => {
    wreRender();
    showToast('智慧關聯候選已重新分析');
  });
  $$('[data-wre-filter]').forEach(b =>
    b.addEventListener('click', () => {
      wreFilter = b.dataset.wreFilter;
      $$('[data-wre-filter]').forEach(x => x.classList.toggle('active', x === b));
      wreRender();
    })
  );

  $('#relationBrowserSearch')?.addEventListener('input', renderRelationBrowser);
  $('#relationBrowserRefresh')?.addEventListener('click', () => {
    renderRelationBrowser();
    showToast('正式關聯已重新整理');
  });
  $$('[data-rb-filter]').forEach(b =>
    b.addEventListener('click', () => {
      relationBrowserFilter = b.dataset.rbFilter;
      $$('[data-rb-filter]').forEach(x => x.classList.toggle('active', x === b));
      renderRelationBrowser();
    })
  );
  $('#goRelationBrowserBtn')?.addEventListener('click', () => switchPage('relation-browser'));

  $('#relationActorSearchBtn').addEventListener('click', searchActorRelation);
  $('#relationWorkSearch')?.addEventListener('input', searchWorkVersions); // legacy compatibility; element removed in V2.6.18

  $('#scanFolderBtn').addEventListener('click', () => $('#folderPicker').click());
  $('#folderPicker').addEventListener('change', e => {
    scanFolderFiles(e.target.files);
    e.target.value = '';
  });
  $('#clearScanBtn').addEventListener('click', () => {
    importRows = [];
    renderImportPreview();
  });
  $('#selectReadyBtn').addEventListener('click', () => {
    importRows.forEach(r => (r.selected = !r.needsReview && !r.duplicate && !r.imported && !r.changed));
    renderImportPreview();
  });
  $('#selectAllImportBtn').addEventListener('click', () => {
    importRows.forEach(r => (r.selected = !r.imported));
    renderImportPreview();
  });
  $('#selectNoneImportBtn').addEventListener('click', () => {
    importRows.forEach(r => (r.selected = false));
    renderImportPreview();
  });
  $('#showImportedRows').addEventListener('change', e => {
    showImportedRows = e.target.checked;
    renderImportPreview();
  });
  $('#commitImportBtn').addEventListener('click', commitBatchImport);

  renderImportPreview();

  renderHistoryPage();
  renderActorPage();
  renderTemplatesPage();
  renderSystemPage();
  renderSettingsPage();
  refreshAttributeConsumers();

  bindSingleGroup('conv', v => (conv = v));
  bindSingleGroup('mode', v => (mode = v));
  bindRatings();
  bindActorSearch('male');
  bindActorSearch('female');

  $('#title').addEventListener('input', update);
  $('#addMaleActorBtn').addEventListener('click', () => addTypedActor('male'));
  $('#addFemaleActorBtn').addEventListener('click', () => addTypedActor('female'));
  $('#openActorDbBtn').addEventListener('click', () => switchPage('actors'));
  $('#copyBtn').addEventListener('click', copyResult);
  $('#resetBtn').addEventListener('click', resetForm);
  $('#restoreFile').addEventListener('change', e => {
    importBackup(e.target.files[0]);
    e.target.value = '';
  });
  $('#closeModalBtn').addEventListener('click', closeModal);
  $('#modal').addEventListener('click', e => {
    if (e.target === $('#modal')) closeModal();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeModal();
    if (e.ctrlKey && e.key === 'Enter') {
      e.preventDefault();
      copyResult();
    }
  });

  renderRecent();
  update();
}

function safeBoot() {
  try {
    boot();
  } catch (err) {
    console.error('[Short Drama Library] boot failed:', err);
    const t = document.getElementById('toast');
    if (t) {
      t.textContent = '系統初始化發生錯誤，請查看主控台';
      t.classList.add('show');
      setTimeout(() => t.classList.remove('show'), 5000);
    }
  }
}
