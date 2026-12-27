/**
 * Reads text with a voice installed on this device, so the text never leaves it.
 * Returns false when the device has no voice for the language.
 */
export async function readAloud(text: string, languageCode: string, onEnd: () => void) {
  const base = languageCode.split("-")[0];
  const voice = (await loadVoices()).find((v) => v.localService && v.lang.toLowerCase().split(/[-_]/)[0] === base);
  if (!voice) return false;

  speechSynthesis.cancel();
  // Browsers cut off very long utterances, so speak sentence by sentence.
  const sentences = text.match(/[^.!?।॥\n]+[.!?।॥\n]*/g) ?? [text];
  sentences.forEach((sentence, index) => {
    const utterance = new SpeechSynthesisUtterance(sentence);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    if (index === sentences.length - 1) utterance.onend = onEnd;
    utterance.onerror = onEnd;
    speechSynthesis.speak(utterance);
  });
  return true;
}

/** Some browsers fill the voice list only after a moment. */
function loadVoices() {
  const voices = speechSynthesis.getVoices();
  if (voices.length > 0) return Promise.resolve(voices);
  return new Promise<SpeechSynthesisVoice[]>((resolve) => {
    const done = () => resolve(speechSynthesis.getVoices());
    speechSynthesis.addEventListener("voiceschanged", done, { once: true });
    setTimeout(done, 1000);
  });
}
