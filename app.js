import { openHumanDat, actionParts } from './ypf.js';
import { attachAnimations } from './renderer.js';
import { buildDb } from './db.js';
import { humanDatNames, selectHumanDats } from './selection.js';

const $ = selector => document.querySelector(selector);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
const sources = new Map();
let groups = [], db = [], tab = 'actions', ap = 0, dp = 0, stopAnimations = () => {};
const perActions = 8, perDb = 15;
const required = humanDatNames;

$('#asgard-folder').addEventListener('change', async e => {
  if (!e.target.files.length) return;
  try {
    const picked = selectHumanDats(e.target.files);
    await loadDats(picked, true);
  } catch (err) { $('#dat-status').textContent = `フォルダの読み込みに失敗しました：${err.message}`; }
  finally { e.target.value = ''; }
});

$('#dat-files').addEventListener('change', async e => {
  if (!e.target.files.length) return;
  try { await loadDats(new Map([...e.target.files].map(file => [file.name.toLowerCase(), file])), false); }
  catch (err) { $('#dat-status').textContent = `読み込みに失敗しました：${err.message}`; }
  finally { e.target.value = ''; }
});

async function loadDats(selected, replace) {
  $('#dat-status').textContent = 'DATを読み込んでいます…';
  const incoming = new Map(replace ? [] : sources);
  for (const [name, file] of selected) {
      if (!required.includes(name)) throw Error(`対象外のDATです：${file.name}`);
      if (file.size > 100_000_000) throw Error(`${file.name} は100MBを超えています`);
      incoming.set(name, openHumanDat(await file.arrayBuffer(), name));
  }
    sources.clear(); for (const [name, source] of incoming) sources.set(name, source);
    const available = required.filter(name => sources.has(name));
    const maximum = Math.max(0, ...['mb000.dat','wb000.dat','mh000.dat','wh000.dat'].map(name => sources.get(name)?.sets[0]?.actions.length ?? 0));
    groups = Array.from({ length: Math.ceil(maximum / 8) }, (_, group) => ({ group, first: group * 8, last: Math.min(maximum - 1, group * 8 + 7), slots: Array.from({ length: 8 }, (_, direction) => {
      const action = group * 8 + direction;
      const entry = { direction, action: action < maximum ? action : null };
      for (const [gender, bodyName, headName] of [['male','mb000.dat','mh000.dat'],['female','wb000.dat','wh000.dat']]) {
        const body = sources.get(bodyName), head = sources.get(headName);
        const bodyAction = body?.sets[0]?.actions[action], headAction = head?.sets[0]?.actions[action];
        entry[gender] = body && head && (bodyAction?.length || headAction?.length) ? {
          kind: bodyAction?.length ? '身体＋頭部' : '頭部のみ',
          parts: [...actionParts(body, action), ...actionParts(head, action)]
        } : null;
      }
      return entry;
    }) }));
    $('#dat-status').textContent = `読込済み：${available.join('・')}。${available.length < 4 ? '性別ごとに身体と頭部の2点を揃えると表示できます。' : '男女とも表示できます。'}`;
    if (!sources.has($('#gender').value === 'male' ? 'mb000.dat' : 'wb000.dat')) $('#gender').value = 'female';
    ap = 0; drawActions(); updateStats();
}

$('#db-files').addEventListener('change', async e => {
  const files = [...e.target.files]; if (!files.length) return;
  $('#db-status').textContent = '定義を読み込んでいます…';
  try {
    const chosen = new Map(files.map(f => [f.name.toLowerCase(), f]));
    const names = ['motiondb.txt','skillvisualdb.txt','skilldb.txt'];
    if (names.some(n => !chosen.has(n))) throw Error('3点をまとめて選んでください');
    if (files.some(f => f.size > 20_000_000)) throw Error('20MBを超える定義ファイルがあります');
    const text = await Promise.all(names.map(n => chosen.get(n).text()));
    db = buildDb(...text); dp = 0;
    $('#db-status').textContent = `定義を読み込みました：DB Motion ID ${db.length}件。`;
    drawDb(); updateStats();
  } catch (err) { $('#db-status').textContent = `読み込みに失敗しました：${err.message}`; }
  finally { e.target.value = ''; }
});

function updateStats() {
  const count = groups.flatMap(x => x.slots).reduce((n, slot) => n + Number(!!slot.male) + Number(!!slot.female), 0);
  $('#stats').innerHTML = `<span class="stat">DAT action組 ${groups.length}</span><span class="stat">男女の動き ${count}</span><span class="stat">DB Motion ID ${db.length}</span><span class="stat">画像とDB値の対応：未確認</span>`;
  $('#sources').textContent = `読込DAT：${required.filter(x => sources.has(x)).join('・') || 'なし'}。DB定義：${db.length ? '利用者が選択したMotionDB / SkillVisualDB / SkillDB' : '未選択'}。表示位置・時間・頭部の重ね方は旧日本版実機との一致未検証。`;
}

function setTab(next) {
  tab = next; $('#actions-panel').classList.toggle('hidden', next !== 'actions'); $('#db-panel').classList.toggle('hidden', next !== 'db');
  for (const [name, id] of [['actions','#tab-actions'],['db','#tab-db']]) { $(id).classList.toggle('active', name === next); $(id).setAttribute('aria-selected', String(name === next)); }
  next === 'actions' ? drawActions() : (stopAnimations(), drawDb());
}
$('#tab-actions').onclick = () => setTab('actions'); $('#tab-db').onclick = () => setTab('db');
for (const id of ['#action-query','#gender','#availability']) $(id).addEventListener(id === '#action-query' ? 'input' : 'change', () => { ap = 0; drawActions(); });
for (const id of ['#db-query','#db-field']) $(id).addEventListener(id === '#db-query' ? 'input' : 'change', () => { dp = 0; drawDb(); });
$('#prev-action').onclick = () => { ap--; drawActions(); }; $('#next-action').onclick = () => { ap++; drawActions(); };
$('#prev-db').onclick = () => { dp--; drawDb(); }; $('#next-db').onclick = () => { dp++; drawDb(); };
const toneKey = 'asgard-motion-catalog-background';
try { const saved = localStorage.getItem(toneKey); if (['white','black','gray'].includes(saved)) $('#background-tone').value = saved; } catch {}
$('#groups').dataset.tone = $('#background-tone').value;
$('#background-tone').addEventListener('change', () => { $('#groups').dataset.tone = $('#background-tone').value; try { localStorage.setItem(toneKey, $('#background-tone').value); } catch {} });

function partText(p) { return `<div class="source-line"><b>${esc(p.dat)}</b> / ${esc(p.ypf)} / セット ${p.set}<br>フレームID：${p.frames.map(esc).join(', ') || '記録なし'}<br>時間値：${p.times.map(esc).join(', ') || '記録なし'}</div>`; }
function slot(s, gender) {
  const asset = s[gender], idx = s.action;
  return `<div class="direction"><h3>方向枠 ${s.direction} · action ${idx === null ? 'なし' : idx}</h3><div class="stage">${asset ? `<canvas width="180" height="180" data-action="${idx}" role="img" aria-label="${gender === 'male' ? '男性' : '女性'}のDAT action ${idx} の繰り返しアニメーション"></canvas>` : `<div class="missing">${idx === null ? 'DATの範囲外' : 'この素体の動きなし'}</div>`}</div>${asset ? `<div class="meta">${esc(asset.kind)}</div><details><summary>元DAT・セット・フレーム</summary>${asset.parts.map(partText).join('')}</details>` : `<div class="meta">action ${idx === null ? '範囲外' : idx}：未対応</div>`}</div>`;
}
function drawActions() {
  stopAnimations(); stopAnimations = () => {};
  if (!groups.length) return;
  const q = $('#action-query').value.trim().toLowerCase(), gender = $('#gender').value, avail = $('#availability').value;
  const found = groups.filter(x => {
    const any = x.slots.some(s => s[gender]);
    return (avail === 'all' || (avail === 'available' && any) || (avail === 'missing' && !any)) && (!q || String(x.group) === q || x.slots.some(s => String(s.action) === q) || x.slots.some(s => s[gender]?.parts.some(p => p.dat.toLowerCase().includes(q))));
  });
  const pages = Math.max(1, Math.ceil(found.length / perActions)); ap = Math.max(0, Math.min(ap, pages - 1));
  $('#action-count').textContent = `該当 ${found.length} 組 · 1ページ ${perActions} 組`;
  $('#action-page').textContent = `${ap + 1} / ${pages}`; $('#prev-action').disabled = ap === 0; $('#next-action').disabled = ap >= pages - 1;
  $('#action-pager').classList.remove('hidden');
  $('#groups').innerHTML = found.slice(ap * perActions, (ap + 1) * perActions).map(x => `<article class="group"><div class="group-head"><h2>DAT action ${x.first}～${x.last}</h2><span class="badge">8方向を1組で表示 · DB ID 未対応</span></div><div class="directions">${x.slots.map(s => slot(s, gender)).join('')}</div></article>`).join('') || '<p class="empty">該当するaction組はありません。</p>';
  const body = sources.get(gender === 'male' ? 'mb000.dat' : 'wb000.dat'), head = sources.get(gender === 'male' ? 'mh000.dat' : 'wh000.dat');
  if (body && head) stopAnimations = attachAnimations($('#groups'), body, head, err => { $('#dat-status').textContent = `画像の復号に失敗しました：${err.message}`; });
}
function drawDb() {
  if (!db.length) return;
  const q = $('#db-query').value.trim().toLowerCase(), field = $('#db-field').value, numeric = /^\d+$/.test(q);
  const found = db.filter(x => {
    const uses = x.uses.filter(u => !field || u.field === field);
    return (!field || uses.length) && (!q || (numeric ? String(x.id) === q : x.note.toLowerCase().includes(q) || uses.some(u => [u.field,u.key,u.name].join(' ').toLowerCase().includes(q))));
  });
  const pages = Math.max(1, Math.ceil(found.length / perDb)); dp = Math.max(0, Math.min(dp, pages - 1));
  $('#db-count').textContent = `該当 ${found.length} ID`; $('#db-page').textContent = `${dp + 1} / ${pages}`;
  $('#prev-db').disabled = dp === 0; $('#next-db').disabled = dp >= pages - 1; $('#db-pager').classList.remove('hidden');
  $('#db-rows').innerHTML = found.slice(dp * perDb, (dp + 1) * perDb).map(x => {
    const uses = x.uses.filter(v => !field || v.field === field), fields = [...new Set(uses.map(v => v.field))];
    return `<article class="dbrow"><div class="dbtop"><span class="dbid">DB Motion ID ${x.id}</span><span class="muted">${esc(x.note)}</span></div><div class="fields">${fields.map(f => `<span class="field">${esc(f)}=${x.id}</span>`).join('') || '<span class="meta">この定義では参照なし</span>'}</div><div class="meta">SkillVisualDB参照 ${uses.length} 行 · 対応アニメーション：未確認</div>${uses.length ? `<details><summary>参照スキルを表示</summary><ul class="examples">${uses.map(v => `<li>${esc(v.field)}=${x.id} · ${esc(v.name || v.key)} <span class="meta">(${esc(v.key)})</span></li>`).join('')}</ul></details>` : ''}</article>`;
  }).join('') || '<p class="empty">該当するDB Motion IDはありません。</p>';
}
updateStats();
