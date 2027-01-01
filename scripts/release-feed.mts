// Builds one signed release-feed entry for an installer. The signing key is read from the file named
// by AGENTDESK_RELEASE_PRIVATE_KEY_FILE on the release machine; it never enters the repository.
// Usage: AGENTDESK_RELEASE_PRIVATE_KEY_FILE=<key.pem> tsx scripts/release-feed.mts <artifact> <version> <platform> <https-url>
import { createHash, sign, createPrivateKey } from 'node:crypto';
import { readFileSync as readFile, statSync as statFile } from 'node:fs';
import { unsignedManifest, type UpdateManifest } from '../desktop/updates';

export function buildFeed(input: {
  artifact: string;
  version: number;
  platform: string;
  url: string;
  privateKeyFile: string;
}): UpdateManifest {
  const bytes = readFile(input.artifact);
  const body = {
    version: input.version,
    platform: input.platform,
    url: input.url,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    size: statFile(input.artifact).size,
  };
  const key = createPrivateKey(readFile(input.privateKeyFile, 'utf8'));
  const signature = sign(null, Buffer.from(unsignedManifest(body)), key).toString('base64');
  return { ...body, signature };
}

if (process.argv[1]?.endsWith('release-feed.mts')) {
  const [artifact, version, platform, url] = process.argv.slice(2);
  const keyFile = process.env.AGENTDESK_RELEASE_PRIVATE_KEY_FILE;
  if (!artifact || !version || !platform || !url || !keyFile) {
    console.error(
      'usage: AGENTDESK_RELEASE_PRIVATE_KEY_FILE=<key.pem> tsx scripts/release-feed.mts <artifact> <version> <platform> <https-url>',
    );
    process.exit(2);
  }
  console.log(
    JSON.stringify(
      buildFeed({ artifact, version: Number(version), platform, url, privateKeyFile: keyFile }),
      null,
      2,
    ),
  );
}
