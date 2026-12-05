/** Original folded-beacon mark; no external identity artwork. */
export default function Logo() {
  return (
    <span class="logo-symbol" aria-hidden="true">
      <svg viewBox="0 0 48 48" width="100%" height="100%" fill="none">
        <path d="M24 3L43 14V34L24 45L5 34V14Z" fill="var(--logo-surface)" />
        <path d="M14 33V18L24 11L34 18V33L24 27Z" fill="var(--logo-beacon)" />
        <path d="M24 11V27L34 33V18Z" fill="var(--logo-fold)" />
      </svg>
    </span>
  );
}
