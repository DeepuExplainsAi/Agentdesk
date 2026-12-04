/** Forwarded TLS is accepted only from explicitly trusted proxy socket addresses. */
export function remoteAccessAllowed(
  input: { host: string; address: string; forwardedProto: string },
  env: NodeJS.ProcessEnv = process.env,
) {
  if (/^\d+-[a-zA-Z0-9-]+\.e2b\.app$/.test(input.host)) return true;
  const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(input.address);
  if (local && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(input.host)) return true;
  try {
    const origin = new URL(env.AGENTDESK_PUBLIC_ORIGIN || '');
    const trusted =
      local ||
      (env.AGENTDESK_TRUSTED_PROXIES || '')
        .split(',')
        .map((s) => s.trim())
        .includes(input.address);
    return (
      trusted &&
      origin.protocol === 'https:' &&
      origin.origin === env.AGENTDESK_PUBLIC_ORIGIN &&
      origin.host === input.host &&
      input.forwardedProto === 'https'
    );
  } catch {
    return false;
  }
}
