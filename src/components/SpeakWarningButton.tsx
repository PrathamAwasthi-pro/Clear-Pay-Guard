import { useEffect, useState } from 'react';
import { Square, Volume2 } from 'lucide-react';
import type { AppLanguage } from '../i18n/translations';

const LOCALE_MAP: Record<AppLanguage, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
  ta: 'ta-IN',
  te: 'te-IN',
  bn: 'bn-IN',
};

interface SpeakWarningButtonProps {
  text: string;
  language: AppLanguage;
  label?: string;
  stopLabel?: string;
}

export function SpeakWarningButton({
  text,
  language,
  label = 'Read Aloud',
  stopLabel = 'Stop Audio',
}: SpeakWarningButtonProps) {
  const [speaking, setSpeaking] = useState(false);
  const supported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    return () => {
      if (supported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [supported]);

  if (!supported) return null;

  const handleToggle = () => {
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }

    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = LOCALE_MAP[language] || 'en-IN';
    utter.rate = 0.95;
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] ${
        speaking
          ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
          : 'border-[#D0D5DD] bg-white text-[#344054] hover:bg-[#F7F8FA]'
      }`}
    >
      {speaking ? (
        <Square className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      <span>{speaking ? stopLabel : label}</span>
    </button>
  );
}
