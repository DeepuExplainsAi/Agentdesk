'use strict';
// Original compatibility boundary: the installer only needs track() and callback mkdir().
// No wildcard deletion, inherited glob implementation, shell, or caller-selected cleanup root.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const allocated = new Set();
let tracking = false;
function cleanupSync() {
  let directories = 0;
  for (const directory of allocated) {
    try {
      fs.rmSync(directory, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 });
      allocated.delete(directory);
      directories++;
    } catch {}
  }
  return { files: 0, dirs: directories };
}
function track(enabled = true) {
  if (enabled && !tracking) {
    tracking = true;
    process.once('exit', cleanupSync);
  }
  return module.exports;
}
function mkdir(affix, callback) {
  if (typeof affix === 'function') {
    callback = affix;
    affix = '';
  }
  if (typeof callback !== 'function') throw new TypeError('Callback required');
  const requested = typeof affix === 'string' ? affix : affix?.prefix || '';
  const prefix = String(requested)
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .slice(0, 60);
  fs.mkdtemp(path.join(os.tmpdir(), 'ad-packaging-' + prefix + '-'), (error, directory) => {
    if (!error) {
      allocated.add(directory);
      try {
        fs.chmodSync(directory, 0o700);
      } catch (permissionError) {
        fs.rmSync(directory, { recursive: true, force: true });
        allocated.delete(directory);
        callback(permissionError);
        return;
      }
    }
    callback(error, directory);
  });
}
function cleanup(callback) {
  const result = cleanupSync();
  if (callback) queueMicrotask(() => callback(null, result));
  return result;
}
module.exports = { track, mkdir, cleanup, cleanupSync };
