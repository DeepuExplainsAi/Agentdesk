// Test fixture: logs its launch, then stays alive until it is stopped. Used to keep a turn in flight during shutdown.
import { appendFileSync } from 'node:fs';
appendFileSync(process.argv[2], `${process.pid} ${process.ppid}\n`);
setInterval(() => {}, 1000);
