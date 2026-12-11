// Original, deliberately limited offline provider. No tools, network, or model claims.
import { createInterface } from 'node:readline';
// Bounded fixture pacing makes busy/queue UI checks reproducible without holding real providers.
const requestedDelay = Number(process.env.AGENTDESK_DEMO_DELAY_MS || 45);
const delay = Number.isFinite(requestedDelay) ? Math.max(10, Math.min(150, requestedDelay)) : 45;
const out = (event) =>
  new Promise((resolve, reject) => {
    process.stdout.write(JSON.stringify(event) + '\n', (error) =>
      error ? reject(error) : resolve(),
    );
  });
const lines = createInterface({ input: process.stdin });
lines.once('line', async (line) => {
  try {
    const input = JSON.parse(line);
    const prompt = String(input.prompt || '');
    let response;
    if (/hello|hi\b|work on together|can you do/i.test(prompt))
      response = `Hello! I’m ${input.name}, your ${input.title || 'AI teammate'}.\n\nThis is an **offline demo**, so I’m not connected to a language model or external tools. You can try chatting, queue another message while I reply, or stop this turn.\n\nTo use a real model, add an OpenAI-compatible provider in Providers, then choose it in my settings. What would you like to work on?`;
    else if (/plan|project|launch|steps/i.test(prompt))
      response = `Let’s give that idea a little structure. Here’s an **example plan** for “${prompt.slice(0, 170)}”.\n\n**1. Define the outcome**\nWrite down what done looks like, who it helps, and one way to measure it.\n\n**2. Start with the smallest useful version**\nSeparate what’s essential from what can wait. Turn the essentials into a short checklist.\n\n**3. Make space for a second perspective**\nShare the draft with a teammate, capture open questions, and decide on the next concrete action.\n\n**Next step:** tell me the main constraint — time, scope, or resources.\n\nOffline demo · This is a simulated response, not model-generated work.`;
    else
      response = `I received your message:\n“${prompt.slice(0, 350)}”\n\nIn a connected workspace, I’d use your instructions and conversation history to help with this. For now, you’re using the **offline demo provider**.\n\nYou can explore the real workspace features:\n• Save a useful fact in Memories.\n• Create a side thread to explore an idea.\n• Add a routine for a recurring task.\n• Connect a model in Providers when you’re ready.\n\nNo external actions were performed.`;
    if (/context|memory|memories|skill/i.test(prompt)) {
      const memories = input.context?.memories || [];
      const peerReplies = input.context?.peerReplies || 'None';
      const skills = input.context?.skills || [];
      response = `Offline demo · Deterministic local context inspection, not a language model.\n\nMemories loaded:\n${memories.length ? memories.join('\n') : 'None'}\n\nQuoted peer context:\n${peerReplies}\n\nSkills loaded:\n${skills.length ? skills.map((s) => s.name + ': ' + s.content).join('\n') : 'None'}\n\nNo external actions were performed.`;
    }
    if (input.model === 'demo-concise')
      response = 'Offline demo · Concise mode\n' + response.slice(0, 900);
    // Test hooks: honoured only when the server passes AGENTDESK_TEST_HOOKS=1. Off in user builds.
    const hooksOn = process.env.AGENTDESK_TEST_HOOKS === '1';
    // The fail-once marker fails only the first attempt; a retry of the same turn completes.
    const failOnce = /\[\[demo-fail-once\]\]/.test(prompt) && !input.context?.retry;
    if (hooksOn && (/\[\[demo-fail\]\]/.test(prompt) || failOnce)) {
      await out({ type: 'error', message: 'Demo turn failed on request' });
      lines.close();
      process.exitCode = 1;
      return;
    }
    // A resumed turn replays the same answer and skips the characters already shown.
    const resumeSkip = Math.max(0, Math.min(response.length, Number(input.context?.resumeSkip) || 0));
    const body = response.slice(resumeSkip);
    // A stream break is injected only on a fresh turn, so a resumed turn can run to completion.
    const stopAfter =
      hooksOn && resumeSkip === 0
        ? Number((prompt.match(/\[\[demo-stop-after:(\d+)\]\]/) || [])[1])
        : NaN;
    const chunks = body.match(/.{1,22}(?:\s|$)|.{1,22}/gs) || [];
    let sent = 0;
    for (const chunk of chunks) {
      if (Number.isFinite(stopAfter) && sent + chunk.length >= stopAfter) {
        const cut = chunk.slice(0, stopAfter - sent);
        if (cut) await out({ type: 'delta', text: cut });
        // A stream break: the process ends before the provider reports completion.
        lines.close();
        process.exitCode = 1;
        return;
      }
      await out({ type: 'delta', text: chunk });
      sent += chunk.length;
      await new Promise((r) => setTimeout(r, delay));
    }
    await out({ type: 'complete' });
    lines.close();
    process.exitCode = 0;
  } catch {
    try {
      await out({ type: 'error', message: 'Demo input was invalid' });
    } catch {
      /* Parent may have stopped the pipe. */
    }
    lines.close();
    process.exitCode = 1;
  }
});
