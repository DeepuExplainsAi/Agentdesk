import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import type { Core } from './core';
import type { Skill } from '../shared/types';
import { skillDocument } from './knowledge';
import { PublicError } from './public-error';
import { commandSchemas } from '../shared/contracts';
const digest = (s: string) => createHash('sha256').update(s).digest('hex');
export function exportSkill(skill: Skill) {
  const document = skillDocument(skill);
  return Buffer.from(
    zipSync(
      {
        'manifest.json': strToU8(
          JSON.stringify({
            format: 'agentdesk-skill',
            version: 1,
            name: skill.name,
            description: skill.description,
            sha256: digest(document),
            content: skill.content,
          }),
        ),
        'SKILL.md': strToU8(document),
      },
      { level: 6 },
    ),
  ).toString('base64');
}
export function readSkillBundle(encoded: string) {
  if (!/^[a-zA-Z0-9+/]*={0,2}$/.test(encoded) || encoded.length % 4 || encoded.length > 180000)
    throw new PublicError('Invalid or oversized ZIP bundle');
  let files: ReturnType<typeof unzipSync>,
    count = 0,
    total = 0;
  try {
    files = unzipSync(Buffer.from(encoded, 'base64'), {
      filter(info) {
        count++;
        total += info.originalSize;
        if (
          count > 2 ||
          total > 100000 ||
          !['manifest.json', 'SKILL.md'].includes(info.name) ||
          !Number.isSafeInteger(info.originalSize) ||
          info.originalSize < 0
        )
          throw new Error();
        return true;
      },
    });
  } catch {
    throw new PublicError('ZIP refused: only bounded manifest.json and SKILL.md are allowed');
  }
  if (Object.keys(files).length !== 2 || !files['manifest.json'] || !files['SKILL.md'])
    throw new PublicError('Skill ZIP is incomplete');
  const manifest = z
    .object({
      format: z.literal('agentdesk-skill'),
      version: z.literal(1),
      name: z.string(),
      description: z.string(),
      content: z.string(),
      sha256: z.string().regex(/^[a-f0-9]{64}$/),
    })
    .strict()
    .parse(JSON.parse(strFromU8(files['manifest.json'])));
  const skill = commandSchemas['skill.save'].parse({ ...manifest, agentIds: [], enabled: true });
  const document = skillDocument({ ...skill, id: 'bundle', revision: 1 });
  if (digest(document) !== manifest.sha256 || strFromU8(files['SKILL.md']) !== document)
    throw new PublicError('Skill bundle content hash mismatch');
  return skill;
}
export function registerSkillBundles(core: Core) {
  core.handlers.set('skill.export', ({ id }) => ({
    name: core.require<Skill>('skills', id).name + '.zip',
    base64: exportSkill(core.require('skills', id)),
  }));
  core.handlers.set('skill.import', ({ bundle, id, agentIds, enabled }) =>
    core.execute('skill.save', { ...readSkillBundle(bundle), id, agentIds, enabled }),
  );
}
