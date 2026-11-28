export const humanDatNames = ['mb000.dat', 'mh000.dat', 'wb000.dat', 'wh000.dat'];

// A directory picker lists every file under the chosen folder. Only the four
// exact representative Human DAT names are passed on to the decoder.
export function selectHumanDats(files) {
  const found = new Map();
  for (const file of files) {
    const name = file.name.toLowerCase();
    if (!humanDatNames.includes(name)) continue;
    if (found.has(name)) {
      const first = found.get(name);
      throw Error(`${name} が複数見つかりました：${first.webkitRelativePath || first.name} / ${file.webkitRelativePath || file.name}。対象のDATを個別に選んでください`);
    }
    found.set(name, file);
  }
  if (!((found.has('mb000.dat') && found.has('mh000.dat')) ||
        (found.has('wb000.dat') && found.has('wh000.dat')))) {
    throw Error('素体DATの身体と頭部が揃いません。Asgardフォルダ全体を選ぶか、DATを個別に選んでください');
  }
  return found;
}
