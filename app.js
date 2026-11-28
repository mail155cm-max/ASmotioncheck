import { openHumanDat } from './ypf.js';
import { attachAnimations } from './renderer.js';
import { humanDatNames, selectHumanDats } from './selection.js';
import { actionGroups, dbReferences } from './reference-data.js?v=20261128-2';

const $ = selector => document.querySelector(selector);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const sources = new Map();
let stopAnimations = () => {};

$('#asgard-folder').addEventListener('change', async event => {
  if (!event.target.files.length) return;
  try { await loadDats(selectHumanDats(event.target.files), true); }
  catch (error) { $('#dat-status').textContent = `読み込みに失敗しました：${error.message}`; }
  finally { event.target.value = ''; }
});
$('#dat-files').addEventListener('change', async event => {
  if (!event.target.files.length) return;
  try {
    const selected = new Map();
    for (const file of event.target.files) {
      const name = file.name.toLowerCase();
      if (selected.has(name)) throw Error(`同名DATが複数あります：${file.name}`);
      selected.set(name, file);
    }
    await loadDats(selected, false);
  } catch (error) { $('#dat-status').textContent = `読み込みに失敗しました：${error.message}`; }
  finally { event.target.value = ''; }
});

async function loadDats(selected, replace) {
  $('#dat-status').textContent = 'DATを読み込んでいます…';
  const next = new Map(replace ? [] : sources);
  for (const [name, file] of selected) {
    if (!humanDatNames.includes(name)) throw Error(`対象外のDATです：${file.name}`);
    if (file.size > 100_000_000) throw Error(`${file.name} は100MBを超えています`);
    next.set(name, openHumanDat(await file.arrayBuffer(), name));
  }
  sources.clear();
  for (const [name, source] of next) sources.set(name, source);
  const available = humanDatNames.filter(name => sources.has(name));
  const selectedGender = $('#gender').value;
  if (!hasPair(selectedGender) && hasPair(selectedGender === 'male' ? 'female' : 'male'))
    $('#gender').value = selectedGender === 'male' ? 'female' : 'male';
  $('#dat-status').textContent = `読込済み：${available.join('・') || 'なし'}。${hasPair($('#gender').value) ? 'アニメーションを表示します。' : '身体と頭部の2点を揃えると表示できます。'}`;
  draw();
}
function hasPair(gender) {
  return gender === 'male' ? sources.has('mb000.dat') && sources.has('mh000.dat') : sources.has('wb000.dat') && sources.has('wh000.dat');
}
function draw() {
  stopAnimations(); stopAnimations = () => {};
  const gender = $('#gender').value;
  const body = sources.get(gender === 'male' ? 'mb000.dat' : 'wb000.dat');
  const head = sources.get(gender === 'male' ? 'mh000.dat' : 'wh000.dat');
  const ready = !!body && !!head;
  const groups = actionGroups.filter(group => group.slots.some(slot =>
    slot[gender] && (!ready || body.sets[0]?.actions[slot.action]?.length || head.sets[0]?.actions[slot.action]?.length)));
  $('#count').textContent = `既存の抽出で動きを確認した ${groups.length} 組（${gender === 'male' ? '男性' : '女性'}）。${ready ? '選択したDATでも確認できた組を表示中。' : 'DATを選ぶと再生します。'}`;
  $('#groups').innerHTML = groups.map(group => {
    const slots = group.slots.filter(slot => slot[gender] && (!ready || body.sets[0]?.actions[slot.action]?.length || head.sets[0]?.actions[slot.action]?.length));
    return `<article class="group"><div class="group-head"><h2>DAT action ${group.label || `${group.first}～${group.last}`}</h2><span class="badge">DB Motion ID：対応未確認</span></div>
      <div class="group-name">モーション名（仮）：DAT action ${group.label || `${group.first}～${group.last}`}</div>
      <div class="directions">${slots.map(slot => {
        const active = ready && (body.sets[0]?.actions[slot.action]?.length || head.sets[0]?.actions[slot.action]?.length);
        return `<div class="direction"><h3>方向枠 ${slot.direction ?? slot.action - group.first} <small>action ${slot.action}</small></h3><div class="stage">${active
          ? `<canvas width="180" height="180" data-action="${slot.action}" role="img" aria-label="DAT action ${slot.action} の繰り返しアニメーション"></canvas>`
          : `<div class="missing">${ready ? 'このDATでは動きなし' : 'DAT選択後に再生'}</div>`}</div></div>`;
      }).join('')}</div></article>`;
  }).join('') || '<p class="empty">この性別で表示できる組はありません。</p>';
  if (ready) stopAnimations = attachAnimations($('#groups'), body, head, error => {
    $('#dat-status').textContent = `画像の復号に失敗しました：${error.message}`;
  });
}
$('#gender').addEventListener('change', draw);
$('#db-rows').innerHTML = dbReferences.map(row =>
  `<article class="dbrow"><div class="dbtop"><b>DB Motion ID ${row.id}</b><span>${esc(row.note)}（定義上の説明）</span></div>
    <div class="meta">DAT actionとの対応：未確認／SkillVisualDB参照 ${row.uses.length} 件</div>
    <details><summary>SkillVisual参照一覧（${row.uses.length}件）</summary><ul>${row.uses.map(use =>
      `<li><b>${esc(use.field)}=${row.id}</b>　${esc(use.name || use.key)} <span class="meta">(${esc(use.key)})</span></li>`
    ).join('')}</ul></details></article>`
).join('');
draw();
