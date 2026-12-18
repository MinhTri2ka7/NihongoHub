'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export function useJapaneseSpeech() {
  const [available, setAvailable] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState('');
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  const stop = useCallback(() => {
    const active = utterance.current;
    utterance.current = null;
    if (active) window.speechSynthesis.cancel();
    setSpeaking(false);
    setError('');
  }, []);
  useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    const update = () => setAvailable(window.speechSynthesis.getVoices().some(voice => /^ja(?:-|$)/i.test(voice.lang)));
    update();
    window.speechSynthesis.addEventListener('voiceschanged', update);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', update);
      if (utterance.current) {
        utterance.current = null;
        window.speechSynthesis.cancel();
      }
    };
  }, []);
  function play(text: string) {
    stop();
    const voice = window.speechSynthesis?.getVoices().find(item => /^ja(?:-|$)/i.test(item.lang));
    if (!voice) { setError('Chưa có giọng đọc tiếng Nhật trên trình duyệt này.'); return; }
    const speech = new SpeechSynthesisUtterance(text);
    utterance.current = speech;
    speech.voice = voice;
    speech.lang = 'ja-JP';
    speech.volume = 1;
    speech.rate = 0.85;
    speech.onend = () => { if (utterance.current === speech) { utterance.current = null; setSpeaking(false); } };
    speech.onerror = () => { if (utterance.current === speech) { utterance.current = null; setSpeaking(false); setError('Không phát được âm thanh. Hãy thử lại hoặc bỏ qua bài nghe.'); } };
    setError('');
    setSpeaking(true);
    window.speechSynthesis.speak(speech);
  }
  return { available, speaking, error, play, stop };
}
