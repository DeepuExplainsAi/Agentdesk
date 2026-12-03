import Logo from '../assets/Logo';
import { createSignal, For, Show, Switch, Match } from 'solid-js';
import Avatar from './Avatar';
import Icon from './Icon';
import { notify } from '../api';
function Brand() {
  return (
    <div class="auth-brand">
      <span class="auth-logo">
        <Logo />
      </span>
      <strong>AgentDesk</strong>
    </div>
  );
}
export default function Onboarding(props: { onStart: () => void; onProviders: () => void }) {
  const [screen, setScreen] = createSignal('team');
  const [email, setEmail] = createSignal('');
  const [error, setError] = createSignal(false);
  const unavailable = () =>
    notify('Coming soon · The account service and additional languages are not connected.');
  return (
    <section class="onboarding" role="dialog" aria-modal="true" aria-label="Welcome to AgentDesk">
      <button
        class="onboarding-language"
        aria-pressed={screen() === 'language'}
        onClick={() => setScreen('language')}
      >
        <Icon name="globe" size="var(--size-14px)" /> English
      </button>
      <Switch>
        <Match when={screen() === 'team'}>
          <div class="onboarding-team">
            <div class="welcome-faces">
              <For each={[150, 75, 42, 260, 170, 310, 0]}>
                {(h, i) => (
                  <Avatar
                    hue={h}
                    shape={i() + 3}
                    size={i() === 3 ? 102 : [38, 34, 60, 102, 58, 36, 40][i()]}
                  />
                )}
              </For>
            </div>
            <h1>Build your AI team.</h1>
            <p>AgentDesk is free for personal use. Choose the AI for your agents.</p>
            <div class="onboarding-choices">
              <button onClick={props.onStart}>
                <strong>Use free models</strong>
                <small>No AI subscription needed. Offline demo included.</small>
                <Icon name="right" size="var(--size-14px)" />
              </button>
              <button onClick={props.onProviders}>
                <strong>Use my AI subscription</strong>
                <small>Connect your model provider.</small>
                <Icon name="right" size="var(--size-14px)" />
              </button>
            </div>
            <small class="onboarding-terms">
              Your chats and files stay on the computer that runs AgentDesk.
              <br />
              <button
                onClick={() =>
                  notify(
                    'Coming soon · Published Terms of Service and Privacy Policy. No account is created.',
                  )
                }
              >
                Terms of Service
              </button>{' '}
              · <button onClick={unavailable}>Privacy Policy</button>
            </small>
            <button class="onboarding-signin" onClick={() => setScreen('signin')}>
              Sign in · Coming soon
            </button>
          </div>
        </Match>
        <Match when={screen() === 'language'}>
          <div class="onboarding-auth language-screen">
            <Brand />
            <p>Choose your language</p>
            <div class="language-wheel" aria-label="Language choices">
              <For each={['简体中文', '繁體中文']}>
                {(name) => (
                  <button class="language-unavailable" onClick={unavailable}>
                    {name}
                  </button>
                )}
              </For>
              <div class="language-choice">
                <span class="language-code">EN</span>English
                <Icon name="down" size="var(--size-16px)" />
              </div>
              <For each={['العربية', 'Deutsch']}>
                {(name) => (
                  <button class="language-unavailable" onClick={unavailable}>
                    {name}
                  </button>
                )}
              </For>
            </div>
            <button class="primary" onClick={() => setScreen('signin')}>
              Continue <Icon name="arrow" size="var(--size-16px)" />
            </button>
            <small>More languages · Coming soon</small>
          </div>
        </Match>
        <Match when={screen() === 'signin'}>
          <form
            class="onboarding-auth"
            onSubmit={(e) => {
              e.preventDefault();
              setError(true);
            }}
          >
            <Brand />
            <h2>Sign in to AgentDesk</h2>
            <p>
              Email account sign-in is coming soon.
              <br />
              Continue locally without creating an account.
            </p>
            <input
              type="email"
              aria-label="Email"
              placeholder="you@example.com"
              value={email()}
              onInput={(e) => {
                setEmail(e.currentTarget.value);
                setError(false);
              }}
              required
            />
            <Show when={error()}>
              <div class="auth-error">
                Coming soon · Email sign-in is not connected. No code was sent.
              </div>
            </Show>
            <button
              class="primary"
              disabled={error() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email())}
            >
              Send sign-in code
            </button>
            <Show when={error()}>
              <button type="button" class="onboarding-signin" onClick={() => setScreen('inbox')}>
                Preview code screen · Coming soon
              </button>
            </Show>
            <button type="button" class="onboarding-signin" onClick={() => setScreen('team')}>
              Continue on this computer
            </button>
          </form>
        </Match>
        <Match when={screen() === 'inbox'}>
          <div class="onboarding-auth inbox-preview">
            <Brand />
            <h2>Check your inbox</h2>
            <p>
              Coming soon · No code was sent.
              <br />
              Email verification is unavailable in this local build.
            </p>
            <div class="code-inputs">
              <For each={Array.from({ length: 8 })}>
                {(_, i) => (
                  <input aria-label={`Code character ${i() + 1}`} maxlength={1} disabled />
                )}
              </For>
            </div>
            <small>Enter all 8 characters to continue.</small>
            <div class="auth-code-actions">
              <button onClick={() => setScreen('signin')}>
                <Icon name="back" size="var(--size-14px)" />
                Change email
              </button>
              <button disabled>Resend · Coming soon</button>
            </div>
            <button class="onboarding-signin" onClick={() => setScreen('team')}>
              Continue on this computer
            </button>
          </div>
        </Match>
      </Switch>
      <Show when={screen() === 'signin' || screen() === 'inbox'}>
        <footer class="auth-footer">
          <button onClick={unavailable}>
            <Icon name="sparkles" size="var(--size-13px)" />
            Invite code
          </button>
          <span>
            <Icon name="lock" size="var(--size-13px)" />
            Your chats and files stay on the computer that runs AgentDesk.
          </span>
        </footer>
      </Show>
    </section>
  );
}
