// Spec file 04 row (AUD-04-043), slice A: a provider CLI that dies unexpectedly is the provider-exited reason. Pure.
// Broken pipe, an unexpected non-zero exit, or an unexpected signal count; a clean exit or a stop the app asked for does not.
export function providerExitReason(input: {
  code?: string;
  exitCode: number | null;
  signal: string | null;
  expected: boolean;
}): 'provider-exited' | null {
  if (input.code === 'EPIPE') return 'provider-exited';
  if (input.expected) return null;
  if (input.signal !== null) return 'provider-exited';
  if (input.exitCode !== null && input.exitCode !== 0) return 'provider-exited';
  return null;
}
