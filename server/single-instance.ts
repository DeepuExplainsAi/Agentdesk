// Spec file 01, section 2 item 5: single-instance lock on the primary data directory. A secondary launch forwards its
// arguments to the running primary through a queue file in the same folder. Liveness is injectable for tests.
import { closeSync, existsSync, openSync, readFileSync, renameSync, unlinkSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

export type PrimaryLock = {
  primary: boolean;
  ownerPid: number | null;
  release: () => void;
  forward: (args: string[]) => void;
  takeForwarded: () => string[][];
};

function defaultAlive(pid: number) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

export function acquirePrimaryLock(dir: string, opts: { pid: number; isAlive?: () => boolean }): PrimaryLock {
  mkdirSync(dir, { recursive: true });
  const lockPath = join(dir, 'primary.lock');
  const inbox = join(dir, 'forwarded');
  mkdirSync(inbox, { recursive: true });
  const alive = opts.isAlive ?? (() => defaultAlive(readOwnerPid(lockPath) ?? -1));

  const tryCreate = () => {
    try {
      const fd = openSync(lockPath, 'wx');
      writeFileSync(fd, String(opts.pid));
      closeSync(fd);
      return true;
    } catch {
      return false;
    }
  };

  let primary = tryCreate();
  if (!primary && !alive()) {
    unlinkSync(lockPath);
    primary = tryCreate();
  }
  const ownerPid = primary ? opts.pid : readOwnerPid(lockPath);

  return {
    primary,
    ownerPid,
    release() {
      if (primary && existsSync(lockPath) && readOwnerPid(lockPath) === opts.pid) unlinkSync(lockPath);
    },
    forward(args: string[]) {
      if (primary) throw new Error('The primary instance does not forward to itself');
      const name = `${Date.now()}-${opts.pid}-${Math.random().toString(36).slice(2, 8)}.json`;
      const tmp = join(inbox, `.${name}.tmp`);
      writeFileSync(tmp, JSON.stringify(args));
      renameSync(tmp, join(inbox, name));
    },
    takeForwarded() {
      if (!primary) return [];
      return readdirSync(inbox)
        .filter((f) => f.endsWith('.json'))
        .sort()
        .map((f) => {
          const path = join(inbox, f);
          const args = JSON.parse(readFileSync(path, 'utf8')) as string[];
          unlinkSync(path);
          return args;
        });
    },
  };
}

function readOwnerPid(lockPath: string): number | null {
  try {
    const n = Number(readFileSync(lockPath, 'utf8'));
    return Number.isInteger(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}
