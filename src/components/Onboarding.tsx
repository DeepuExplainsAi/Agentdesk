import { t as tr, language, setLanguage, type Language } from '../i18n';
import Logo from '../assets/Logo';
import { createSignal, For, Show, Switch, Match } from 'solid-js';
import Avatar from './Avatar';
import AiStrategy from './AiStrategy';
import Icon from './Icon';
import { notify } from '../api';
function Brand() {
  return (
    <div class="auth-brand">
      <span class="auth-logo">
        <Logo />
      </span>
      <strong>{tr('m5b6a58f5aedb')}</strong>
    </div>
  );
}
export default function Onboarding(props: { onStart: () => void; onProviders: () => void }) {
  const [screen, setScreen] = createSignal('team');
  const languages: [Language, string][] = [
    ['en', 'mba118bf7fc9c'],
    ['hi', 'mcfab7ea3a4a3'],
    ['es', 'm4f938b9846a3'],
    ['de', 'mde0814fb7362'],
  ];
  const [email, setEmail] = createSignal('');
  const [error, setError] = createSignal(false);
  return (
    <section class="onboarding" role="dialog" aria-modal="true" aria-label={tr('m5aba98574f2f')}>
      <button
        class="onboarding-language"
        aria-pressed={screen() === 'language'}
        onClick={() => setScreen('language')}
      >
        <Icon name="globe" size="var(--size-14px)" />
        {tr(languages.find(([code]) => code === language())![1])}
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
            <h1>{tr('mfddd8e25cae7')}</h1>
            <p>{tr('mb31c5e29cc0a')}</p>
            <div class="onboarding-choices">
              <button onClick={() => setScreen('strategy')}>
                <strong>{tr('ma134ae5cbf11')}</strong>
                <small>{tr('mc722aa28afed')}</small>
                <Icon name="right" size="var(--size-14px)" />
              </button>
              <button onClick={props.onProviders}>
                <strong>{tr('m62771d20740b')}</strong>
                <small>{tr('m3edc953e5c8d')}</small>
                <Icon name="right" size="var(--size-14px)" />
              </button>
            </div>
            <small class="onboarding-terms">
              {tr('ma2ca471fc620')}
              <br />
              <button disabled title={tr('m4947904fea53')}>
                {tr('m4afa55bf7aec')}
              </button>{' '}
              ·{' '}
              <button disabled title={tr('m46a7a786f5c5')}>
                {tr('m506ff3946215')}
              </button>
            </small>
            <button class="onboarding-signin" onClick={() => setScreen('signin')}>
              {tr('md8ce459c979a')}
            </button>
          </div>
        </Match>
        <Match when={screen() === 'strategy'}>
          <AiStrategy onFree={props.onStart} onPaid={props.onProviders} />
        </Match>
        <Match when={screen() === 'language'}>
          <div class="onboarding-auth language-screen">
            <Brand />
            <p>{tr('m8e2d0664dbbb')}</p>
            <div class="language-wheel" aria-label={tr('m9c961800c0dd')}>
              <For each={languages}>
                {([code, nameKey]) => (
                  <button
                    type="button"
                    class="language-choice"
                    aria-pressed={language() === code}
                    lang={code}
                    onClick={() => setLanguage(code)}
                  >
                    <span class="language-code">{code.toUpperCase()}</span>
                    {tr(nameKey)}
                    <Show when={language() === code}>
                      <Icon name="check" size="var(--size-16px)" />
                    </Show>
                  </button>
                )}
              </For>
            </div>
            <button class="primary" onClick={() => setScreen('signin')}>
              {tr('m9560cc3b00c2')}
              <Icon name="arrow" size="var(--size-16px)" />
            </button>
            <small>{tr('r9LanguageHint')}</small>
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
            <h2>{tr('macbd0fe4beff')}</h2>
            <p>
              {tr('m5dcb779fa8f5')}
              <br />
              {tr('ma695e6db8e7a')}
            </p>
            <input
              type="email"
              aria-label={tr('m969ccbd3cf63')}
              placeholder={tr('m53e6cdc30765')}
              value={email()}
              onInput={(e) => {
                setEmail(e.currentTarget.value);
                setError(false);
              }}
              required
            />
            <Show when={error()}>
              <div class="auth-error">{tr('mb91d4b92c9ba')}</div>
            </Show>
            <button class="primary" disabled title={tr('me25ced7a334d')}>
              {tr('m56b689a4ad7d')}
            </button>
            <button type="button" disabled={error()} onClick={() => setError(true)}>
              {tr('mb4e1a398dc17')}
            </button>
            <Show when={error()}>
              <button type="button" class="onboarding-signin" onClick={() => setScreen('inbox')}>
                {tr('ma08ea2a28d32')}
              </button>
            </Show>
            <button type="button" class="onboarding-signin" onClick={() => setScreen('team')}>
              {tr('m4d782b17d295')}
            </button>
          </form>
        </Match>
        <Match when={screen() === 'inbox'}>
          <div class="onboarding-auth inbox-preview">
            <Brand />
            <h2>{tr('m6219a04a9758')}</h2>
            <p>
              {tr('mcd7d7b91f7db')}
              <br />
              {tr('m199c544fcc33')}
            </p>
            <div class="code-inputs">
              <For each={Array.from({ length: 8 })}>
                {(_, i) => (
                  <input aria-label={tr('mcf5d4512121a', { v0: i() + 1 })} maxlength={1} disabled />
                )}
              </For>
            </div>
            <small>{tr('m63a958aa7761')}</small>
            <div class="auth-code-actions">
              <button onClick={() => setScreen('signin')}>
                <Icon name="back" size="var(--size-14px)" />
                {tr('mff2ec2618b91')}
              </button>
              <button disabled>{tr('mce2688c7e287')}</button>
            </div>
            <button class="onboarding-signin" onClick={() => setScreen('team')}>
              {tr('m4d782b17d295')}
            </button>
          </div>
        </Match>
      </Switch>
      <Show when={screen() === 'signin' || screen() === 'inbox'}>
        <footer class="auth-footer">
          <button disabled title={tr('m46a7a786f5c5')}>
            <Icon name="sparkles" size="var(--size-13px)" />
            {tr('mc6a8991eaa52')}
          </button>
          <span>
            <Icon name="lock" size="var(--size-13px)" />
            {tr('ma2ca471fc620')}
          </span>
        </footer>
      </Show>
    </section>
  );
}
