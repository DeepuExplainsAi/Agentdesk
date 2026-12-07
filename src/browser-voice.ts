/** Browser services may use the browser vendor's network; never described as offline/native. */
export function startBrowserDictation(
  onText: (text: string) => void,
  onStatus: (text: string) => void,
): () => void {
  const Recognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  if (!Recognition) {
    onStatus('Browser speech recognition is unavailable in this browser. Use text input.');
    return () => {};
  }
  const recognition = new Recognition();
  let closed = false;
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.lang = navigator.language || 'en';
  recognition.onresult = (event: any) => {
    if (closed) return;
    const text = Array.from(event.results as any[])
      .map((r: any) => r[0]?.transcript || '')
      .join(' ');
    if (text) onText(text);
  };
  recognition.onerror = (event: any) =>
    !closed &&
    onStatus('Browser dictation stopped: ' + String(event.error || 'permission or service error'));
  recognition.onend = () => {
    if (!closed) onStatus('Browser dictation ended');
  };
  try {
    recognition.start();
    onStatus('Listening with browser speech recognition. Your browser may use an online service.');
  } catch {
    onStatus('Browser microphone could not start. Check permissions.');
  }
  return () => {
    closed = true;
    recognition.abort();
  };
}

/** Browser/system TTS may contact a vendor; never described as a local model. */
export function speakBrowserText(
  text: string,
  onStatus: (text: string) => void,
  options: { interrupt?: boolean } = {},
): () => void {
  if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
    onStatus('Browser speech synthesis is unavailable in this browser.');
    return () => {};
  }
  const service = window.speechSynthesis;
  if (options.interrupt !== false) service.cancel();
  const utterance = new SpeechSynthesisUtterance(text.slice(0, 12000));
  utterance.lang = navigator.language || 'en';
  utterance.onerror = () =>
    onStatus('Browser speech playback failed. Check your system voice settings.');
  utterance.onend = () => onStatus('Browser speech playback ended');
  try {
    service.speak(utterance);
    onStatus('Reading with browser/system speech. Your browser may use an online service.');
  } catch {
    onStatus('Browser speech playback could not start.');
  }
  return () => service.cancel();
}
