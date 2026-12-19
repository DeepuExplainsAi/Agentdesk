// Finds test definitions that must be gated on the POSIX platform. A test is persistent when its title
// says so, or when its body sets the persistent flag on a definition (persistent: true).
const persistentTitles = /persistent/i;
const persistentFlag = /\bpersistent\s*:\s*true\b/;
export function scanPersistent(source) {
  const lines = source.split('\n');
  const starts = lines
    .map((line, i) => (/^it(\.skipIf\(!posix\))?\(/.test(line) ? i : -1))
    .filter((i) => i >= 0);
  const found = [];
  const ungated = [];
  starts.forEach((start, n) => {
    const end = n + 1 < starts.length ? starts[n + 1] : lines.length;
    const head = lines[start];
    const m = head.match(/^it(\.skipIf\(!posix\))?\(\s*(.*)$/);
    const quoted = /^(['"`])(.*?)\1/.exec(m[2]);
    const title = (quoted ? quoted[2] : m[2] || lines[start + 1] || '').trim();
    const body = lines.slice(start, end).join('\n');
    const persistent =
      persistentTitles.test(title) ||
      persistentTitles.test(lines[start + 1] || '') ||
      persistentFlag.test(body);
    if (persistent) found.push(title);
    if (persistent && !m[1]) ungated.push(`${start + 1} ${title.slice(0, 70)}`);
  });
  return { persistent: found, ungated };
}

export function ungatedPersistentTests(source) {
  return scanPersistent(source).ungated;
}
