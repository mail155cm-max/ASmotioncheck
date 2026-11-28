import assert from 'node:assert/strict';
import { selectHumanDats } from './selection.js';

const file = path => ({ name: path.split('/').pop(), webkitRelativePath: path });
const selected = selectHumanDats([
  file('Asgard/Sound/ambient.dat'), file('Asgard/Data/Human/MB000.DAT'),
  file('Asgard/Data/Human/mh000.dat'), file('Asgard/Data/Human/wb000.dat'),
  file('Asgard/Data/Human/wh000.dat')
]);
assert.deepEqual([...selected.keys()], ['mb000.dat','mh000.dat','wb000.dat','wh000.dat']);
assert.throws(() => selectHumanDats([file('Asgard/A/mb000.dat'), file('Asgard/B/MB000.DAT'), file('Asgard/A/mh000.dat')]), /複数/);
assert.throws(() => selectHumanDats([file('Asgard/A/mb000.dat')]), /揃いません/);
assert.equal(selectHumanDats([file('Asgard/A/wb000.dat'),file('Asgard/A/wh000.dat')]).size, 2);
console.log('フォルダ選択：入れ子・大文字・重複・欠落を確認');
