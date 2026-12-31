import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { useLanguage } from '../../context/LanguageContext';
import { Icon } from '../ui/Icon';
import { useVoiceIO } from './useVoiceIO';

const QUICK_PROMPTS = {
  en: [
    { icon: 'grass', text: 'Wheat rate in Kanpur' },
    { icon: 'trending_up', text: 'Best mandi for 20q potato' },
    { icon: 'swap_horiz', text: 'Top arbitrage gap today' },
    { icon: 'handshake', text: 'Buyer offers for wheat' },
    { icon: 'calculate', text: 'Open profit calculator' },
  ],
  hi: [
    { icon: 'grass', text: 'कानपुर में गेहूँ का भाव' },
    { icon: 'trending_up', text: '20 क्विंटल आलू कहाँ बेचूँ?' },
    { icon: 'swap_horiz', text: 'आज का सबसे बड़ा अंतर' },
    { icon: 'handshake', text: 'गेहूँ के खरीदार का भाव' },
    { icon: 'calculate', text: 'मुनाफा कैलकुलेटर खोलो' },
  ],
};

function AssistantCard({ card }) {
  if (!card) return null;
  return (
    <div className="mt-2.5 rounded-2xl border border-primary/10 bg-[#F4F8EF] p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[11px] font-medium text-secondary">{card.badge}</span>
      </div>
      <div className="mt-1 flex items-baseline justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-[13px] font-semibold text-primary">{card.title}</div>
          {card.subtitle && (
            <div className="truncate text-[11px] text-on-surface-variant">{card.subtitle}</div>
          )}
        </div>
        <div className="shrink-0 text-right font-mono tabular-nums">
          <span className="text-[18px] font-semibold text-primary">{card.primaryValue}</span>
          {card.primaryUnit && (
            <span className="ml-0.5 text-[10.5px] text-on-surface-variant">{card.primaryUnit}</span>
          )}
        </div>
      </div>
      {card.meta?.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2 border-t border-primary/[0.08] pt-2 text-[11px] font-mono tabular-nums">
          {card.meta.map((m) => (
            <span
              key={m.label}
              className="rounded-lg bg-white/90 px-2 py-0.5 text-on-surface-variant"
            >
              {m.label}: <strong className="font-medium text-primary">{m.value}</strong>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function VoiceAssistantFab() {
  const { lang } = useLanguage();
  const navigate = useNavigate();
  const isHi = lang === 'hi';

  const [open, setOpen] = useState(false);
  const [inputText, setInputText] = useState('');
  const [thinking, setThinking] = useState(false);
  const [messages, setMessages] = useState([]);
  const [apiError, setApiError] = useState('');
  const [engineBadge, setEngineBadge] = useState('');

  const listEndRef = useRef(null);

  const sendQuery = useCallback(
    async (rawText) => {
      const text = String(rawText || '').trim();
      if (!text || thinking) return;

      setApiError('');
      setInputText('');
      setMessages((prev) => [...prev.slice(-5), { id: `u-${Date.now()}`, role: 'user', text }]);
      setThinking(true);
      try {
        const res = await apiRequest('/api/assistant/query', {
          method: 'POST',
          body: { text, lang },
        });
        setEngineBadge(res.engine || '');
        setMessages((prev) => [
          ...prev.slice(-5),
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: res.reply,
            card: res.card,
            action: res.action,
            tool: res.tool,
            replyLang: res.lang || lang,
          },
        ]);
        speak(res.reply, res.lang || lang);
      } catch (err) {
        setApiError(
          err.message ||
            (isHi ? 'जवाब लाने में समस्या आई। फिर कोशिश करें।' : 'Could not fetch answer. Please retry.')
        );
      } finally {
        setThinking(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lang, thinking, isHi]
  );

  const voice = useVoiceIO({
    lang,
    onFinalTranscript: (transcript) => sendQuery(transcript),
  });
  const { speak, stopListening, stopSpeaking } = voice;

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, thinking, open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        stopListening();
        stopSpeaking();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, stopListening, stopSpeaking]);

  const handleClose = () => {
    stopListening();
    stopSpeaking();
    setOpen(false);
  };

  const handleAction = (route) => {
    if (!route) return;
    handleClose();
    navigate(route);
  };

  const chips = QUICK_PROMPTS[isHi ? 'hi' : 'en'];

  return (
    <>
      {/* Tactile Floating Mic FAB — safely clear of mobile BottomNav */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={isHi ? 'बोलकर पूछें (KrishiMulya सहायक)' : 'Ask KrishiMulya Voice Assistant'}
          className="km-fab-ring fixed bottom-[98px] right-4 z-40 flex h-[54px] w-[54px] items-center justify-center rounded-full bg-primary text-white shadow-[0_12px_28px_-6px_rgba(24,57,40,0.45)] ring-4 ring-white/85 transition hover:scale-105 hover:bg-primary-container active:scale-95 lg:bottom-6 lg:right-6"
        >
          <Icon name="mic" filled className="text-[25px]" />
        </button>
      )}

      {/* Assistant Sheet / Compact Desktop Panel */}
      {open && (
        <div
          className="km-backdrop fixed inset-0 z-50 flex items-end justify-center bg-[#0E2218]/35 backdrop-blur-[2px] lg:items-end lg:justify-end lg:bg-transparent lg:p-5 lg:backdrop-blur-none"
          onClick={handleClose}
          role="dialog"
          aria-modal="true"
          aria-label={isHi ? 'KrishiMulya सहायक' : 'KrishiMulya Sahayak'}
        >
          <section
            onClick={(e) => e.stopPropagation()}
            className="km-sheet-panel flex max-h-[82dvh] w-full max-w-[440px] flex-col overflow-hidden rounded-t-[28px] border border-white/90 bg-surface shadow-[0_24px_70px_-14px_rgba(24,57,40,0.34)] lg:max-h-[600px] lg:w-[400px] lg:rounded-[26px]"
          >
            {/* Header */}
            <header className="flex items-center justify-between gap-2 border-b border-primary/[0.08] bg-white/95 px-4 py-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sprout text-primary">
                  <Icon name="graphic_eq" className="text-[20px] text-secondary" />
                </div>
                <div className="min-w-0">
                  <h2 className="truncate font-headline text-[15px] font-semibold text-primary leading-tight">
                    {isHi ? 'कृषिमूल्य सहायक' : 'KrishiMulya Sahayak'}
                  </h2>
                  <p className="truncate text-[10.5px] text-on-surface-variant">
                    {isHi
                      ? 'सिर्फ़ लाइव मंडी भाव व ऐप मदद'
                      : 'App-only · Live mandi data'}
                    {engineBadge === 'gemini' ? ' · Gemini' : ''}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {voice.ttsSupported && (
                  <button
                    type="button"
                    onClick={() => voice.setMuted(!voice.muted)}
                    aria-label={voice.muted ? 'Unmute voice reply' : 'Mute voice reply'}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-low hover:text-primary"
                  >
                    <Icon name={voice.muted ? 'volume_off' : 'volume_up'} className="text-[19px]" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Close"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-low hover:text-primary"
                >
                  <Icon name="close" className="text-[19px]" />
                </button>
              </div>
            </header>

            {/* Body */}
            <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-3.5">
              {messages.length === 0 && (
                <div className="rounded-2xl border border-primary/[0.06] bg-white p-3.5">
                  <p className="text-[13px] font-medium text-primary">
                    {isHi ? 'नमस्ते! बोलकर या टैप करके पूछें:' : 'Namaste! Speak or tap a shortcut:'}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {chips.map((chip) => (
                      <button
                        key={chip.text}
                        type="button"
                        onClick={() => sendQuery(chip.text)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-primary/10 bg-surface-container-low px-3 py-1.5 text-[12px] text-primary transition hover:border-secondary/35 hover:bg-sprout"
                      >
                        <Icon name={chip.icon} className="text-[15px] text-secondary" />
                        <span>{chip.text}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-snug ${
                      m.role === 'user'
                        ? 'bg-primary text-white rounded-br-md'
                        : 'bg-white border border-primary/[0.08] text-primary shadow-card-soft rounded-bl-md'
                    }`}
                  >
                    <p>{m.text}</p>
                    {m.card && <AssistantCard card={m.card} />}
                    {m.action?.route && (
                      <button
                        type="button"
                        onClick={() => handleAction(m.action.route)}
                        className="mt-2.5 inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-[11.5px] font-medium text-white transition hover:bg-primary-container"
                      >
                        <span>{m.action.label}</span>
                        <Icon name="arrow_forward" className="text-[14px]" />
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {messages.length > 0 && !thinking && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {chips.slice(0, 3).map((chip) => (
                    <button
                      key={chip.text}
                      type="button"
                      onClick={() => sendQuery(chip.text)}
                      className="rounded-full border border-primary/10 bg-white px-2.5 py-1 text-[11px] text-on-surface-variant hover:border-secondary/35 hover:text-primary"
                    >
                      {chip.text}
                    </button>
                  ))}
                </div>
              )}

              {thinking && (
                <div className="inline-flex w-fit items-center gap-2 rounded-2xl border border-primary/[0.08] bg-white px-3.5 py-2 text-[12px] text-on-surface-variant">
                  <Icon name="progress_activity" className="animate-spin text-[16px] text-secondary" />
                  <span>{isHi ? 'लाइव डेटा देख रहा हूँ…' : 'Checking live mandi data…'}</span>
                </div>
              )}

              {(voice.voiceError || apiError) && (
                <div className="rounded-xl border border-warning/25 bg-warning-container px-3 py-2 text-[12px] text-on-warning-container">
                  {voice.voiceError || apiError}
                </div>
              )}

              <div ref={listEndRef} />
            </div>

            {/* Footer: Big Tap-to-Speak Mic + Text Fallback */}
            <footer className="border-t border-primary/[0.08] bg-white px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3">
              {voice.listening && (
                <div className="mb-2.5 flex items-center justify-between gap-2 rounded-xl bg-sprout/70 px-3 py-1.5 text-[12px] text-primary">
                  <span className="inline-flex items-center gap-2 truncate">
                    <span className="km-eq shrink-0 text-error" aria-hidden="true">
                      <span />
                      <span />
                      <span />
                    </span>
                    <span className="truncate">
                      {voice.interimText || (isHi ? 'सुन रहा हूँ… बोलिए' : 'Listening… speak now')}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={stopListening}
                    className="shrink-0 font-medium text-error"
                  >
                    {isHi ? 'रोकें' : 'Stop'}
                  </button>
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendQuery(inputText);
                }}
                className="flex items-center gap-2"
              >
                <button
                  type="button"
                  onClick={voice.listening ? stopListening : voice.startListening}
                  aria-label={voice.listening ? 'Stop listening' : 'Tap to speak'}
                  className={`flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-full text-white transition ${
                    voice.listening
                      ? 'animate-pulse bg-error ring-4 ring-error/25'
                      : 'bg-primary hover:bg-primary-container'
                  }`}
                >
                  <Icon name={voice.listening ? 'stop' : 'mic'} filled className="text-[22px]" />
                </button>
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder={isHi ? 'बोलें या यहाँ लिखें…' : 'Speak or type your question…'}
                  className="h-[46px] flex-1 rounded-full border border-outline-variant bg-surface-container-low px-4 text-[13px] text-primary placeholder:text-outline focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/20"
                />
                <button
                  type="submit"
                  disabled={!inputText.trim() || thinking}
                  aria-label="Send"
                  className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full bg-secondary text-white transition hover:bg-[#3A752E] disabled:opacity-45"
                >
                  <Icon name="send" className="text-[19px]" />
                </button>
              </form>
            </footer>
          </section>
        </div>
      )}
    </>
  );
}
