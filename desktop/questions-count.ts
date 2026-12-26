export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

/** Number of questions that still wait for an answer, from a workspace snapshot. */
export function countPendingQuestions(snapshot: { questions?: { status?: string }[] }): number {
  return (snapshot.questions || []).filter((question) => question.status === 'pending').length;
}

/**
 * Reads the true count from the attached server, using the same session the window already has:
 * the session gives the CSRF token, then the owner snapshot lists every question. Any failure throws,
 * and the caller refuses to restart the app.
 */
export async function waitingQuestionCount(base: string, fetcher: FetchLike): Promise<number> {
  const session = await (await fetcher(base + '/api/session')).json();
  if (!session?.csrf) throw Error('Waiting-question count unavailable: no signed-in session');
  const response = await fetcher(base + '/api/command', {
    method: 'POST',
    // The origin the server computes for its own host (the attached server's address), never a fixed string.
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': session.csrf,
      Origin: new URL(base).origin,
    },
    body: JSON.stringify({
      command: 'workspace.snapshot',
      input: {},
      requestId: crypto.randomUUID(),
    }),
  });
  if (!response.ok) throw Error('Waiting-question count unavailable: snapshot refused');
  const body = await response.json();
  return countPendingQuestions(body.result ?? {});
}
