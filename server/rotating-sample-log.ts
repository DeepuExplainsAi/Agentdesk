// Spec file 01, section 8.9: rotating sample log (1 MiB) for the resource watchdog. One backup file (.1).
import { appendFileSync, existsSync, renameSync, statSync, unlinkSync } from 'node:fs';

export const SAMPLE_LOG_BYTES = 1024 * 1024;

export class RotatingSampleLog {
  constructor(
    private readonly path: string,
    private readonly limit: number = SAMPLE_LOG_BYTES,
  ) {}

  append(line: string) {
    const record = line + '\n';
    const size = existsSync(this.path) ? statSync(this.path).size : 0;
    if (size > 0 && size + Buffer.byteLength(record) > this.limit) {
      const backup = this.path + '.1';
      if (existsSync(backup)) unlinkSync(backup);
      renameSync(this.path, backup);
    }
    appendFileSync(this.path, record);
  }
}
