import { useCallback, useEffect, useRef, useState } from 'react';

function getSpeechRecognitionCtor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

/**
 * Encapsulates browser Speech-to-Text (STT) and Text-to-Speech (TTS).
 * Swap internals later to Bhashini / Sarvam AI without touching UI components.
 */
export function useVoiceIO({ lang = 'en', onFinalTranscript } = {}) {
  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [voiceError, setVoiceError] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);

  const recRef = useRef(null);
  const onFinalRef = useRef(onFinalTranscript);
  onFinalRef.current = onFinalTranscript;

  const sttSupported = Boolean(getSpeechRecognitionCtor());
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const stopSpeaking = useCallback(() => {
    if (!ttsSupported) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore browser quirks
    }
    setSpeaking(false);
  }, [ttsSupported]);

  const speak = useCallback(
    (text, targetLang = lang) => {
      if (!ttsSupported || muted || !text) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(String(text));
        const locale = targetLang === 'hi' ? 'hi-IN' : 'en-IN';
        utter.lang = locale;
        utter.rate = 0.96;

        const voices = window.speechSynthesis.getVoices?.() || [];
        const preferred =
          voices.find((v) => v.lang?.toLowerCase() === locale.toLowerCase()) ||
          voices.find((v) => v.lang?.toLowerCase().startsWith(targetLang === 'hi' ? 'hi' : 'en-in')) ||
          voices.find((v) => v.lang?.toLowerCase().startsWith('en'));
        if (preferred) utter.voice = preferred;

        utter.onstart = () => setSpeaking(true);
        utter.onend = () => setSpeaking(false);
        utter.onerror = () => setSpeaking(false);
        window.speechSynthesis.speak(utter);
      } catch {
        setSpeaking(false);
      }
    },
    [lang, muted, ttsSupported]
  );

  const stopListening = useCallback(() => {
    try {
      recRef.current?.stop();
    } catch {
      // Ignore
    }
    setListening(false);
  }, []);

  const startListening = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceError(
        lang === 'hi'
          ? 'इस ब्राउज़र में माइक सपोर्ट नहीं है। नीचे बटन चुनें या लिखकर पूछें।'
          : 'Voice input is not supported in this browser. Tap a quick chip or type below.'
      );
      return;
    }

    stopSpeaking();
    setVoiceError('');
    setInterimText('');

    const rec = new Ctor();
    rec.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;

    let finalTranscript = '';

    rec.onstart = () => setListening(true);
    rec.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const text = res[0]?.transcript || '';
        if (res.isFinal) finalTranscript += `${text} `;
        else interim += text;
      }
      setInterimText((finalTranscript + interim).trim());
    };

    rec.onerror = (event) => {
      setListening(false);
      const code = event?.error || 'unknown';
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        setVoiceError(
          lang === 'hi'
            ? 'माइक की अनुमति नहीं मिली। ब्राउज़र में Allow करें या लिखकर पूछें।'
            : 'Microphone access denied. Allow mic permission or type below.'
        );
      } else if (code === 'no-speech') {
        setVoiceError(
          lang === 'hi' ? 'आवाज़ सुनाई नहीं दी। फिर से माइक दबाकर बोलें।' : 'No speech detected. Tap the mic and try again.'
        );
      } else if (code === 'network') {
        setVoiceError(
          lang === 'hi'
            ? 'ब्राउज़र की वॉइस सेवा उपलब्ध नहीं है (Brave अक्सर इसे रोकता है)। Chrome/Edge आज़माएँ या नीचे लिखें।'
            : 'Browser speech service blocked or offline (Brave disables Web Speech by default). Try Chrome/Edge, tap a chip, or type below.'
        );
      } else if (code === 'audio-capture') {
        setVoiceError(
          lang === 'hi'
            ? 'माइक्रोफ़ोन नहीं मिला या किसी दूसरे ऐप में चालू है। माइक जाँचें या नीचे लिखें।'
            : 'No microphone detected or mic is busy in another app. Check mic settings or type below.'
        );
      } else if (code === 'language-not-supported') {
        setVoiceError(
          lang === 'hi'
            ? 'इस ब्राउज़र में हिंदी वॉइस पहचान उपलब्ध नहीं है। EN चुनें या लिखकर पूछें।'
            : 'Selected voice language is not supported here. Switch language or type below.'
        );
      } else if (code !== 'aborted') {
        console.warn('[VoiceIO] SpeechRecognition error:', code);
        setVoiceError(
          lang === 'hi'
            ? `माइक चालू करने में दिक्कत आई (${code})। नीचे बटन चुनें या लिखें।`
            : `Unable to capture audio right now (${code}). Tap a quick chip or type below.`
        );
      }
    };

    rec.onend = () => {
      setListening(false);
      const cleaned = finalTranscript.trim();
      setInterimText('');
      if (cleaned) onFinalRef.current?.(cleaned);
    };

    recRef.current = rec;
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  }, [lang, stopSpeaking]);

  useEffect(() => {
    return () => {
      try {
        recRef.current?.abort();
      } catch {
        // Ignore
      }
      stopSpeaking();
    };
  }, [stopSpeaking]);

  return {
    sttSupported,
    ttsSupported,
    listening,
    interimText,
    voiceError,
    setVoiceError,
    speaking,
    muted,
    setMuted: (next) => {
      if (next) stopSpeaking();
      setMuted(next);
    },
    startListening,
    stopListening,
    speak,
    stopSpeaking,
  };
}
