// Spec file 04 (AUD-04-069): runs an injected browser script under the script caps. Pure apart from the page call.
import { checkScriptResult, checkScriptSource, clampScriptTimeout, SCRIPT_SLEEP_MAX_MS } from './script-limits';

export type ScriptPage = { evaluate: (args: { source: string; sleepCapMs: number; timeoutMs: number }) => Promise<unknown> };

export async function runInjectedScript(
  page: ScriptPage,
  source: string,
  options: { timeoutMs: number },
): Promise<{ value: unknown; bytes: number }> {
  checkScriptSource(source);
  const timeoutMs = clampScriptTimeout(options.timeoutMs);
  const value = await page.evaluate({ source, sleepCapMs: SCRIPT_SLEEP_MAX_MS, timeoutMs });
  const bytes = checkScriptResult(typeof value === 'string' ? value : JSON.stringify(value ?? null));
  return { value, bytes };
}
