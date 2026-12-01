import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Browser-native voice access for the course guide.
 *
 * Speech recognition and speech synthesis stay inside the browser: audio is
 * handled by the browser's speech service and never reaches the Chardho API.
 * Only the final transcript is sent as a normal text question.
 */

const ERROR_MESSAGES = {
  'not-allowed': 'Microphone access is blocked. Allow the microphone in your browser settings, type your question below, or call +91 94926 20142.',
  'service-not-allowed': 'This browser does not allow voice recognition here. Chrome, Edge or Safari work best; you can type below or call +91 94926 20142.',
  'audio-capture': 'No microphone was found. Check that one is connected and allowed, or type your question below.',
  'no-speech': 'I did not catch that. Tap the microphone and try again, or type your question below.',
  network: 'Voice recognition needs an internet connection. Check your connection, or type your question below.',
  aborted: null,
};

function recognitionConstructor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function synthesisEngine() {
  if (typeof window === 'undefined') return null;
  if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) return null;
  return window.speechSynthesis;
}

function preferredLanguage() {
  if (typeof navigator === 'undefined') return 'en-IN';
  const language = navigator.languages?.[0] || navigator.language || 'en-IN';
  return /^en\b/i.test(language) ? language : 'en-IN';
}

export function useSpeechRecognition({ onFinal, onInterim } = {}) {
  const [supported] = useState(() => Boolean(recognitionConstructor()));
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState(null);
  const recognitionRef = useRef(null);
  const listeningRef = useRef(false);
  const finalRef = useRef('');
  const onFinalRef = useRef(onFinal);
  const onInterimRef = useRef(onInterim);

  useEffect(() => {
    onFinalRef.current = onFinal;
    onInterimRef.current = onInterim;
  });

  useEffect(() => {
    const Recognition = recognitionConstructor();
    if (!Recognition) return undefined;

    const recognition = new Recognition();
    recognition.lang = preferredLanguage();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      listeningRef.current = true;
      setListening(true);
    };

    recognition.onresult = (event) => {
      let finalText = '';
      let interimText = '';
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const transcript = result[0]?.transcript || '';
        if (result.isFinal) finalText += transcript;
        else interimText += transcript;
      }
      if (interimText) {
        setInterim(interimText);
        onInterimRef.current?.(interimText);
      }
      if (finalText.trim()) {
        finalRef.current = finalText.trim();
        setInterim('');
        onInterimRef.current?.('');
        onFinalRef.current?.(finalText.trim());
      }
    };

    recognition.onerror = (event) => {
      listeningRef.current = false;
      setListening(false);
      setInterim('');
      if (event.error === 'aborted') return;
      setError(ERROR_MESSAGES[event.error] || `Voice input stopped (${event.error}). Please try again or type your question.`);
    };

    recognition.onend = () => {
      listeningRef.current = false;
      setListening(false);
      setInterim('');
    };

    recognitionRef.current = recognition;
    return () => {
      recognitionRef.current = null;
      recognition.onstart = null;
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      try {
        recognition.abort();
      } catch {
        /* already stopped */
      }
    };
  }, []);

  const start = useCallback(() => {
    const recognition = recognitionRef.current;
    if (!recognition) {
      setError(ERROR_MESSAGES['service-not-allowed']);
      return false;
    }
    setError(null);
    setInterim('');
    finalRef.current = '';
    try {
      recognition.start();
      listeningRef.current = true;
      setListening(true);
      return true;
    } catch (startError) {
      if (startError?.name === 'InvalidStateError') return true;
      listeningRef.current = false;
      setListening(false);
      setError(ERROR_MESSAGES['service-not-allowed']);
      return false;
    }
  }, []);

  const stop = useCallback(() => {
    const recognition = recognitionRef.current;
    if (!recognition) return;
    try {
      recognition.stop();
    } catch {
      /* already stopped */
    }
    listeningRef.current = false;
    setListening(false);
    setInterim('');
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return { supported, listening, interim, error, start, stop, clearError };
}

export function useSpeechSynthesis() {
  const [supported] = useState(() => Boolean(synthesisEngine()));
  const [speaking, setSpeaking] = useState(false);
  const utteranceRef = useRef(null);
  const generationRef = useRef(0);

  useEffect(() => {
    const synth = synthesisEngine();
    if (!synth) return undefined;
    return () => {
      generationRef.current += 1;
      try {
        synth.cancel();
      } catch {
        /* nothing to cancel */
      }
    };
  }, []);

  const stop = useCallback(() => {
    generationRef.current += 1;
    utteranceRef.current = null;
    const synth = synthesisEngine();
    if (synth) {
      try {
        synth.cancel();
      } catch {
        /* nothing to cancel */
      }
    }
    setSpeaking(false);
  }, []);

  const speak = useCallback((text) => {
    const synth = synthesisEngine();
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (!synth || !clean) return false;

    const generation = generationRef.current + 1;
    generationRef.current = generation;
    try {
      synth.cancel();
    } catch {
      /* nothing to cancel */
    }

    const utterance = new window.SpeechSynthesisUtterance(clean);
    const voices = synth.getVoices?.() || [];
    const voice = voices.find((entry) => /^en[-_]in/i.test(entry.lang))
      || voices.find((entry) => /^en\b/i.test(entry.lang))
      || voices[0];
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang || preferredLanguage();
    utterance.rate = 0.98;
    utterance.pitch = 1;

    utterance.onstart = () => {
      if (generation === generationRef.current) setSpeaking(true);
    };
    const finish = () => {
      if (generation === generationRef.current) {
        setSpeaking(false);
        utteranceRef.current = null;
      }
    };
    utterance.onend = finish;
    utterance.onerror = finish;

    utteranceRef.current = utterance;
    try {
      synth.speak(utterance);
      return true;
    } catch {
      setSpeaking(false);
      return false;
    }
  }, []);

  return { supported, speaking, speak, stop };
}

export function voiceErrorMessage(error) {
  if (!error) return null;
  return ERROR_MESSAGES[error] || error;
}
