/* Actor library page, renaming and identity merging. */

let actorDbState = { q: '', gender: 'all', sort: 'last_used', direction: -1, favTop: true };

function openActors() {
  $('#modalTitle').textContent = '演員資料庫';
  $('#modalBody').innerHTML = `
    <div class="toolbar" style="margin-bottom:10px">
      <input id="actorDbSearch" class="textbox" placeholder="搜尋演員姓名…" style="flex:1;min-width:180px">
      <select id="actorDbGender" class="textbox" style="width:130px">
        <option value="all">全部性別</option><option value="male">男演員</option><option value="female">女演員</option><option value="unknown">未分類</option>
      </select>
      <select id="actorDbSort" class="textbox" style="width:150px">
        <option value="name">依姓名</option><option value="gender">依性別</option><option value="use_count">依使用次數</option><option value="last_used">依最近使用</option><option value="favorite">依最愛</option>
      </select>
      <button id="actorDbDirection" type="button" class="ghost"></button>
    </div>
    <div class="toolbar" style="margin-bottom:14px">
      <label><input id="actorDbFavTop" type="checkbox"> ★ 最愛永遠置頂</label><span id="actorDbCount" class="meta"></span>
    </div>
    <div class="toolbar" style="margin-bottom:14px">
      <input id="newActor" class="textbox" placeholder="新增演員姓名" style="flex:1">
      <select id="newActorGender" class="textbox" style="width:130px"><option value="male">男演員</option><option value="female">女演員</option></select>
      <button id="dbAddActorBtn" type="button" class="primary">新增</button>
    </div>
    <div id="actorDbTable"></div>`;

  $('#actorDbSearch').value = actorDbState.q;
  $('#actorDbGender').value = actorDbState.gender;
  $('#actorDbSort').value = actorDbState.sort;
  $('#actorDbFavTop').checked = actorDbState.favTop;

  const render = () => {
    actorDbState.q = $('#actorDbSearch').value.trim();
    actorDbState.gender = $('#actorDbGender').value;
    actorDbState.sort = $('#actorDbSort').value;
    actorDbState.favTop = $('#actorDbFavTop').checked;
    settings.favorite_first = actorDbState.favTop;
    saveData();
    $('#actorDbDirection').textContent = actorDbState.direction === 1 ? '升冪 ↑' : '降冪 ↓';

    const q = actorDbState.q.toLowerCase();
    let rows = actors.filter(
      a =>
        (!q || a.name.toLowerCase().includes(q)) &&
        (actorDbState.gender === 'all' || a.gender === actorDbState.gender)
    );
    const genderOrder = { male: 0, female: 1, unknown: 2 };
    rows.sort((a, b) => {
      if (actorDbState.favTop && a.favorite !== b.favorite) return a.favorite ? -1 : 1;
      let av, bv;
      switch (actorDbState.sort) {
        case 'name':
          av = a.name;
          bv = b.name;
          break;
        case 'gender':
          av = genderOrder[a.gender] ?? 9;
          bv = genderOrder[b.gender] ?? 9;
          break;
        case 'use_count':
          av = a.use_count || 0;
          bv = b.use_count || 0;
          break;
        case 'last_used':
          av = a.last_used ? Date.parse(a.last_used) : 0;
          bv = b.last_used ? Date.parse(b.last_used) : 0;
          break;
        default:
          av = a.favorite ? 1 : 0;
          bv = b.favorite ? 1 : 0;
      }
      if (typeof av === 'string') return av.localeCompare(bv, 'zh-Hant') * actorDbState.direction;
      return (av - bv) * actorDbState.direction;
    });

    $('#actorDbCount').textContent = `顯示 ${rows.length} / ${actors.length} 位演員`;
    $('#actorDbTable').innerHTML =
      `<table class="table"><thead><tr><th>最愛</th><th>演員姓名（可編輯）</th><th>性別</th><th>使用次數</th><th>最近使用</th><th></th></tr></thead><tbody>${rows
        .map(
          a => `
      <tr><td><button type="button" class="ghost fav" data-name="${encodeURIComponent(a.name)}">${a.favorite ? '★' : '☆'}</button></td>
      <td>${esc(a.name)}</td><td><select class="gender" data-name="${encodeURIComponent(a.name)}">
      <option value="male"${a.gender === 'male' ? ' selected' : ''}>男</option><option value="female"${a.gender === 'female' ? ' selected' : ''}>女</option><option value="unknown"${a.gender === 'unknown' ? ' selected' : ''}>未分類</option></select></td>
      <td>${a.use_count || 0}</td><td>${a.last_used ? new Date(a.last_used).toLocaleDateString() : '—'}</td>
      <td><button type="button" class="danger del" data-name="${encodeURIComponent(a.name)}">刪除</button></td></tr>`
        )
        .join('')}</tbody></table>`;
    $('#actorDbTable')
      .querySelectorAll('.fav')
      .forEach(b =>
        b.addEventListener('click', () => {
          const n = decodeURIComponent(b.dataset.name);
          const a = actors.find(x => x.name === n);
          if (a) a.favorite = !a.favorite;
          saveData();
          render();
        })
      );
    $('#actorDbTable')
      .querySelectorAll('.gender')
      .forEach(s =>
        s.addEventListener('change', () => {
          const n = decodeURIComponent(s.dataset.name);
          const a = actors.find(x => x.name === n);
          if (a) a.gender = s.value;
          saveData();
          render();
        })
      );
    $('#actorDbTable')
      .querySelectorAll('.del')
      .forEach(b =>
        b.addEventListener('click', () => {
          const n = decodeURIComponent(b.dataset.name);
          if (confirm(`確定刪除「${n}」？`)) {
            actors = actors.filter(a => a.name !== n);
            selectedMale = selectedMale.filter(x => x !== n);
            selectedFemale = selectedFemale.filter(x => x !== n);
            saveData();
            update();
            render();
          }
        })
      );
  };

  $('#actorDbSearch').addEventListener('input', render);
  $('#actorDbGender').addEventListener('change', render);
  $('#actorDbSort').addEventListener('change', render);
  $('#actorDbFavTop').addEventListener('change', render);
  $('#actorDbDirection').addEventListener('click', () => {
    actorDbState.direction *= -1;
    render();
  });
  $('#dbAddActorBtn').addEventListener('click', () => {
    const n = $('#newActor').value.trim(),
      g = $('#newActorGender').value;
    if (!n) return;
    const same = findActorByEquivalentName(n);
    if (same) {
      showToast(`演員已存在：${same.name}`);
      return;
    }
    actors.push({
      id: makeId('actor'),
      name: n,
      gender: g,
      use_count: 0,
      last_used: null,
      favorite: false,
      aliases: []
    });
    saveData();
    $('#newActor').value = '';
    render();
  });
  render();
  showModal();
}

let actorPageState = {
  q: '',
  gender: 'all',
  identity: 'all',
  sort: 'last_used',
  direction: -1,
  favTop: true
};

let editingActorRowId = null;

let actorLibraryPage = 1,
  actorLibraryLastFilter = '';

let actorReturnWorkId = null,
  actorReturnWorkMode = 'view',
  workReturnActorId = null;

function actorLibraryPageSize() {
  const n = Number(settings.actor_page_size) || 24;
  return [12, 24, 48, 96].includes(n) ? n : 24;
}

function renderActorPager(total) {
  const size = actorLibraryPageSize(),
    pages = Math.max(1, Math.ceil(total / size));
  actorLibraryPage = Math.max(1, Math.min(pages, actorLibraryPage));
  const start = total ? (actorLibraryPage - 1) * size + 1 : 0,
    end = Math.min(total, actorLibraryPage * size);
  const pageOptions = Array.from(
    { length: pages },
    (_, i) =>
      `<option value="${i + 1}"${i + 1 === actorLibraryPage ? ' selected' : ''}>第 ${i + 1} 頁</option>`
  ).join('');
  const sizeOptions = [12, 24, 48, 96]
    .map(n => `<option value="${n}"${n === size ? ' selected' : ''}>${n}</option>`)
    .join('');
  [$('#actorPagerTop'), $('#actorPagerBottom')].filter(Boolean).forEach((host, i) => {
    host.classList.toggle('single-page', pages <= 1);
    host.hidden = i > 0 && pages <= 1;
    host.innerHTML = `<span class="meta">顯示 ${start}–${end}／${total} 位</span><div class="pager-actions"><label class="size-control">每頁 <select class="size-select actor-size-select" aria-label="每頁顯示人物數量">${sizeOptions}</select> 位</label><span class="pager-nav"><button class="ghost actor-page-prev" type="button"${actorLibraryPage <= 1 ? ' disabled' : ''}>← 上一頁</button><select class="page-select actor-page-select" aria-label="選擇人物頁面">${pageOptions}</select><b>／ 共 ${pages} 頁</b><button class="ghost actor-page-next" type="button"${actorLibraryPage >= pages ? ' disabled' : ''}>下一頁 →</button></span></div>`;
    host.querySelector('.actor-page-prev').onclick = () => {
      actorLibraryPage--;
      renderActorPage();
      document.querySelector('#page-actors')?.scrollIntoView({ behavior: 'smooth' });
    };
    host.querySelector('.actor-page-next').onclick = () => {
      actorLibraryPage++;
      renderActorPage();
      document.querySelector('#page-actors')?.scrollIntoView({ behavior: 'smooth' });
    };
    host.querySelector('.actor-page-select').onchange = e => {
      actorLibraryPage = Number(e.target.value) || 1;
      renderActorPage();
      document.querySelector('#page-actors')?.scrollIntoView({ behavior: 'smooth' });
    };
    host.querySelector('.actor-size-select').onchange = e => {
      settings.actor_page_size = Number(e.target.value);
      actorLibraryPage = 1;
      saveData();
      renderActorPage();
    };
  });
}

function actorWorkCredit(work, actor) {
  const meta = castMetaForCard(work, actor) || {};
  const type =
    meta.cast_type && meta.cast_type !== '未知'
      ? meta.cast_type
      : work.cast_role || (work.work_format === '動畫' ? '配音' : '參演');
  const role = meta.role_name && meta.role_name !== '未知' ? `飾 ${meta.role_name}` : '角色未設定';
  return `${type}｜${role}`;
}

function openWorkFromActor(workId) {
  workReturnActorId = editingActorId;
  openWorkView(workId);
}

function renameActor(oldName, newName) {
  oldName = String(oldName || '').trim();
  newName = String(newName || '').trim();

  if (!oldName || !newName) {
    showToast('演員姓名不能為空白');
    return false;
  }
  if (oldName === newName) return true;

  const actor = actors.find(a => a.name === oldName);
  if (!actor) {
    showToast('找不到原演員資料');
    return false;
  }

  const collision = findActorByEquivalentName(newName);
  if (collision && collision !== actor) {
    showToast(`無法改名：「${newName}」與「${collision.name}」疑似同一演員`);
    return false;
  }

  actor.name = newName;

  const remap = n => (sameActorName(n, oldName) ? newName : n);
  selectedMale = [...new Set(selectedMale.map(remap))];
  selectedFemale = [...new Set(selectedFemale.map(remap))];

  historyData.forEach(h => {
    if (Array.isArray(h.actors)) h.actors = [...new Set(h.actors.map(remap))];
    if (Array.isArray(h.male_actors)) h.male_actors = [...new Set(h.male_actors.map(remap))];
    if (Array.isArray(h.female_actors)) h.female_actors = [...new Set(h.female_actors.map(remap))];

    if (Array.isArray(h.actors)) {
      const actorText = h.actors.join('x');
      const ratingText = Array.isArray(h.ratings) ? h.ratings.join('') : h.rating || '';
      h.output = `[Multi Sub]《${h.title || ''}》${actorText}${ratingText ? ' ' + ratingText : ''}`;
    }
  });

  saveData();
  update();
  renderRecent();
  renderHistoryPage();
  renderSystemPage();
  showToast(`已將「${oldName}」改名為「${newName}」`);
  return true;
}

function getActorWorks(actorName) {
  const key = actorKey(actorName);
  return historyData.filter(h => (Array.isArray(h.actors) ? h.actors : []).some(n => actorKey(n) === key));
}

function getActorPartners(actorName) {
  const key = actorKey(actorName);
  const counter = new Map();
  getActorWorks(actorName).forEach(h => {
    (Array.isArray(h.actors) ? h.actors : []).forEach(n => {
      if (actorKey(n) === key) return;
      const k = actorKey(n);
      if (!k) return;
      if (!counter.has(k)) counter.set(k, { name: n, count: 0, works: [] });
      const x = counter.get(k);
      x.count++;
      x.works.push(h.title || '');
    });
  });
  return [...counter.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-Hant'));
}

function openActorRelations(actorName) {
  const works = getActorWorks(actorName);
  const partners = getActorPartners(actorName);

  $('#modalTitle').textContent = `${actorName}｜作品與搭檔`;
  $('#modalBody').innerHTML = `
    <div class="mini-stat" style="margin-bottom:16px">
      <div><strong>${works.length}</strong><span>參演作品</span></div>
      <div><strong>${partners.length}</strong><span>合作演員</span></div>
      <div><strong>${partners[0]?.count || 0}</strong><span>最高合作次數</span></div>
    </div>

    <div class="system-card">
      <h3>🎞️ 參演作品</h3>
      ${
        works.length
          ? `<table class="table">
        <thead><tr><th>劇名</th><th>共同演員</th><th>評價</th><th>時間</th></tr></thead>
        <tbody>${works
          .map(
            h => `<tr>
          <td>${esc(h.title || '')}</td>
          <td>${esc((h.actors || []).filter(n => actorKey(n) !== actorKey(actorName)).join(' × ') || '—')}</td>
          <td>${esc(h.rating || '')}</td>
          <td>${h.time ? new Date(h.time).toLocaleDateString() : '—'}</td>
        </tr>`
          )
          .join('')}</tbody>
      </table>`
          : '<div class="meta">尚無作品紀錄</div>'
      }
    </div>

    <div class="system-card">
      <h3>🤝 合作演員</h3>
      ${
        partners.length
          ? `<table class="table">
        <thead><tr><th>演員</th><th>合作次數</th><th>共同作品</th></tr></thead>
        <tbody>${partners
          .map(
            p => `<tr>
          <td>${esc(p.name)}</td>
          <td>${p.count}</td>
          <td>${esc([...new Set(p.works)].join('、'))}</td>
        </tr>`
          )
          .join('')}</tbody>
      </table>`
          : '<div class="meta">尚無合作共演紀錄</div>'
      }
    </div>
  `;
  showModal();
}

function actorIdentityLabel(v) {
  return v === 'voice_actor'
    ? '配音員'
    : v === 'actor_voice'
      ? '演員兼配音員'
      : v === 'other'
        ? '其他'
        : '演員';
}

function normalizeActorIdentity(a) {
  if (!a) return 'actor';
  if (!a.identity) a.identity = 'actor';
  return a.identity;
}

function mergeActorIdentity(current, incoming) {
  current = current || 'actor';
  incoming = incoming || 'actor';
  if (current === incoming) return current;
  if (current === 'actor_voice' || incoming === 'actor_voice') return 'actor_voice';
  if (
    (current === 'actor' && incoming === 'voice_actor') ||
    (current === 'voice_actor' && incoming === 'actor')
  )
    return 'actor_voice';
  if (incoming === 'other') return current;
  return incoming;
}

function renderActorPage() {
  if (!$('#actorPageSearch')) return;
  actors.forEach(normalizeActorIdentity);
  actorPageState.q = $('#actorPageSearch').value.trim();
  actorPageState.gender = $('#actorPageGender').value;
  actorPageState.identity = $('#actorPageIdentity')?.value || 'all';
  actorPageState.sort = $('#actorPageSort').value;
  actorPageState.favTop = $('#actorPageFavTop').checked;

  let rows = actors.filter(
    a =>
      (!actorPageState.q || a.name.toLowerCase().includes(actorPageState.q.toLowerCase())) &&
      (actorPageState.gender === 'all' || a.gender === actorPageState.gender) &&
      (actorPageState.identity === 'all' || normalizeActorIdentity(a) === actorPageState.identity)
  );
  const genderOrder = { male: 0, female: 1, unknown: 2 };
  rows.sort((a, b) => {
    if (actorPageState.favTop && a.favorite !== b.favorite) return a.favorite ? -1 : 1;
    let av, bv;
    switch (actorPageState.sort) {
      case 'name':
        av = a.name;
        bv = b.name;
        break;
      case 'gender':
        av = genderOrder[a.gender] ?? 9;
        bv = genderOrder[b.gender] ?? 9;
        break;
      case 'use_count':
        av = a.use_count || 0;
        bv = b.use_count || 0;
        break;
      case 'last_used':
        av = a.last_used ? Date.parse(a.last_used) : 0;
        bv = b.last_used ? Date.parse(b.last_used) : 0;
        break;
      default:
        av = a.favorite ? 1 : 0;
        bv = b.favorite ? 1 : 0;
    }
    if (typeof av === 'string') return av.localeCompare(bv, 'zh-Hant') * actorPageState.direction;
    return (av - bv) * actorPageState.direction;
  });

  const actorFilterKey = [
    actorPageState.q,
    actorPageState.gender,
    actorPageState.identity,
    actorPageState.sort,
    actorPageState.direction,
    actorPageState.favTop
  ].join('|');
  if (actorFilterKey !== actorLibraryLastFilter) {
    actorLibraryPage = 1;
    actorLibraryLastFilter = actorFilterKey;
  }
  const filteredActorCount = rows.length,
    actorSize = actorLibraryPageSize(),
    actorPages = Math.max(1, Math.ceil(filteredActorCount / actorSize));
  actorLibraryPage = Math.max(1, Math.min(actorPages, actorLibraryPage));
  rows = rows.slice((actorLibraryPage - 1) * actorSize, actorLibraryPage * actorSize);
  renderActorPager(filteredActorCount);

  $('#actorPageDirection').textContent = actorPageState.direction === 1 ? '升冪 ↑' : '降冪 ↓';
  const actorPageCountEl = $('#actorPageCount');
  if (actorPageCountEl) actorPageCountEl.textContent = `符合 ${filteredActorCount} / ${actors.length} 位演員`;
  const workCounts = new Map(actors.map(a => [a.id, getActorWorks(a.name).length]));
  $('#actorStatTotal').textContent = actors.length;
  $('#actorStatFav').textContent = actors.filter(a => a.favorite).length;
  $('#actorStatActive').textContent = actors.filter(a => (workCounts.get(a.id) || 0) > 0).length;
  $('#actorStatUnused').textContent = actors.filter(a => (workCounts.get(a.id) || 0) === 0).length;
  const genderLabel = v => (v === 'male' ? '男' : v === 'female' ? '女' : '未分類');
  const initials = name => [...String(name || '演')].slice(0, 2).join('');
  const actorView = settings.actor_view === 'table' ? 'table' : 'cards';
  $('#actorViewCards')?.classList.toggle('active', actorView === 'cards');
  $('#actorViewTable')?.classList.toggle('active', actorView === 'table');
  const rowHtml = a => {
    const encoded = encodeURIComponent(a.name),
      works = workCounts.get(a.id) || 0,
      isEdit = editingActorRowId === a.id;
    if (isEdit)
      return `<tr class="edit-row" data-actor-id="${a.id}">
      <td><button class="ghost ap-fav" data-name="${encoded}" title="切換最愛">${a.favorite ? '★' : '☆'}</button></td>
      <td><input class="textbox ap-edit-name" value="${esc(a.name)}" aria-label="演員姓名"></td>
      <td><select class="textbox ap-edit-gender"><option value="male"${a.gender === 'male' ? ' selected' : ''}>男</option><option value="female"${a.gender === 'female' ? ' selected' : ''}>女</option><option value="unknown"${a.gender === 'unknown' ? ' selected' : ''}>未分類</option></select></td>
      <td><select class="textbox ap-edit-identity"><option value="actor"${normalizeActorIdentity(a) === 'actor' ? ' selected' : ''}>演員</option><option value="voice_actor"${normalizeActorIdentity(a) === 'voice_actor' ? ' selected' : ''}>配音員</option><option value="actor_voice"${normalizeActorIdentity(a) === 'actor_voice' ? ' selected' : ''}>演員兼配音員</option><option value="other"${normalizeActorIdentity(a) === 'other' ? ' selected' : ''}>其他</option></select></td>
      <td>${works}</td><td class="hide-mobile">${a.use_count || 0}</td><td class="hide-mobile">${a.last_used ? new Date(a.last_used).toLocaleDateString() : '—'}</td>
      <td><div class="actor-table-actions"><button class="primary ap-save" data-id="${a.id}">儲存</button><button class="ghost ap-cancel">取消</button></div></td></tr>`;
    return `<tr class="actor-row" data-id="${a.id}" tabindex="0" aria-label="查看 ${esc(a.name)} 的詳細資料">
      <td><button class="ghost ap-fav" data-name="${encoded}" title="切換最愛">${a.favorite ? '★' : '☆'}</button></td>
      <td><div class="actor-table-person"><div class="actor-table-avatar">${esc(initials(a.name))}</div><div><button class="actor-table-name ap-open" data-id="${a.id}">${esc(a.name)}</button><div class="actor-table-sub">${works ? `${works} 部參演作品` : '尚未加入作品'}</div></div></div></td>
      <td><span class="actor-table-pill">${genderLabel(a.gender)}</span></td><td><span class="actor-table-pill">${actorIdentityLabel(normalizeActorIdentity(a))}</span></td>
      <td>${works}</td><td class="hide-mobile">${a.use_count || 0}</td><td class="hide-mobile">${a.last_used ? new Date(a.last_used).toLocaleDateString() : '—'}</td>
      <td><div class="actor-table-actions"><button class="ghost ap-open" data-id="${a.id}">查看詳情</button><button class="ghost ap-edit" data-id="${a.id}">編輯</button><button class="danger ap-del" data-name="${encoded}">刪除</button></div></td></tr>`;
  };
  const cardHtml = a => {
    const works = getActorWorks(a.name),
      latest = [...works].sort(
        (x, y) => Date.parse(y.updated_at || y.time || 0) - Date.parse(x.updated_at || x.time || 0)
      )[0],
      encoded = encodeURIComponent(a.name);
    return `<article class="person-card" data-id="${esc(a.id)}" tabindex="0"><div class="person-photo"><span class="person-initial">${esc(initials(a.name))}</span>${a.portrait_image_id ? `<img data-actor-image-id="${esc(a.portrait_image_id)}" alt="${esc(a.name)} 肖像" hidden>` : ''}<button class="ghost person-fav ap-fav" data-name="${encoded}" type="button">${a.favorite ? '★' : '☆'}</button></div><div class="person-body"><div class="person-name">${esc(a.name)}</div><div class="person-meta"><span class="actor-table-pill">${genderLabel(a.gender)}</span><span class="actor-table-pill">${actorIdentityLabel(normalizeActorIdentity(a))}</span><span class="actor-table-pill">${works.length} 部作品</span></div><div class="person-latest">${latest ? `最新：《${esc(latest.title || '未命名作品')}》` : '尚未加入參演作品'}</div><div class="person-actions"><button class="primary ap-open" data-id="${esc(a.id)}" type="button">查看人物</button><button class="ghost ap-edit" data-id="${esc(a.id)}" type="button">快速編輯</button></div></div></article>`;
  };
  $('#actorPageTable').innerHTML = !rows.length
    ? '<div class="actor-table-empty">找不到符合條件的演員</div>'
    : actorView === 'cards'
      ? `<div class="actor-profile-grid">${rows.map(cardHtml).join('')}</div>`
      : `<div class="actor-table"><table class="table"><thead><tr><th>最愛</th><th>演員</th><th>性別</th><th>身分</th><th>作品</th><th class="hide-mobile">使用</th><th class="hide-mobile">最近使用</th><th style="text-align:right">操作</th></tr></thead><tbody>${rows.map(rowHtml).join('')}</tbody></table></div>`;
  hydrateActorImages('#actorPageTable');

  $$('.ap-fav').forEach(b =>
    b.addEventListener('click', () => {
      const n = decodeURIComponent(b.dataset.name);
      const a = actors.find(x => x.name === n);
      if (a) a.favorite = !a.favorite;
      saveData();
      renderActorPage();
      renderQuickActors();
      renderSystemPage();
    })
  );
  $$('.ap-open').forEach(b =>
    b.addEventListener('click', e => {
      e.stopPropagation();
      openActorDetail(b.dataset.id);
    })
  );
  $$('.actor-row').forEach(row => {
    const open = () => openActorDetail(row.dataset.id);
    row.addEventListener('click', e => {
      if (!e.target.closest('button,input,select')) open();
    });
    row.addEventListener('keydown', e => {
      if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('button,input,select')) {
        e.preventDefault();
        open();
      }
    });
  });
  $$('.person-card').forEach(card => {
    card.addEventListener('click', e => {
      if (!e.target.closest('button')) openActorDetail(card.dataset.id);
    });
    card.addEventListener('keydown', e => {
      if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('button')) {
        e.preventDefault();
        openActorDetail(card.dataset.id);
      }
    });
  });
  $$('.ap-edit').forEach(b =>
    b.addEventListener('click', e => {
      e.stopPropagation();
      if (actorView === 'cards') {
        openActorDetail(b.dataset.id);
        setTimeout(() => toggleActorEdit(true), 0);
      } else {
        editingActorRowId = b.dataset.id;
        renderActorPage();
        setTimeout(() => $('.ap-edit-name')?.focus(), 0);
      }
    })
  );
  $$('.ap-cancel').forEach(b =>
    b.addEventListener('click', () => {
      editingActorRowId = null;
      renderActorPage();
    })
  );
  $$('.ap-save').forEach(b =>
    b.addEventListener('click', () => {
      const a = actorById(b.dataset.id);
      if (!a) return;
      const row = b.closest('tr'),
        oldName = a.name,
        newName = row.querySelector('.ap-edit-name').value.trim();
      if (oldName !== newName && !renameActor(oldName, newName)) return;
      const fresh = actorById(b.dataset.id) || findActorByEquivalentName(newName);
      if (!fresh) return;
      fresh.gender = row.querySelector('.ap-edit-gender').value;
      fresh.identity = row.querySelector('.ap-edit-identity').value;
      editingActorRowId = null;
      saveData();
      renderActorPage();
      renderQuickActors();
      renderSystemPage();
      showToast('演員資料已儲存');
    })
  );
  $$('.ap-del').forEach(b =>
    b.addEventListener('click', () => {
      const n = decodeURIComponent(b.dataset.name);
      if (confirm(`確定刪除「${n}」？`)) {
        actors = actors.filter(a => a.name !== n);
        selectedMale = selectedMale.filter(x => x !== n);
        selectedFemale = selectedFemale.filter(x => x !== n);
        saveData();
        update();
        renderActorPage();
        renderSystemPage();
      }
    })
  );
}
