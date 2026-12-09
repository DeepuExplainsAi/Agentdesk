// R21-11 on-screen check: the permission gate, all three choices, on a real stack.
// A fake OpenAI-compatible provider (this script) asks for schedule_task when the owner's message
// says "schedule". The browser shows the card, and each choice is clicked:
//   Allow once            -> the tool runs; the next call prompts again
//   Always allow session  -> the next call runs with no prompt
//   Deny (a second agent) -> the tool never runs; the model gets "cancelled by user"
import { createServer } from 'node:http';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { freePort } from './ready.mts';
import { startStack, freshOwner, commandCaller, openSettings, until } from './harness.mts';

const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/r21-11-onscreen.md';
mkdirSync(shots, { recursive: true });
const log: string[] = [];
const say = (line: string) => {
  log.push(line);
  console.log(line);
};

// Fake provider. Records every tool message it is sent, so the check can see what the model got back.
const seen: { tool: string; content: string }[] = [];
let calls = 0;
const fakePort = await freePort();
const fake = createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    const data = JSON.parse(body || '{}');
    const messages: any[] = data.messages || [];
    for (const m of messages)
      if (m.role === 'tool') seen.push({ tool: m.tool_call_id, content: String(m.content) });
    const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';
    const answered = messages[messages.length - 1]?.role === 'tool';
    let message: any = { role: 'assistant', content: 'Done.' };
    if (!answered && /schedule/i.test(String(lastUser))) {
      calls++;
      message = {
        role: 'assistant',
        content: null,
        tool_calls: [
          {
            id: 'call' + calls,
            type: 'function',
            function: {
              name: 'schedule_task',
              arguments: JSON.stringify({
                name: String(lastUser).replace(/\s+/g, ' ').slice(0, 30),
                prompt: 'Review the open items',
                cron: '0 9 * * 1-5',
                timezone: 'Asia/Kolkata',
              }),
            },
          },
        ],
      };
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        choices: [{ index: 0, message, finish_reason: message.tool_calls ? 'tool_calls' : 'stop' }],
      }),
    );
  });
});
await new Promise<void>((r) => fake.listen(fakePort, '127.0.0.1', () => r()));

let ok = false;
const stack = await startStack();
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
try {
  browser = await chromium.launch(await chromiumOptions());
  const { page } = await freshOwner(browser, stack.webUrl);
  say('fresh profile: owner created');
  const call = commandCaller(page);
  const saved = await call('provider.save', {
    name: 'Fixture provider',
    baseUrl: `http://127.0.0.1:${fakePort}/v1`,
    enabled: true,
    models: ['fixture-model'],
    apiKey: 'fixture-key',
  });
  say(`provider.save status ${saved.status} ${JSON.stringify(saved.body).slice(0, 400)}`);
  const providerId = saved.body?.id as string;
  if (!providerId) throw new Error('provider.save did not return an id');
  for (const name of ['Lead', 'Other']) {
    const made = await call('agent.create', { name, provider: providerId, model: 'fixture-model' });
    say(`agent.create ${name} status ${made.status} ${JSON.stringify(made.body).slice(0, 200)}`);
  }

  const send = async (agent: string, text: string) => {
    await page
      .getByRole('button', { name: new RegExp('^' + agent + '\\b') })
      .first()
      .click()
      .catch(() => {});
    const box = page.getByRole('textbox', { name: `Message ${agent}` });
    await box.waitFor({ timeout: 20000 });
    await box.fill(text);
    await box.press('Enter');
  };
  const card = (agent: string) =>
    page
      .locator('.question-card')
      .filter({ hasText: `${agent} needs you` })
      .filter({ hasText: 'schedule_task' })
      .last();
  const nextPrompt = (agent: string) => card(agent).waitFor({ timeout: 60000 });

  // 1. Allow once
  await send('Lead', 'schedule one');
  await nextPrompt('Lead');
  const c1 = card('Lead');
  const labels = await c1.locator('.question-option strong').allInnerTexts();
  const sentence = (await c1.locator('p').first().innerText()).trim();
  say(`prompt text: "${sentence}"`);
  say(`prompt choices: ${labels.join(' | ')}`);
  await c1.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${shots}/r21-11-prompt.png` });
  await c1.getByText('Allow once', { exact: false }).click();
  await c1.getByRole('button', { name: 'Done' }).click();
  await until(
    () => seen.some((s) => s.content.includes('"id"') || s.content.includes('routine')),
    60000,
    'allow-once result',
  ).catch(() => {});
  say(
    `after Allow once: model got ${seen.length} tool message(s); last: ${seen.at(-1)?.content.slice(0, 80) ?? ''}`,
  );

  // 2. Always allow for this session
  await send('Lead', 'schedule two');
  await nextPrompt('Lead');
  await card('Lead').getByText('Always allow for this session', { exact: false }).click();
  await card('Lead').getByRole('button', { name: 'Done' }).click();
  say('after Always allow: prompt answered');

  // 3. No prompt for the same agent and tool now
  await send('Lead', 'schedule three');
  await page.waitForTimeout(4000);
  const promptedAgain = await page
    .locator('.question-card')
    .filter({ hasText: 'Lead needs you' })
    .filter({ hasText: 'schedule_task' })
    .count();
  say(`third call prompted again: ${promptedAgain > 0 ? 'yes' : 'no'}`);

  // 4. Deny, on the other agent (allowances are per agent and tool)
  await send('Other', 'schedule four');
  await nextPrompt('Other');
  await card('Other').getByText('Deny', { exact: false }).click();
  await card('Other').getByRole('button', { name: 'Done' }).click();
  await until(
    () => seen.some((s) => /cancelled by user/.test(s.content)),
    60000,
    'deny result',
  ).catch(() => {});
  const denied = seen.find((s) => /cancelled by user/.test(s.content));
  say(`after Deny: model got "${denied?.content ?? '(none)'}"`);
  await page.screenshot({ path: `${shots}/r21-11-after-deny.png` });

  ok =
    labels.length === 3 &&
    labels[0].includes('Allow once') &&
    labels[1].includes('Always allow for this session') &&
    labels[2].includes('Deny') &&
    /schedule_task/.test(sentence) &&
    seen.some((s) => /"id"|routine/.test(s.content)) &&
    promptedAgain === 0 &&
    !!denied;
} catch (error) {
  say(`error: ${(error as Error).message}`);
  if (browser) {
    const pages = browser.contexts().flatMap((c) => c.pages());
    await pages[0]?.screenshot({ path: `${shots}/r21-11-failure.png` }).catch(() => {});
  }
} finally {
  await browser?.close().catch(() => {});
  await stack.stop();
  fake.close();
  writeFileSync(notes, log.join('\n') + '\n');
}
console.log(ok ? 'PASS r21-11 on-screen' : 'FAIL r21-11 on-screen');
process.exit(ok ? 0 : 1);
