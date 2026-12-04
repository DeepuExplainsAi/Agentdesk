import { t as tr } from '../i18n';
import { createSignal, createEffect, onCleanup, For, Show } from 'solid-js';
import { act, command, snapshot, notify } from '../api';
import { Field, Modal } from './UI';
export function VoiceLoop(props: { agentId: string; conversationId: string; onClose: () => void }) {
  const [status, setStatus] = createSignal('Stopped'),
    [active, setActive] = createSignal(false),
    [continuous, setContinuous] = createSignal(false);
  const [deliveryId, setDeliveryId] = createSignal('');
  let recognition: any,
    utterance: SpeechSynthesisUtterance | undefined,
    seen = '';
  let closed = false;
  const supported = () =>
    !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition) &&
    'speechSynthesis' in window;
  const listen = () => {
    if (closed || !active()) return;
    const R = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    recognition = new R();
    recognition.interimResults = false;
    recognition.lang = navigator.language;
    recognition.onresult = async (e: any) => {
      const text = e.results[0]?.[0]?.transcript?.trim();
      if (!text || closed || !active()) return;
      setStatus('Waiting for model');
      setDeliveryId('pending');
      const d = await act('message.send', {
        agentId: props.agentId,
        conversationId: props.conversationId,
        text,
        clientMessageId: crypto.randomUUID(),
      });
      if (d) {
        if (closed || !active()) {
          void act('agent.interrupt', { id: props.agentId });
          return;
        }
        setDeliveryId(d.id);
      } else setDeliveryId('');
    };
    recognition.onerror = () => {
      if (closed || !active()) return;
      setActive(false);
      setStatus(
        'Microphone/service unavailable; browser may require permission or a network service',
      );
    };
    recognition.onend = () => {
      if (continuous() && active() && !deliveryId()) setTimeout(listen, 300);
    };
    try {
      recognition.start();
      setStatus('Listening with browser speech recognition');
    } catch {
      setStatus('Microphone could not start');
      setActive(false);
    }
  };
  const stop = () => {
    setActive(false);
    recognition?.abort();
    window.speechSynthesis?.cancel();
    if (deliveryId()) void act('agent.interrupt', { id: props.agentId });
    setDeliveryId('');
    setStatus('Interrupted');
  };
  createEffect(() => {
    const d = snapshot()?.deliveries.find((d) => d.id === deliveryId());
    if (!d || !['complete', 'error', 'stopped'].includes(d.status) || seen === d.id) return;
    seen = d.id;
    setDeliveryId('');
    if (d.status !== 'complete') {
      setStatus('Model turn ' + d.status);
      setActive(false);
      return;
    }
    const reply = snapshot()?.messages.find((m) => m.deliveryId === d.id && m.role === 'assistant');
    if (reply && active()) {
      utterance = new SpeechSynthesisUtterance(reply.text.slice(0, 12000));
      utterance.onend = () => {
        if (closed || !active()) return;
        setStatus('Playback finished');
        if (continuous() && active()) listen();
        else setActive(false);
      };
      utterance.onerror = () => {
        if (closed || !active()) return;
        setActive(false);
        setStatus('Playback unavailable');
      };
      speechSynthesis.speak(utterance);
      setStatus('Speaking with browser/system voice');
    }
  });
  onCleanup(() => {
    closed = true;
    stop();
  });
  return (
    <Modal title={tr('m69d796c86eee')} onClose={props.onClose}>
      <p>{tr('m5c34dbeb4190')}</p>
      <p role="status">{status()}</p>
      <label>
        <input
          type="checkbox"
          checked={continuous()}
          onChange={(e) => setContinuous(e.currentTarget.checked)}
        />
        {tr('mbfd219c4e516')}
      </label>
      <button
        disabled={!supported() || active()}
        onClick={() => {
          setActive(true);
          listen();
        }}
      >
        {tr('m48e35f4f2a4e')}
      </button>
      <button
        disabled={!supported()}
        onPointerDown={() => {
          setActive(true);
          listen();
        }}
        onPointerUp={() => recognition?.stop()}
        onClick={() => notify('Hold to talk, release to submit speech')}
      >
        {tr('m03fc694c6129')}
      </button>
      <button disabled={!active()} onClick={stop}>
        {tr('ma2eb50840936')}
      </button>
      <Show when={!supported()}>
        <p>{tr('m41f048729555')}</p>
      </Show>
    </Modal>
  );
}
export function TeachControls(props: { tabId?: string; agentId: string; onRun: () => any }) {
  const [open, setOpen] = createSignal(false),
    [recording, setRecording] = createSignal(false),
    [steps, setSteps] = createSignal('[]'),
    [name, setName] = createSignal(''),
    [editing, setEditing] = createSignal<string>(),
    [lessons, setLessons] = createSignal<any[]>([]);
  const load = async () => setLessons(await command('browser.lessons', { agentId: props.agentId }));
  return (
    <>
      <button
        disabled={!props.tabId}
        onClick={() => {
          setOpen(true);
          void load();
        }}
      >
        {tr('m2ff0fbbee287')}
      </button>
      <Show when={open()}>
        <Modal title={tr('m8e90b91a890d')} onClose={() => setOpen(false)}>
          <p>{tr('mb97955ade2ac')}</p>
          <button
            disabled={!props.tabId}
            onClick={async () => {
              const r = await act('browser.teach', { id: props.tabId, recording: !recording() });
              if (r) {
                setRecording(r.recording);
                setSteps(JSON.stringify(r.steps, null, 2));
                setOpen(r.recording ? false : true);
              }
            }}
          >
            {recording() ? 'Stop recording' : 'Start recording'}
          </button>
          <form
            class="form-stack"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const result = await act('browser.lesson', {
                  id: editing(),
                  agentId: props.agentId,
                  tabId: props.tabId,
                  name: name(),
                  steps: JSON.parse(steps()),
                });
                if (result) {
                  notify('Lesson and disabled routine saved');
                  await load();
                }
              } catch {
                notify('Use a JSON step list');
              }
            }}
          >
            <Field label={tr('mb266c864bd8c')}>
              <input required value={name()} onInput={(e) => setName(e.currentTarget.value)} />
            </Field>
            <Field label={tr('m6139110c1ed2')}>
              <textarea value={steps()} onInput={(e) => setSteps(e.currentTarget.value)} />
            </Field>
            <button>{tr('m864464bebe7a')}</button>
          </form>
          <For each={lessons()}>
            {(l) => (
              <article>
                <strong>{l.name}</strong>
                <button
                  onClick={() => {
                    setEditing(l.id);
                    setName(l.name);
                    setSteps(JSON.stringify(l.steps, null, 2));
                  }}
                >
                  {tr('m5595dfb265e0')}
                  {l.name}
                </button>
                <button
                  onClick={async () => {
                    if (await act('browser.replay', { id: l.id, tabId: props.tabId })) {
                      notify('Browser lesson replayed');
                      await props.onRun();
                    }
                  }}
                >
                  {tr('mc8dae6371b33')}
                  {l.name}
                </button>
              </article>
            )}
          </For>
        </Modal>
      </Show>
    </>
  );
}
