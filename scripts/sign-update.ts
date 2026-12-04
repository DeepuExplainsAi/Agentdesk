import { sign } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { unsignedManifest, type UpdateManifest } from '../desktop/updates';
const [input, output] = process.argv.slice(2);
if (!process.env.AGENTDESK_UPDATE_SIGNING_KEY)
  throw Error('Protected signing key missing; no unsigned update manifest will be emitted');
const m = JSON.parse(readFileSync(input, 'utf8')) as UpdateManifest;
m.signature = sign(
  null,
  Buffer.from(unsignedManifest(m)),
  process.env.AGENTDESK_UPDATE_SIGNING_KEY,
).toString('base64');
writeFileSync(output, JSON.stringify(m, null, 2) + '\n');
