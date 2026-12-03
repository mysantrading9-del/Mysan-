import { verifyAdminToken } from './adminAuth.ts';
import { getClientScopedRecords, readBtpStore, type BtpDocument } from './btpStorage.ts';
import { verifyClientToken } from './clientAuth.ts';
import { getAppConfig } from './configStore.ts';

function computeDocTotalTtc(doc: BtpDocument): { ttc: number; remaining: number } {
  const ht = doc.items.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0),
    0
  );
  const netHt = Math.max(0, ht - ht * ((Number(doc.discountPercent) || 0) / 100));
  const ttc = netHt + netHt * ((Number(doc.tvaPercent) || 0) / 100);
  const remaining = Math.max(0, ttc - (Number(doc.paidAmount) || 0));
  return { ttc: Math.round(ttc), remaining: Math.round(remaining) };
}

export interface AuthorizedAiContext {
  role: 'admin' | 'client' | 'public';
  clientId?: string;
  contextBlock: string;
}

export function buildAuthorizedAiContext(authHeader?: string): AuthorizedAiContext {
  const cfg = getAppConfig();
  const companyLines = [
    '[INFORMATIONS OFFICIELLES PERMANENTES DE L’ENTREPRISE]',
    `- Entreprise : ${cfg.companyName}`,
    `- Directeur : ${cfg.signature}`,
    `- Adresse fixe : ${cfg.companyAddress}`,
    `- Téléphone officiel : ${cfg.companyPhone ? cfg.companyPhone : 'Non encore renseigné dans les paramètres officiels (ne pas inventer de numéro)'}`,
    `- Email officiel : ${cfg.companyEmail}`,
    `- Site web officiel : ${cfg.companyWebsite}`,
    `- RCCM : ${cfg.companyRccm}`,
    `- NINEA : ${cfg.companyNinea}`,
    `- Devise & TVA par défaut : ${cfg.currency} (${cfg.defaultTvaPercent}% TVA)`,
    '- Services officiels proposés :',
    ...cfg.companyServices.map((s) => `  • ${s}`),
  ];

  // 1. Admin session (DG Cheikhouna Tall) -> Full authorized company database snapshot
  if (verifyAdminToken(authHeader)) {
    const store = readBtpStore();
    const activeClients = store.clients.filter((c) => !c.deleted).slice(0, 30);
    const activeProjects = store.projects.filter((p) => !p.deleted).slice(0, 30);
    const activeDocs = store.documents.filter((d) => !d.deleted).slice(0, 40);
    const activeContracts = store.contracts.filter((c) => !c.deleted).slice(0, 25);
    const activePayments = store.payments.filter((p) => !p.deleted).slice(0, 30);

    const dbLines = [
      '',
      '[SESSION ADMINISTRATEUR VÉRIFIÉE : DG Cheikhouna Tall — ACCÈS COMPLET AUX DOSSIERS ENREGISTRÉS]',
      `Clients enregistrés (${activeClients.length}) : ${
        activeClients.length === 0
          ? 'Aucun client enregistré pour le moment.'
          : activeClients
              .map(
                (c) =>
                  `${c.name} (Code: ${c.clientCode || c.id}, Tél: ${c.phone || 'N/R'}, Email: ${c.email || 'N/R'}, Adresse: ${c.address || 'N/R'}${
                    c.gpsConsentGranted && c.gpsLat !== undefined && c.gpsLng !== undefined
                      ? `, GPS autorisé: ${c.gpsLat.toFixed(5)}, ${c.gpsLng.toFixed(5)}${c.gpsAddress ? ` (${c.gpsAddress})` : ''}`
                      : ''
                  })`
              )
              .join(' | ')
      }`,
      `Chantiers (${activeProjects.length}) : ${
        activeProjects.length === 0
          ? 'Aucun chantier enregistré.'
          : activeProjects
              .map(
                (p) =>
                  `${p.name} [Client: ${p.clientName || 'N/R'}, Lieu: ${p.location || 'N/R'}, Statut: ${p.status}, Avancement: ${p.progress}%, Budget: ${p.budgetEstimate} ${cfg.currency}${
                    p.gpsConsentGranted && p.gpsLat !== undefined && p.gpsLng !== undefined
                      ? `, GPS autorisé: ${p.gpsLat.toFixed(5)}, ${p.gpsLng.toFixed(5)}${p.gpsAddress ? ` (${p.gpsAddress})` : ''}`
                      : ''
                  }]`
              )
              .join(' | ')
      }`,
      `Devis & Factures (${activeDocs.length}) : ${
        activeDocs.length === 0
          ? 'Aucun devis ou facture.'
          : activeDocs
              .map((d) => {
                const tot = computeDocTotalTtc(d);
                return `${d.docType.toUpperCase()} ${d.number} "${d.title}" [Client: ${d.clientName}, Statut: ${d.status}, TTC: ${tot.ttc} ${cfg.currency}, Payé: ${d.paidAmount} ${cfg.currency}, Reste: ${tot.remaining} ${cfg.currency}, Date: ${d.issueDate}]`;
              })
              .join(' | ')
      }`,
      `Contrats (${activeContracts.length}) : ${
        activeContracts.length === 0
          ? 'Aucun contrat.'
          : activeContracts
              .map(
                (ct) =>
                  `${ct.number} "${ct.title}" [Client: ${ct.clientName}, Statut: ${ct.status}, Montant: ${ct.amount} ${cfg.currency}, Début: ${ct.startDate || 'N/R'}]`
              )
              .join(' | ')
      }`,
      `Paiements (${activePayments.length}) : ${
        activePayments.length === 0
          ? 'Aucun paiement.'
          : activePayments
              .map(
                (pm) =>
                  `${pm.reference} [Client: ${pm.clientName}, Doc: ${pm.documentNumber || 'N/R'}, Montant: ${pm.amount} ${cfg.currency}, Mode: ${pm.method}, Date: ${pm.paymentDate}]`
              )
              .join(' | ')
      }`,
    ];

    return {
      role: 'admin',
      contextBlock: [...companyLines, ...dbLines].join('\n'),
    };
  }

  // 2. Client session -> Strictly isolated ONLY to this authenticated client's records
  const clientSession = verifyClientToken(authHeader);
  if (clientSession) {
    const scoped = getClientScopedRecords(clientSession.clientId);
    if (scoped.client) {
      const c = scoped.client;
      const clientLines = [
        '',
        `[SESSION CLIENT VÉRIFIÉE : ${c.name} (ID: ${c.id}) — ACCÈS STRICTEMENT ISOLÉ À SES PROPRES DONNÉES UNIQUEMENT]`,
        `Profil client : Nom=${c.name}, Code=${c.clientCode || c.id}, Tél=${c.phone || 'Non renseigné'}, Email=${c.email || 'Non renseigné'}, Adresse=${c.address || 'Non renseignée'}${
          c.gpsConsentGranted && c.gpsLat !== undefined && c.gpsLng !== undefined
            ? `, Coordonnées GPS autorisées=${c.gpsLat.toFixed(5)}, ${c.gpsLng.toFixed(5)}${c.gpsAddress ? ` (${c.gpsAddress})` : ''}`
            : ''
        }`,
        `Ses chantiers (${scoped.projects.length}) : ${
          scoped.projects.length === 0
            ? 'Aucun chantier enregistré dans son dossier.'
            : scoped.projects
                .map(
                  (p) =>
                    `${p.name} [Lieu: ${p.location || 'Non précisé'}, Statut: ${p.status}, Avancement: ${p.progress}%, Budget: ${p.budgetEstimate} ${cfg.currency}${
                      p.gpsConsentGranted && p.gpsLat !== undefined && p.gpsLng !== undefined
                        ? `, GPS autorisé: ${p.gpsLat.toFixed(5)}, ${p.gpsLng.toFixed(5)}${p.gpsAddress ? ` (${p.gpsAddress})` : ''}`
                        : ' (GPS non enregistré ou non autorisé)'
                    }]`
                )
                .join(' | ')
        }`,
        `Ses devis et factures (${scoped.documents.length}) : ${
          scoped.documents.length === 0
            ? 'Aucun devis ni facture enregistré dans son dossier.'
            : scoped.documents
                .map((d) => {
                  const tot = computeDocTotalTtc(d);
                  return `${d.docType.toUpperCase()} ${d.number} "${d.title}" [Statut: ${d.status}, TTC: ${tot.ttc} ${cfg.currency}, Payé: ${d.paidAmount} ${cfg.currency}, Reste: ${tot.remaining} ${cfg.currency}, Émis le: ${d.issueDate}]`;
                })
                .join(' | ')
        }`,
        `Ses contrats (${scoped.contracts.length}) : ${
          scoped.contracts.length === 0
            ? 'Aucun contrat enregistré dans son dossier.'
            : scoped.contracts
                .map(
                  (ct) =>
                    `${ct.number} "${ct.title}" [Statut: ${ct.status}, Montant: ${ct.amount} ${cfg.currency}, Période: ${ct.startDate || '?'} au ${ct.endDate || '?'}]`
                )
                .join(' | ')
        }`,
        `Ses paiements (${scoped.payments.length}) : ${
          scoped.payments.length === 0
            ? 'Aucun paiement enregistré dans son dossier.'
            : scoped.payments
                .map(
                  (pm) =>
                    `${pm.reference} [Doc: ${pm.documentNumber || 'N/R'}, Montant: ${pm.amount} ${cfg.currency}, Mode: ${pm.method}, Date: ${pm.paymentDate}]`
                )
                .join(' | ')
        }`,
      ];

      return {
        role: 'client',
        clientId: c.id,
        contextBlock: [...companyLines, ...clientLines].join('\n'),
      };
    }
  }

  // 3. Public visitor -> Company official public info ONLY, NO client records
  const publicLines = [
    '',
    '[STATUT D’ACCÈS : VISITEUR PUBLIC NON AUTHENTIFIÉ]',
    '- Les données personnelles des clients (devis, factures, chantiers, contrats, paiements, positions GPS) sont strictement privées et inaccessibles sans connexion.',
    '- Si l’utilisateur demande « Où se trouve mon chantier ? », « Où en est mon devis ? », « Ma facture est-elle disponible ? » ou toute donnée de dossier personnel, explique poliment (dans sa langue) qu’il doit d’abord se connecter via le bouton « Espace Client » avec son identifiant et son code d’accès personnel pour consulter ses données en toute confidentialité.',
  ];

  return {
    role: 'public',
    contextBlock: [...companyLines, ...publicLines].join('\n'),
  };
}
