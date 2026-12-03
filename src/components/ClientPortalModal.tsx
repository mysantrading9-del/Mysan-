import React, { useEffect, useState } from 'react';
import {
  Building2,
  FileSpreadsheet,
  FileText,
  HardHat,
  KeyRound,
  Loader2,
  LogOut,
  MapPin,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import { computeDocumentTotals, formatMoney } from '../services/btpLocalStore';
import type { AppConfig, ClientPortalPayload } from '../types';
import { MysanMonogramSvg } from './BrandLogo';
import { SiteLocationMap, type SiteMapMarker } from './SiteLocationMap';

export interface ClientAuthSession {
  token: string;
  clientId: string;
  clientName: string;
}

interface ClientPortalModalProps {
  open: boolean;
  onClose: () => void;
  config: AppConfig;
  clientSession: ClientAuthSession | null;
  onSessionChange: (session: ClientAuthSession | null) => void;
  onAskAi: (prompt: string) => void;
}

export const ClientPortalModal: React.FC<ClientPortalModalProps> = ({
  open,
  onClose,
  config,
  clientSession,
  onSessionChange,
  onAskAi,
}) => {
  const [identifier, setIdentifier] = useState('');
  const [passcode, setPasscode] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [portalData, setPortalData] = useState<ClientPortalPayload | null>(null);
  const [loadingDossier, setLoadingDossier] = useState(false);
  const [gpsSaving, setGpsSaving] = useState(false);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);

  const fetchClientDossier = async (token: string) => {
    setLoadingDossier(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/client/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        if (res.status === 401) {
          onSessionChange(null);
        }
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || 'Impossible de charger votre dossier client.');
      }
      const data = (await res.json()) as ClientPortalPayload;
      setPortalData(data);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Erreur réseau.');
    } finally {
      setLoadingDossier(false);
    }
  };

  useEffect(() => {
    if (open && clientSession?.token) {
      void fetchClientDossier(clientSession.token);
    } else if (!clientSession) {
      setPortalData(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, clientSession?.token]);

  if (!open) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch('/api/client/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, passcode }),
      });
      const data = (await res.json()) as Partial<ClientAuthSession> & { error?: string };
      if (!res.ok || !data.token || !data.clientId) {
        throw new Error(data.error || 'Identifiant ou code d’accès incorrect.');
      }
      const nextSession: ClientAuthSession = {
        token: data.token,
        clientId: data.clientId,
        clientName: data.clientName || 'Client',
      };
      onSessionChange(nextSession);
      setPasscode('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Connexion impossible.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSaveClientGps = async (coords: { lat: number; lng: number; address?: string }) => {
    if (!clientSession?.token) return;
    setGpsSaving(true);
    setGpsNotice(null);
    try {
      const res = await fetch('/api/client/location', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${clientSession.token}`,
        },
        body: JSON.stringify({
          gpsConsentGranted: true,
          gpsLat: coords.lat,
          gpsLng: coords.lng,
          gpsAddress: coords.address || '',
        }),
      });
      const data = (await res.json()) as { client?: ClientPortalPayload['client']; error?: string };
      if (!res.ok || !data.client) {
        throw new Error(data.error || 'Impossible d’enregistrer votre position GPS.');
      }
      setPortalData((prev) => (prev ? { ...prev, client: data.client! } : prev));
      setGpsNotice('Votre position GPS autorisée a été enregistrée dans votre dossier.');
    } catch (err) {
      setGpsNotice(err instanceof Error ? err.message : 'Erreur GPS.');
    } finally {
      setGpsSaving(false);
    }
  };

  const handleClearClientGps = async () => {
    if (!clientSession?.token) return;
    setGpsSaving(true);
    setGpsNotice(null);
    try {
      const res = await fetch('/api/client/location', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${clientSession.token}`,
        },
        body: JSON.stringify({ gpsConsentGranted: false }),
      });
      const data = (await res.json()) as { client?: ClientPortalPayload['client'] };
      if (res.ok && data.client) {
        setPortalData((prev) => (prev ? { ...prev, client: data.client! } : prev));
        setGpsNotice('Votre localisation GPS personnelle a été supprimée de votre dossier.');
      }
    } finally {
      setGpsSaving(false);
    }
  };

  const clientMarkers: SiteMapMarker[] = portalData
    ? [
        ...portalData.projects
          .filter((p) => p.gpsConsentGranted && typeof p.gpsLat === 'number' && typeof p.gpsLng === 'number')
          .map((p) => ({
            id: `prj-${p.id}`,
            label: p.name,
            subtitle: p.gpsAddress || p.location || `Avancement : ${p.progress}%`,
            lat: p.gpsLat!,
            lng: p.gpsLng!,
            kind: 'site' as const,
          })),
        ...(portalData.client.gpsConsentGranted &&
        typeof portalData.client.gpsLat === 'number' &&
        typeof portalData.client.gpsLng === 'number'
          ? [
              {
                id: `cli-${portalData.client.id}`,
                label: `${portalData.client.name} (Votre localisation enregistrée)`,
                subtitle: portalData.client.gpsAddress || portalData.client.address,
                lat: portalData.client.gpsLat,
                lng: portalData.client.gpsLng,
                kind: 'gps' as const,
              },
            ]
          : []),
      ]
    : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Espace Client Privé MYSAN BÂTIMENT"
    >
      <div className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0044A0] text-white">
              <MysanMonogramSvg className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Espace Client Sécurisé</h2>
              <p className="text-xs text-slate-500">
                {clientSession
                  ? `Connecté : ${clientSession.clientName} · Dossier strictement isolé`
                  : `${config.companyName} · ${config.companyAddress}`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {clientSession && (
              <button
                type="button"
                onClick={() => {
                  onSessionChange(null);
                  setPortalData(null);
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Déconnexion</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto bg-slate-50 p-5">
          {!clientSession ? (
            <form onSubmit={(e) => void handleLogin(e)} className="mx-auto max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
              <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 text-xs leading-relaxed text-slate-700">
                <div className="mb-1 flex items-center gap-1.5 font-bold text-blue-950">
                  <ShieldCheck className="h-4 w-4 text-blue-700" />
                  <span>Confidentialité & Accès Personnel</span>
                </div>
                <p>
                  Connectez-vous avec votre Email, Téléphone ou Code Client et votre code d’accès remis par{' '}
                  <strong>{config.signature}</strong>. Vous consultez uniquement vos propres chantiers, devis, factures, contrats et paiements.
                </p>
              </div>

              <label className="block text-xs font-semibold text-slate-700">
                Email, Téléphone ou Code Client
                <input
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="ex. client@exemple.com ou CLI-001"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-600 focus:bg-white"
                />
              </label>

              <label className="block text-xs font-semibold text-slate-700">
                Code d’accès personnel
                <div className="relative mt-1">
                  <KeyRound className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="password"
                    required
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Votre code secret client"
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-9 text-sm outline-none focus:border-blue-600 focus:bg-white"
                  />
                </div>
              </label>

              {authError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
              >
                {authLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Accéder à mon dossier</span>
              </button>
            </form>
          ) : loadingDossier ? (
            <div className="flex items-center justify-center py-16 text-sm text-slate-600">
              <Loader2 className="mr-2 h-5 w-5 animate-spin text-blue-700" />
              <span>Chargement sécurisé de votre dossier…</span>
            </div>
          ) : portalData ? (
            <div className="space-y-5">
              {/* Client Summary + Direct AI Queries */}
              <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-blue-700">
                    Dossier Client {portalData.client.clientCode ? `· ${portalData.client.clientCode}` : ''}
                  </div>
                  <h3 className="mt-0.5 text-lg font-extrabold text-slate-900">{portalData.client.name}</h3>
                  <p className="mt-1 text-xs text-slate-600">
                    {portalData.client.phone || 'Tél non renseigné'}
                    {portalData.client.email ? ` · ${portalData.client.email}` : ''}
                    {portalData.client.address ? ` · ${portalData.client.address}` : ''}
                  </p>
                  {portalData.client.gpsConsentGranted &&
                    typeof portalData.client.gpsLat === 'number' &&
                    typeof portalData.client.gpsLng === 'number' && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-emerald-800">
                        <MapPin className="h-3.5 w-3.5" />
                        <span>
                          GPS enregistré : {portalData.client.gpsAddress || `${portalData.client.gpsLat.toFixed(5)}, ${portalData.client.gpsLng.toFixed(5)}`}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleClearClientGps()}
                          disabled={gpsSaving}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Effacer GPS</span>
                        </button>
                      </div>
                    )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onAskAi('Où en est mon devis, ma facture est-elle disponible et où se trouve mon chantier ?');
                    }}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-orange-500 px-4 text-xs font-bold text-white hover:bg-orange-600"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>Demander à MYSAN IA</span>
                  </button>
                </div>
              </div>

              {gpsNotice && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
                  {gpsNotice}
                </div>
              )}

              {/* Chantiers */}
              <section className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                  <HardHat className="h-4 w-4 text-orange-500" />
                  <span>Mes Chantiers ({portalData.projects.length})</span>
                </div>
                {portalData.projects.length === 0 ? (
                  <p className="text-xs text-slate-500">Aucun chantier enregistré pour le moment.</p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {portalData.projects.map((p) => (
                      <div key={p.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="font-bold text-sm text-slate-900">{p.name}</div>
                          <span className="text-xs font-bold text-orange-600 tabular-nums">{p.progress}%</span>
                        </div>
                        <div className="mt-1 text-xs text-slate-600">
                          Lieu : {p.gpsAddress || p.location || 'Non précisé'} · Statut : {p.status}
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                          <div className="h-full rounded-full bg-blue-700" style={{ width: `${p.progress}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Map with client GPS consent capture */}
              <SiteLocationMap
                markers={clientMarkers}
                companyAddress={config.companyAddress}
                companyName={config.companyName}
                allowAddressSearch={false}
                allowGpsCapture={true}
                onGpsDetected={(coords) => void handleSaveClientGps(coords)}
                heightClass="h-[260px]"
              />

              {/* Devis & Factures */}
              <section className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                  <FileSpreadsheet className="h-4 w-4 text-blue-700" />
                  <span>Mes Devis & Factures ({portalData.documents.length})</span>
                </div>
                {portalData.documents.length === 0 ? (
                  <p className="text-xs text-slate-500">Aucun devis ni facture disponible.</p>
                ) : (
                  <div className="space-y-2">
                    {portalData.documents.map((doc) => {
                      const tot = computeDocumentTotals(doc);
                      return (
                        <div
                          key={doc.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs"
                        >
                          <div>
                            <span className="font-mono font-bold text-blue-800">{doc.number}</span>{' '}
                            <span className="font-semibold text-slate-900">· {doc.title}</span>
                            <div className="text-slate-500">
                              {doc.docType === 'facture' ? 'Facture' : 'Devis'} · Statut : {doc.status} · Émis le {doc.issueDate}
                            </div>
                          </div>
                          <div className="text-right tabular-nums">
                            <div className="font-bold text-slate-900">{formatMoney(tot.ttc, config.currency)}</div>
                            {doc.docType === 'facture' && (
                              <div className="text-[11px] text-slate-600">
                                Payé : {formatMoney(doc.paidAmount, config.currency)} · Reste : {formatMoney(tot.remaining, config.currency)}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Contrats & Paiements */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <section className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                    <FileText className="h-4 w-4 text-blue-700" />
                    <span>Mes Contrats ({portalData.contracts.length})</span>
                  </div>
                  {portalData.contracts.length === 0 ? (
                    <p className="text-xs text-slate-500">Aucun contrat enregistré.</p>
                  ) : (
                    <div className="space-y-2">
                      {portalData.contracts.map((ct) => (
                        <div key={ct.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                          <div className="font-bold text-slate-900">
                            {ct.number} · {ct.title}
                          </div>
                          <div className="mt-0.5 text-slate-600 tabular-nums">
                            {formatMoney(ct.amount, config.currency)} · Statut : {ct.status}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Wallet className="h-4 w-4 text-emerald-600" />
                    <span>Mes Paiements ({portalData.payments.length})</span>
                  </div>
                  {portalData.payments.length === 0 ? (
                    <p className="text-xs text-slate-500">Aucun paiement enregistré.</p>
                  ) : (
                    <div className="space-y-2">
                      {portalData.payments.map((pm) => (
                        <div key={pm.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                          <div className="flex justify-between font-bold text-slate-900 tabular-nums">
                            <span>{pm.reference}</span>
                            <span className="text-emerald-700">{formatMoney(pm.amount, config.currency)}</span>
                          </div>
                          <div className="mt-0.5 text-slate-600">
                            {pm.paymentDate} · {pm.method}
                            {pm.documentNumber ? ` · Facture ${pm.documentNumber}` : ''}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              {/* Official Enterprise Info Card */}
              <div className="flex items-start gap-3 rounded-2xl border border-blue-200 bg-blue-50/70 p-4 text-xs text-slate-700">
                <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                <div>
                  <div className="font-bold text-blue-950">
                    {config.companyName} · {config.signature}
                  </div>
                  <div className="mt-0.5">
                    Adresse : {config.companyAddress} · Email : {config.companyEmail} · Site : {config.companyWebsite}
                  </div>
                  <div className="mt-0.5">
                    RCCM : {config.companyRccm} · NINEA : {config.companyNinea}
                    {config.companyPhone ? ` · Tél : ${config.companyPhone}` : ''}
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
