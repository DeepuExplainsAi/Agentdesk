// Spec file 01 row 102 (AUD-01-102): MCP gateway helpers: secret redaction for output and a graceful stdio stop. Pure.

export const MCP_STDIO_SHUTDOWN_MS = 2000;

/** Replaces every non-empty secret value in text with [redacted]. */
export function redactSecretText(text: string, secrets: string[]): string {
  let out = text;
  for (const secret of secrets) if (secret) out = out.split(secret).join('[redacted]');
  return out;
}

type StdioChild = {
  kill(signal: NodeJS.Signals): boolean;
  once(event: 'exit', listener: () => void): unknown;
};

/** Asks the child to stop, then forces a kill when it is still running after the graceful window. */
export function stopStdioChild(
  child: StdioChild,
  graceMs: number = MCP_STDIO_SHUTDOWN_MS,
): Promise<'graceful' | 'killed'> {
  return new Promise((resolve) => {
    let done = false;
    const finish = (result: 'graceful' | 'killed') => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(result);
    };
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      finish('killed');
    }, graceMs);
    child.once('exit', () => finish('graceful'));
    child.kill('SIGTERM');
  });
}
