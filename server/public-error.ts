/** Only server-authored, non-secret validation messages may cross the API/runtime boundary. */
export class PublicError extends Error {}
export function publicMessage(error: unknown) {
  return error instanceof PublicError
    ? error.message
    : 'Operation failed. Check configuration and try again.';
}
