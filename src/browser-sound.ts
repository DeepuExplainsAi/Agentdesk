/** A user-gesture/unlocked browser tone, not OS push or a remote audio asset. */
let context: AudioContext | undefined;
export function browserTone(choice: 'classic' | 'soft' | 'off' = 'classic') {
  if (choice === 'off') return;
  try {
    context ||= new AudioContext();
    void context.resume().then(() => {
      if (context!.state !== 'running') return;
      const tone = context!.createOscillator(),
        gain = context!.createGain();
      tone.connect(gain);
      gain.connect(context!.destination);
      tone.frequency.value = choice === 'soft' ? 440 : 660;
      gain.gain.setValueAtTime(0.035, context!.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context!.currentTime + 0.1);
      tone.start();
      tone.stop(context!.currentTime + 0.1);
    });
  } catch {
    /* Autoplay and unsupported browsers remain silent. */
  }
}
