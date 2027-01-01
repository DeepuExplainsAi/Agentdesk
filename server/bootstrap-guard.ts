// Spec file 04 (AUD-04-009-A): packaged bootstrap guard. A syntax failure or a module-resolution failure while the runtime
// entry loads is a fatal installation corruption trigger (AUD-04-010). Every other failure is not. Pure classifier.
const MODULE_RESOLUTION_CODES = new Set([
  'ERR_MODULE_NOT_FOUND',
  'MODULE_NOT_FOUND',
  'ERR_PACKAGE_PATH_NOT_EXPORTED',
  'ERR_UNSUPPORTED_DIR_IMPORT',
]);

export function bootstrapTrigger(error: unknown): 'fatal-corruption' | 'none' {
  // Name check, not instanceof: a parse error can come from another realm (loader or worker).
  const name = (error as { name?: unknown } | null)?.name;
  if (error instanceof SyntaxError || name === 'SyntaxError') return 'fatal-corruption';
  const code = (error as { code?: unknown } | null)?.code;
  if (typeof code === 'string' && MODULE_RESOLUTION_CODES.has(code)) return 'fatal-corruption';
  return 'none';
}
