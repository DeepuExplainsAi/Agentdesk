import { createSignal, For, Show, Switch, Match } from 'solid-js';
import Avatar from './Avatar';
import Icon from './Icon';
import { notify } from '../api';
export default function Onboarding(props: { onStart: () => void; onProviders: () => void }) {
  const [screen, setScreen] = createSignal('team');
  const [email, setEmail] = createSignal('');
  const [error, setError] = createSignal(false);
  return (
    <section class="onboarding" aria-label="Welcome to AgentDesk">
      <button class="onboarding-language" onClick={() => setScreen('language')}>
        <Icon name="globe" size={12} /> English
      </button>
      <Switch>
        <Match when={screen() === 'team'}>
          <div class="onboarding-team">
            <div class="welcome-faces">
              <For each={[150, 75, 42, 260, 170, 310, 0]}>
                {(h, i) => <Avatar hue={h} shape={i() % 6} size={i() === 3 ? 86 : 32 + i() * 2} />}
              </For>
            </div>
            <h1>Build your AI team.</h1>
            <p>AgentDesk is free for personal use. Choose the AI for your agents.</p>
            <div class="onboarding-choices">
              <button onClick={props.onStart}>
                <strong>Use free models</strong>
                <small>No AI subscription needed.</small>
                <Icon name="right" size={14} />
              </button>
              <button onClick={props.onProviders}>
                <strong>Use my AI subscription</strong>
                <small>Connect your model provider.</small>
                <Icon name="right" size={14} />
              </button>
            </div>
            <small class="onboarding-terms">
              Your chats and files stay on the computer that runs AgentDesk.
            </small>
            <button class="onboarding-signin" onClick={() => setScreen('signin')}>
              Sign in
            </button>
          </div>
        </Match>
        <Match when={screen() === 'language'}>
          <div class="onboarding-auth">
            <div class="auth-brand">
              <span class="auth-logo">
                a<span>✳</span>
              </span>
              <strong>AgentDesk</strong>
            </div>
            <p>Choose your language</p>
            <div class="language-choice">🇺🇸 English</div>
            <button class="primary" onClick={() => setScreen('signin')}>
              Continue <Icon name="arrow" size={14} />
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
            <div class="auth-brand">
              <span class="auth-logo">
                a<span>✳</span>
              </span>
              <strong>AgentDesk</strong>
            </div>
            <h2>Sign in to AgentDesk</h2>
            <p>
              Use your email to sign in or create an account.
              <br />
              We’ll send you a one-time code.
            </p>
            <input
              type="email"
              aria-label="Email"
              placeholder="you@example.com"
              value={email()}
              onInput={(e) => setEmail(e.currentTarget.value)}
              required
            />
            <Show when={error()}>
              <div class="auth-error">
                Coming soon · Email sign-in is not connected. No code was sent.
              </div>
            </Show>
            <button class="primary">Send sign-in code</button>
            <button type="button" class="onboarding-signin" onClick={() => setScreen('team')}>
              Continue on this computer
            </button>
          </form>
          <footer class="auth-footer">
            <button
              onClick={() => notify('Coming soon · Invite codes require the account service.')}
            >
              Invite code
            </button>
            <span>
              <Icon name="shield" size={12} /> Your chats and files stay on the computer that runs
              AgentDesk.
            </span>
          </footer>
        </Match>
      </Switch>
    </section>
  );
}
