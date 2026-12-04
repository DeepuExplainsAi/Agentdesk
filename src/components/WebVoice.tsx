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
        setDeliveryId(d.id);
        if (closed || !active()) void act('agent.interrupt', { id: props.agentId });
      } else setDeliveryId('');
    };
    recognition.onerror = () => {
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
        setStatus('Playback finished');
        if (continuous() && active()) listen();
        else setActive(false);
      };
      utterance.onerror = () => {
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
    <Modal title="Browser voice conversation" onClose={props.onClose}>
      <p>
        Speech services are browser-based and may contact browser-vendor networks. Not an
        offline/native voice model. Recognition text is sent to the selected agent only while this
        session is active.
      </p>
      <p role="status">{status()}</p>
      <label>
        <input
          type="checkbox"
          checked={continuous()}
          onChange={(e) => setContinuous(e.currentTarget.checked)}
        />
        Continuous browser voice loop
      </label>
      <button
        disabled={!supported() || active()}
        onClick={() => {
          setActive(true);
          listen();
        }}
      >
        Start browser voice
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
        Push to talk
      </button>
      <button disabled={!active()} onClick={stop}>
        Interrupt voice and model
      </button>
      <Show when={!supported()}>
        <p>Disabled: this browser does not expose recognition and synthesis APIs.</p>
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
        Teach a task
      </button>
      <Show when={open()}>
        <Modal title="Browser teach mode" onClose={() => setOpen(false)}>
          <p>
            Record clicks/ordinary typing performed through this browser pane, then review
            selectors/text. Password/payment/secret fields are blocked. Replays may submit forms;
            review before running. Saved routine is disabled until enabled on Schedule.
          </p>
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
            <Field label="Browser lesson name">
              <input required value={name()} onInput={(e) => setName(e.currentTarget.value)} />
            </Field>
            <Field label="Reviewed browser steps JSON">
              <textarea value={steps()} onInput={(e) => setSteps(e.currentTarget.value)} />
            </Field>
            <button>Save browser routine</button>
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
                  Edit steps {l.name}
                </button>
                <button
                  onClick={async () => {
                    if (await act('browser.replay', { id: l.id, tabId: props.tabId })) {
                      notify('Browser lesson replayed');
                      await props.onRun();
                    }
                  }}
                >
                  Replay {l.name}
                </button>
              </article>
            )}
          </For>
        </Modal>
      </Show>
    </>
  );
}
