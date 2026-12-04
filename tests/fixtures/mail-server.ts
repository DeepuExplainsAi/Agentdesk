import { createServer, type Socket } from 'node:net';
export async function mailFixture() {
  const received: string[] = [];
  const log: string[] = [];
  const sockets = new Set<Socket>();
  const imap = createServer((socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    socket.setEncoding('utf8');
    socket.write('* OK fixture ready\r\n');
    let buffer = '';
    socket.on('data', (chunk) => {
      buffer += chunk;
      let n;
      while ((n = buffer.indexOf('\r\n')) >= 0) {
        const line = buffer.slice(0, n);
        buffer = buffer.slice(n + 2);
        const split = line.indexOf(' '),
          tag = line.slice(0, split),
          command = line.slice(split + 1);
        log.push(command.split(' ')[0]);
        if (command.startsWith('LOGIN')) socket.write(tag + ' OK logged in\r\n');
        else if (command.startsWith('LIST'))
          socket.write(
            '* LIST () "/" "INBOX"\r\n* LIST () "/" "Archive"\r\n' + tag + ' OK listed\r\n',
          );
        else if (command.startsWith('SELECT'))
          socket.write('* 1 EXISTS\r\n' + tag + ' OK selected\r\n');
        else if (command === 'UID SEARCH ALL')
          socket.write('* SEARCH 1\r\n' + tag + ' OK search\r\n');
        else if (command.startsWith('UID FETCH')) {
          const raw =
            'From: Fixture <sender@example.test>\r\nSubject: Fixture message\r\n\r\nPlain fixture mail, not a real inbox. <script>untrusted</script>';
          socket.write(
            `* 1 FETCH (UID 1 BODY[] {${Buffer.byteLength(raw)}}\r\n${raw})\r\n${tag} OK fetched\r\n`,
          );
        } else socket.write(tag + ' BAD unsupported\r\n');
      }
    });
  });
  const smtp = createServer((socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    socket.setEncoding('utf8');
    socket.write('220 fixture SMTP\r\n');
    let buffer = '',
      data = false;
    socket.on('data', (chunk) => {
      buffer += chunk;
      if (data) {
        const n = buffer.indexOf('\r\n.\r\n');
        if (n >= 0) {
          received.push(buffer.slice(0, n));
          buffer = buffer.slice(n + 5);
          data = false;
          socket.write('250 queued\r\n');
        }
        return;
      }
      let n;
      while ((n = buffer.indexOf('\r\n')) >= 0) {
        const line = buffer.slice(0, n);
        buffer = buffer.slice(n + 2);
        if (line.startsWith('EHLO')) socket.write('250-fixture\r\n250 AUTH PLAIN\r\n');
        else if (line.startsWith('AUTH PLAIN')) socket.write('235 authenticated\r\n');
        else if (/^(MAIL FROM|RCPT TO)/.test(line)) socket.write('250 ok\r\n');
        else if (line === 'DATA') {
          data = true;
          socket.write('354 end with dot\r\n');
          return;
        } else socket.write('500 unknown\r\n');
      }
    });
  });
  await Promise.all([
    new Promise<void>((r) => imap.listen(0, '127.0.0.1', r)),
    new Promise<void>((r) => smtp.listen(0, '127.0.0.1', r)),
  ]);
  return {
    imapPort: (imap.address() as any).port,
    smtpPort: (smtp.address() as any).port,
    received,
    log,
    close: async () => {
      for (const s of sockets) s.destroy();
      await Promise.all([
        new Promise<void>((r) => imap.close(() => r())),
        new Promise<void>((r) => smtp.close(() => r())),
      ]);
    },
  };
}
