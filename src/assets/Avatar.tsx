import { avatarSilhouettes } from './avatar-shapes';
export default function Avatar(props: {
  hue?: number;
  shape?: number;
  size?: number | string;
  class?: string;
  status?: string;
}) {
  return (
    <span
      class={`avatar avatar-${props.shape ?? 0} ${props.class || ''}`}
      style={{
        '--hue': props.hue ?? 245,
        '--size':
          typeof props.size === 'number' ? `${props.size}px` : props.size || 'var(--size-38px)',
      }}
      aria-hidden="true"
    >
      <span class="blob" style={{ 'clip-path': avatarSilhouettes[(props.shape ?? 0) % 12] }}>
        <i class="eye left" />
        <i class="eye right" />
        <i class="mouth" />
      </span>
      {props.status && <span class={`presence ${props.status}`} />}
    </span>
  );
}
