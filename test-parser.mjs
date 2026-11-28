import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { openHumanDat, availableActions, decodeFrame } from './ypf.js';

const root = process.env.HUMAN_DAT_TEST_DIR;
if (!root) {
  console.log('実DATの検証には HUMAN_DAT_TEST_DIR を指定してください。');
  process.exit(0);
}
const expected = {
  'mb000.dat': 730, 'mh000.dat': 730, 'wb000.dat': 730, 'wh000.dat': 730,
};
for (const [name, count] of Object.entries(expected)) {
  const raw = readFileSync(`${root}/${name}`);
  const source = openHumanDat(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength), name);
  assert.equal(source.sets[0].actions.length, count, name);
  const available = availableActions(source);
  assert(available.length > 100, name);
  for (const action of available.slice(0, 5)) {
    const frameId = source.sets[0].actions[action][0].frame;
    const decoded = decodeFrame(source, 0, frameId);
    assert(decoded?.pixels.length > 0, name);
  }
  console.log(`${name}: ${source.sets.length}セット、${available.length} action`);
}
