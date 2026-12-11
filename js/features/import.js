/* Batch import from scanned folders. */

function stripExtension(name) {
  return String(name || '')
    .replace(/\.(mkv|mp4|avi|mov|wmv|m4v|ts|webm)$/i, '')
    .trim();
}

function cleanTitleText(s) {
  return String(s || '')
    .replace(/^\s*\d{1,3}[\.、_\-\s]+/, '')
    .replace(/\s*[（(]\s*\d+\s*(集|全集)?\s*[)）]\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseRating(text) {
  const s = String(text || '');
  const m = s.match(/(?:^|\s)(@@|@|!|#|!@@|!@|!#)(?:\s*$)/);
  if (m) return m[1].match(/@@|@|!|#/g) || [];
  const end = s.match(/([!#@]{1,4})\s*$/);
  return end ? end[1].match(/@@|@|!|#/g) || [] : [];
}

function knownGender(name) {
  const a = findActorByEquivalentName(name);
  return a?.gender || 'unknown';
}

function splitActorNames(text) {
  let s = String(text || '').trim();
  s = s.replace(/[!#@]+$/, '').trim();
  if (!s) return [];
  return s
    .split(/\s*(?:&|＆|×|x|X|✕|\+|、|，|,)\s*/)
    .map(x => x.trim())
    .filter(Boolean);
}

function normalizeScanPath(path) {
  return String(path || '')
    .replace(/\\/g, '/')
    .replace(/\/+$/, '')
    .trim()
    .toLowerCase();
}

function scanFingerprint(items) {
  let h = 2166136261;
  String(items || '')
    .split('')
    .forEach(ch => {
      h ^= ch.charCodeAt(0);
      h = Math.imul(h, 16777619);
    });
  return (h >>> 0).toString(16).padStart(8, '0');
}

function scanMetaForFiles(files) {
  const list = [...files]
    .map(f => `${normalizeScanPath(f.webkitRelativePath || f.name)}|${f.size || 0}|${f.lastModified || 0}`)
    .sort();
  return { file_count: list.length, fingerprint: scanFingerprint(list.join('\n')) };
}

function findImportedSource(path) {
  const key = normalizeScanPath(path);
  if (!key) return null;
  return historyData.find(h => h.imported && normalizeScanPath(h.source_path) === key) || null;
}

function parseExistingName(raw, path, type, scanMeta = {}) {
  const original = stripExtension(raw);
  let work = original;
  let title = '',
    actorPart = '',
    prefix = '',
    episode = '';

  const ep = work.match(/[（(]\s*(\d+)\s*(?:集)?\s*[)）]/);
  if (ep) episode = ep[1];

  const prefixMatch = work.match(/^\s*\[([^\]]+)\]\s*/);
  if (prefixMatch) {
    prefix = prefixMatch[1].trim();
    work = work.slice(prefixMatch[0].length).trim();
  }

  const book = work.match(/[《〈](.*?)[》〉]/);
  if (book) {
    title = book[1].trim();
    actorPart = work.slice((book.index || 0) + book[0].length).trim();
  } else {
    let temp = cleanTitleText(work);
    const epPos = temp.search(/[（(]\s*\d+\s*(?:集)?\s*[)）]/);
    if (epPos >= 0) {
      title = cleanTitleText(temp.slice(0, epPos));
      actorPart = temp
        .slice(epPos)
        .replace(/^[（(].*?[)）]\s*/, '')
        .trim();
    } else {
      const parts = temp.split(/\s{1,}/);
      if (parts.length >= 2) {
        title = parts[0];
        actorPart = parts.slice(1).join(' ');
      } else title = temp;
    }
  }

  title = cleanTitleText(title);
  actorPart = actorPart.replace(/^[：:\-–—]\s*/, '').trim();
  const rating = parseRating(original);
  const actorNames = splitActorNames(actorPart);
  const parsedActors = actorNames.map(name => {
    const existing = findActorByEquivalentName(name);
    return { name: existing?.name || name, gender: existing?.gender || 'unknown' };
  });

  const normalizedActors = parsedActors
    .map(a => actorKey(a.name))
    .filter(Boolean)
    .sort()
    .join('|');
  const duplicate = historyData.some(h => {
    let hTitle = String(h.title || '').trim();
    let newTitle = title;
    try {
      if (ccT2S) {
        hTitle = ccT2S(hTitle);
        newTitle = ccT2S(newTitle);
      }
    } catch {}
    const sameTitle = hTitle.replace(/\s+/g, '').toLowerCase() === newTitle.replace(/\s+/g, '').toLowerCase();
    const oldActors = (Array.isArray(h.actors) ? h.actors : [])
      .map(actorKey)
      .filter(Boolean)
      .sort()
      .join('|');
    return sameTitle && normalizedActors && oldActors === normalizedActors;
  });
  const previous = findImportedSource(path);
  const changed = !!(
    previous &&
    previous.source_fingerprint &&
    scanMeta.fingerprint &&
    previous.source_fingerprint !== scanMeta.fingerprint
  );
  const imported = !!previous && !changed;
  const needsReview = !title || parsedActors.some(a => a.gender === 'unknown');
  return {
    id: 'imp_' + Math.random().toString(36).slice(2),
    selected: !duplicate && !imported && !changed,
    source: original,
    path,
    type,
    prefix,
    episode,
    title,
    actors: parsedActors,
    ratings: rating.length ? rating : ['@'],
    duplicate,
    needsReview,
    imported,
    changed,
    source_fingerprint: scanMeta.fingerprint || '',
    source_file_count: scanMeta.file_count || 0
  };
}

function looksLikeEpisodeFile(name) {
  const base = stripExtension(name);
  return (
    /^(?:第\s*)?\d{1,4}(?:\s*集)?$/i.test(base) ||
    /^(?:ep|e)\s*0*\d{1,4}$/i.test(base) ||
    /^\d{1,4}[\s._-]*(?:集|话|話)$/i.test(base)
  );
}

function looksLikeNamedDramaFile(name) {
  const base = stripExtension(name);
  return (
    /[《〈].+?[》〉]/.test(base) ||
    /^\s*\d{1,3}[\.、_\-\s]+\s*[《〈]/.test(base) ||
    (/[!#@]{1,4}\s*$/.test(base) && base.length > 8)
  );
}

function scanFolderFiles(files) {
  const fileList = Array.from(files || []);
  const videoExt = /\.(mkv|mp4|avi|mov|wmv|m4v|ts|webm)$/i;
  const ignoredSegments = new Set([
    '$RECYCLE.BIN',
    'System Volume Information',
    '.Trash',
    '.Trashes',
    'lost+found'
  ]);
  const mode = $('#scanMode')?.value || 'auto';
  const folders = new Map(),
    rootVideos = [];

  fileList.forEach(f => {
    const rel = String(f.webkitRelativePath || f.name || '');
    const parts = rel.split('/').filter(Boolean);
    if (!parts.length || parts.some(p => ignoredSegments.has(p)) || !videoExt.test(f.name)) return;
    if (parts.length === 2) {
      rootVideos.push(f);
      return;
    }
    if (parts.length >= 3) {
      const folder = parts[1];
      if (!folders.has(folder))
        folders.set(folder, { name: folder, path: parts.slice(0, 2).join('/'), videos: [] });
      folders.get(folder).videos.push(f);
    }
  });

  const rows = [];
  rootVideos.forEach(f =>
    rows.push(parseExistingName(f.name, f.webkitRelativePath, '影片版本', scanMetaForFiles([f])))
  );

  folders.forEach(info => {
    const vids = info.videos;
    if (mode === 'folder') {
      rows.push(parseExistingName(info.name, info.path, '資料夾', scanMetaForFiles(vids)));
      return;
    }
    if (mode === 'video') {
      vids.forEach(f =>
        rows.push(parseExistingName(f.name, f.webkitRelativePath, '影片版本', scanMetaForFiles([f])))
      );
      return;
    }

    const episodeCount = vids.filter(f => looksLikeEpisodeFile(f.name)).length;
    const named = vids.filter(f => looksLikeNamedDramaFile(f.name));
    const episodeRatio = vids.length ? episodeCount / vids.length : 0;
    const namedRatio = vids.length ? named.length / vids.length : 0;

    if (vids.length > 1 && episodeRatio >= 0.5) {
      rows.push(parseExistingName(info.name, info.path, '資料夾', scanMetaForFiles(vids)));
    } else if (named.length >= 2 && namedRatio >= 0.5) {
      named.forEach(f =>
        rows.push(parseExistingName(f.name, f.webkitRelativePath, '影片版本', scanMetaForFiles([f])))
      );
    } else if (named.length >= 2) {
      named.forEach(f =>
        rows.push(parseExistingName(f.name, f.webkitRelativePath, '影片版本', scanMetaForFiles([f])))
      );
    } else {
      rows.push(parseExistingName(info.name, info.path, '資料夾', scanMetaForFiles(vids)));
    }
  });

  const seen = new Set();
  importRows = rows
    .filter(r => {
      const key = `${r.type}|${r.path}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map(normalizeImportRowTraditional);

  let registryUpdated = false;
  importRows
    .filter(r => r.imported && r.source_fingerprint)
    .forEach(r => {
      const previous = findImportedSource(r.path);
      if (previous && !previous.source_fingerprint) {
        previous.source_fingerprint = r.source_fingerprint;
        previous.source_file_count = r.source_file_count || 0;
        previous.source_scan_type = r.type;
        registryUpdated = true;
      }
    });
  if (registryUpdated) saveData();

  renderImportPreview();
  renderStoriesPage();
  renderRelationDashboard();
}

function refreshImportSummary() {
  if (!importRows.length) return;
  $('#sumTotal').textContent = importRows.length;
  $('#sumNew').textContent = importRows.filter(r => !r.imported && !r.changed && !r.duplicate).length;
  $('#sumImported').textContent = importRows.filter(r => r.imported).length;
  $('#sumReady').textContent = importRows.filter(
    r => !r.needsReview && !r.duplicate && !r.imported && !r.changed
  ).length;
  $('#sumReview').textContent = importRows.filter(r => r.needsReview && !r.imported).length;
  $('#sumChanged').textContent = importRows.filter(r => r.changed).length;
  $('#sumDuplicate').textContent = importRows.filter(r => r.duplicate && !r.imported).length;
  renderImportActorClassifier();
}

function updateImportRowStatus(index) {
  const r = importRows[index];
  if (!r) return;
  r.needsReview = !r.title || r.actors.some(a => a.gender === 'unknown');
  const cell = document.querySelector(`.imp-status[data-i="${index}"]`);
  if (cell) cell.innerHTML = importRowStatus(r);
  refreshImportSummary();
}

function importRowStatus(r) {
  if (r.changed) return '<span class="status-changed">內容有變更</span>';
  if (r.imported) return '<span class="status-imported">已匯入・自動略過</span>';
  if (r.duplicate) return '<span class="status-dup">可能重複</span>';
  if (r.needsReview) return '<span class="status-warn">待確認</span>';
  return '<span class="status-ok">可匯入</span>';
}

function renderImportActorClassifier() {
  const host = $('#importActorClassifier');
  if (!host) return;
  const map = new Map();
  importRows
    .filter(r => !r.imported)
    .forEach(r =>
      r.actors.forEach(a => {
        if (a.gender !== 'unknown' || !a.name.trim()) return;
        const key = actorKey(a.name),
          found = map.get(key);
        if (found) found.count++;
        else map.set(key, { key, name: a.name, count: 1 });
      })
    );
  const unknown = [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'));
  if (!unknown.length) {
    host.innerHTML = '';
    return;
  }
  host.innerHTML = `<details class="import-actor-classifier" open><summary>👥 待分類演員 ${unknown.length} 位｜每人只需設定一次</summary><div class="meta" style="margin-top:7px">設定後會同步套用到這次掃描中所有同名演員，不必逐筆作品選擇。</div><div class="import-actor-classifier-grid">${unknown.map(a => `<label class="import-actor-classifier-row"><span title="${esc(a.name)}">${esc(a.name)}${a.count > 1 ? ` <small>× ${a.count}</small>` : ''}</span><select class="import-actor-gender" data-key="${encodeURIComponent(a.key)}"><option value="unknown">待確認</option><option value="male">男</option><option value="female">女</option></select></label>`).join('')}</div></details>`;
  $$('.import-actor-gender').forEach(sel =>
    sel.addEventListener('change', () => {
      const key = decodeURIComponent(sel.dataset.key),
        value = sel.value;
      importRows.forEach(r =>
        r.actors.forEach(a => {
          if (actorKey(a.name) === key) a.gender = value;
        })
      );
      renderImportPreview();
    })
  );
}

function renderImportPreview() {
  const box = $('#importPreview');
  const summary = $('#importSummary'),
    actions = $('#importActions');
  if (!importRows.length) {
    summary.style.display = 'none';
    actions.style.display = 'none';
    $('#importActorClassifier').innerHTML = '';
    box.innerHTML = '<div class="meta" style="text-align:center;padding:24px">尚未掃描資料夾</div>';
    return;
  }
  summary.style.display = 'grid';
  actions.style.display = 'flex';
  $('#sumTotal').textContent = importRows.length;
  $('#sumNew').textContent = importRows.filter(r => !r.imported && !r.changed && !r.duplicate).length;
  $('#sumImported').textContent = importRows.filter(r => r.imported).length;
  $('#sumReady').textContent = importRows.filter(
    r => !r.needsReview && !r.duplicate && !r.imported && !r.changed
  ).length;
  $('#sumReview').textContent = importRows.filter(r => r.needsReview && !r.imported).length;
  $('#sumChanged').textContent = importRows.filter(r => r.changed).length;
  $('#sumDuplicate').textContent = importRows.filter(r => r.duplicate && !r.imported).length;
  $('#showImportedRows').checked = showImportedRows;
  renderImportActorClassifier();

  const visible = importRows.map((r, i) => ({ r, i })).filter(x => showImportedRows || !x.r.imported);
  box.innerHTML = visible.length
    ? `<div class="import-table-wrap"><table class="table import-table">
  <thead><tr><th>匯入</th><th>來源</th><th>劇名</th><th>演員／性別</th><th>評價</th><th>集數</th><th>狀態</th></tr></thead>
  <tbody>${visible
    .map(
      ({ r, i }) => `
    <tr>
      <td><input type="checkbox" class="imp-check" data-i="${i}" ${r.selected ? 'checked' : ''} ${r.imported ? 'disabled title="已匯入項目自動略過"' : ''}></td>
      <td><strong>${r.type}</strong><div class="import-path">${esc(r.path)}</div></td>
      <td><input class="imp-title" data-i="${i}" value="${esc(r.title)}"></td>
      <td>${
        r.actors.length
          ? r.actors
              .map(
                (a, j) => `<div class="import-actor">
        <input class="imp-actor-name" data-i="${i}" data-j="${j}" value="${esc(a.name)}">
        <select class="imp-gender" data-i="${i}" data-j="${j}">
          <option value="unknown"${a.gender === 'unknown' ? ' selected' : ''}>待確認</option>
          <option value="male"${a.gender === 'male' ? ' selected' : ''}>男</option>
          <option value="female"${a.gender === 'female' ? ' selected' : ''}>女</option>
        </select></div>`
              )
              .join('')
          : '<span class="meta">未辨識演員</span>'
      }</td>
      <td><input class="imp-rating" data-i="${i}" value="${esc(r.ratings.join(''))}" style="width:75px"></td>
      <td>${esc(r.episode || '—')}</td>
      <td class="imp-status" data-i="${i}">${importRowStatus(r)}</td>
    </tr>`
    )
    .join('')}</tbody></table></div>`
    : '<div class="meta" style="text-align:center;padding:28px">本次掃描項目都已匯入。勾選「顯示已匯入項目」可查看。</div>';

  $$('.imp-check').forEach(e =>
    e.addEventListener('change', () => {
      importRows[+e.dataset.i].selected = e.checked;
    })
  );
  $$('.imp-title').forEach(e =>
    e.addEventListener('input', () => {
      const i = +e.dataset.i;
      importRows[i].title = e.value.trim();
      updateImportRowStatus(i);
    })
  );
  $$('.imp-actor-name').forEach(e =>
    e.addEventListener('input', () => {
      const i = +e.dataset.i,
        j = +e.dataset.j;
      importRows[i].actors[j].name = e.value.trim();
      updateImportRowStatus(i);
    })
  );
  $$('.imp-gender').forEach(e =>
    e.addEventListener('change', () => {
      const i = +e.dataset.i,
        j = +e.dataset.j;
      importRows[i].actors[j].gender = e.value;
      updateImportRowStatus(i);
    })
  );
  $$('.imp-rating').forEach(e =>
    e.addEventListener('input', () => {
      importRows[+e.dataset.i].ratings = e.value.match(/@@|@|!|#/g) || [];
    })
  );
}

function commitBatchImport() {
  const chosen = importRows.filter(r => r.selected).map(normalizeImportRowTraditional);
  if (!chosen.length) return showToast('尚未勾選任何項目');
  const unresolved = chosen.filter(r => !r.title || r.actors.some(a => a.gender === 'unknown'));
  if (unresolved.length) {
    showToast(`還有 ${unresolved.length} 筆資料待確認`);
    return;
  }
  const duplicates = chosen.filter(r => r.duplicate);
  if (duplicates.length && !confirm(`勾選項目中有 ${duplicates.length} 筆可能與既有歷史重複，仍要匯入嗎？`))
    return;
  if (!confirm(`確定將 ${chosen.length} 筆既有短劇資料建立到異動紀錄與演員資料庫？`)) return;

  const now = new Date().toISOString();
  chosen.forEach(r => {
    r.title = canonicalWorkTitle(r.title);
    r.actors.forEach(pa => {
      pa.name = canonicalActorName(pa.name);
      let a = findActorByEquivalentName(pa.name);
      if (!a) {
        a = {
          id: makeId('actor'),
          name: pa.name,
          gender: pa.gender,
          use_count: 0,
          last_used: null,
          favorite: false,
          aliases: []
        };
        actors.push(a);
      } else {
        // 繁簡不同但實為同一人時，沿用資料庫既有顯示名稱。
        pa.name = a.name;
        if (a.gender === 'unknown') a.gender = pa.gender;
      }
      a.use_count = (a.use_count || 0) + 1;
      a.last_used = now;
    });
    const male = r.actors.filter(a => a.gender === 'male').map(a => a.name);
    const female = r.actors.filter(a => a.gender === 'female').map(a => a.name);
    const actorNames = r.actors.map(a => a.name);
    const rating = r.ratings.join('');
    const output = `[Multi Sub]《${r.title}》${actorNames.join('x')}${rating ? ' ' + rating : ''}`;
    historyData.unshift({
      id: makeId('work'),
      time: now,
      created_at: now,
      updated_at: now,
      title: r.title,
      actor_ids: r.actors.map(pa => findActorByEquivalentName(pa.name)?.id).filter(Boolean),
      actors: actorNames,
      male_actors: male,
      female_actors: female,
      ratings: [...r.ratings],
      rating,
      output,
      imported: true,
      source_type: '批次掃描',
      source_name: r.source,
      source_path: r.path,
      episode: r.episode || '',
      source_scan_type: r.type,
      source_fingerprint: r.source_fingerprint || '',
      source_file_count: r.source_file_count || 0,
      version_name: '',
      aliases: '',
      work_type: '',
      original_work: '',
      platform: '',
      premiere_date: '',
      episode_duration: '',
      notes: '',
      tags: []
    });
  });
  saveData();
  renderRecent();
  renderHistoryPage();
  renderActorPage();
  renderSystemPage();
  const count = chosen.length;
  importRows = importRows.filter(r => !r.selected);
  renderImportPreview();
  showToast(`已批次建立 ${count} 筆資料`);
}
