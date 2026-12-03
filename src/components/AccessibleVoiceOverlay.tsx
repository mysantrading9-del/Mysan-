import React from 'react';
import {
  Languages,
  Loader2,
  Mic,
  RotateCcw,
  Settings,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { getLanguageByCode, SPEECH_RATES, SUPPORTED_LANGUAGES } from '../languages';
import type { UiLang } from '../i18n';
import type { VoicePreferences } from '../types';

interface AccessibleVoiceOverlayProps {
  open: boolean;
  onClose: () => void;
  uiLang: UiLang;
  isOnline: boolean;
  isRecording: boolean;
  isTranscribing: boolean;
  isStreaming: boolean;
  isPlayingAudio: boolean;
  isLoadingAudio: boolean;
  recordingSec: number;
  lastTranscript: string;
  detectedLang?: string;
  lastAssistantText: string;
  voiceError: string | null;
  prefs: VoicePreferences;
  onChangePrefs: (next: VoicePreferences) => void;
  onToggleRecord: () => void;
  onStopAudio: () => void;
  onRepeatAudio: () => void;
  onOpenVoiceSettings: () => void;
}

export const AccessibleVoiceOverlay: React.FC<AccessibleVoiceOverlayProps> = ({
  open,
  onClose,
  uiLang,
  isOnline,
  isRecording,
  isTranscribing,
  isStreaming,
  isPlayingAudio,
  isLoadingAudio,
  recordingSec,
  lastTranscript,
  detectedLang,
  lastAssistantText,
  voiceError,
  prefs,
  onChangePrefs,
  onToggleRecord,
  onStopAudio,
  onRepeatAudio,
  onOpenVoiceSettings,
}) => {
  if (!open) return null;

  const isWo = uiLang === 'wo';
  const langLabel =
    prefs.preferredLang === 'other' && prefs.customLangName.trim()
      ? prefs.customLangName.trim()
      : isWo
        ? getLanguageByCode(prefs.preferredLang).labelWo
        : getLanguageByCode(prefs.preferredLang).labelFr;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-white"
      role="dialog"
      aria-modal="true"
      aria-label={isWo ? 'Waxtaan ci baat' : 'Mode Vocal Accessible MYSAN IA'}
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-700 text-white">
            <Languages className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold">MYSAN IA — {isWo ? 'Waxtaanu Baat' : 'Assistant Vocal'}</div>
            <div className="text-xs text-slate-400">{langLabel}</div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenVoiceSettings}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            <Settings className="h-4 w-4" />
            <span className="hidden sm:inline">{isWo ? 'Tànnal baat' : 'Réglages'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Quick Language & Speed Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/70 px-4 py-2.5 sm:px-6">
        <select
          aria-label="Langue vocale"
          value={prefs.preferredLang}
          onChange={(e) => onChangePrefs({ ...prefs, preferredLang: e.target.value })}
          className="min-h-[44px] rounded-xl border border-slate-700 bg-slate-800 px-3 text-sm font-semibold text-white outline-none focus:border-orange-500"
        >
          {SUPPORTED_LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {isWo ? l.labelWo : l.labelFr}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1.5">
          {SPEECH_RATES.map((rate) => (
            <button
              key={rate}
              type="button"
              onClick={() => onChangePrefs({ ...prefs, speechRate: rate })}
              className={`min-h-[40px] min-w-[46px] rounded-xl text-xs font-bold tabular-nums transition-colors ${
                prefs.speechRate === rate
                  ? 'bg-orange-500 text-white'
                  : 'border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {rate}×
            </button>
          ))}
        </div>
      </div>

      {/* Subtitles / Live Conversation Center */}
      <div className="flex flex-1 flex-col items-center justify-center gap-6 overflow-y-auto px-5 py-6 text-center">
        {!isOnline && (
          <div className="max-w-lg rounded-2xl border border-amber-500/40 bg-amber-950/60 px-4 py-3 text-xs text-amber-200">
            {isWo
              ? 'Amul Internet : IA bi du mën joxe tontu yu bees, waaye mën nga dégglu tontu yi ñu denc ci làkk yi am voix ci telefon bi.'
              : 'Mode hors ligne : la génération IA nécessite Internet, mais vous pouvez réécouter les réponses enregistrées si une voix système est installée.'}
          </div>
        )}

        {voiceError && (
          <div className="max-w-lg rounded-2xl border border-red-400/50 bg-red-950/70 px-4 py-3 text-sm font-medium text-red-200">
            {voiceError}
          </div>
        )}

        {/* User Spoken Subtitles */}
        {lastTranscript && (
          <div className="w-full max-w-2xl rounded-2xl border border-blue-500/40 bg-blue-950/40 p-4 text-left">
            <div className="mb-1 flex items-center justify-between text-xs font-bold text-blue-300">
              <span>{isWo ? 'Li nga wax (Sous-titres)' : 'Votre parole (Sous-titres)'}</span>
              {detectedLang && <span>{detectedLang.toUpperCase()}</span>}
            </div>
            <p className="text-base font-medium leading-relaxed text-white sm:text-lg">
              {lastTranscript}
            </p>
          </div>
        )}

        {/* Huge Accessible Microphone Button */}
        <div className="flex flex-col items-center gap-4">
          <button
            type="button"
            onClick={onToggleRecord}
            disabled={isTranscribing || isStreaming}
            aria-label={isRecording ? 'Arrêter et envoyer' : 'Appuyer pour parler'}
            className={`flex h-28 w-28 items-center justify-center rounded-full shadow-2xl transition-transform active:scale-95 disabled:opacity-60 sm:h-32 sm:w-32 ${
              isRecording
                ? 'animate-pulse bg-orange-500 text-white ring-8 ring-orange-500/30'
                : 'bg-blue-600 text-white hover:bg-blue-500 ring-8 ring-blue-600/25'
            }`}
          >
            {isTranscribing || isStreaming ? (
              <Loader2 className="h-12 w-12 animate-spin" />
            ) : isRecording ? (
              <Square className="h-11 w-11" />
            ) : (
              <Mic className="h-12 w-12" />
            )}
          </button>

          <div className="space-y-1">
            <div className="text-lg font-extrabold tracking-tight text-white">
              {isRecording
                ? isWo
                  ? `Mi ngi dégglu… (${recordingSec}s) — Bësal ngir yónnee`
                  : `Écoute en cours… (${recordingSec}s) — Appuyez pour envoyer`
                : isTranscribing
                  ? isWo
                    ? 'Mi ngi bind li nga wax…'
                    : 'Transcription en cours…'
                  : isStreaming
                    ? isWo
                      ? 'MYSAN IA mi ngi tontu…'
                      : 'MYSAN IA prépare votre réponse…'
                    : isWo
                      ? 'Bësal mikoro bi ngir wax'
                      : 'Appuyez sur le grand micro pour parler'}
            </div>
            <div className="text-xs text-slate-400">
              {isWo
                ? 'Waxal ci Wolof, Faranse, Angale, Araab walla beneen làkk'
                : 'Parlez en Wolof, Français, Anglais, Arabe, Espagnol, Chinois…'}
            </div>
          </div>
        </div>

        {/* Assistant Reply Subtitles (displayed simultaneously with voice) */}
        {lastAssistantText && (
          <div className="w-full max-w-2xl rounded-2xl border border-slate-700 bg-slate-900 p-4 text-left">
            <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-orange-400">
              <span>
                MYSAN IA — {isWo ? 'Tontu (Sous-titres)' : 'Réponse écrite & vocale'}
                {detectedLang && detectedLang !== 'auto' ? ` (${detectedLang.toUpperCase()})` : ''}
              </span>
              {isLoadingAudio && <Loader2 className="h-4 w-4 animate-spin text-orange-400" />}
            </div>
            <p
              dir={detectedLang === 'ar' || /[\u0600-\u06FF]/.test(lastAssistantText.slice(0, 120)) ? 'rtl' : 'ltr'}
              className="max-h-44 overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-slate-100 sm:text-base"
            >
              {lastAssistantText}
            </p>
          </div>
        )}
      </div>

      {/* Bottom Accessible Playback Controls */}
      <div className="grid grid-cols-3 gap-2.5 border-t border-slate-800 bg-slate-900 p-4 sm:mx-auto sm:w-full sm:max-w-2xl sm:rounded-t-2xl">
        <button
          type="button"
          onClick={onStopAudio}
          disabled={!isPlayingAudio && !isLoadingAudio}
          className="flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-2xl border border-slate-700 bg-slate-800 px-3 text-xs font-bold text-white hover:bg-slate-700 disabled:opacity-40"
        >
          <Square className="h-5 w-5 text-orange-400" />
          <span>{isWo ? 'Taxawal (Stop)' : 'Interrompre'}</span>
        </button>

        <button
          type="button"
          onClick={onRepeatAudio}
          disabled={!lastAssistantText || isLoadingAudio}
          className="flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-2xl border border-blue-500/40 bg-blue-900/50 px-3 text-xs font-bold text-white hover:bg-blue-800/60 disabled:opacity-40"
        >
          <RotateCcw className="h-5 w-5 text-blue-300" />
          <span>{isWo ? 'Waxaat (Répéter)' : 'Répéter'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (prefs.voiceEnabled) onStopAudio();
            onChangePrefs({ ...prefs, voiceEnabled: !prefs.voiceEnabled });
          }}
          className={`flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-2xl border px-3 text-xs font-bold ${
            prefs.voiceEnabled
              ? 'border-slate-700 bg-slate-800 text-white hover:bg-slate-700'
              : 'border-red-500/40 bg-red-950/60 text-red-200'
          }`}
        >
          {prefs.voiceEnabled ? <Volume2 className="h-5 w-5 text-emerald-400" /> : <VolumeX className="h-5 w-5" />}
          <span>{prefs.voiceEnabled ? (isWo ? 'Baat: On' : 'Voix active') : isWo ? 'Baat: Off' : 'Voix coupée'}</span>
        </button>
      </div>
    </div>
  );
};
