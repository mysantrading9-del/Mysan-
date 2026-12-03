import type { BtpCalculation, BtpDocument, BtpStorePayload } from '../types';

const BTP_LOCAL_KEY = 'mysan_btp_store_v2';
const BTP_DIRTY_KEY = 'mysan_btp_pending_sync_v2';

export function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function loadLocalBtpStore(): BtpStorePayload {
  try {
    const raw = localStorage.getItem(BTP_LOCAL_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<BtpStorePayload>;
      return {
        clients: Array.isArray(parsed.clients) ? parsed.clients : [],
        projects: Array.isArray(parsed.projects) ? parsed.projects : [],
        documents: Array.isArray(parsed.documents) ? parsed.documents : [],
        contracts: Array.isArray(parsed.contracts) ? parsed.contracts : [],
        payments: Array.isArray(parsed.payments) ? parsed.payments : [],
        calculations: Array.isArray(parsed.calculations) ? parsed.calculations : [],
        lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : '',
      };
    }
  } catch {
    // Ignore storage read failure
  }
  return {
    clients: [],
    projects: [],
    documents: [],
    contracts: [],
    payments: [],
    calculations: [],
    lastSyncedAt: '',
  };
}

export function saveLocalBtpStore(store: BtpStorePayload, markPendingSync = true): void {
  try {
    localStorage.setItem(BTP_LOCAL_KEY, JSON.stringify(store));
    localStorage.setItem(BTP_DIRTY_KEY, markPendingSync ? '1' : '0');
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function hasPendingSync(): boolean {
  try {
    return localStorage.getItem(BTP_DIRTY_KEY) === '1';
  } catch {
    return false;
  }
}

export async function syncBtpWithServer(
  localStore: BtpStorePayload,
  adminToken?: string | null
): Promise<BtpStorePayload> {
  if (!adminToken) {
    throw new Error('Connexion Administrateur (DG Cheikhouna Tall) requise pour synchroniser avec le serveur.');
  }
  const res = await fetch('/api/btp/sync', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify(localStore),
  });
  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || `Synchronisation refusée (${res.status})`);
  }
  const merged = (await res.json()) as BtpStorePayload;
  saveLocalBtpStore(merged, false);
  return merged;
}

export function formatMoney(amount: number, currency = 'FCFA'): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${new Intl.NumberFormat('fr-FR').format(safe)} ${currency}`;
}

export function computeDocumentTotals(doc: BtpDocument): {
  ht: number;
  discount: number;
  netHt: number;
  tva: number;
  ttc: number;
  remaining: number;
} {
  const ht = doc.items.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0),
    0
  );
  const discount = ht * ((Number(doc.discountPercent) || 0) / 100);
  const netHt = Math.max(0, ht - discount);
  const tva = netHt * ((Number(doc.tvaPercent) || 0) / 100);
  const ttc = netHt + tva;
  const remaining = Math.max(0, ttc - (Number(doc.paidAmount) || 0));
  return { ht, discount, netHt, tva, ttc, remaining };
}

// Deterministic offline BTP engineering calculators (Normes pratiques Sénégal / Afrique de l'Ouest)
export function computeConcreteMix(params: {
  lengthM: number;
  widthM: number;
  thicknessCm: number;
  dosageKgPerM3: number;
  steelRatioKgPerM3: number;
}): BtpCalculation {
  const volume = Math.max(0, params.lengthM) * Math.max(0, params.widthM) * (Math.max(0, params.thicknessCm) / 100);
  const volumeWithLoss = volume * 1.05; // +5% perte chantier
  const cementKg = volumeWithLoss * params.dosageKgPerM3;
  const cementBags = Math.ceil(cementKg / 50);
  const sandM3 = Number((volumeWithLoss * 0.45).toFixed(2));
  const gravelM3 = Number((volumeWithLoss * 0.85).toFixed(2));
  const waterLiters = Math.round(cementKg * 0.52);
  const steelKg = Math.ceil(volume * params.steelRatioKgPerM3);

  return {
    id: makeId('calc'),
    category: 'beton',
    title: `Béton ${params.lengthM}m × ${params.widthM}m × ${params.thicknessCm}cm (${params.dosageKgPerM3} kg/m³)`,
    summary: `Volume net ${volume.toFixed(2)} m³ (+5% perte = ${volumeWithLoss.toFixed(2)} m³) · ${cementBags} sacs de ciment 50 kg`,
    inputs: params,
    results: [
      { label: 'Volume net', value: `${volume.toFixed(2)} m³` },
      { label: 'Volume avec +5% perte', value: `${volumeWithLoss.toFixed(2)} m³` },
      { label: 'Ciment (sacs 50 kg)', value: `${cementBags} sacs (${Math.round(cementKg)} kg)` },
      { label: 'Sable (0/5)', value: `${sandM3} m³` },
      { label: 'Gravier (5/15 - 15/25)', value: `${gravelM3} m³` },
      { label: 'Eau de gâchage', value: `${waterLiters} L` },
      { label: 'Acier estimé', value: `${steelKg} kg` },
    ],
    suggestedItems: [
      { description: `Ciment CEM II 42.5 (sacs 50 kg) — dosage ${params.dosageKgPerM3} kg/m³`, unit: 'sac', quantity: cementBags, unitPrice: 4500 },
      { description: 'Sable de dune / rivière lavé', unit: 'm³', quantity: sandM3, unitPrice: 12000 },
      { description: 'Gravier concassé', unit: 'm³', quantity: gravelM3, unitPrice: 18000 },
      ...(steelKg > 0 ? [{ description: 'Acier HA pour ferraillage', unit: 'kg', quantity: steelKg, unitPrice: 750 }] : []),
    ],
    updatedAt: new Date().toISOString(),
  };
}

export function computeMasonryWall(params: {
  lengthM: number;
  heightM: number;
  openingsAreaM2: number;
  blockType: '15x20x40' | '20x20x40';
}): BtpCalculation {
  const grossArea = Math.max(0, params.lengthM) * Math.max(0, params.heightM);
  const netArea = Math.max(0, grossArea - Math.max(0, params.openingsAreaM2));
  const blocksPerM2 = 12.5; // 40cm x 20cm avec joints
  const rawBlocks = netArea * blocksPerM2;
  const blocksWithLoss = Math.ceil(rawBlocks * 1.05);
  const mortarM3 = Number((netArea * (params.blockType === '20x20x40' ? 0.032 : 0.025)).toFixed(2));
  const cementBagsMortar = Math.ceil((mortarM3 * 300) / 50);
  const sandM3 = Number((mortarM3 * 1.05).toFixed(2));

  return {
    id: makeId('calc'),
    category: 'maconnerie',
    title: `Mur agglos ${params.blockType} (${params.lengthM}m × ${params.heightM}m)`,
    summary: `Surface nette ${netArea.toFixed(2)} m² · ${blocksWithLoss} agglos (+5% casse) · ${cementBagsMortar} sacs ciment pose`,
    inputs: params,
    results: [
      { label: 'Surface brute', value: `${grossArea.toFixed(2)} m²` },
      { label: 'Surface nette (hors ouvertures)', value: `${netArea.toFixed(2)} m²` },
      { label: `Agglos ${params.blockType} (+5% casse)`, value: `${blocksWithLoss} unités` },
      { label: 'Mortier de pose', value: `${mortarM3} m³` },
      { label: 'Ciment pose (dosage 300 kg/m³)', value: `${cementBagsMortar} sacs 50 kg` },
      { label: 'Sable mortier', value: `${sandM3} m³` },
    ],
    suggestedItems: [
      { description: `Agglos creux ${params.blockType}`, unit: 'u', quantity: blocksWithLoss, unitPrice: params.blockType === '20x20x40' ? 500 : 400 },
      { description: 'Ciment pour mortier de pose (sacs 50 kg)', unit: 'sac', quantity: cementBagsMortar, unitPrice: 4500 },
      { description: 'Sable pour mortier', unit: 'm³', quantity: sandM3, unitPrice: 12000 },
    ],
    updatedAt: new Date().toISOString(),
  };
}

export function computeTilingAndPaint(params: {
  floorAreaM2: number;
  wallAreaM2: number;
  paintCoats: number;
  tileBoxAreaM2: number;
}): BtpCalculation {
  const netTilesM2 = Number((Math.max(0, params.floorAreaM2) * 1.1).toFixed(2)); // +10% coupes
  const tileBoxes = params.tileBoxAreaM2 > 0 ? Math.ceil(netTilesM2 / params.tileBoxAreaM2) : 0;
  const glueBags = Math.ceil((Math.max(0, params.floorAreaM2) * 5) / 25); // ~5 kg/m², sacs 25 kg
  const paintSurface = Math.max(0, params.wallAreaM2) * Math.max(1, params.paintCoats);
  const paintLiters = Math.ceil(paintSurface / 10); // rendement moyen 10 m²/L
  const paintBuckets20L = Math.ceil(paintLiters / 20);

  return {
    id: makeId('calc'),
    category: 'carrelage_peinture',
    title: `Carrelage (${params.floorAreaM2} m²) & Peinture (${params.wallAreaM2} m²)`,
    summary: `${tileBoxes} cartons carreaux · ${glueBags} sacs colle · ${paintLiters} L peinture (${paintBuckets20L} seaux 20L)`,
    inputs: params,
    results: [
      { label: 'Carrelage (+10% coupes)', value: `${netTilesM2} m²` },
      { label: 'Cartons de carreaux', value: `${tileBoxes} cartons` },
      { label: 'Colle carrelage (sacs 25 kg)', value: `${glueBags} sacs` },
      { label: `Surface peinture (${params.paintCoats} couches)`, value: `${paintSurface.toFixed(1)} m²` },
      { label: 'Peinture estimée', value: `${paintLiters} L (${paintBuckets20L} seaux 20L)` },
    ],
    suggestedItems: [
      ...(tileBoxes > 0 ? [{ description: 'Carreaux grès cérame (cartons)', unit: 'carton', quantity: tileBoxes, unitPrice: 9500 }] : []),
      ...(glueBags > 0 ? [{ description: 'Colle carrelage sac 25 kg', unit: 'sac', quantity: glueBags, unitPrice: 4000 }] : []),
      ...(paintBuckets20L > 0 ? [{ description: 'Peinture acrylique seau 20L', unit: 'seau', quantity: paintBuckets20L, unitPrice: 28000 }] : []),
    ],
    updatedAt: new Date().toISOString(),
  };
}
