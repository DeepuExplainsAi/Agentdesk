import { t as tr } from '../i18n';
/** Original AgentDesk mark; shared by onboarding and the workspace rail. */
export default function Logo() {
  return (
    <span class="logo-symbol" aria-hidden="true">
      {tr('mca978112ca1b')}
      <sup>✳</sup>
    </span>
  );
}
