import { avatarSeed, avatarSilhouettes } from './avatar-shapes';
/** Original etched-enamel characters. Geometry is deterministic; editor hue/shape overrides remain stable. */
export default function Avatar(props: {
  id?: string;
  eyes?: number | null;
  finish?: 'enamel' | 'outline' | 'soft';
  hue?: number;
  shape?: number;
  size?: number | string;
  class?: string;
  status?: string;
}) {
  const seed = () => avatarSeed(props.id || `${props.hue ?? 190}:${props.shape ?? 0}`);
  return (
    <span
      class={`avatar ${props.class || ''}`}
      style={{
        '--hue': props.hue ?? 190,
        '--size':
          typeof props.size === 'number' ? `${props.size}px` : props.size || 'var(--size-38px)',
      }}
      data-finish={props.finish || 'enamel'}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" width="100%" height="100%" fill="none">
        <path
          d={avatarSilhouettes[(props.shape ?? seed().frame) % 12]}
          fill="var(--avatar-enamel)"
          stroke="var(--avatar-rim)"
          stroke-width="var(--avatar-rim-width)"
        />
        <path
          d={`M14 ${14 + seed().texture * 3}L48 ${8 + seed().texture * 3}M10 45L21 54M46 50L53 43`}
          stroke="var(--avatar-etch)"
          stroke-width="var(--avatar-etch-width)"
        />
        <path
          d={
            (props.eyes ?? seed().eyes) === 0
              ? 'M19 28L23 24L27 28L23 32ZM37 28L41 24L45 28L41 32Z'
              : (props.eyes ?? seed().eyes) === 1
                ? 'M19 25H27V30H19ZM37 25H45V30H37Z'
                : 'M19 30L23 24L27 30ZM37 30L41 24L45 30Z'
          }
          fill="var(--avatar-ink)"
        />
        <path
          d={
            seed().smile === 0
              ? 'M24 40Q32 47 40 40'
              : seed().smile === 1
                ? 'M26 41H38'
                : 'M27 43L32 39L37 43'
          }
          stroke="var(--avatar-ink)"
          stroke-width="var(--avatar-face-width)"
          stroke-linecap="round"
        />
      </svg>
      {props.status && <span class={`presence ${props.status}`} />}
    </span>
  );
}
