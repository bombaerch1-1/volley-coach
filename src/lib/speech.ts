/** Sprachansagen über die Web Speech API (offline mit lokalen Stimmen des Geräts). */
import { useSettings } from '../stores/settings';
import { duck } from './audio';

export function speechAvailable(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function germanVoices(): SpeechSynthesisVoice[] {
  if (!speechAvailable()) return [];
  return speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('de'));
}

export function say(text: string) {
  const s = useSettings.getState();
  if (!s.voice || !speechAvailable()) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'de-DE';
  u.rate = 1.05;
  u.volume = s.volume;
  const voice = germanVoices().find((v) => v.voiceURI === s.voiceURI) ?? germanVoices().find((v) => v.localService) ?? germanVoices()[0];
  if (voice) u.voice = voice;
  duck(Math.max(1500, text.length * 90));
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
