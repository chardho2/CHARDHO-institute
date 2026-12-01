import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  MessageCircle,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { cx, money } from '../lib/format';
import { useSpeechRecognition, useSpeechSynthesis } from '../lib/voice';
import { matchVoiceCommand } from '../lib/voiceCommands';
import { Spinner } from './ui';

const VOICE_AUTO_KEY = 'chardho.voice.auto';

const INITIAL_CHIPS = [
  'Which course is best now?',
  'Fees and duration',
  'Placement support?',
  'Book a campus visit',
];

const WELCOME =
  'Namaste! I am the Chardho course guide. Ask me which program fits you in 2026, compare fees, check placement support or plan a campus visit. You can type, or tap the microphone and speak.';

export default function GuidanceAssistant() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([{ id: 'welcome', role: 'assistant', text: WELCOME }]);
  const [chips, setChips] = useState(INITIAL_CHIPS);
  const [suggestions, setSuggestions] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(() => {
    try {
      return window.localStorage.getItem(VOICE_AUTO_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [voiceNotice, setVoiceNotice] = useState(null);
  const [voiceIntro, setVoiceIntro] = useState(false);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const skipAutoFocusRef = useRef(false);
  const voiceStartRef = useRef(null);
  const openRef = useRef(open);
  const promptedRef = useRef(false);
  const commandTimerRef = useRef(null);
  openRef.current = open;

  const speech = useSpeechSynthesis();
  const voice = useSpeechRecognition({
    onFinal: (transcript) => {
      setInput(transcript);
      send(transcript);
    },
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(VOICE_AUTO_KEY, autoSpeak ? '1' : '0');
    } catch {
      /* private mode */
    }
  }, [autoSpeak]);

  useEffect(() => {
    if (open) return;
    voice.stop();
    speech.stop();
    setVoiceNotice(null);
    setVoiceIntro(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => () => {
    if (commandTimerRef.current) window.clearTimeout(commandTimerRef.current);
  }, []);

  // Open the guide once per browser session on the home page, with a one-tap
  // voice prompt. Browsers require a tap before the microphone can start, so
  // this never records on its own.
  useEffect(() => {
    if (!voice.supported || promptedRef.current) return undefined;
    let alreadyPrompted = false;
    try {
      alreadyPrompted = window.sessionStorage.getItem('chardho.voice.prompted') === '1';
    } catch {
      /* private mode */
    }
    const searchParams = new URLSearchParams(window.location.search);
    const forced = searchParams.get('voice') === '1';
    if (alreadyPrompted && !forced) return undefined;
    if (window.location.pathname !== '/' && !forced) return undefined;

    const timer = window.setTimeout(() => {
      if (openRef.current) return;
      promptedRef.current = true;
      try {
        window.sessionStorage.setItem('chardho.voice.prompted', '1');
      } catch {
        /* private mode */
      }
      skipAutoFocusRef.current = true;
      setVoiceIntro(true);
      setOpen(true);
    }, forced ? 350 : 1100);
    return () => window.clearTimeout(timer);
  }, [voice.supported]);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('chardho:open-assistant', onOpen);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('chardho:open-assistant', onOpen);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    if (skipAutoFocusRef.current) {
      skipAutoFocusRef.current = false;
      const timer = setTimeout(() => voiceStartRef.current?.focus(), 80);
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(() => inputRef.current?.focus(), 80);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    listRef.current?.scrollTo?.({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, busy, open]);

  async function send(raw) {
    const text = String(raw || '').trim();
    if (!text || busy) return;
    setVoiceNotice(null);
    voice.clearError();
    setVoiceIntro(false);
    if (commandTimerRef.current) window.clearTimeout(commandTimerRef.current);
    const userMessage = { id: `u-${Date.now()}`, role: 'user', text };
    setMessages((current) => [...current, userMessage]);
    setInput('');
    setChips([]);

    const command = matchVoiceCommand(text);
    if (command) {
      voice.stop();
      setSuggestions([]);
      setMessages((current) => [
        ...current,
        { id: `a-${Date.now()}`, role: 'assistant', text: command.reply },
      ]);
      if (command.type === 'stop') {
        speech.stop();
        return;
      }
      commandTimerRef.current = window.setTimeout(() => {
        setOpen(false);
        navigate(command.path);
      }, 850);
      return;
    }

    setBusy(true);
    try {
      const payload = await api.post('/api/guidance/ask', { message: text });
      const data = payload.data;
      setMessages((current) => [
        ...current,
        { id: `a-${Date.now()}`, role: 'assistant', text: data.reply },
      ]);
      setChips(data.quickReplies || []);
      setSuggestions(data.suggestions || []);
      if (autoSpeak) speech.speak(data.reply);
    } catch (error) {
      setMessages((current) => [
        ...current,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: error.message.includes('reach')
            ? 'I could not reach the campus server just now. Please call +91 94926 20142 or use the contact form.'
            : 'That question did not go through. Please try again, or call the admissions desk on +91 94926 20142.',
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  const onSubmit = (event) => {
    event.preventDefault();
    voice.stop();
    send(input);
  };

  const runFitCheck = () => {
    voice.stop();
    speech.stop();
    setOpen(false);
    if (window.location.pathname !== '/guidance') {
      navigate('/guidance');
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  const toggleMic = () => {
    setVoiceNotice(null);
    voice.clearError();
    if (voice.listening) {
      voice.stop();
      return;
    }
    inputRef.current?.blur();
    speech.stop();
    voice.start();
  };

  const openVoice = () => {
    setVoiceNotice(null);
    voice.clearError();
    setVoiceIntro(false);
    skipAutoFocusRef.current = true;
    setOpen(true);
    voice.start();
  };

  const startIntroVoice = () => {
    setVoiceIntro(false);
    voice.start();
  };

  const toggleAutoSpeak = () => {
    if (!speech.supported) {
      setVoiceNotice('Spoken replies are not supported in this browser. You can still type or use the microphone.');
      return;
    }
    const next = !autoSpeak;
    setAutoSpeak(next);
    if (!next) speech.stop();
  };

  return (
    <>
      <div
        className="fixed right-4 z-[55] flex items-center gap-2 sm:right-6"
        style={{ bottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
      >
        {!open && voice.supported && (
          <button
            type="button"
            onClick={openVoice}
            aria-label="Open the course guide with voice input"
            title="Ask by voice"
            className="inline-flex h-11 items-center gap-1.5 rounded-full border border-brand-200 bg-white px-3.5 text-[11px] font-extrabold text-brand-700 shadow-lg shadow-brand-900/10 transition hover:border-brand-400 hover:bg-brand-50 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 dark:border-brand-500/30 dark:bg-ink-900 dark:text-accent-300 dark:hover:bg-white/5"
          >
            <Mic className="h-4 w-4" aria-hidden="true" />
            Voice
          </button>
        )}
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls="guidance-assistant"
          className="relative inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-brand-600 to-accent-500 px-4 py-3 text-xs font-extrabold text-white shadow-xl shadow-brand-600/30 transition hover:brightness-110 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
        >
          {open ? <X className="h-4 w-4" aria-hidden="true" /> : <MessageCircle className="h-4 w-4" aria-hidden="true" />}
          {open ? 'Close guide' : 'Course guide'}
          {!open && <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold-400 opacity-75" /><span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-gold-400" /></span>}
        </button>
      </div>

      {open && (
        <div
          id="guidance-assistant"
          role="dialog"
          aria-label="Chardho course guide"
          className="animate-fade-up fixed inset-x-4 z-[55] flex max-h-[calc(100dvh-8.5rem)] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-ink-900 sm:inset-x-auto sm:right-6 sm:w-[24rem]"
          style={{ bottom: 'calc(5.5rem + env(safe-area-inset-bottom))' }}
        >
          <div className="flex items-start justify-between gap-3 bg-gradient-to-r from-brand-700 via-brand-600 to-accent-500 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
                <Bot className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-extrabold">Chardho course guide</p>
                <p className="flex items-center gap-1 text-[10px] font-semibold text-brand-100">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  {voice.supported ? 'Voice or text · instant' : 'Automated answers · instant'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={toggleAutoSpeak}
                aria-pressed={autoSpeak}
                aria-label={autoSpeak ? 'Stop reading replies aloud' : 'Read replies aloud'}
                title={speech.supported ? (autoSpeak ? 'Spoken replies are on' : 'Read replies aloud') : 'Spoken replies are not supported in this browser'}
                className={cx(
                  'rounded-lg p-1.5 transition',
                  autoSpeak ? 'bg-white/20 text-white' : 'text-white/80 hover:bg-white/15 hover:text-white',
                  !speech.supported && 'opacity-40',
                )}
              >
                {autoSpeak ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close course guide"
                className="rounded-lg p-1.5 text-white/80 transition hover:bg-white/15 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4 dark:bg-ink-950/60" aria-live="polite">
            {voiceIntro && (
              <div className="rounded-2xl border border-brand-200 bg-gradient-to-br from-brand-50 to-accent-50 p-3 dark:border-brand-500/30 dark:from-brand-500/10 dark:to-accent-500/10">
                <p className="flex items-center gap-1.5 text-[11px] font-extrabold text-brand-800 dark:text-accent-300">
                  <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                  Voice command is ready
                </p>
                <p className="mt-1 text-[10px] leading-relaxed text-slate-600 dark:text-slate-300">
                  Tap once, then say “Open courses”, “Start the fit check” or ask “Which course is best?”
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button
                    ref={voiceStartRef}
                    type="button"
                    onClick={startIntroVoice}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-2.5 py-1.5 text-[10px] font-extrabold text-white transition hover:bg-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
                  >
                    <Mic className="h-3 w-3" aria-hidden="true" />
                    Start voice
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setVoiceIntro(false);
                      setTimeout(() => inputRef.current?.focus(), 0);
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[10px] font-bold text-slate-600 transition hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-300"
                  >
                    Type instead
                  </button>
                </div>
              </div>
            )}

            {messages.map((message) => (
              <div key={message.id} className={message.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                <div
                  className={
                    message.role === 'user'
                      ? 'max-w-[85%] rounded-2xl rounded-br-md bg-brand-600 px-3.5 py-2.5 text-[11px] font-semibold leading-relaxed text-white'
                      : 'max-w-[90%] rounded-2xl rounded-bl-md border border-slate-200 bg-white px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-700 shadow-sm dark:border-white/10 dark:bg-ink-850 dark:text-slate-200'
                  }
                >
                  {message.text}
                  {message.role === 'assistant' && speech.supported && (
                    <button
                      type="button"
                      onClick={() => speech.speak(message.text)}
                      aria-label="Read this reply aloud"
                      className="mt-1.5 flex items-center gap-1 rounded-md text-[9px] font-extrabold uppercase tracking-wider text-brand-600 opacity-70 transition hover:opacity-100 dark:text-accent-400"
                    >
                      <Volume2 className="h-3 w-3" aria-hidden="true" />
                      Listen
                    </button>
                  )}
                </div>
              </div>
            ))}

            {busy && (
              <div className="flex justify-start">
                <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-md border border-slate-200 bg-white px-3.5 py-3 dark:border-white/10 dark:bg-ink-850">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-400 [animation-delay:-0.2s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-400 [animation-delay:-0.1s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-400" />
                  <span className="ml-1 text-[10px] font-semibold text-slate-400">Checking the catalog…</span>
                </div>
              </div>
            )}

            {!busy && suggestions.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <p className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400">Suggested programs</p>
                {suggestions.map((course) => (
                  <Link
                    key={course.id}
                    to={`/courses/${course.id}`}
                    onClick={() => setOpen(false)}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 transition hover:border-brand-300 hover:bg-brand-50/60 dark:border-white/10 dark:bg-ink-850 dark:hover:border-brand-500/40"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[11px] font-extrabold text-slate-900 dark:text-white">{course.title}</span>
                      <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                        {money(course.withPlacements)} placement · {money(course.withoutPlacements)} without
                      </span>
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-brand-600 dark:text-accent-400" aria-hidden="true" />
                  </Link>
                ))}
              </div>
            )}

            {!busy && chips.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {chips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => (chip === 'Run the fit check' || chip === 'Run the 60-second fit check' ? runFitCheck() : send(chip))}
                    className="rounded-full border border-brand-200 bg-white px-2.5 py-1.5 text-[10px] font-bold text-brand-700 transition hover:border-brand-400 hover:bg-brand-50 dark:border-brand-500/30 dark:bg-white/5 dark:text-accent-300 dark:hover:bg-white/10"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-ink-900">
            <button
              type="button"
              onClick={runFitCheck}
              className="mb-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-brand-300 px-3 py-2 text-[10px] font-extrabold text-brand-700 transition hover:bg-brand-50 dark:border-brand-500/40 dark:text-accent-300 dark:hover:bg-white/5"
            >
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Take the 60-second fit check
            </button>
            {voice.listening && (
              <div
                role="status"
                aria-live="polite"
                className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 dark:border-rose-500/30 dark:bg-rose-500/10"
              >
                <span className="flex min-w-0 items-center gap-2 text-[10px] font-bold text-rose-700 dark:text-rose-300">
                  <span className="relative flex h-2 w-2 shrink-0">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-rose-500" />
                  </span>
                  <span className="truncate">{voice.interim ? `“${voice.interim}”` : 'Listening… speak your question'}</span>
                </span>
                <button
                  type="button"
                  onClick={voice.stop}
                  className="shrink-0 rounded-md bg-white px-2 py-1 text-[9px] font-extrabold uppercase tracking-wider text-rose-700 ring-1 ring-rose-200 dark:bg-white/10 dark:text-rose-200 dark:ring-rose-500/30"
                >
                  Stop
                </button>
              </div>
            )}

            {(voice.error || voiceNotice) && !voice.listening && (
              <p role="alert" className="mb-2 rounded-xl bg-amber-50 px-3 py-2 text-[10px] font-semibold leading-relaxed text-amber-800 ring-1 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-200 dark:ring-amber-500/30">
                {voice.error || voiceNotice}
              </p>
            )}

            <form onSubmit={onSubmit} className="flex items-center gap-2">
              <label htmlFor="assistant-input" className="sr-only">Ask the course guide</label>
              <input
                id="assistant-input"
                ref={inputRef}
                value={input}
                onChange={(event) => {
                  setInput(event.target.value);
                  if (voice.error) voice.clearError();
                }}
                maxLength={500}
                placeholder="Ask about fees, placements, best course…"
                className="min-h-10 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-white/10 dark:bg-ink-950 dark:text-white dark:placeholder:text-slate-500"
              />
              {voice.supported && (
                <button
                  type="button"
                  onClick={toggleMic}
                  aria-pressed={voice.listening}
                  aria-label={voice.listening ? 'Stop voice input' : 'Ask by voice'}
                  title={voice.listening ? 'Stop listening' : 'Ask by voice'}
                  className={cx(
                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition',
                    voice.listening
                      ? 'border-rose-500 bg-rose-600 text-white'
                      : 'border-brand-200 bg-white text-brand-700 hover:border-brand-400 hover:bg-brand-50 dark:border-brand-500/30 dark:bg-ink-950 dark:text-accent-300 dark:hover:bg-white/5',
                  )}
                >
                  {voice.listening ? <MicOff className="h-4 w-4" aria-hidden="true" /> : <Mic className="h-4 w-4" aria-hidden="true" />}
                </button>
              )}
              <button
                type="submit"
                disabled={!input.trim() || busy}
                aria-label="Send question"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white transition hover:bg-brand-500 disabled:opacity-50"
              >
                {busy ? <Spinner /> : <Send className="h-4 w-4" aria-hidden="true" />}
              </button>
            </form>
            <p className="mt-1.5 text-center text-[9px] text-slate-400">
              Automated guidance. Confirm decisions with the admissions desk.
            </p>
            {voice.supported && (
              <p className="text-center text-[9px] text-slate-400">
                Voice is processed by your browser — audio never reaches Chardho.
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
