/* Home "naming workbench": title, ratings, actor chips, output and recent history. */

function bindSingleGroup(id, setter) {
  $$('#' + id + ' button').forEach(btn => {
    btn.addEventListener('click', () => {
      $$('#' + id + ' button').forEach(x => x.classList.remove('active'));
      btn.classList.add('active');
      setter(btn.dataset.v);
      update();
    });
  });
}

function bindRatings() {
  const order = ['!', '#', '@', '@@'];
  $$('#rating button').forEach(btn => {
    btn.addEventListener('click', () => {
      const v = btn.dataset.v;
      if (ratings.includes(v)) ratings = ratings.filter(x => x !== v);
      else ratings.push(v);
      ratings = [...new Set(ratings)].sort((a, b) => order.indexOf(a) - order.indexOf(b));
      $$('#rating button').forEach(x => x.classList.toggle('active', ratings.includes(x.dataset.v)));
      update();
    });
  });
}

function update() {
  renderChips('male');
  renderChips('female');
  const title = convertText($('#title').value.trim());
  const allActors = [...selectedMale, ...selectedFemale].map(convertText);
  const actorText = mode === 'full' ? allActors.join('x') : '';
  const ratingText = ratings.join('');
  const tpl = templates.find(t => t.id === settings.active_template) ||
    templates[0] || { format: '[Multi Sub]《{title}》{actors} {rating}' };
  $('#preview').textContent = tpl.format
    .replaceAll('{title}', title)
    .replaceAll('{actors}', actorText)
    .replaceAll('{rating}', ratingText)
    .trim();
  renderDuplicateNotice();
  renderQuickActors();
  if (settings.restore_draft)
    localStorage.setItem(
      KEY_DRAFT,
      JSON.stringify({ title: $('#title').value, selectedMale, selectedFemale, ratings, mode, conv })
    );
}

function renderDuplicateNotice() {
  const raw = $('#title').value.trim().toLowerCase();
  const box = $('#duplicateNote');
  if (!raw) {
    box.style.display = 'none';
    box.innerHTML = '';
    return;
  }
  const matches = historyData
    .map((h, i) => ({ h, i }))
    .filter(
      x =>
        String(x.h.title || '')
          .trim()
          .toLowerCase() === raw
    );
  if (!matches.length) {
    box.style.display = 'none';
    box.innerHTML = '';
    return;
  }
  const latest = matches[0];
  box.style.display = 'block';
  box.innerHTML = `⚠ 找到 ${matches.length} 筆同名作品。系統會保留為獨立作品，不會自動覆蓋。最近一筆：${latest.h.time ? new Date(latest.h.time).toLocaleString() : '—'} · ${esc((latest.h.actors || []).join(' × '))} · ${esc(latest.h.rating || '')} <button type="button" class="ghost" id="loadDuplicateBtn" style="margin-left:8px;padding:5px 8px">載入</button>`;
  $('#loadDuplicateBtn').addEventListener('click', () => loadHistory(latest.i), { once: true });
}

function rankedActors(gender) {
  return actors
    .filter(a => a.gender === gender)
    .sort((a, b) => {
      if (settings.favorite_first && a.favorite !== b.favorite) return a.favorite ? -1 : 1;
      const ad = a.last_used ? Date.parse(a.last_used) : 0;
      const bd = b.last_used ? Date.parse(b.last_used) : 0;
      if (bd !== ad) return bd - ad;
      if ((b.use_count || 0) !== (a.use_count || 0)) return (b.use_count || 0) - (a.use_count || 0);
      return a.name.localeCompare(b.name, 'zh-Hant');
    });
}

function renderQuickActors() {
  [
    ['male', '#maleQuick'],
    ['female', '#femaleQuick']
  ].forEach(([gender, selector]) => {
    const box = $(selector);
    if (!settings.quick_actors) {
      box.innerHTML = '';
      box.style.display = 'none';
      return;
    }
    box.style.display = 'flex';
    const list = rankedActors(gender).slice(0, 8);
    box.innerHTML = list
      .map(
        a =>
          `<button type="button" class="quick-chip" data-name="${encodeURIComponent(a.name)}">${a.favorite ? '★ ' : ''}${esc(a.name)}</button>`
      )
      .join('');
    box
      .querySelectorAll('[data-name]')
      .forEach(b => b.addEventListener('click', () => addActor(decodeURIComponent(b.dataset.name), gender)));
  });
}

function getSelected(gender) {
  return gender === 'male' ? selectedMale : selectedFemale;
}

function getInput(gender) {
  return $(gender === 'male' ? '#maleActorInput' : '#femaleActorInput');
}

function getSuggest(gender) {
  return $(gender === 'male' ? '#maleSuggest' : '#femaleSuggest');
}

function getWrap(gender) {
  return $(gender === 'male' ? '#maleActorWrap' : '#femaleActorWrap');
}

function renderChips(gender) {
  const list = getSelected(gender),
    wrap = getWrap(gender),
    input = getInput(gender);
  wrap.querySelectorAll('.chip').forEach(x => x.remove());
  list.forEach((name, i) => {
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.draggable = true;
    chip.innerHTML = `${esc(name)} <b title="移除">×</b>`;
    chip.querySelector('b').addEventListener('click', () => {
      list.splice(i, 1);
      update();
    });
    chip.addEventListener('dragstart', e => e.dataTransfer.setData('text/plain', String(i)));
    chip.addEventListener('dragover', e => e.preventDefault());
    chip.addEventListener('drop', e => {
      e.preventDefault();
      const from = Number(e.dataTransfer.getData('text/plain'));
      if (Number.isInteger(from) && from >= 0 && from < list.length) {
        const [moved] = list.splice(from, 1);
        list.splice(i, 0, moved);
        update();
      }
    });
    wrap.insertBefore(chip, input);
  });
}

function addActor(name, gender) {
  name = canonicalActorName(name);
  if (!name) {
    showToast('請輸入演員姓名');
    return;
  }
  let actor = findActorByEquivalentName(name);
  if (!actor) {
    actor = {
      id: makeId('actor'),
      name,
      gender,
      identity: 'actor',
      use_count: 0,
      last_used: null,
      favorite: false,
      aliases: []
    };
    actors.push(actor);
  } else if (actor.gender === 'unknown') {
    actor.gender = gender;
  } else if (actor.gender !== gender) {
    showToast(`「${actor.name}」已分類為${actor.gender === 'male' ? '男' : '女'}演員`);
    return;
  }
  const list = getSelected(gender);
  if (!list.includes(actor.name)) list.push(actor.name);
  getInput(gender).value = '';
  getSuggest(gender).style.display = 'none';
  saveData();
  update();
}

function addTypedActor(gender) {
  addActor(getInput(gender).value, gender);
}

function bindActorSearch(gender) {
  const input = getInput(gender),
    box = getSuggest(gender);
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addTypedActor(gender);
    }
  });
  input.addEventListener('input', () => {
    const q = input.value.trim().toLowerCase();
    if (!q) {
      box.style.display = 'none';
      return;
    }
    const list = actors
      .filter(a => (a.gender === gender || a.gender === 'unknown') && a.name.toLowerCase().includes(q))
      .sort((a, b) => Number(b.favorite) - Number(a.favorite) || (b.use_count || 0) - (a.use_count || 0))
      .slice(0, 8);
    if (!list.length) {
      box.style.display = 'none';
      return;
    }
    box.innerHTML = list
      .map(
        a =>
          `<div data-name="${encodeURIComponent(a.name)}">${a.favorite ? '★ ' : ''}${esc(a.name)} <span class="meta">${a.gender === 'male' ? '男' : a.gender === 'female' ? '女' : '未分類'} · 使用 ${a.use_count || 0} 次</span></div>`
      )
      .join('');
    box.style.display = 'block';
    box.querySelectorAll('[data-name]').forEach(row => {
      row.addEventListener('click', () => addActor(decodeURIComponent(row.dataset.name), gender));
    });
  });
}

async function copyResult() {
  if (!$('#title').value.trim()) {
    showToast('請先輸入劇名');
    return;
  }
  if (mode === 'full' && selectedMale.length + selectedFemale.length === 0) {
    showToast('完整模式請至少選擇一位演員');
    return;
  }
  const out = $('#preview').textContent;
  await copyText(out);
  const now = new Date().toISOString();
  if (settings.auto_history && (!historyData.length || historyData[0]?.output !== out)) {
    const dbTitle = canonicalWorkTitle($('#title').value);
    const dbMale = selectedMale.map(canonicalActorName);
    const dbFemale = selectedFemale.map(canonicalActorName);
    historyData.unshift({
      time: now,
      title: dbTitle,
      actors: [...dbMale, ...dbFemale],
      male_actors: dbMale,
      female_actors: dbFemale,
      ratings: [...ratings],
      rating: ratings.join(''),
      output: out
    });
    historyData = historyData.slice(0, 500);
    [...selectedMale, ...selectedFemale].forEach(name => {
      const a = findActorByEquivalentName(name);
      if (a) {
        a.use_count = (a.use_count || 0) + 1;
        a.last_used = now;
      }
    });
    saveData();
    renderRecent();
  }
  showToast(settings.auto_history ? '已複製並建立作品紀錄' : '已複製結果');
  if (settings.reset_after_copy) setTimeout(resetForm, 250);
}

function renderRecent() {
  const box = $('#recent');
  if (!historyData.length) {
    box.innerHTML = '<div class="meta">—</div>';
    return;
  }
  box.innerHTML = historyData
    .slice(0, 6)
    .map(
      (h, i) => `
    <div class="history-item" data-index="${i}">
      <div class="history-title">${esc(h.title || '')}</div>
      <div class="meta">${h.time ? new Date(h.time).toLocaleString() : ''} · ${esc((h.actors || []).join(' × '))} · ${esc(h.rating || '')}</div>
    </div>`
    )
    .join('');
  box
    .querySelectorAll('[data-index]')
    .forEach(el => el.addEventListener('click', () => loadHistory(Number(el.dataset.index))));
}

function parseRatingsFromHistory(h) {
  if (Array.isArray(h.ratings)) return h.ratings.filter(x => ['!', '#', '@', '@@'].includes(x));
  const s = String(h.rating || '');
  const found = s.match(/@@|@|!|#/g) || [];
  return [...new Set(found.length ? found : ['@'])];
}

function loadHistory(i) {
  const h = historyData[i];
  if (!h) return;
  $('#title').value = h.title || '';
  if (Array.isArray(h.male_actors) || Array.isArray(h.female_actors)) {
    selectedMale = [...(h.male_actors || [])];
    selectedFemale = [...(h.female_actors || [])];
  } else {
    selectedMale = [];
    selectedFemale = [];
    (h.actors || []).forEach(name => {
      const a = findActorByEquivalentName(name);
      (a?.gender === 'female' ? selectedFemale : selectedMale).push(name);
    });
  }
  ratings = parseRatingsFromHistory(h);
  $$('#rating button').forEach(b => b.classList.toggle('active', ratings.includes(b.dataset.v)));
  update();
  closeModal();
  showToast('已載入作品紀錄');
}

function resetForm() {
  $('#title').value = '';
  selectedMale = [];
  selectedFemale = [];
  ratings = ['@'];
  mode = 'full';
  conv = 'none';
  $$('#rating button').forEach(b => b.classList.toggle('active', b.dataset.v === '@'));
  $$('#mode button').forEach(b => b.classList.toggle('active', b.dataset.v === 'full'));
  $$('#conv button').forEach(b => b.classList.toggle('active', b.dataset.v === 'none'));
  update();
}

function openHistory() {
  $('#modalTitle').textContent = '異動紀錄';
  $('#modalBody').innerHTML = `
    <div class="toolbar" style="margin-bottom:12px">
      <input id="histSearch" class="textbox" placeholder="搜尋劇名、演員、搭檔或結果…" style="flex:1">
      <button id="clearHistoryBtn" type="button" class="danger">清空全部</button>
    </div>
    <div id="histTable"></div>`;
  const render = () => {
    const q = $('#histSearch').value.trim().toLowerCase();
    const rows = historyData
      .map((h, i) => ({ h, i }))
      .filter(x => JSON.stringify(x.h).toLowerCase().includes(q));
    $('#histTable').innerHTML =
      `<table class="table"><thead><tr><th>時間</th><th>劇名</th><th>演員</th><th>評價</th><th></th></tr></thead><tbody>${rows
        .map(
          x => `
      <tr><td>${x.h.time ? new Date(x.h.time).toLocaleString() : '—'}</td><td>${esc(x.h.title || '')}</td>
      <td>${esc((x.h.actors || []).join(' × '))}</td><td>${esc(x.h.rating || '')}</td>
      <td><button type="button" class="ghost hist-load" data-i="${x.i}">載入</button> <button type="button" class="ghost hist-copy" data-i="${x.i}">複製</button> <button type="button" class="danger hist-del" data-i="${x.i}">刪除</button></td></tr>`
        )
        .join('')}</tbody></table>`;
    $('#histTable')
      .querySelectorAll('.hist-load')
      .forEach(b => b.addEventListener('click', () => loadHistory(Number(b.dataset.i))));
    $('#histTable')
      .querySelectorAll('.hist-copy')
      .forEach(b =>
        b.addEventListener('click', async () => {
          const h = historyData[Number(b.dataset.i)];
          if (h) {
            await copyText(h.output || '');
            showToast('歷史結果已複製');
          }
        })
      );
    $('#histTable')
      .querySelectorAll('.hist-del')
      .forEach(b => b.addEventListener('click', () => deleteHistory(Number(b.dataset.i))));
  };
  $('#histSearch').addEventListener('input', render);
  $('#clearHistoryBtn').addEventListener('click', () => {
    if (historyData.length && confirm('確定清空全部異動紀錄？此操作無法復原。')) {
      historyData = [];
      saveData();
      renderRecent();
      render();
      showToast('異動紀錄已清空');
    }
  });
  render();
  showModal();
}

function deleteHistory(i) {
  if (confirm('確定刪除這筆作品資料？')) {
    historyData.splice(i, 1);
    saveData();
    renderRecent();
    openHistory();
    showToast('異動紀錄已刪除');
  }
}

function renderTemplateOptions() {
  const s = $('#homeTemplate');
  if (!s) return;
  s.innerHTML = templates.map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('');
  if (!templates.some(t => t.id === settings.active_template))
    settings.active_template = templates[0]?.id || 'default';
  s.value = settings.active_template;
}

function renderTemplatesPage() {
  renderTemplateOptions();
  const box = $('#templateList');
  if (!box) return;
  box.innerHTML = templates
    .map(
      t =>
        `<div class="system-card"><div class="setting-line"><div><strong>${esc(t.name)}</strong><div class="meta">${esc(t.format)}</div></div><div class="toolbar"><button class="ghost tpl-use" data-id="${esc(t.id)}">${settings.active_template === t.id ? '✓ 使用中' : '使用'}</button>${t.id === 'default' ? '' : `<button class="danger tpl-del" data-id="${esc(t.id)}">刪除</button>`}</div></div></div>`
    )
    .join('');
  $$('.tpl-use').forEach(b =>
    b.addEventListener('click', () => {
      settings.active_template = b.dataset.id;
      saveData();
      renderTemplatesPage();
      update();
    })
  );
  $$('.tpl-del').forEach(b =>
    b.addEventListener('click', () => {
      if (confirm('確定刪除此模板？')) {
        templates = templates.filter(t => t.id !== b.dataset.id);
        if (settings.active_template === b.dataset.id) settings.active_template = 'default';
        saveData();
        renderTemplatesPage();
        update();
      }
    })
  );
}

function restoreDraft() {
  if (!settings.restore_draft) return;
  const d = safeParse(localStorage.getItem(KEY_DRAFT) || 'null', null);
  if (!d) return;
  $('#title').value = d.title || '';
  selectedMale = d.selectedMale || [];
  selectedFemale = d.selectedFemale || [];
  ratings = d.ratings || ['@'];
  mode = d.mode || 'full';
  conv = d.conv || 'none';
  $$('#rating button').forEach(b => b.classList.toggle('active', ratings.includes(b.dataset.v)));
  $$('#mode button').forEach(b => b.classList.toggle('active', b.dataset.v === mode));
  $$('#conv button').forEach(b => b.classList.toggle('active', b.dataset.v === conv));
}
