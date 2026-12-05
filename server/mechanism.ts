import { appendFileSync, statSync, writeFileSync } from 'node:fs';
import { join, basename, dirname } from 'node:path';
export type MechanismStep = { seq: number; stage: string; subject?: string; status?: string };
/** Content-free ordering evidence. Disk output is restricted to explicitly opted-in disposable audits. */
export function mechanismRecorder(dir: string, emit: (step: MechanismStep) => void) {
  let seq = 0;
  const enabled =
    process.env.AGENTDESK_MECHANISM_TRACE === '1' &&
    basename(dirname(dir)) === '.agentdesk' &&
    basename(dir).startsWith('layout-');
  const path = join(dir, 'mechanism.jsonl');
  return (stage: string, subject?: string, status?: string) => {
    const step = {
      seq: ++seq,
      stage,
      ...(subject ? { subject: subject.slice(0, 160) } : {}),
      ...(status ? { status: status.slice(0, 80) } : {}),
    };
    emit(step);
    if (enabled) {
      try {
        if (statSync(path).size > 2000000) writeFileSync(path, '', { mode: 0o600 });
      } catch {}
      appendFileSync(path, JSON.stringify(step) + '\n', { mode: 0o600 });
    }
  };
}
