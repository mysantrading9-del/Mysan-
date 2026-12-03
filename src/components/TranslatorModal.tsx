import React, { useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Copy,
  Languages,
  Loader2,
  RotateCcw,
  Share2,
  SpellCheck,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import type { Translations } from '../i18n';
import { getLanguageByCode, SUPPORTED_LANGUAGES } from '../languages';
import type { VoicePreferences } from '../types';

interface TranslatorModalProps {
  open: boolean;
  onClose: () => void;
  t: Translations;
  voicePrefs?: VoicePreferences;
}

export const TranslatorModal: React.FC<TranslatorModalProps> = ({
  open,
  onClose,
  t,
  voicePrefs,
}) => {
  const [action, setAction] = useState<'translate' | 'proofread'>('translate');
  const [sourceLang, setSourceLang] = useState('auto');
  const [targetLang, setTargetLang] = useState('wo');
  const [customTargetLang, setCustomTargetLang] = useState('');
  const [inputText, setInputText] = useState('');
  const [resultText, setResultText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [audioLoading, setAudioLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [wolofNote, setWolofNote] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  if (!open) return null;

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setIsPlaying(false);
  };

  const handleSwap = () => {
    if (sourceLang === 'auto' || targetLang === 'other') return;
    const prevSource = sourceLang;
    setSourceLang(targetLang);
    setTargetLang(prevSource);
    if (resultText) {
      setInputText(resultText);
      setResultText('');
    }
  };

  const handleRun = async () => {
    if (!inputText.trim() || loading) return;
    setLoading(true);
    setError(null);
    setWolofNote(null);
    stopAudio();
    const resolvedTarget =
      targetLang === 'other' ? customTargetLang.trim() || 'fr' : targetLang;

    try {
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: inputText,
          sourceLang,
          targetLang: resolvedTarget,
          action,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Erreur de traitement.');
      }
      setResultText(data.translation || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur réseau.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!resultText) return;
    try {
      await navigator.clipboard.writeText(resultText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore
    }
  };

  const handleShare = async () => {
    if (!resultText) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'ENTREPRISE MYSAN BÂTIMENT — Traduction',
          text: resultText,
        });
        return;
      } catch {
        // Fallback copy
      }
    }
    await handleCopy();
  };

  const handleSpeak = async () => {
    if (!resultText || audioLoading) return;
    if (isPlaying) {
      stopAudio();
      return;
    }
    setAudioLoading(true);
    setWolofNote(null);
    const speakLang = action === 'proofread' ? sourceLang : targetLang;
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: resultText,
          lang: speakLang,
          voice: voicePrefs?.voiceName || 'Kore',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.audioBase64) {
        throw new Error(data.error || 'Audio indisponible.');
      }
      if (data.wolofNotice) {
        setWolofNote(data.wolofNotice);
      }
      const audio = new Audio(`data:audio/wav;base64,${data.audioBase64}`);
      audio.playbackRate = voicePrefs?.speechRate || 1.0;
      audioRef.current = audio;
      setIsPlaying(true);
      audio.onended = () => {
        setIsPlaying(false);
        audioRef.current = null;
      };
      audio.onerror = () => {
        setIsPlaying(false);
        audioRef.current = null;
      };
      await audio.play();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lecture audio impossible.');
    } finally {
      setAudioLoading(false);
    }
  };

  const srcRtl = getLanguageByCode(sourceLang).rtl;
  const tgtRtl = getLanguageByCode(targetLang).rtl;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.translator.title}
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-700 text-white">
              <Languages className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">{t.translator.title}</h2>
              <p className="text-xs text-slate-500">
                Wolof ★ · FR · EN · AR · ES · PT · DE · IT · ZH · TR + autres
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopAudio();
              onClose();
            }}
            aria-label={t.android.close}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Action Toggle: Traduire vs Corriger les fautes */}
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setAction('translate')}
              className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors ${
                action === 'translate'
                  ? 'bg-white text-blue-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Languages className="h-4 w-4" />
              <span>Traduire</span>
            </button>
            <button
              type="button"
              onClick={() => setAction('proofread')}
              className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors ${
                action === 'proofread'
                  ? 'bg-white text-orange-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <SpellCheck className="h-4 w-4" />
              <span>Corriger les fautes</span>
            </button>
          </div>

          {action === 'translate' ? (
            <div className="space-y-2">
              <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    {t.translator.source}
                  </label>
                  <select
                    value={sourceLang}
                    onChange={(e) => setSourceLang(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                  >
                    {SUPPORTED_LANGUAGES.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.labelFr}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleSwap}
                  disabled={sourceLang === 'auto' || targetLang === 'other'}
                  title="Inverser les langues"
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-blue-700 disabled:opacity-40"
                >
                  <ArrowLeftRight className="h-4 w-4" />
                </button>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    {t.translator.target}
                  </label>
                  <select
                    value={targetLang}
                    onChange={(e) => setTargetLang(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                  >
                    {SUPPORTED_LANGUAGES.filter((o) => o.code !== 'auto').map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.labelFr}
                      </option>
                    ))}
                    <option value="other">Autre langue…</option>
                  </select>
                </div>
              </div>

              {targetLang === 'other' && (
                <input
                  type="text"
                  value={customTargetLang}
                  onChange={(e) => setCustomTargetLang(e.target.value)}
                  placeholder="Entrez la langue cible (ex. Pulaar, Japonais, Russe, Swahili…)"
                  className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                />
              )}
            </div>
          ) : (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Langue du texte à corriger
              </label>
              <select
                value={sourceLang}
                onChange={(e) => setSourceLang(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
              >
                {SUPPORTED_LANGUAGES.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.labelFr}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <textarea
              rows={4}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              dir={srcRtl ? 'rtl' : 'ltr'}
              placeholder={
                action === 'proofread'
                  ? 'Collez un texte en Wolof, Français, Anglais, Arabe ou autre langue pour corriger les fautes…'
                  : t.translator.placeholder
              }
              className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-blue-600 focus:bg-white"
            />
          </div>

          <button
            type="button"
            onClick={handleRun}
            disabled={!inputText.trim() || loading}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : action === 'proofread' ? (
              <SpellCheck className="h-4 w-4" />
            ) : (
              <Languages className="h-4 w-4" />
            )}
            <span>
              {loading
                ? t.translator.translating
                : action === 'proofread'
                  ? 'Corriger les fautes'
                  : t.translator.button}
            </span>
          </button>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {resultText && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-blue-800">
                  {action === 'proofread' ? 'Texte corrigé' : t.translator.resultLabel}
                </span>
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={handleSpeak}
                    disabled={audioLoading}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-600 hover:bg-white hover:text-blue-700"
                  >
                    {audioLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : isPlaying ? (
                      <Square className="h-3.5 w-3.5 text-orange-600" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" />
                    )}
                    <span>{isPlaying ? t.stopAudio : t.listen}</span>
                  </button>
                  {isPlaying && (
                    <button
                      type="button"
                      onClick={() => {
                        stopAudio();
                        void handleSpeak();
                      }}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-medium text-slate-600 hover:bg-white hover:text-blue-700"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Répéter</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-600 hover:bg-white hover:text-blue-700"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-orange-600" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copied ? t.copied : t.copy}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleShare}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-600 hover:bg-white hover:text-blue-700"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    <span>{t.share}</span>
                  </button>
                </div>
              </div>
              {wolofNote && (
                <div className="mb-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-[11px] text-blue-900">
                  {wolofNote}
                </div>
              )}
              <p
                dir={action === 'translate' && tgtRtl ? 'rtl' : 'ltr'}
                className="whitespace-pre-wrap text-[15px] leading-relaxed text-slate-900"
              >
                {resultText}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
