/** Never pass the server-only OpenRouter credential to the browser or offline child. */
export function childEnvironment(source: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  const safe = { ...source };
  delete safe.OPENROUTER_API_KEY;
  return safe;
}
