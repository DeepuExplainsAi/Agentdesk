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
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.lang = navigator.language || 'en';
  recognition.onresult = (event: any) => {
    const text = Array.from(event.results as any[])
      .map((r: any) => r[0]?.transcript || '')
      .join(' ');
    if (text) onText(text);
  };
  recognition.onerror = (event: any) =>
    onStatus('Browser dictation stopped: ' + String(event.error || 'permission or service error'));
  recognition.onend = () => onStatus('Browser dictation ended');
  try {
    recognition.start();
    onStatus('Listening with browser speech recognition. Your browser may use an online service.');
  } catch {
    onStatus('Browser microphone could not start. Check permissions.');
  }
  return () => recognition.abort();
}
