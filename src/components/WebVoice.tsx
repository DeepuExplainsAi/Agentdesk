import { Portal } from 'solid-js/web';
import type { BrowserProcedure } from '../../shared/browser-teaching';
import { t as tr } from '../i18n';
import { createSignal, createMemo, createEffect, on, onCleanup, For, Show } from 'solid-js';
import { act, command, snapshot, notify, refresh } from '../api';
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
        onClick={() => notify(tr('m10cab36cb6de'))}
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
export function TeachControls(props: {
  tabId?: string;
  agentId: string;
  conversationId?: string;
  onRun: () => unknown;
}) {
  type Lesson = {
    id: string;
    name: string;
    steps: BrowserProcedure['steps'];
    parameters?: Record<string, number>;
  };
  const [open, setOpen] = createSignal(false),
    [steps, setSteps] = createSignal('[]'),
    [name, setName] = createSignal(''),
    [editing, setEditing] = createSignal<string>(),
    [parameters, setParameters] = createSignal('{}'),
    [lessons, setLessons] = createSignal<Lesson[]>([]),
    [error, setError] = createSignal(''),
    [busy, setBusy] = createSignal(false),
    [values, setValues] = createSignal<Record<string, string>>({});
  const recording = () =>
    snapshot()?.browserTabs.find((tab) => tab.id === props.tabId)?.recording || false;
  let generation = 0;
  const editorIdentity = createMemo(
    () => props.agentId + ':' + props.tabId + ':' + props.conversationId,
  );
  createEffect(
    on(editorIdentity, () => {
      generation++;
      setOpen(false);
      setLessons([]);
      setEditing(undefined);
      setSteps('[]');
      setName('');
      setParameters('{}');
      setValues({});
      setError('');
    }),
  );
  async function load() {
    const gen = generation;
    try {
      const rows = await command('browser.lessons', { agentId: props.agentId });
      if (gen === generation) setLessons(rows);
    } catch (cause) {
      if (gen === generation)
        setError(cause instanceof Error ? cause.message : tr('r16AnswerFailed'));
    }
  }
  onCleanup(() => {
    generation++;
  });
  async function operate(action: (current: () => boolean) => Promise<void>) {
    const gen = generation;
    const current = () => gen === generation;
    if (busy()) return;
    setBusy(true);
    setError('');
    try {
      await action(current);
      await refresh();
    } catch (cause) {
      if (current()) setError(cause instanceof Error ? cause.message : tr('r16AnswerFailed'));
    } finally {
      if (current()) setBusy(false);
    }
  }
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
        <Portal>
          <Modal title={tr('m8e90b91a890d')} onClose={() => setOpen(false)}>
            <p>{tr('r16ReviewProcedure')}</p>
            <button
              disabled={!props.tabId || busy()}
              onClick={() =>
                void operate(async (current) => {
                  const stopping = recording();
                  const result = await command('browser.teach', {
                    id: props.tabId,
                    recording: !stopping,
                    conversationId: props.conversationId,
                  });
                  if (!current()) return;
                  if (stopping) {
                    setSteps(JSON.stringify(result.steps, null, 2));
                    const index = result.steps.findIndex(
                      (step: { kind: string }) => step.kind === 'type',
                    );
                    setParameters(JSON.stringify(index >= 0 ? { input: index } : {}, null, 2));
                  } else setOpen(false);
                })
              }
            >
              {recording() ? tr('m3d591e826d54') : tr('m30756af0134e')}
            </button>
            <form
              class="form-stack"
              onSubmit={(event) => {
                event.preventDefault();
                void operate(async (current) => {
                  const result = await command('browser.lesson', {
                    id: editing(),
                    agentId: props.agentId,
                    tabId: props.tabId,
                    name: name(),
                    steps: JSON.parse(steps()),
                    parameters: JSON.parse(parameters()),
                  });
                  if (!current()) return;
                  setEditing(result.id);
                  notify(tr('mc3054778335d'));
                  await load();
                });
              }}
            >
              <Field label={tr('mb266c864bd8c')}>
                <input
                  required
                  value={name()}
                  onInput={(event) => setName(event.currentTarget.value)}
                />
              </Field>
              <Field label={tr('m6139110c1ed2')}>
                <textarea
                  value={steps()}
                  onInput={(event) => setSteps(event.currentTarget.value)}
                />
              </Field>
              <Field label={tr('r16ProcedureParameters')}>
                <textarea
                  value={parameters()}
                  onInput={(event) => setParameters(event.currentTarget.value)}
                />
              </Field>
              <button disabled={busy()}>{tr('m864464bebe7a')}</button>
            </form>
            <For each={lessons()}>
              {(lesson) => (
                <article class="reviewed-browser-lesson">
                  <strong>{lesson.name}</strong>
                  <button disabled>{tr('r16LessonThumbnailBoundary')}</button>
                  <button
                    disabled={busy()}
                    onClick={() => {
                      setEditing(lesson.id);
                      setName(lesson.name);
                      setSteps(JSON.stringify(lesson.steps, null, 2));
                      setParameters(JSON.stringify(lesson.parameters || {}, null, 2));
                    }}
                  >
                    {tr('m53c424052482')}
                    {lesson.name}
                  </button>
                  <For each={Object.keys(lesson.parameters || {})}>
                    {(key) => (
                      <Field label={tr('r16ProcedureInput', { name: key })}>
                        <input
                          value={values()[lesson.id + ':' + key] || ''}
                          maxlength={4000}
                          onInput={(event) =>
                            setValues({
                              ...values(),
                              [lesson.id + ':' + key]: event.currentTarget.value,
                            })
                          }
                        />
                      </Field>
                    )}
                  </For>
                  <button
                    disabled={busy() || !props.tabId}
                    onClick={() =>
                      void operate(async (current) => {
                        await command('browser.replay', {
                          id: lesson.id,
                          tabId: props.tabId,
                          values: Object.fromEntries(
                            Object.keys(lesson.parameters || {}).map((key) => [
                              key,
                              values()[lesson.id + ':' + key] || '',
                            ]),
                          ),
                        });
                        if (!current()) return;
                        notify(tr('m95c4abcc45d7'));
                        await props.onRun();
                      })
                    }
                  >
                    {tr('m1a22aec7fdec')}
                    {lesson.name}
                  </button>
                  <button
                    disabled={busy() || !props.tabId}
                    onClick={() =>
                      void operate(async (current) => {
                        await command('browser.learnSkill', {
                          id: props.tabId,
                          lessonId: lesson.id,
                          name:
                            lesson.name
                              .toLowerCase()
                              .replace(/[^a-z0-9]+/g, '-')
                              .replace(/^-|-$/g, '')
                              .slice(0, 60) || 'learned-browser-procedure',
                          description: lesson.name,
                        });
                        if (current()) notify(tr('r16SkillSaved'));
                      })
                    }
                  >
                    {tr('r16SaveBrowserSkill')}
                  </button>
                </article>
              )}
            </For>
            <Show when={error()}>
              <p role="alert">{error()}</p>
            </Show>
          </Modal>
        </Portal>
      </Show>
    </>
  );
}
