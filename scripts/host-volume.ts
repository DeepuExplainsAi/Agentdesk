import { createStoppedVolume, restoreStoppedVolume } from '../server/host-volume';
const [action, source, destination, ...options] = process.argv.slice(2);
if (!['backup', 'restore'].includes(action) || !source || !destination) {
  console.error(
    'Usage: node --import tsx scripts/host-volume.ts backup <stopped-data-dir> <new-encrypted-file> --stopped\n       node --import tsx scripts/host-volume.ts restore <encrypted-file> <new-data-dir>\nSupply AGENTDESK_BACKUP_PASSWORD privately in the process environment, never as an argument. No external environment file or OS keyring is included.',
  );
  process.exitCode = 1;
} else {
  try {
    if (action === 'restore' && options.length) throw Error('Restore accepts no extra options');
    const password = process.env.AGENTDESK_BACKUP_PASSWORD || '';
    delete process.env.AGENTDESK_BACKUP_PASSWORD;
    const result =
      action === 'backup'
        ? createStoppedVolume(
            source,
            destination,
            password,
            options.length === 1 && options[0] === '--stopped',
          )
        : restoreStoppedVolume(source, destination, password);
    console.log(JSON.stringify(result));
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Volume operation failed');
    process.exitCode = 1;
  }
}
