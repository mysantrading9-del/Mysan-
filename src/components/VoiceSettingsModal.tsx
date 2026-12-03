import React from 'react';
import { Check, Info, Languages, Subtitles, Volume2, VolumeX, X } from 'lucide-react';
import { SPEECH_RATES, SUPPORTED_LANGUAGES, VOICE_PRESETS } from '../languages';
import type { UiLang } from '../i18n';
import type { VoicePreferences } from '../types';

interface VoiceSettingsModalProps {
  open: boolean;
  onClose: () => void;
  prefs: VoicePreferences;
  onChangePrefs: (next: VoicePreferences) => void;
  uiLang: UiLang;
}

export const VoiceSettingsModal: React.FC<VoiceSettingsModalProps> = ({
  open,
  onClose,
  prefs,
  onChangePrefs,
  uiLang,
}) => {
  if (!open) return null;

  const isWo = uiLang === 'wo';
  const update = (patch: Partial<VoicePreferences>) => onChangePrefs({ ...prefs, ...patch });

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isWo ? 'Paramètres Voix & Làkk' : 'Paramètres Voix & Langues'}
    >
      <div className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-700 text-white">
              <Languages className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {isWo ? 'Làkk yi & Baat (Voix & Langues)' : 'MYSAN IA Multilingue — Voix & Texte'}
              </h2>
              <p className="text-xs text-slate-500">
                {isWo
                  ? 'Wolof (li njëkk), Faranse, Angale, Araab + 6 làkk yu bees'
                  : 'Wolof prioritaire · Français · Anglais · Arabe · ES · PT · DE · IT · ZH · TR'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Preferred Language */}
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              {isWo ? 'Làkk bi nga tànn ngir tontu yi' : 'Langue préférée pour les réponses et la dictée'}
            </label>
            <select
              value={prefs.preferredLang}
              onChange={(e) => update({ preferredLang: e.target.value })}
              className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-semibold text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {isWo ? l.labelWo : l.labelFr}
                </option>
              ))}
              <option value="other">
                {isWo ? 'Beneen làkk (bind ko fii)' : 'Autre langue compatible (saisir ci-dessous)'}
              </option>
            </select>

            {prefs.preferredLang === 'other' && (
              <input
                type="text"
                value={prefs.customLangName}
                onChange={(e) => update({ customLangName: e.target.value })}
                placeholder="Ex. Pulaar, Sérère, Hindi, Japonais, Russe..."
                className="mt-2 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-600"
              />
            )}
          </div>

          {/* Transparent Wolof Voice Note */}
          <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 text-xs leading-relaxed text-blue-950">
            <div className="mb-1 flex items-center gap-1.5 font-bold text-blue-900">
              <Info className="h-4 w-4 shrink-0 text-blue-700" />
              <span>{isWo ? 'Ci mbirum baat bu Wolof' : 'Transparence sur la voix Wolof'}</span>
            </div>
            <p>
              {isWo
                ? 'MYSAN IA dafa dégg Wolof bu Senegaal bu baax te mën na ko bind ak tekki. Ci wàllu wax (synthèse vocale), mi ngi jëfandikoo voix adaptative (bêta) ak waxinu Senegaal, du jëfandikoo benn baat bu faranse ngir wor la. Su amul Internet, amul voix Wolof ci telefon bi.'
                : 'MYSAN IA comprend et transcrit le Wolof parlé au Sénégal et le mélange Wolof-Français. Pour la lecture vocale Wolof, une synthèse adaptative dédiée est utilisée (mode bêta) sans jamais faire passer une voix française pour du Wolof. Les sous-titres restent toujours affichés.'}
            </p>
          </div>

          {/* Voice Enable & Conversation Mode */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => update({ voiceEnabled: !prefs.voiceEnabled })}
              className={`flex min-h-[54px] items-center justify-between rounded-xl border px-4 py-2.5 text-left transition-colors ${
                prefs.voiceEnabled
                  ? 'border-blue-600 bg-blue-50 text-blue-950'
                  : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              <div className="flex items-center gap-2.5">
                {prefs.voiceEnabled ? (
                  <Volume2 className="h-5 w-5 text-blue-700" />
                ) : (
                  <VolumeX className="h-5 w-5 text-slate-400" />
                )}
                <div>
                  <div className="text-xs font-bold">{isWo ? 'Baat bi' : 'Voix de l’assistant'}</div>
                  <div className="text-[11px] opacity-80">
                    {prefs.voiceEnabled ? (isWo ? 'Mungi dox' : 'Activée') : isWo ? 'Taxaw na' : 'Désactivée'}
                  </div>
                </div>
              </div>
              {prefs.voiceEnabled && <Check className="h-4 w-4 text-blue-700" />}
            </button>

            <button
              type="button"
              onClick={() => update({ autoSpeakReplies: !prefs.autoSpeakReplies })}
              disabled={!prefs.voiceEnabled}
              className={`flex min-h-[54px] items-center justify-between rounded-xl border px-4 py-2.5 text-left transition-colors disabled:opacity-50 ${
                prefs.autoSpeakReplies && prefs.voiceEnabled
                  ? 'border-orange-500 bg-orange-50 text-orange-950'
                  : 'border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              <div>
                <div className="text-xs font-bold">
                  {prefs.autoSpeakReplies
                    ? isWo
                      ? 'Mode Vocal (tontu ci baat)'
                      : 'Mode Vocal auto'
                    : isWo
                      ? 'Mode Écrit (mbind rekk)'
                      : 'Mode Écrit'}
                </div>
                <div className="text-[11px] opacity-80">
                  {prefs.autoSpeakReplies
                    ? isWo
                      ? 'Dafay jàng tontu yi ci sa bopp'
                      : 'Lit chaque réponse automatiquement'
                    : isWo
                      ? 'Bësal Dégglu su la neexee'
                      : 'Lecture manuelle au clic'}
                </div>
              </div>
              {prefs.autoSpeakReplies && prefs.voiceEnabled && <Check className="h-4 w-4 text-orange-600" />}
            </button>
          </div>

          {/* Voice Choice (Female / Male) */}
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              {isWo ? 'Tànnal baat (Jigéen walla Góor)' : 'Choix de la voix (Féminine / Masculine)'}
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {VOICE_PRESETS.map((v) => {
                const selected = prefs.voiceName === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => update({ voiceName: v.id as VoicePreferences['voiceName'] })}
                    className={`flex min-h-[46px] items-center justify-between rounded-xl border px-3.5 text-left text-xs font-semibold transition-colors ${
                      selected
                        ? 'border-blue-700 bg-blue-700 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>{isWo ? v.labelWo : v.labelFr}</span>
                    {selected && <Check className="h-4 w-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Speech Rate */}
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              {isWo ? 'Gaawaayu jàng bi (Vitesse)' : 'Vitesse de lecture vocale'}
            </label>
            <div className="grid grid-cols-4 gap-2">
              {SPEECH_RATES.map((rate) => {
                const active = prefs.speechRate === rate;
                return (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => update({ speechRate: rate })}
                    className={`min-h-[44px] rounded-xl border text-xs font-bold tabular-nums transition-colors ${
                      active
                        ? 'border-orange-500 bg-orange-500 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {rate}×
                  </button>
                );
              })}
            </div>
          </div>

          {/* Subtitles Toggle */}
          <button
            type="button"
            onClick={() => update({ showSubtitles: !prefs.showSubtitles })}
            className={`flex min-h-[50px] w-full items-center justify-between rounded-xl border px-4 text-left transition-colors ${
              prefs.showSubtitles
                ? 'border-blue-200 bg-blue-50/70 text-blue-950'
                : 'border-slate-200 bg-slate-50 text-slate-700'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Subtitles className="h-5 w-5 text-blue-700" />
              <div>
                <div className="text-xs font-bold">
                  {isWo ? 'Wone mbind mi (Sous-titres)' : 'Sous-titres & transcription en direct'}
                </div>
                <div className="text-[11px] opacity-80">
                  {isWo
                    ? 'Wone li nga wax ak li IA di jàng ci ekran bi'
                    : 'Affiche les paroles dictées et la réponse lue en grand format'}
                </div>
              </div>
            </div>
            {prefs.showSubtitles && <Check className="h-4 w-4 text-blue-700" />}
          </button>
        </div>

        <div className="border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] w-full rounded-xl bg-blue-700 text-sm font-bold text-white hover:bg-blue-800"
          >
            {isWo ? 'Baax na (Fermer)' : 'Enregistrer et fermer'}
          </button>
        </div>
      </div>
    </div>
  );
};
