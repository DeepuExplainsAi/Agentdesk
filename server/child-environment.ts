/** Never pass the server-only OpenRouter credential to the browser or offline child. */
export function childEnvironment(source: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  const safe: NodeJS.ProcessEnv = {};
  // Explicit inherited runtime controls only. No tokens, cloud keys, cookies or proxy credentials.
  for (const key of [
    'PATH',
    'HOME',
    'TMPDIR',
    'TEMP',
    'TMP',
    'SystemRoot',
    'LANG',
    'LC_ALL',
    'TZ',
    'LD_LIBRARY_PATH',
    'AGENTDESK_DEMO_DELAY_MS',
    'AGENTDESK_TEST_HOOKS',
  ])
    if (source[key] !== undefined) safe[key] = source[key];
  return safe;
}
