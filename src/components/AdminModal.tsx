import React, { useEffect, useState } from 'react';
import { Check, KeyRound, Loader2, LogOut, Settings, ShieldCheck, X } from 'lucide-react';
import type { AppConfig, ModelPreset } from '../types';
import { MysanMonogramSvg } from './BrandLogo';

interface AdminModalProps {
  open: boolean;
  onClose: () => void;
  config: AppConfig;
  onConfigUpdated: (next: AppConfig) => void;
  presets: ModelPreset[];
  adminToken: string | null;
  onAdminTokenChange: (token: string | null) => void;
}

export const AdminModal: React.FC<AdminModalProps> = ({
  open,
  onClose,
  config,
  onConfigUpdated,
  presets,
  adminToken,
  onAdminTokenChange,
}) => {
  const [requiresSetup, setRequiresSetup] = useState(false);
  const [statusLoading, setStatusLoading] = useState(false);

  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [draft, setDraft] = useState<AppConfig>(config);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    setDraft(config);
  }, [config]);

  useEffect(() => {
    if (!open) return;
    setAuthError(null);
    setStatusLoading(true);
    fetch('/api/admin/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && typeof data.requiresSetup === 'boolean') {
          setRequiresSetup(data.requiresSetup);
        }
      })
      .catch(() => {})
      .finally(() => setStatusLoading(false));
  }, [open]);

  if (!open) return null;

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (requiresSetup && passcode !== confirmPasscode) {
      setAuthError('Les deux mots de passe ne correspondent pas.');
      return;
    }
    setAuthLoading(true);
    try {
      const endpoint = requiresSetup ? '/api/admin/claim' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = await res.json();
      if (!res.ok || !data.token) {
        throw new Error(data.error || 'Authentification refusée.');
      }
      onAdminTokenChange(data.token);
      setRequiresSetup(false);
      setPasscode('');
      setConfirmPasscode('');
      if (data.config) {
        onConfigUpdated(data.config);
        setDraft(data.config);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Erreur d’accès.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setSaving(true);
    setSaveSuccess(false);
    setAuthError(null);
    try {
      const res = await fetch('/api/admin/config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(draft),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          onAdminTokenChange(null);
        }
        throw new Error(data.error || 'Impossible d’enregistrer.');
      }
      if (data.config) {
        onConfigUpdated(data.config);
        setDraft(data.config);
      }
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Erreur serveur.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Espace Administrateur Sécurisé"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0044A0] text-white">
              <MysanMonogramSvg className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Espace Administrateur Sécurisé</h2>
              <p className="text-xs text-slate-500">
                Configuration modulaire · Version {config.version}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {adminToken && (
              <button
                type="button"
                onClick={() => onAdminTokenChange(null)}
                title="Verrouiller"
                className="flex min-h-[40px] items-center gap-1 rounded-xl px-3 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                <LogOut className="h-4 w-4" />
                <span>Verrouiller</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {statusLoading ? (
            <div className="flex items-center justify-center py-12 text-sm text-slate-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              <span>Vérification de sécurité…</span>
            </div>
          ) : !adminToken ? (
            <form onSubmit={handleAuthSubmit} className="mx-auto max-w-md space-y-4 py-4">
              <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4 text-xs leading-relaxed text-slate-700">
                <div className="mb-1 flex items-center gap-1.5 font-bold text-blue-900">
                  <ShieldCheck className="h-4 w-4" />
                  <span>
                    {requiresSetup
                      ? 'Initialisation unique du mot de passe Administrateur'
                      : 'Authentification requise'}
                  </span>
                </div>
                <p>
                  {requiresSetup
                    ? 'Aucun code administrateur n’est encore défini. Choisissez un mot de passe robuste (8 caractères minimum) pour protéger la configuration distante.'
                    : 'Saisissez le mot de passe administrateur (ou le secret MYSAN_ADMIN_PASSCODE configuré côté serveur).'}
                </p>
              </div>

              <label className="block text-xs font-medium text-slate-700">
                Mot de passe administrateur
                <div className="relative mt-1">
                  <KeyRound className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Minimum 8 caractères"
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-9 text-sm outline-none focus:border-blue-600 focus:bg-white"
                  />
                </div>
              </label>

              {requiresSetup && (
                <label className="block text-xs font-medium text-slate-700">
                  Confirmer le mot de passe
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={confirmPasscode}
                    onChange={(e) => setConfirmPasscode(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-600 focus:bg-white"
                  />
                </label>
              )}

              {authError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {authLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{requiresSetup ? 'Définir et déverrouiller' : 'Se connecter'}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleSaveConfig} className="space-y-5">
              {authError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {authError}
                </div>
              )}
              {saveSuccess && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                  <Check className="h-4 w-4" />
                  <span>Configuration distante enregistrée et appliquée immédiatement.</span>
                </div>
              )}

              <section className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Identité & Coordonnées Facturation
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="text-xs font-medium text-slate-700">
                    Nom de l’entreprise
                    <input
                      value={draft.companyName}
                      onChange={(e) => setDraft({ ...draft, companyName: e.target.value })}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
                    />
                  </label>
                  <label className="text-xs font-medium text-slate-700">
                    Signature officielle
                    <input
                      value={draft.signature}
                      onChange={(e) => setDraft({ ...draft, signature: e.target.value })}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
                    />
                  </label>
                  <label className="text-xs font-medium text-slate-700">
                    Téléphone
                    <input
                      value={draft.companyPhone}
                      onChange={(e) => setDraft({ ...draft, companyPhone: e.target.value })}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
                    />
                  </label>
                  <label className="text-xs font-medium text-slate-700">
                    Email
                    <input
                      value={draft.companyEmail}
                      onChange={(e) => setDraft({ ...draft, companyEmail: e.target.value })}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
                    />
                  </label>
                  <label className="text-xs font-medium text-slate-700">
                    Adresse fixe
                    <input
                      value={draft.companyAddress}
                      onChange={(e) => setDraft({ ...draft, companyAddress: e.target.value })}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
                    />
                  </label>
                  <label className="text-xs font-medium text-slate-700">
                    Site web officiel
                    <input
                      value={draft.companyWebsite}
                      onChange={(e) => setDraft({ ...draft, companyWebsite: e.target.value })}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
                    />
                  </label>
                  <label className="text-xs font-medium text-slate-700">
                    RCCM
                    <input
                      value={draft.companyRccm}
                      onChange={(e) => setDraft({ ...draft, companyRccm: e.target.value })}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
                    />
                  </label>
                  <label className="text-xs font-medium text-slate-700">
                    NINEA
                    <input
                      value={draft.companyNinea}
                      onChange={(e) => setDraft({ ...draft, companyNinea: e.target.value })}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
                    />
                  </label>
                  <label className="text-xs font-medium text-slate-700 sm:col-span-2">
                    Services officiels (1 service par ligne — consultés par MYSAN IA)
                    <textarea
                      rows={3}
                      value={(draft.companyServices || []).join('\n')}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          companyServices: e.target.value.split('\n').map((s) => s.trimStart()),
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                    />
                  </label>
                  <label className="text-xs font-medium text-slate-700">
                    TVA par défaut (%)
                    <input
                      type="number"
                      min="0"
                      max="30"
                      value={draft.defaultTvaPercent}
                      onChange={(e) => setDraft({ ...draft, defaultTvaPercent: Number(e.target.value) })}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs tabular-nums"
                    />
                  </label>
                  <label className="text-xs font-medium text-slate-700">
                    Devise
                    <input
                      value={draft.currency}
                      onChange={(e) => setDraft({ ...draft, currency: e.target.value })}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
                    />
                  </label>
                </div>
              </section>

              <section className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Modules activés & Paramètres IA
                </h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {(
                    [
                      ['webSearch', 'Recherche Web avec sources'],
                      ['translator', 'Traducteur FR/WO/EN/AR'],
                      ['voice', 'Voix (Micro STT & Audio TTS)'],
                      ['btpCalculators', 'Calculateurs matériaux BTP'],
                      ['btpBilling', 'Devis & Factures'],
                      ['btpClientsProjects', 'Clients & Chantiers'],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className="flex min-h-[42px] items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800"
                    >
                      <span>{label}</span>
                      <input
                        type="checkbox"
                        checked={draft.features[key]}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            features: { ...draft.features, [key]: e.target.checked },
                          })
                        }
                        className="h-4 w-4 accent-blue-700"
                      />
                    </label>
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="text-xs font-medium text-slate-700">
                    Modèle IA par défaut
                    <select
                      value={draft.defaultModelPresetId}
                      onChange={(e) => setDraft({ ...draft, defaultModelPresetId: e.target.value })}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
                    >
                      {presets.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.labelFr}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="text-xs font-medium text-slate-700">
                    Message d’accueil (FR)
                    <input
                      value={draft.welcomeHeadlineFr}
                      onChange={(e) => setDraft({ ...draft, welcomeHeadlineFr: e.target.value })}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
                    />
                  </label>
                </div>

                <label className="block text-xs font-medium text-slate-700">
                  Directive personnalisée MYSAN IA (ajoutée au prompt système serveur)
                  <textarea
                    rows={2}
                    value={draft.customSystemAddendum}
                    onChange={(e) => setDraft({ ...draft, customSystemAddendum: e.target.value })}
                    placeholder="Ex. : Toujours rappeler les délais de livraison standards à Dakar…"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                  />
                </label>
              </section>

              <section className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                <div className="font-bold text-slate-800">Historique des versions</div>
                <ul className="mt-1.5 space-y-1">
                  {config.changelog.map((c) => (
                    <li key={c.version}>
                      <span className="font-mono font-semibold text-blue-800">v{c.version}</span> ({c.date}) :{' '}
                      {c.summary}
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-[11px] text-slate-500">
                  Note : les réglages ci-dessus s’appliquent immédiatement à distance. Toute modification du code natif Android (Java/Manifest/Gradle) nécessite une nouvelle compilation APK.
                </p>
              </section>

              <div className="flex justify-end gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-700 px-5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Enregistrer la configuration</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
