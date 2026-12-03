import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Calculator,
  CheckCircle2,
  CloudOff,
  Download,
  FileCheck2,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  FolderUp,
  Hammer,
  HardHat,
  KeyRound,
  LocateFixed,
  Lock,
  MapPin,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Share2,
  Sparkles,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  computeConcreteMix,
  computeDocumentTotals,
  computeMasonryWall,
  computeTilingAndPaint,
  formatMoney,
  makeId,
} from '../services/btpLocalStore';
import type {
  AppConfig,
  BtpCalculation,
  BtpClient,
  BtpContract,
  BtpDocument,
  BtpLineItem,
  BtpPayment,
  BtpProject,
  BtpStorePayload,
} from '../types';
import { MysanOfficialLogo } from './BrandLogo';
import { SiteLocationMap, type SiteMapMarker } from './SiteLocationMap';

type BtpTab = 'dashboard' | 'billing' | 'contracts' | 'payments' | 'calculators' | 'projects' | 'clients' | 'map';

interface BtpWorkspaceProps {
  store: BtpStorePayload;
  onUpdateStore: (next: BtpStorePayload) => void;
  isOnline: boolean;
  pendingSync: boolean;
  isSyncing: boolean;
  syncError: string | null;
  onSyncNow: () => void;
  config: AppConfig;
  onAskAi: (prompt: string) => void;
  uiLang: 'fr' | 'wo';
  adminToken: string | null;
  onOpenAdmin: () => void;
}

export const BtpWorkspace: React.FC<BtpWorkspaceProps> = ({
  store,
  onUpdateStore,
  isOnline,
  pendingSync,
  isSyncing,
  syncError,
  onSyncNow,
  config,
  onAskAi,
  uiLang,
  adminToken,
  onOpenAdmin,
}) => {
  const [tab, setTab] = useState<BtpTab>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  // Clients & Client Access state
  const [editingClient, setEditingClient] = useState<BtpClient | null>(null);
  const [clientAccessMap, setClientAccessMap] = useState<Record<string, { configured: boolean; updatedAt?: string }>>({});
  const [accessClientTarget, setAccessClientTarget] = useState<BtpClient | null>(null);
  const [accessPasscode, setAccessPasscode] = useState('');
  const [accessSaving, setAccessSaving] = useState(false);

  // Projects, Contracts, Payments state
  const [editingProject, setEditingProject] = useState<BtpProject | null>(null);
  const [projectStatusFilter, setProjectStatusFilter] = useState<string>('all');
  const [editingContract, setEditingContract] = useState<BtpContract | null>(null);
  const [editingPayment, setEditingPayment] = useState<BtpPayment | null>(null);
  const [gpsCaptureLoading, setGpsCaptureLoading] = useState(false);

  // Documents (Devis / Factures) state
  const [docTypeFilter, setDocTypeFilter] = useState<'all' | 'devis' | 'facture'>('all');
  const [editingDoc, setEditingDoc] = useState<BtpDocument | null>(null);
  const [previewDoc, setPreviewDoc] = useState<BtpDocument | null>(null);

  // Calculators state
  const [calcTab, setCalcTab] = useState<'beton' | 'maconnerie' | 'carrelage_peinture'>('beton');
  const [concreteForm, setConcreteForm] = useState({
    lengthM: 12,
    widthM: 8,
    thicknessCm: 15,
    dosageKgPerM3: 350,
    steelRatioKgPerM3: 85,
  });
  const [masonryForm, setMasonryForm] = useState({
    lengthM: 15,
    heightM: 3,
    openingsAreaM2: 4.5,
    blockType: '15x20x40' as '15x20x40' | '20x20x40',
  });
  const [finishForm, setFinishForm] = useState({
    floorAreaM2: 80,
    wallAreaM2: 190,
    paintCoats: 2,
    tileBoxAreaM2: 1.44,
  });
  const [lastCalcResult, setLastCalcResult] = useState<BtpCalculation | null>(null);

  useEffect(() => {
    if (!adminToken || !isOnline) {
      setClientAccessMap({});
      return;
    }
    fetch('/api/admin/clients-access', {
      headers: { Authorization: `Bearer ${adminToken}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.accessMap) setClientAccessMap(data.accessMap);
      })
      .catch(() => {});
  }, [adminToken, isOnline]);

  const activeClients = useMemo(() => store.clients.filter((c) => !c.deleted), [store.clients]);
  const activeProjects = useMemo(() => store.projects.filter((p) => !p.deleted), [store.projects]);
  const activeDocs = useMemo(() => store.documents.filter((d) => !d.deleted), [store.documents]);
  const activeContracts = useMemo(() => (store.contracts || []).filter((c) => !c.deleted), [store.contracts]);
  const activePayments = useMemo(() => (store.payments || []).filter((p) => !p.deleted), [store.payments]);
  const activeCalcs = useMemo(() => store.calculations.filter((c) => !c.deleted), [store.calculations]);

  const mapMarkers: SiteMapMarker[] = useMemo(() => {
    const markers: SiteMapMarker[] = [];
    for (const p of activeProjects) {
      if (p.gpsConsentGranted && typeof p.gpsLat === 'number' && typeof p.gpsLng === 'number') {
        markers.push({
          id: `prj-${p.id}`,
          label: `Chantier : ${p.name}`,
          subtitle: `${p.clientName ? `${p.clientName} · ` : ''}${p.gpsAddress || p.location || ''} (${p.progress}%)`,
          lat: p.gpsLat,
          lng: p.gpsLng,
          kind: 'site',
        });
      }
    }
    return markers;
  }, [activeProjects]);

  const kpis = useMemo(() => {
    const devisList = activeDocs.filter((d) => d.docType === 'devis');
    const facturesList = activeDocs.filter((d) => d.docType === 'facture');
    const totalDevis = devisList.reduce((sum, d) => sum + computeDocumentTotals(d).ttc, 0);
    const totalFacture = facturesList.reduce((sum, d) => sum + computeDocumentTotals(d).ttc, 0);
    const totalEncaisse = facturesList.reduce((sum, d) => sum + (Number(d.paidAmount) || 0), 0);
    const activeChantiers = activeProjects.filter((p) => p.status === 'en_cours').length;
    return {
      devisCount: devisList.length,
      facturesCount: facturesList.length,
      totalDevis,
      totalFacture,
      totalEncaisse,
      resteAPercevoir: Math.max(0, totalFacture - totalEncaisse),
      activeChantiers,
      clientsCount: activeClients.length,
    };
  }, [activeDocs, activeProjects, activeClients]);

  const nowIso = () => new Date().toISOString();

  // Client CRUD
  const saveClient = (client: BtpClient) => {
    const updated: BtpClient = { ...client, updatedAt: nowIso(), deleted: false };
    const exists = store.clients.some((c) => c.id === updated.id);
    onUpdateStore({
      ...store,
      clients: exists
        ? store.clients.map((c) => (c.id === updated.id ? updated : c))
        : [updated, ...store.clients],
    });
    setEditingClient(null);
  };

  const deleteClient = (id: string) => {
    onUpdateStore({
      ...store,
      clients: store.clients.map((c) => (c.id === id ? { ...c, deleted: true, updatedAt: nowIso() } : c)),
    });
  };

  // Project CRUD
  const saveProject = (project: BtpProject) => {
    const linkedClient = activeClients.find((c) => c.id === project.clientId);
    const updated: BtpProject = {
      ...project,
      clientName: linkedClient ? linkedClient.name : project.clientName,
      updatedAt: nowIso(),
      deleted: false,
    };
    const exists = store.projects.some((p) => p.id === updated.id);
    onUpdateStore({
      ...store,
      projects: exists
        ? store.projects.map((p) => (p.id === updated.id ? updated : p))
        : [updated, ...store.projects],
    });
    setEditingProject(null);
  };

  const deleteProject = (id: string) => {
    onUpdateStore({
      ...store,
      projects: store.projects.map((p) => (p.id === id ? { ...p, deleted: true, updatedAt: nowIso() } : p)),
    });
  };

  // Contract CRUD
  const saveContract = (contract: BtpContract) => {
    const linkedClient = activeClients.find((c) => c.id === contract.clientId);
    const linkedProject = activeProjects.find((p) => p.id === contract.projectId);
    const updated: BtpContract = {
      ...contract,
      clientName: linkedClient ? linkedClient.name : contract.clientName,
      projectName: linkedProject ? linkedProject.name : contract.projectName,
      updatedAt: nowIso(),
      deleted: false,
    };
    const currentList = store.contracts || [];
    const exists = currentList.some((c) => c.id === updated.id);
    onUpdateStore({
      ...store,
      contracts: exists ? currentList.map((c) => (c.id === updated.id ? updated : c)) : [updated, ...currentList],
    });
    setEditingContract(null);
  };

  const deleteContract = (id: string) => {
    onUpdateStore({
      ...store,
      contracts: (store.contracts || []).map((c) => (c.id === id ? { ...c, deleted: true, updatedAt: nowIso() } : c)),
    });
  };

  // Payment CRUD
  const savePayment = (payment: BtpPayment) => {
    const linkedClient = activeClients.find((c) => c.id === payment.clientId);
    const linkedDoc = activeDocs.find((d) => d.id === payment.documentId);
    const linkedProject = activeProjects.find((p) => p.id === payment.projectId);
    const updated: BtpPayment = {
      ...payment,
      clientName: linkedClient ? linkedClient.name : payment.clientName,
      documentNumber: linkedDoc ? linkedDoc.number : payment.documentNumber,
      projectName: linkedProject ? linkedProject.name : payment.projectName,
      updatedAt: nowIso(),
      deleted: false,
    };
    const currentList = store.payments || [];
    const exists = currentList.some((p) => p.id === updated.id);
    const nextPayments = exists
      ? currentList.map((p) => (p.id === updated.id ? updated : p))
      : [updated, ...currentList];

    // Recalculate paidAmount on linked document when adding/updating payment
    let nextDocs = store.documents;
    if (updated.documentId) {
      const totalPaidForDoc = nextPayments
        .filter((pm) => !pm.deleted && pm.documentId === updated.documentId)
        .reduce((sum, pm) => sum + (Number(pm.amount) || 0), 0);
      nextDocs = store.documents.map((d) => {
        if (d.id !== updated.documentId) return d;
        const tot = computeDocumentTotals(d);
        const nextStatus =
          totalPaidForDoc >= tot.ttc && tot.ttc > 0 ? 'paye' : totalPaidForDoc > 0 ? 'partiel' : d.status;
        return { ...d, paidAmount: totalPaidForDoc, status: nextStatus, updatedAt: nowIso() };
      });
    }

    onUpdateStore({
      ...store,
      payments: nextPayments,
      documents: nextDocs,
    });
    setEditingPayment(null);
  };

  const deletePayment = (id: string) => {
    onUpdateStore({
      ...store,
      payments: (store.payments || []).map((p) => (p.id === id ? { ...p, deleted: true, updatedAt: nowIso() } : p)),
    });
  };

  // Explicit user-triggered consent GPS capture helper (never called automatically)
  const captureConsentGps = (onCaptured: (lat: number, lng: number, address?: string) => void) => {
    if (!navigator.geolocation) {
      setBackupNotice('Géolocalisation GPS indisponible sur cet appareil.');
      return;
    }
    setGpsCaptureLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        let resolvedAddress: string | undefined;
        try {
          const res = await fetch('/api/maps/reverse-geocode', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ lat, lng, languageCode: 'fr' }),
          });
          if (res.status === 429) {
            window.dispatchEvent(new Event('gmp-quota-exceeded'));
          } else if (res.ok) {
            const data = (await res.json()) as { result?: { formattedAddress?: string } };
            resolvedAddress = data.result?.formattedAddress;
          }
        } catch {
          // Non-fatal: keep lat/lng
        }
        setGpsCaptureLoading(false);
        onCaptured(lat, lng, resolvedAddress);
      },
      (err) => {
        setGpsCaptureLoading(false);
        setBackupNotice(
          err.code === err.PERMISSION_DENIED
            ? 'Autorisation GPS refusée. Saisissez l’adresse manuellement ou utilisez l’adresse fixe.'
            : 'Impossible de détecter le GPS pour le moment.'
        );
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  const handleSaveClientAccessCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessClientTarget || !adminToken) return;
    setAccessSaving(true);
    try {
      // Ensure client exists on server first
      const syncRes = await fetch('/api/btp/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(store),
      });
      if (!syncRes.ok) throw new Error('Échec de synchronisation serveur avant création du code client.');

      const res = await fetch(`/api/admin/clients/${encodeURIComponent(accessClientTarget.id)}/access-code`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ passcode: accessPasscode }),
      });
      const data = (await res.json()) as {
        error?: string;
        accessMap?: Record<string, { configured: boolean; updatedAt?: string }>;
      };
      if (!res.ok) throw new Error(data.error || 'Impossible de définir le code d’accès client.');
      if (data.accessMap) setClientAccessMap(data.accessMap);
      setBackupNotice(`Code d’accès Espace Client activé pour ${accessClientTarget.name}.`);
      setAccessClientTarget(null);
      setAccessPasscode('');
    } catch (err) {
      setBackupNotice(err instanceof Error ? err.message : 'Erreur serveur.');
    } finally {
      setAccessSaving(false);
    }
  };

  const handleRevokeClientAccess = async (clientId: string) => {
    if (!adminToken) return;
    try {
      const res = await fetch(`/api/admin/clients/${encodeURIComponent(clientId)}/access-code`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = (await res.json()) as {
        accessMap?: Record<string, { configured: boolean; updatedAt?: string }>;
      };
      if (res.ok && data.accessMap) {
        setClientAccessMap(data.accessMap);
        setBackupNotice('Accès Espace Client révoqué.');
      }
    } catch {
      // Ignore
    }
  };

  // Document CRUD
  const createEmptyDoc = (docType: 'devis' | 'facture'): BtpDocument => {
    const prefix = docType === 'devis' ? 'DEV' : 'FAC';
    const seq = String(activeDocs.filter((d) => d.docType === docType).length + 1).padStart(3, '0');
    const year = new Date().getFullYear();
    return {
      id: makeId('doc'),
      docType,
      number: `${prefix}-${year}-${seq}`,
      title: docType === 'devis' ? 'Travaux de construction' : 'Facture travaux BTP',
      clientId: activeClients[0]?.id || '',
      clientName: activeClients[0]?.name || '',
      clientPhone: activeClients[0]?.phone || '',
      projectId: '',
      projectName: '',
      issueDate: new Date().toISOString().slice(0, 10),
      dueDate: new Date(Date.now() + 14 * 86400 * 1000).toISOString().slice(0, 10),
      status: 'brouillon',
      tvaPercent: config.defaultTvaPercent ?? 18,
      discountPercent: 0,
      paidAmount: 0,
      notes: 'Validité de l’offre : 30 jours. Règlement selon avancement des travaux.',
      items: [
        {
          id: makeId('li'),
          description: 'Fourniture et mise en œuvre',
          unit: 'm²',
          quantity: 1,
          unitPrice: 25000,
        },
      ],
      updatedAt: nowIso(),
    };
  };

  const saveDocument = (doc: BtpDocument) => {
    const linkedClient = activeClients.find((c) => c.id === doc.clientId);
    const linkedProject = activeProjects.find((p) => p.id === doc.projectId);
    const updated: BtpDocument = {
      ...doc,
      clientName: linkedClient ? linkedClient.name : doc.clientName,
      clientPhone: linkedClient ? linkedClient.phone : doc.clientPhone,
      projectName: linkedProject ? linkedProject.name : doc.projectName,
      updatedAt: nowIso(),
      deleted: false,
    };
    const exists = store.documents.some((d) => d.id === updated.id);
    onUpdateStore({
      ...store,
      documents: exists
        ? store.documents.map((d) => (d.id === updated.id ? updated : d))
        : [updated, ...store.documents],
    });
    setEditingDoc(null);
  };

  const convertDevisToFacture = (devis: BtpDocument) => {
    const seq = String(activeDocs.filter((d) => d.docType === 'facture').length + 1).padStart(3, '0');
    const year = new Date().getFullYear();
    const facture: BtpDocument = {
      ...devis,
      id: makeId('doc'),
      docType: 'facture',
      number: `FAC-${year}-${seq}`,
      status: 'envoye',
      issueDate: new Date().toISOString().slice(0, 10),
      paidAmount: 0,
      items: devis.items.map((it) => ({ ...it, id: makeId('li') })),
      updatedAt: nowIso(),
    };
    onUpdateStore({
      ...store,
      documents: [facture, ...store.documents],
    });
    setEditingDoc(facture);
  };

  const deleteDocument = (id: string) => {
    onUpdateStore({
      ...store,
      documents: store.documents.map((d) => (d.id === id ? { ...d, deleted: true, updatedAt: nowIso() } : d)),
    });
  };

  // Calculators handlers
  const runCalculation = () => {
    let calc: BtpCalculation;
    if (calcTab === 'beton') {
      calc = computeConcreteMix(concreteForm);
    } else if (calcTab === 'maconnerie') {
      calc = computeMasonryWall(masonryForm);
    } else {
      calc = computeTilingAndPaint(finishForm);
    }
    setLastCalcResult(calc);
    onUpdateStore({
      ...store,
      calculations: [calc, ...store.calculations.slice(0, 49)],
    });
  };

  const createDevisFromCalc = (calc: BtpCalculation) => {
    const base = createEmptyDoc('devis');
    const items: BtpLineItem[] = calc.suggestedItems.map((s) => ({
      id: makeId('li'),
      description: s.description,
      unit: s.unit,
      quantity: s.quantity,
      unitPrice: s.unitPrice,
    }));
    const newDoc: BtpDocument = {
      ...base,
      title: calc.title,
      items: items.length > 0 ? items : base.items,
      notes: `${calc.summary}\n${base.notes}`,
    };
    setEditingDoc(newDoc);
    setTab('billing');
  };

  // Backup & Restore JSON
  const handleExportBackup = () => {
    const payload = {
      app: 'ENTREPRISE MYSAN BÂTIMENT',
      version: config.version,
      exportedAt: new Date().toISOString(),
      data: store,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mysan-batiment-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupNotice('Sauvegarde JSON téléchargée avec succès.');
    setTimeout(() => setBackupNotice(null), 3500);
  };

  const handleImportBackup = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { data?: BtpStorePayload } & Partial<BtpStorePayload>;
      const candidate = parsed.data || parsed;
      if (
        !candidate ||
        (!Array.isArray(candidate.clients) &&
          !Array.isArray(candidate.projects) &&
          !Array.isArray(candidate.documents))
      ) {
        throw new Error('Structure de sauvegarde non reconnue.');
      }

      const restoredPayload: BtpStorePayload = {
        clients: Array.isArray(candidate.clients) ? candidate.clients : [],
        projects: Array.isArray(candidate.projects) ? candidate.projects : [],
        documents: Array.isArray(candidate.documents) ? candidate.documents : [],
        contracts: Array.isArray(candidate.contracts) ? candidate.contracts : [],
        payments: Array.isArray(candidate.payments) ? candidate.payments : [],
        calculations: Array.isArray(candidate.calculations) ? candidate.calculations : [],
        lastSyncedAt: new Date().toISOString(),
      };

      onUpdateStore(restoredPayload);
      if (isOnline && adminToken) {
        await fetch('/api/btp/restore', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify(restoredPayload),
        });
      }
      setBackupNotice('Données restaurées avec succès.');
      setTimeout(() => setBackupNotice(null), 3500);
    } catch (err) {
      setBackupNotice(err instanceof Error ? err.message : 'Fichier de sauvegarde invalide.');
    }
  };

  const shareDocSummary = async (doc: BtpDocument) => {
    const totals = computeDocumentTotals(doc);
    const lines = doc.items
      .map(
        (it) =>
          `• ${it.description} : ${it.quantity} ${it.unit} × ${formatMoney(it.unitPrice, config.currency)} = ${formatMoney(it.quantity * it.unitPrice, config.currency)}`
      )
      .join('\n');
    const text =
      `${config.companyName} (${config.signature})\n` +
      `${doc.docType === 'facture' ? 'FACTURE' : 'DEVIS'} N° ${doc.number}\n` +
      `Objet : ${doc.title}\n` +
      `Client : ${doc.clientName || 'Non renseigné'}\n` +
      `Date : ${doc.issueDate}\n\n` +
      `${lines}\n\n` +
      `Total HT : ${formatMoney(totals.netHt, config.currency)}\n` +
      `TVA (${doc.tvaPercent}%) : ${formatMoney(totals.tva, config.currency)}\n` +
      `TOTAL TTC : ${formatMoney(totals.ttc, config.currency)}`;

    if (navigator.share) {
      try {
        await navigator.share({ title: `${doc.number} — ${doc.title}`, text });
        return;
      } catch {
        // Fallback clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setBackupNotice('Résumé copié dans le presse-papiers.');
      setTimeout(() => setBackupNotice(null), 2500);
    } catch {
      // Ignore
    }
  };

  const tabs: Array<{ id: BtpTab; label: string; icon: React.ReactNode; enabled: boolean }> = [
    { id: 'dashboard', label: uiLang === 'wo' ? 'Njiit' : 'Tableau de bord', icon: <Building2 className="h-4 w-4" />, enabled: true },
    { id: 'billing', label: 'Devis & Factures', icon: <FileSpreadsheet className="h-4 w-4" />, enabled: config.features.btpBilling },
    { id: 'contracts', label: 'Contrats', icon: <FileText className="h-4 w-4" />, enabled: config.features.btpBilling },
    { id: 'payments', label: 'Paiements', icon: <Wallet className="h-4 w-4" />, enabled: config.features.btpBilling },
    { id: 'calculators', label: uiLang === 'wo' ? 'Xayma BTP' : 'Calculs matériaux', icon: <Calculator className="h-4 w-4" />, enabled: config.features.btpCalculators },
    { id: 'projects', label: uiLang === 'wo' ? 'Santiyee yi' : 'Chantiers', icon: <HardHat className="h-4 w-4" />, enabled: config.features.btpClientsProjects },
    { id: 'clients', label: uiLang === 'wo' ? 'Kiliyaan yi' : 'Clients', icon: <Users className="h-4 w-4" />, enabled: config.features.btpClientsProjects },
    { id: 'map', label: 'Carte GPS', icon: <MapPin className="h-4 w-4" />, enabled: config.features.btpClientsProjects },
  ];

  const visibleTabs = tabs.filter((tb) => tb.enabled);

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-slate-50">
      {/* Sub-navigation bar */}
      <div className="flex shrink-0 items-center justify-between gap-3 overflow-x-auto border-b border-slate-200 bg-white px-3 py-2 sm:px-6">
        <div className="flex items-center gap-1.5">
          {visibleTabs.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#0044A0] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!adminToken && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Admin DG verrouillé</span>
            </button>
          )}

          <button
            type="button"
            onClick={adminToken ? onSyncNow : onOpenAdmin}
            disabled={!isOnline || isSyncing}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              pendingSync
                ? 'border-orange-300 bg-orange-50 text-orange-800 hover:bg-orange-100'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            } disabled:opacity-50`}
          >
            {isOnline ? (
              <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            ) : (
              <CloudOff className="h-3.5 w-3.5 text-amber-600" />
            )}
            <span>
              {!isOnline
                ? 'Hors ligne (local)'
                : isSyncing
                  ? 'Synchro…'
                  : !adminToken
                    ? 'Déverrouiller Synchro'
                    : pendingSync
                      ? 'Synchroniser'
                      : 'Synchronisé'}
            </span>
          </button>
        </div>
      </div>

      {/* Main BTP Content */}
      <div className="flex-1 overflow-y-auto px-3 py-5 sm:px-6">
        <div className="mx-auto max-w-6xl space-y-5">
          {(syncError || backupNotice) && (
            <div
              className={`flex items-center justify-between rounded-xl border px-4 py-3 text-xs font-medium ${
                syncError
                  ? 'border-red-200 bg-red-50 text-red-800'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800'
              }`}
            >
              <span>{syncError || backupNotice}</span>
              <button type="button" onClick={() => setBackupNotice(null)} className="ml-2">
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* TAB 1: DASHBOARD */}
          {tab === 'dashboard' && (
            <div className="space-y-5">
              {/* Executive Company Showcase with Official Logo */}
              <div className="overflow-hidden rounded-2xl border border-[#003580] bg-[#0044A0] text-white">
                <div className="flex flex-col justify-between gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                    <div className="h-24 w-36 shrink-0 overflow-hidden rounded-xl border border-white/20 bg-[#0044A0] p-1">
                      <MysanOfficialLogo compact className="h-full w-full" />
                    </div>
                    <div>
                      <h2 className="font-display text-lg font-extrabold tracking-tight text-white sm:text-xl">
                        {config.companyName}
                      </h2>
                      <p className="mt-1 text-xs font-medium text-[#FFA100]">
                        {config.signature} · {config.companyAddress}
                        {config.companyPhone ? ` · ${config.companyPhone}` : ''}
                      </p>
                      <p className="mt-1 text-[11px] text-blue-100/90">
                        {config.companyEmail} · {config.companyWebsite} · RCCM {config.companyRccm} · NINEA {config.companyNinea}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingDoc(createEmptyDoc('devis'));
                        setTab('billing');
                      }}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white px-4 text-xs font-bold text-[#0044A0] transition-colors hover:bg-blue-50 whitespace-nowrap"
                    >
                      <FilePlus2 className="h-4 w-4" />
                      <span>Nouveau Devis</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('calculators')}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#FFA100] px-4 text-xs font-bold text-[#06204C] transition-colors hover:bg-[#FFB833] whitespace-nowrap"
                    >
                      <Calculator className="h-4 w-4" />
                      <span>Calcul matériaux</span>
                    </button>
                  </div>
                </div>
                <div className="h-1 w-full bg-gradient-to-r from-[#FFA100] via-[#FFB833] to-[#003580]" />
              </div>

              {/* KPI Strip */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="text-xs font-medium text-slate-500">Devis établis ({kpis.devisCount})</div>
                  <div className="mt-1.5 font-display text-xl font-extrabold text-[#0044A0] tabular-nums">
                    {formatMoney(kpis.totalDevis, config.currency)}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="text-xs font-medium text-slate-500">Factures ({kpis.facturesCount})</div>
                  <div className="mt-1.5 font-display text-xl font-extrabold text-slate-900 tabular-nums">
                    {formatMoney(kpis.totalFacture, config.currency)}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                    Reste dû : {formatMoney(kpis.resteAPercevoir, config.currency)}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="text-xs font-medium text-slate-500">Chantiers en cours</div>
                  <div className="mt-1.5 font-display text-xl font-extrabold text-[#D97706] tabular-nums">
                    {kpis.activeChantiers} / {activeProjects.length}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="text-xs font-medium text-slate-500">Clients enregistrés</div>
                  <div className="mt-1.5 font-display text-xl font-extrabold text-slate-900 tabular-nums">
                    {kpis.clientsCount}
                  </div>
                </div>
              </div>

              {/* Offline Mode & Backup/Restore */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span>Disponibilité hors ligne & Synchronisation</span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    Toutes vos données BTP (Clients, Chantiers, Devis, Factures, Calculs) sont enregistrées localement sur votre appareil et fonctionnent sans Internet. Dès que la connexion revient, la synchronisation fusionne vos modifications avec le serveur.
                  </p>
                  <div className="mt-3 text-xs text-slate-500 tabular-nums">
                    Dernière synchronisation :{' '}
                    {store.lastSyncedAt ? new Date(store.lastSyncedAt).toLocaleString('fr-FR') : 'Locale uniquement'}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <h3 className="text-sm font-bold text-slate-900">Sauvegarde & Restauration des données</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    Exportez une copie complète JSON sur votre téléphone ou restaurez une sauvegarde existante.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={handleExportBackup}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                    >
                      <Download className="h-4 w-4 text-blue-700" />
                      <span>Exporter sauvegarde (.JSON)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => restoreInputRef.current?.click()}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                    >
                      <FolderUp className="h-4 w-4 text-orange-600" />
                      <span>Restaurer (.JSON)</span>
                    </button>
                    <input
                      ref={restoreInputRef}
                      type="file"
                      accept="application/json,.json"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleImportBackup(file);
                        e.target.value = '';
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: BILLING (DEVIS & FACTURES) */}
          {tab === 'billing' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 rounded-xl bg-white p-1 border border-slate-200">
                  {(['all', 'devis', 'facture'] as const).map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => setDocTypeFilter(kind)}
                      className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                        docTypeFilter === kind ? 'bg-blue-700 text-white' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {kind === 'all' ? 'Tous' : kind === 'devis' ? 'Devis' : 'Factures'}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingDoc(createEmptyDoc('devis'))}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-blue-700 px-4 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Nouveau Devis</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingDoc(createEmptyDoc('facture'))}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-orange-500 px-4 text-xs font-semibold text-white hover:bg-orange-600"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Nouvelle Facture</span>
                  </button>
                </div>
              </div>

              {activeDocs.filter((d) => docTypeFilter === 'all' || d.docType === docTypeFilter).length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
                  <p className="text-sm text-slate-600">Aucun devis ou facture enregistré.</p>
                  <button
                    type="button"
                    onClick={() => setEditingDoc(createEmptyDoc('devis'))}
                    className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-700 px-4 text-xs font-semibold text-white"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Créer le premier devis</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3">
                  {activeDocs
                    .filter((d) => docTypeFilter === 'all' || d.docType === docTypeFilter)
                    .map((doc) => {
                      const totals = computeDocumentTotals(doc);
                      return (
                        <div
                          key={doc.id}
                          className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                              <span className="font-mono font-bold text-blue-800">{doc.number}</span>
                              <span>·</span>
                              <span className="font-semibold text-slate-800">
                                {doc.docType === 'facture' ? 'Facture' : 'Devis'}
                              </span>
                              <span>·</span>
                              <span>{doc.issueDate}</span>
                              <span>·</span>
                              <span className="capitalize">{doc.status}</span>
                            </div>
                            <h3 className="truncate text-sm font-bold text-slate-900">{doc.title}</h3>
                            <p className="text-xs text-slate-600">
                              Client : {doc.clientName || 'Non défini'}
                              {doc.projectName ? ` · Chantier : ${doc.projectName}` : ''}
                            </p>
                          </div>

                          <div className="flex flex-col items-start gap-2 sm:items-end">
                            <div className="font-display text-base font-extrabold text-slate-900 tabular-nums">
                              {formatMoney(totals.ttc, config.currency)}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setPreviewDoc(doc)}
                                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                              >
                                <Printer className="h-3.5 w-3.5" />
                                <span>Fiche</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingDoc(doc)}
                                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                <span>Modifier</span>
                              </button>
                              {doc.docType === 'devis' && (
                                <button
                                  type="button"
                                  onClick={() => convertDevisToFacture(doc)}
                                  className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-orange-200 bg-orange-50 px-2.5 text-xs font-semibold text-orange-800 hover:bg-orange-100"
                                >
                                  <FileCheck2 className="h-3.5 w-3.5" />
                                  <span>Facturer</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  onAskAi(
                                    `Vérifie et améliore ce ${doc.docType} BTP pour ENTREPRISE MYSAN BÂTIMENT :\nObjet : ${doc.title}\nMontant TTC : ${formatMoney(totals.ttc, config.currency)}\nLignes :\n${doc.items.map((i) => `- ${i.description} (${i.quantity} ${i.unit} à ${i.unitPrice} ${config.currency})`).join('\n')}\nVérifie la cohérence des quantités, oublis éventuels de postes BTP et propose des clauses claires.`
                                  )
                                }
                                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 text-xs font-semibold text-blue-800 hover:bg-blue-100"
                              >
                                <Sparkles className="h-3.5 w-3.5" />
                                <span>IA</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteDocument(doc.id)}
                                aria-label="Supprimer"
                                className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: OFFLINE BTP CALCULATORS */}
          {tab === 'calculators' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.1fr_0.9fr]">
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="mb-4 flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setCalcTab('beton')}
                    className={`min-h-[38px] flex-1 rounded-lg px-3 text-xs font-semibold ${
                      calcTab === 'beton' ? 'bg-white text-blue-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Béton & Acier
                  </button>
                  <button
                    type="button"
                    onClick={() => setCalcTab('maconnerie')}
                    className={`min-h-[38px] flex-1 rounded-lg px-3 text-xs font-semibold ${
                      calcTab === 'maconnerie' ? 'bg-white text-blue-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Maçonnerie (Agglos)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCalcTab('carrelage_peinture')}
                    className={`min-h-[38px] flex-1 rounded-lg px-3 text-xs font-semibold ${
                      calcTab === 'carrelage_peinture' ? 'bg-white text-blue-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Carrelage & Peinture
                  </button>
                </div>

                {calcTab === 'beton' && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="text-xs font-medium text-slate-700">
                      Longueur (m)
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={concreteForm.lengthM}
                        onChange={(e) => setConcreteForm({ ...concreteForm, lengthM: Number(e.target.value) })}
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm tabular-nums"
                      />
                    </label>
                    <label className="text-xs font-medium text-slate-700">
                      Largeur (m)
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={concreteForm.widthM}
                        onChange={(e) => setConcreteForm({ ...concreteForm, widthM: Number(e.target.value) })}
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm tabular-nums"
                      />
                    </label>
                    <label className="text-xs font-medium text-slate-700">
                      Épaisseur / Hauteur (cm)
                      <input
                        type="number"
                        step="1"
                        min="0"
                        value={concreteForm.thicknessCm}
                        onChange={(e) => setConcreteForm({ ...concreteForm, thicknessCm: Number(e.target.value) })}
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm tabular-nums"
                      />
                    </label>
                    <label className="text-xs font-medium text-slate-700">
                      Dosage ciment (kg/m³)
                      <select
                        value={concreteForm.dosageKgPerM3}
                        onChange={(e) => setConcreteForm({ ...concreteForm, dosageKgPerM3: Number(e.target.value) })}
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
                      >
                        <option value={250}>250 kg/m³ (Béton de propreté)</option>
                        <option value={300}>300 kg/m³ (Fondations courantes)</option>
                        <option value={350}>350 kg/m³ (Dalles / Poteaux / Poutres)</option>
                        <option value={400}>400 kg/m³ (Ouvrages fortement sollicités)</option>
                      </select>
                    </label>
                    <label className="text-xs font-medium text-slate-700 sm:col-span-2">
                      Ratio acier estimé (kg/m³, 0 si béton non armé)
                      <input
                        type="number"
                        min="0"
                        value={concreteForm.steelRatioKgPerM3}
                        onChange={(e) => setConcreteForm({ ...concreteForm, steelRatioKgPerM3: Number(e.target.value) })}
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm tabular-nums"
                      />
                    </label>
                  </div>
                )}

                {calcTab === 'maconnerie' && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="text-xs font-medium text-slate-700">
                      Longueur totale des murs (m)
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={masonryForm.lengthM}
                        onChange={(e) => setMasonryForm({ ...masonryForm, lengthM: Number(e.target.value) })}
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm tabular-nums"
                      />
                    </label>
                    <label className="text-xs font-medium text-slate-700">
                      Hauteur sous dalle (m)
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={masonryForm.heightM}
                        onChange={(e) => setMasonryForm({ ...masonryForm, heightM: Number(e.target.value) })}
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm tabular-nums"
                      />
                    </label>
                    <label className="text-xs font-medium text-slate-700">
                      Surface ouvertures portes/fenêtres (m²)
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={masonryForm.openingsAreaM2}
                        onChange={(e) => setMasonryForm({ ...masonryForm, openingsAreaM2: Number(e.target.value) })}
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm tabular-nums"
                      />
                    </label>
                    <label className="text-xs font-medium text-slate-700">
                      Type d’agglo / parpaing
                      <select
                        value={masonryForm.blockType}
                        onChange={(e) =>
                          setMasonryForm({
                            ...masonryForm,
                            blockType: e.target.value === '20x20x40' ? '20x20x40' : '15x20x40',
                          })
                        }
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
                      >
                        <option value="15x20x40">Agglo 15 × 20 × 40 cm</option>
                        <option value="20x20x40">Agglo 20 × 20 × 40 cm</option>
                      </select>
                    </label>
                  </div>
                )}

                {calcTab === 'carrelage_peinture' && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="text-xs font-medium text-slate-700">
                      Surface sol à carreler (m²)
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        value={finishForm.floorAreaM2}
                        onChange={(e) => setFinishForm({ ...finishForm, floorAreaM2: Number(e.target.value) })}
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm tabular-nums"
                      />
                    </label>
                    <label className="text-xs font-medium text-slate-700">
                      Surface par carton de carreaux (m²)
                      <input
                        type="number"
                        step="0.01"
                        min="0.1"
                        value={finishForm.tileBoxAreaM2}
                        onChange={(e) => setFinishForm({ ...finishForm, tileBoxAreaM2: Number(e.target.value) })}
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm tabular-nums"
                      />
                    </label>
                    <label className="text-xs font-medium text-slate-700">
                      Surface murs à peindre (m²)
                      <input
                        type="number"
                        step="1"
                        min="0"
                        value={finishForm.wallAreaM2}
                        onChange={(e) => setFinishForm({ ...finishForm, wallAreaM2: Number(e.target.value) })}
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm tabular-nums"
                      />
                    </label>
                    <label className="text-xs font-medium text-slate-700">
                      Nombre de couches peinture
                      <input
                        type="number"
                        min="1"
                        max="5"
                        value={finishForm.paintCoats}
                        onChange={(e) => setFinishForm({ ...finishForm, paintCoats: Number(e.target.value) })}
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm tabular-nums"
                      />
                    </label>
                  </div>
                )}

                <button
                  type="button"
                  onClick={runCalculation}
                  className="mt-5 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-semibold text-white hover:bg-blue-800"
                >
                  <Calculator className="h-4 w-4" />
                  <span>Calculer hors ligne & Enregistrer</span>
                </button>
              </div>

              <div className="space-y-4">
                {lastCalcResult ? (
                  <div className="rounded-2xl border border-blue-200 bg-white p-5">
                    <h3 className="text-sm font-bold text-blue-950">{lastCalcResult.title}</h3>
                    <div className="mt-3 divide-y divide-slate-100">
                      {lastCalcResult.results.map((r) => (
                        <div key={r.label} className="flex items-center justify-between py-2 text-xs">
                          <span className="text-slate-600">{r.label}</span>
                          <span className="font-bold text-slate-900 tabular-nums">{r.value}</span>
                        </div>
                      ))}
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => createDevisFromCalc(lastCalcResult)}
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-orange-500 px-4 text-xs font-semibold text-white hover:bg-orange-600"
                      >
                        <FilePlus2 className="h-4 w-4" />
                        <span>Créer un Devis avec ces matériaux</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onAskAi(
                            `Vérifie techniquement ce calcul BTP et propose des conseils de mise en œuvre :\n${lastCalcResult.title}\n${lastCalcResult.results.map((r) => `- ${r.label} : ${r.value}`).join('\n')}`
                          )
                        }
                        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 text-xs font-semibold text-blue-800 hover:bg-blue-100"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Analyser avec MYSAN IA</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
                    Lancez un calcul à gauche pour obtenir le métré détaillé et l’injecter en 1 clic dans un Devis.
                  </div>
                )}

                {activeCalcs.length > 0 && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <h4 className="mb-2 text-xs font-bold text-slate-700">
                      Historique des calculs ({activeCalcs.length})
                    </h4>
                    <div className="max-h-56 space-y-2 overflow-y-auto">
                      {activeCalcs.slice(0, 10).map((c) => (
                        <div
                          key={c.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2"
                        >
                          <button
                            type="button"
                            onClick={() => setLastCalcResult(c)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <div className="truncate text-xs font-semibold text-slate-900">{c.title}</div>
                            <div className="truncate text-[11px] text-slate-500">{c.summary}</div>
                          </button>
                          <button
                            type="button"
                            onClick={() => createDevisFromCalc(c)}
                            className="shrink-0 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-blue-700 border border-slate-200 hover:bg-blue-50"
                          >
                            Devis
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: CHANTIERS */}
          {tab === 'projects' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1">
                  {[
                    { id: 'all', label: 'Tous' },
                    { id: 'en_cours', label: 'En cours' },
                    { id: 'planifie', label: 'Planifiés' },
                    { id: 'termine', label: 'Terminés' },
                  ].map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setProjectStatusFilter(st.id)}
                      className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold ${
                        projectStatusFilter === st.id ? 'bg-blue-700 text-white' : 'text-slate-600'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setEditingProject({
                      id: makeId('prj'),
                      name: '',
                      clientId: activeClients[0]?.id || '',
                      clientName: activeClients[0]?.name || '',
                      location: '',
                      status: 'en_cours',
                      progress: 15,
                      budgetEstimate: 0,
                      startDate: new Date().toISOString().slice(0, 10),
                      notes: '',
                      updatedAt: nowIso(),
                    })
                  }
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-700 px-4 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  <Hammer className="h-4 w-4" />
                  <span>Nouveau chantier</span>
                </button>
              </div>

              {activeProjects.filter((p) => projectStatusFilter === 'all' || p.status === projectStatusFilter).length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
                  Aucun chantier enregistré dans cette catégorie.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {activeProjects
                    .filter((p) => projectStatusFilter === 'all' || p.status === projectStatusFilter)
                    .map((prj) => (
                      <div key={prj.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="truncate text-sm font-bold text-slate-900">{prj.name}</h3>
                            <p className="mt-0.5 text-xs text-slate-600">
                              {prj.clientName || 'Client non lié'} · {prj.location || 'Lieu non précisé'}
                            </p>
                          </div>
                          <span className="text-xs font-bold text-orange-600 tabular-nums">{prj.progress}%</span>
                        </div>
                        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-blue-700"
                            style={{ width: `${prj.progress}%` }}
                          />
                        </div>
                        <div className="mt-3 flex items-center justify-between text-xs text-slate-600">
                          <span className="tabular-nums">
                            Budget : {formatMoney(prj.budgetEstimate, config.currency)}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setEditingProject(prj)}
                              className="min-h-[34px] rounded-lg px-2.5 font-medium text-blue-700 hover:bg-blue-50"
                            >
                              Modifier
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteProject(prj.id)}
                              className="min-h-[34px] rounded-lg px-2 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: CLIENTS */}
          {tab === 'clients' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[220px] max-w-md">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Rechercher un client par nom ou téléphone…"
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white pr-3 pl-9 text-xs text-slate-900 outline-none focus:border-blue-600"
                  />
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setEditingClient({
                      id: makeId('cli'),
                      name: '',
                      phone: '',
                      email: '',
                      address: '',
                      ninea: '',
                      notes: '',
                      updatedAt: nowIso(),
                    })
                  }
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-700 px-4 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  <Plus className="h-4 w-4" />
                  <span>Nouveau client</span>
                </button>
              </div>

              {activeClients.filter(
                (c) =>
                  !searchQuery.trim() ||
                  c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  c.phone.toLowerCase().includes(searchQuery.toLowerCase())
              ).length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
                  Aucun client enregistré.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {activeClients
                    .filter(
                      (c) =>
                        !searchQuery.trim() ||
                        c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        c.phone.toLowerCase().includes(searchQuery.toLowerCase())
                    )
                    .map((cli) => (
                      <div key={cli.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="truncate text-sm font-bold text-slate-900">{cli.name}</h3>
                            <p className="mt-1 text-xs text-slate-600">
                              {cli.phone || 'Téléphone non renseigné'}
                              {cli.email ? ` · ${cli.email}` : ''}
                            </p>
                            {cli.address && <p className="mt-0.5 text-xs text-slate-500">{cli.address}</p>}
                          </div>
                          <div className="flex flex-wrap items-center gap-1">
                            {adminToken && (
                              <button
                                type="button"
                                onClick={() => {
                                  setAccessClientTarget(cli);
                                  setAccessPasscode('');
                                }}
                                className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold ${
                                  clientAccessMap[cli.id]?.configured
                                    ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                    : 'bg-orange-50 text-orange-800 hover:bg-orange-100'
                                }`}
                              >
                                <KeyRound className="h-3.5 w-3.5" />
                                <span>{clientAccessMap[cli.id]?.configured ? 'Accès actif' : 'Code Client'}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setEditingClient(cli)}
                              className="min-h-[36px] rounded-lg px-2.5 text-xs font-medium text-blue-700 hover:bg-blue-50"
                            >
                              Modifier
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteClient(cli.id)}
                              className="min-h-[36px] rounded-lg px-2 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        {cli.gpsConsentGranted && typeof cli.gpsLat === 'number' && typeof cli.gpsLng === 'number' && (
                          <div className="mt-2 flex items-center gap-1.5 text-[11px] text-emerald-800">
                            <MapPin className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">
                              GPS autorisé : {cli.gpsAddress || `${cli.gpsLat.toFixed(5)}, ${cli.gpsLng.toFixed(5)}`}
                            </span>
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: CONTRATS */}
          {tab === 'contracts' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-slate-900">Contrats BTP ({activeContracts.length})</h3>
                <button
                  type="button"
                  onClick={() =>
                    setEditingContract({
                      id: makeId('ctr'),
                      number: `CTR-${new Date().getFullYear()}-${String(activeContracts.length + 1).padStart(3, '0')}`,
                      title: '',
                      clientId: activeClients[0]?.id || '',
                      clientName: activeClients[0]?.name || '',
                      projectId: activeProjects[0]?.id || '',
                      projectName: activeProjects[0]?.name || '',
                      amount: 0,
                      startDate: new Date().toISOString().slice(0, 10),
                      endDate: '',
                      status: 'brouillon',
                      signedBy: config.signature,
                      terms: 'Exécution des travaux selon devis validé et règles de l’art.',
                      updatedAt: nowIso(),
                    })
                  }
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-700 px-4 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  <Plus className="h-4 w-4" />
                  <span>Nouveau contrat</span>
                </button>
              </div>

              {activeContracts.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
                  Aucun contrat enregistré pour le moment.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3">
                  {activeContracts.map((ct) => (
                    <div
                      key={ct.id}
                      className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono font-bold text-blue-800">{ct.number}</span>
                          <span>·</span>
                          <span className="capitalize">{ct.status}</span>
                          {ct.startDate && <span>· Début {ct.startDate}</span>}
                        </div>
                        <h4 className="mt-0.5 truncate text-sm font-bold text-slate-900">{ct.title}</h4>
                        <p className="text-xs text-slate-600">
                          Client : {ct.clientName || 'Non lié'}
                          {ct.projectName ? ` · Chantier : ${ct.projectName}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-display text-sm font-extrabold text-slate-900 tabular-nums">
                          {formatMoney(ct.amount, config.currency)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setEditingContract(ct)}
                          className="min-h-[36px] rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-blue-700 hover:bg-blue-50"
                        >
                          Modifier
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteContract(ct.id)}
                          className="min-h-[36px] rounded-lg px-2 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: PAIEMENTS */}
          {tab === 'payments' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-slate-900">Historique des Paiements ({activePayments.length})</h3>
                <button
                  type="button"
                  onClick={() =>
                    setEditingPayment({
                      id: makeId('pay'),
                      reference: `PAY-${new Date().getFullYear()}-${String(activePayments.length + 1).padStart(3, '0')}`,
                      clientId: activeClients[0]?.id || '',
                      clientName: activeClients[0]?.name || '',
                      documentId: activeDocs.find((d) => d.docType === 'facture')?.id || '',
                      documentNumber: activeDocs.find((d) => d.docType === 'facture')?.number || '',
                      projectId: activeProjects[0]?.id || '',
                      projectName: activeProjects[0]?.name || '',
                      amount: 0,
                      paymentDate: new Date().toISOString().slice(0, 10),
                      method: 'wave',
                      notes: '',
                      updatedAt: nowIso(),
                    })
                  }
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <Plus className="h-4 w-4" />
                  <span>Enregistrer un paiement</span>
                </button>
              </div>

              {activePayments.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
                  Aucun paiement enregistré.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3">
                  {activePayments.map((pm) => (
                    <div
                      key={pm.id}
                      className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono font-bold text-emerald-700">{pm.reference}</span>
                          <span>·</span>
                          <span>{pm.paymentDate}</span>
                          <span>·</span>
                          <span className="uppercase">{pm.method}</span>
                        </div>
                        <div className="mt-0.5 text-sm font-bold text-slate-900">
                          {pm.clientName || 'Client non lié'}
                          {pm.documentNumber ? ` · Facture ${pm.documentNumber}` : ''}
                        </div>
                        {pm.notes && <div className="text-xs text-slate-500">{pm.notes}</div>}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-display text-sm font-extrabold text-emerald-700 tabular-nums">
                          {formatMoney(pm.amount, config.currency)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setEditingPayment(pm)}
                          className="min-h-[36px] rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-blue-700 hover:bg-blue-50"
                        >
                          Modifier
                        </button>
                        <button
                          type="button"
                          onClick={() => deletePayment(pm.id)}
                          className="min-h-[36px] rounded-lg px-2 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: CARTE GPS CHANTIERS */}
          {tab === 'map' && (
            <div className="space-y-4">
              <SiteLocationMap
                markers={mapMarkers}
                companyAddress={config.companyAddress}
                companyName={config.companyName}
                allowAddressSearch={true}
                allowGpsCapture={true}
                heightClass="h-[380px]"
              />
            </div>
          )}
        </div>
      </div>

      {/* CLIENT MODAL */}
      {editingClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveClient(editingClient);
            }}
            className="w-full max-w-lg space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Fiche Client</h3>
              <button type="button" onClick={() => setEditingClient(null)} className="p-2 text-slate-500">
                <X className="h-5 w-5" />
              </button>
            </div>
            <input
              required
              placeholder="Nom complet ou Entreprise *"
              value={editingClient.name}
              onChange={(e) => setEditingClient({ ...editingClient, name: e.target.value })}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                placeholder="Téléphone"
                value={editingClient.phone}
                onChange={(e) => setEditingClient({ ...editingClient, phone: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
              />
              <input
                type="email"
                placeholder="Email"
                value={editingClient.email}
                onChange={(e) => setEditingClient({ ...editingClient, email: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
              />
            </div>
            <input
              placeholder="Adresse / Quartier / Ville"
              value={editingClient.address}
              onChange={(e) => setEditingClient({ ...editingClient, address: e.target.value })}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                placeholder="Code client (ex. CLI-001)"
                value={editingClient.clientCode || ''}
                onChange={(e) => setEditingClient({ ...editingClient, clientCode: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
              />
              <input
                placeholder="NINEA / RC (optionnel)"
                value={editingClient.ninea}
                onChange={(e) => setEditingClient({ ...editingClient, ninea: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
              />
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700">Position GPS client (sur autorisation uniquement)</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={gpsCaptureLoading}
                    onClick={() =>
                      captureConsentGps((lat, lng, addr) =>
                        setEditingClient((prev) =>
                          prev
                            ? {
                                ...prev,
                                gpsConsentGranted: true,
                                gpsLat: lat,
                                gpsLng: lng,
                                gpsAddress: addr || prev.gpsAddress,
                                address: prev.address || addr || prev.address,
                              }
                            : prev
                        )
                      )
                    }
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-orange-500 px-2.5 text-[11px] font-semibold text-white hover:bg-orange-600 disabled:opacity-60"
                  >
                    <LocateFixed className="h-3.5 w-3.5" />
                    <span>{gpsCaptureLoading ? 'Détection…' : 'Capturer GPS (avec accord)'}</span>
                  </button>
                  {editingClient.gpsConsentGranted && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditingClient({
                          ...editingClient,
                          gpsConsentGranted: false,
                          gpsLat: undefined,
                          gpsLng: undefined,
                          gpsAddress: undefined,
                        })
                      }
                      className="min-h-[34px] rounded-lg border border-red-200 bg-white px-2 text-[11px] font-semibold text-red-700"
                    >
                      Effacer GPS
                    </button>
                  )}
                </div>
              </div>
              {editingClient.gpsConsentGranted && typeof editingClient.gpsLat === 'number' && typeof editingClient.gpsLng === 'number' && (
                <div className="text-[11px] text-emerald-800">
                  GPS : {editingClient.gpsLat.toFixed(5)}, {editingClient.gpsLng.toFixed(5)}
                  {editingClient.gpsAddress ? ` — ${editingClient.gpsAddress}` : ''}
                </div>
              )}
            </div>
            <textarea
              rows={2}
              placeholder="Notes"
              value={editingClient.notes}
              onChange={(e) => setEditingClient({ ...editingClient, notes: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingClient(null)}
                className="min-h-[44px] rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-700"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-blue-700 px-5 text-xs font-semibold text-white"
              >
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CLIENT PORTAL ACCESS CODE MODAL */}
      {accessClientTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={(e) => void handleSaveClientAccessCode(e)}
            className="w-full max-w-md space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Accès Espace Client</h3>
              <button type="button" onClick={() => setAccessClientTarget(null)} className="p-2 text-slate-500">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Client : <strong>{accessClientTarget.name}</strong> ({accessClientTarget.email || accessClientTarget.phone || accessClientTarget.clientCode || accessClientTarget.id})
            </p>
            <label className="block text-xs font-medium text-slate-700">
              Nouveau code d’accès secret (6 caractères minimum)
              <input
                type="password"
                required
                minLength={6}
                value={accessPasscode}
                onChange={(e) => setAccessPasscode(e.target.value)}
                placeholder="Ex. Mysan2026!"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
              />
            </label>
            <div className="flex items-center justify-between gap-2 pt-2">
              {clientAccessMap[accessClientTarget.id]?.configured ? (
                <button
                  type="button"
                  onClick={() => void handleRevokeClientAccess(accessClientTarget.id)}
                  className="min-h-[42px] rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700"
                >
                  Révoquer l’accès
                </button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAccessClientTarget(null)}
                  className="min-h-[42px] rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-700"
                >
                  Fermer
                </button>
                <button
                  type="submit"
                  disabled={accessSaving}
                  className="min-h-[42px] rounded-xl bg-blue-700 px-4 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {accessSaving ? 'Enregistrement…' : 'Activer le code'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* PROJECT MODAL */}
      {editingProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveProject(editingProject);
            }}
            className="w-full max-w-lg space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Fiche Chantier</h3>
              <button type="button" onClick={() => setEditingProject(null)} className="p-2 text-slate-500">
                <X className="h-5 w-5" />
              </button>
            </div>
            <input
              required
              placeholder="Nom du chantier *"
              value={editingProject.name}
              onChange={(e) => setEditingProject({ ...editingProject, name: e.target.value })}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <select
                value={editingProject.clientId}
                onChange={(e) => setEditingProject({ ...editingProject, clientId: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
              >
                <option value="">-- Client associé --</option>
                {activeClients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                placeholder="Localisation"
                value={editingProject.location}
                onChange={(e) => setEditingProject({ ...editingProject, location: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
              />
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700">Coordonnées GPS chantier (sur autorisation)</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={gpsCaptureLoading}
                    onClick={() =>
                      captureConsentGps((lat, lng, addr) =>
                        setEditingProject((prev) =>
                          prev
                            ? {
                                ...prev,
                                gpsConsentGranted: true,
                                gpsLat: lat,
                                gpsLng: lng,
                                gpsAddress: addr || prev.gpsAddress,
                                location: prev.location || addr || prev.location,
                              }
                            : prev
                        )
                      )
                    }
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-orange-500 px-2.5 text-[11px] font-semibold text-white hover:bg-orange-600 disabled:opacity-60"
                  >
                    <LocateFixed className="h-3.5 w-3.5" />
                    <span>{gpsCaptureLoading ? 'Détection…' : 'Localiser GPS chantier'}</span>
                  </button>
                  {editingProject.gpsConsentGranted && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditingProject({
                          ...editingProject,
                          gpsConsentGranted: false,
                          gpsLat: undefined,
                          gpsLng: undefined,
                          gpsAddress: undefined,
                        })
                      }
                      className="min-h-[34px] rounded-lg border border-red-200 bg-white px-2 text-[11px] font-semibold text-red-700"
                    >
                      Effacer GPS
                    </button>
                  )}
                </div>
              </div>
              {editingProject.gpsConsentGranted &&
                typeof editingProject.gpsLat === 'number' &&
                typeof editingProject.gpsLng === 'number' && (
                  <div className="text-[11px] text-emerald-800">
                    GPS : {editingProject.gpsLat.toFixed(5)}, {editingProject.gpsLng.toFixed(5)}
                    {editingProject.gpsAddress ? ` — ${editingProject.gpsAddress}` : ''}
                  </div>
                )}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <select
                value={editingProject.status}
                onChange={(e) =>
                  setEditingProject({
                    ...editingProject,
                    status: e.target.value as BtpProject['status'],
                  })
                }
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
              >
                <option value="planifie">Planifié</option>
                <option value="en_cours">En cours</option>
                <option value="en_pause">En pause</option>
                <option value="termine">Terminé</option>
              </select>
              <input
                type="number"
                min="0"
                max="100"
                placeholder="Avancement %"
                value={editingProject.progress}
                onChange={(e) => setEditingProject({ ...editingProject, progress: Number(e.target.value) })}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm tabular-nums"
              />
              <input
                type="number"
                min="0"
                placeholder={`Budget (${config.currency})`}
                value={editingProject.budgetEstimate}
                onChange={(e) => setEditingProject({ ...editingProject, budgetEstimate: Number(e.target.value) })}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm tabular-nums"
              />
            </div>
            <textarea
              rows={2}
              placeholder="Journal / Notes techniques"
              value={editingProject.notes}
              onChange={(e) => setEditingProject({ ...editingProject, notes: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingProject(null)}
                className="min-h-[44px] rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-700"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-blue-700 px-5 text-xs font-semibold text-white"
              >
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CONTRACT MODAL */}
      {editingContract && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveContract(editingContract);
            }}
            className="w-full max-w-lg space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Fiche Contrat BTP</h3>
              <button type="button" onClick={() => setEditingContract(null)} className="p-2 text-slate-500">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                required
                placeholder="Numéro contrat"
                value={editingContract.number}
                onChange={(e) => setEditingContract({ ...editingContract, number: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-mono"
              />
              <select
                value={editingContract.status}
                onChange={(e) =>
                  setEditingContract({ ...editingContract, status: e.target.value as BtpContract['status'] })
                }
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
              >
                <option value="brouillon">Brouillon</option>
                <option value="signe">Signé</option>
                <option value="en_cours">En cours</option>
                <option value="termine">Terminé</option>
                <option value="resilie">Résilié</option>
              </select>
            </div>
            <input
              required
              placeholder="Intitulé du contrat *"
              value={editingContract.title}
              onChange={(e) => setEditingContract({ ...editingContract, title: e.target.value })}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <select
                value={editingContract.clientId}
                onChange={(e) => setEditingContract({ ...editingContract, clientId: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
              >
                <option value="">-- Client --</option>
                {activeClients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={editingContract.projectId}
                onChange={(e) => setEditingContract({ ...editingContract, projectId: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
              >
                <option value="">-- Chantier --</option>
                {activeProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                type="number"
                min="0"
                placeholder={`Montant (${config.currency})`}
                value={editingContract.amount}
                onChange={(e) => setEditingContract({ ...editingContract, amount: Number(e.target.value) })}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm tabular-nums"
              />
              <input
                type="date"
                value={editingContract.startDate}
                onChange={(e) => setEditingContract({ ...editingContract, startDate: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
              />
              <input
                type="date"
                value={editingContract.endDate}
                onChange={(e) => setEditingContract({ ...editingContract, endDate: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
              />
            </div>
            <textarea
              rows={3}
              placeholder="Clauses et conditions du contrat"
              value={editingContract.terms}
              onChange={(e) => setEditingContract({ ...editingContract, terms: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingContract(null)}
                className="min-h-[44px] rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-700"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-blue-700 px-5 text-xs font-semibold text-white"
              >
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* PAYMENT MODAL */}
      {editingPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              savePayment(editingPayment);
            }}
            className="w-full max-w-lg space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Enregistrer un Paiement</h3>
              <button type="button" onClick={() => setEditingPayment(null)} className="p-2 text-slate-500">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                required
                placeholder="Référence paiement"
                value={editingPayment.reference}
                onChange={(e) => setEditingPayment({ ...editingPayment, reference: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-mono"
              />
              <input
                type="date"
                value={editingPayment.paymentDate}
                onChange={(e) => setEditingPayment({ ...editingPayment, paymentDate: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <select
                value={editingPayment.clientId}
                onChange={(e) => setEditingPayment({ ...editingPayment, clientId: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
              >
                <option value="">-- Client --</option>
                {activeClients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={editingPayment.documentId}
                onChange={(e) => setEditingPayment({ ...editingPayment, documentId: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
              >
                <option value="">-- Facture / Devis associé --</option>
                {activeDocs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.number} · {d.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="number"
                required
                min="0"
                placeholder={`Montant (${config.currency})`}
                value={editingPayment.amount}
                onChange={(e) => setEditingPayment({ ...editingPayment, amount: Number(e.target.value) })}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm tabular-nums"
              />
              <select
                value={editingPayment.method}
                onChange={(e) =>
                  setEditingPayment({ ...editingPayment, method: e.target.value as BtpPayment['method'] })
                }
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
              >
                <option value="wave">Wave</option>
                <option value="orange_money">Orange Money</option>
                <option value="especes">Espèces</option>
                <option value="virement">Virement bancaire</option>
                <option value="cheque">Chèque</option>
              </select>
            </div>
            <textarea
              rows={2}
              placeholder="Notes / Reçu"
              value={editingPayment.notes}
              onChange={(e) => setEditingPayment({ ...editingPayment, notes: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingPayment(null)}
                className="min-h-[44px] rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-700"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-emerald-600 px-5 text-xs font-semibold text-white"
              >
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* DOCUMENT EDITOR MODAL (DEVIS / FACTURE) */}
      {editingDoc && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 sm:items-center sm:p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveDocument(editingDoc);
            }}
            className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-xl sm:rounded-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 className="text-base font-bold text-slate-900">
                {editingDoc.docType === 'facture' ? 'Éditeur Facture' : 'Éditeur Devis'} · {editingDoc.number}
              </h3>
              <button type="button" onClick={() => setEditingDoc(null)} className="p-2 text-slate-500">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  required
                  placeholder="Objet des travaux *"
                  value={editingDoc.title}
                  onChange={(e) => setEditingDoc({ ...editingDoc, title: e.target.value })}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm sm:col-span-2"
                />
                <input
                  placeholder="Numéro"
                  value={editingDoc.number}
                  onChange={(e) => setEditingDoc({ ...editingDoc, number: e.target.value })}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-mono"
                />
                <select
                  value={editingDoc.status}
                  onChange={(e) =>
                    setEditingDoc({ ...editingDoc, status: e.target.value as BtpDocument['status'] })
                  }
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
                >
                  <option value="brouillon">Brouillon</option>
                  <option value="envoye">Envoyé</option>
                  <option value="accepte">Accepté</option>
                  <option value="partiel">Paiement partiel</option>
                  <option value="paye">Payé</option>
                  <option value="annule">Annulé</option>
                </select>

                <select
                  value={editingDoc.clientId}
                  onChange={(e) => setEditingDoc({ ...editingDoc, clientId: e.target.value })}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
                >
                  <option value="">-- Sélectionner un client --</option>
                  {activeClients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>

                <input
                  placeholder="Ou nom client direct"
                  value={editingDoc.clientName}
                  onChange={(e) => setEditingDoc({ ...editingDoc, clientName: e.target.value, clientId: '' })}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
                />
              </div>

              {/* Line Items */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">Lignes du document</span>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingDoc({
                        ...editingDoc,
                        items: [
                          ...editingDoc.items,
                          { id: makeId('li'), description: '', unit: 'u', quantity: 1, unitPrice: 0 },
                        ],
                      })
                    }
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-blue-50 px-3 text-xs font-semibold text-blue-800 hover:bg-blue-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Ajouter ligne</span>
                  </button>
                </div>

                {editingDoc.items.map((item, idx) => (
                  <div
                    key={item.id}
                    className="grid grid-cols-12 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2"
                  >
                    <input
                      required
                      placeholder="Désignation"
                      value={item.description}
                      onChange={(e) => {
                        const next = editingDoc.items.slice();
                        next[idx] = { ...item, description: e.target.value };
                        setEditingDoc({ ...editingDoc, items: next });
                      }}
                      className="col-span-12 min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs sm:col-span-5"
                    />
                    <input
                      placeholder="Unité"
                      value={item.unit}
                      onChange={(e) => {
                        const next = editingDoc.items.slice();
                        next[idx] = { ...item, unit: e.target.value };
                        setEditingDoc({ ...editingDoc, items: next });
                      }}
                      className="col-span-3 min-h-[40px] rounded-lg border border-slate-200 bg-white px-2 text-xs sm:col-span-2"
                    />
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="Qté"
                      value={item.quantity}
                      onChange={(e) => {
                        const next = editingDoc.items.slice();
                        next[idx] = { ...item, quantity: Number(e.target.value) };
                        setEditingDoc({ ...editingDoc, items: next });
                      }}
                      className="col-span-4 min-h-[40px] rounded-lg border border-slate-200 bg-white px-2 text-xs tabular-nums sm:col-span-2"
                    />
                    <input
                      type="number"
                      min="0"
                      placeholder="P.U."
                      value={item.unitPrice}
                      onChange={(e) => {
                        const next = editingDoc.items.slice();
                        next[idx] = { ...item, unitPrice: Number(e.target.value) };
                        setEditingDoc({ ...editingDoc, items: next });
                      }}
                      className="col-span-4 min-h-[40px] rounded-lg border border-slate-200 bg-white px-2 text-xs tabular-nums sm:col-span-2"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setEditingDoc({
                          ...editingDoc,
                          items: editingDoc.items.filter((_, i) => i !== idx),
                        })
                      }
                      className="col-span-1 flex min-h-[38px] items-center justify-center rounded-lg text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="text-xs font-medium text-slate-700">
                  Remise (%)
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={editingDoc.discountPercent}
                    onChange={(e) => setEditingDoc({ ...editingDoc, discountPercent: Number(e.target.value) })}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm tabular-nums"
                  />
                </label>
                <label className="text-xs font-medium text-slate-700">
                  TVA (%)
                  <input
                    type="number"
                    min="0"
                    max="50"
                    value={editingDoc.tvaPercent}
                    onChange={(e) => setEditingDoc({ ...editingDoc, tvaPercent: Number(e.target.value) })}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm tabular-nums"
                  />
                </label>
                <label className="text-xs font-medium text-slate-700">
                  Acompte / Payé ({config.currency})
                  <input
                    type="number"
                    min="0"
                    value={editingDoc.paidAmount}
                    onChange={(e) => setEditingDoc({ ...editingDoc, paidAmount: Number(e.target.value) })}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm tabular-nums"
                  />
                </label>
              </div>

              <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3 text-xs text-slate-800 tabular-nums">
                {(() => {
                  const tot = computeDocumentTotals(editingDoc);
                  return (
                    <div className="flex flex-wrap justify-between gap-2 font-semibold">
                      <span>HT net : {formatMoney(tot.netHt, config.currency)}</span>
                      <span>TVA : {formatMoney(tot.tva, config.currency)}</span>
                      <span className="text-blue-900">TTC : {formatMoney(tot.ttc, config.currency)}</span>
                    </div>
                  );
                })()}
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button
                type="button"
                onClick={() => setEditingDoc(null)}
                className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-blue-700 px-5 text-xs font-semibold text-white"
              >
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* PRINTABLE / SHAREABLE PRO DOCUMENT MODAL */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-6">
          <div className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 print:hidden">
              <span className="text-sm font-bold text-slate-900">Aperçu professionnel</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void shareDocSummary(previewDoc)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>Partager</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-blue-700 px-3 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Imprimer / PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 text-slate-900">
              <div className="flex flex-col justify-between gap-4 border-b-2 border-[#0044A0] pb-4 sm:flex-row sm:items-center">
                <div className="flex items-start gap-4">
                  <div className="h-20 w-28 shrink-0 overflow-hidden rounded-xl border border-[#0044A0] bg-[#0044A0] p-1">
                    <MysanOfficialLogo compact className="h-full w-full" />
                  </div>
                  <div>
                    <h2 className="font-display text-xl font-extrabold text-[#0044A0]">{config.companyName}</h2>
                    <p className="text-xs font-semibold text-slate-700">{config.signature}</p>
                    <p className="mt-1 text-xs text-slate-600">{config.companyAddress}</p>
                    <p className="text-xs text-slate-600">
                      {config.companyPhone ? `${config.companyPhone} · ` : ''}{config.companyEmail}
                    </p>
                    <p className="text-xs text-slate-500">
                      {config.companyWebsite} · RCCM : {config.companyRccm} · NINEA : {config.companyNinea}
                    </p>
                  </div>
                </div>
                <div className="text-left sm:text-right">
                  <div className="font-display text-lg font-extrabold text-[#D97706]">
                    {previewDoc.docType === 'facture' ? 'FACTURE' : 'DEVIS'}
                  </div>
                  <div className="font-mono text-sm font-bold text-[#0044A0]">{previewDoc.number}</div>
                  <div className="mt-1 text-xs text-slate-600">Date : {previewDoc.issueDate}</div>
                  <div className="mt-2 text-xs font-semibold">
                    Client : {previewDoc.clientName || 'Non renseigné'}
                  </div>
                </div>
              </div>

              <div className="mt-4 text-sm font-bold">{previewDoc.title}</div>

              <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-xs tabular-nums">
                  <thead className="bg-slate-100">
                    <tr>
                      <th className="px-3 py-2 text-left font-semibold">Désignation</th>
                      <th className="px-3 py-2 text-right font-semibold">Qté</th>
                      <th className="px-3 py-2 text-left font-semibold">Unité</th>
                      <th className="px-3 py-2 text-right font-semibold">P.U.</th>
                      <th className="px-3 py-2 text-right font-semibold">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previewDoc.items.map((it) => (
                      <tr key={it.id}>
                        <td className="px-3 py-2">{it.description}</td>
                        <td className="px-3 py-2 text-right">{it.quantity}</td>
                        <td className="px-3 py-2">{it.unit}</td>
                        <td className="px-3 py-2 text-right">{formatMoney(it.unitPrice, config.currency)}</td>
                        <td className="px-3 py-2 text-right font-semibold">
                          {formatMoney(it.quantity * it.unitPrice, config.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {(() => {
                const tot = computeDocumentTotals(previewDoc);
                return (
                  <div className="mt-4 flex flex-col items-end space-y-1 text-xs tabular-nums">
                    <div>Total HT net : {formatMoney(tot.netHt, config.currency)}</div>
                    <div>TVA ({previewDoc.tvaPercent}%) : {formatMoney(tot.tva, config.currency)}</div>
                    <div className="text-base font-extrabold text-blue-900">
                      TOTAL TTC : {formatMoney(tot.ttc, config.currency)}
                    </div>
                    {previewDoc.paidAmount > 0 && (
                      <div className="text-slate-600">
                        Payé : {formatMoney(previewDoc.paidAmount, config.currency)} · Reste :{' '}
                        {formatMoney(tot.remaining, config.currency)}
                      </div>
                    )}
                  </div>
                );
              })()}

              {previewDoc.notes && (
                <div className="mt-6 border-t border-slate-100 pt-3 text-xs whitespace-pre-wrap text-slate-600">
                  {previewDoc.notes}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
