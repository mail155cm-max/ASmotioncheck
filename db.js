function csv(text) {
  text = text.replace(/^\uFEFF/, '').replace(/^\/\//, '');
  const records = []; let row = [], value = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') { value += '"'; i++; }
      else quoted = !quoted;
    } else if (c === ',' && !quoted) { row.push(value); value = ''; }
    else if ((c === '\n' || c === '\r') && !quoted) {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(value); value = ''; if (row.some(x => x !== '')) records.push(row); row = [];
    } else value += c;
  }
  if (quoted) throw Error('定義ファイルの引用符が閉じられていません');
  if (row.length || value) { row.push(value); records.push(row); }
  const [headers, ...data] = records;
  if (!headers) throw Error('定義ファイルが空です');
  return data.map(values => Object.fromEntries(headers.map((key, i) => [key, values[i] ?? ''])));
}

export function buildDb(motionText, visualText, skillText) {
  const motion = csv(motionText), visual = csv(visualText), skills = csv(skillText);
  if (!motion[0] || !('motionID' in motion[0]) || !('note' in motion[0])) throw Error('MotionDB.txt の列が見つかりません');
  if (!visual[0] || !['SkillKey','CastMotion','CasterMotion','TargetMotion'].every(x => x in visual[0])) throw Error('SkillVisualDB.txt の列が見つかりません');
  if (!skills[0] || !['SkillKey','Name'].every(x => x in skills[0])) throw Error('SkillDB.txt の列が見つかりません');
  const names = new Map(skills.map(r => [r.SkillKey, r.Name]));
  const result = new Map();
  for (const row of motion) {
    const id = Number(row.motionID);
    if (Number.isSafeInteger(id)) result.set(id, { id, note: row.note, uses: [] });
  }
  if (!result.has(0)) result.set(0, { id: 0, note: 'モーションなし（定義値）', uses: [] });
  for (const row of visual) for (const field of ['CastMotion','CasterMotion','TargetMotion']) {
    const value = row[field].trim();
    if (!/^-?\d+$/.test(value)) continue;
    const id = Number(value); if (!Number.isSafeInteger(id)) continue;
    if (!result.has(id)) result.set(id, { id, note: 'MotionDBに説明なし', uses: [] });
    result.get(id).uses.push({ field, key: row.SkillKey, name: names.get(row.SkillKey) ?? '' });
  }
  return [...result.values()].sort((a, b) => a.id - b.id);
}
