import React, { useMemo, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import { Building2, LocateFixed, MapPin, Search, ShieldCheck, X } from 'lucide-react';

export interface SiteMapMarker {
  id: string;
  label: string;
  subtitle?: string;
  lat: number;
  lng: number;
  kind: 'hq' | 'site' | 'gps';
}

interface SiteLocationMapProps {
  markers: SiteMapMarker[];
  companyAddress: string;
  companyName: string;
  allowAddressSearch?: boolean;
  allowGpsCapture?: boolean;
  onGpsDetected?: (coords: { lat: number; lng: number; address?: string }) => void;
  heightClass?: string;
}

const TOUBA_DEFAULT_CENTER = { lat: 14.864, lng: -15.881 };
const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

interface MarkerWithInfoProps {
  marker: SiteMapMarker;
  isSelected: boolean;
  onSelect: () => void;
  onClose: () => void;
}

const MarkerWithInfo: React.FC<MarkerWithInfoProps> = ({ marker, isSelected, onSelect, onClose }) => {
  const [markerRef, markerAnchor] = useAdvancedMarkerRef();

  const colors =
    marker.kind === 'hq'
      ? { background: '#0B4F9C', borderColor: '#FFFFFF', glyphColor: '#FFFFFF' }
      : marker.kind === 'gps'
        ? { background: '#059669', borderColor: '#FFFFFF', glyphColor: '#FFFFFF' }
        : { background: '#F97316', borderColor: '#FFFFFF', glyphColor: '#FFFFFF' };

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: marker.lat, lng: marker.lng }}
        onClick={onSelect}
        title={marker.label}
      >
        <Pin background={colors.background} borderColor={colors.borderColor} glyphColor={colors.glyphColor} />
      </AdvancedMarker>
      {isSelected && markerAnchor && (
        <InfoWindow anchor={markerAnchor} onCloseClick={onClose}>
          <div className="max-w-[230px] p-1 text-xs text-slate-900">
            <div className="font-bold text-blue-950">{marker.label}</div>
            {marker.subtitle && <div className="mt-0.5 text-slate-600">{marker.subtitle}</div>}
            <div className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">
              {marker.lat.toFixed(5)}, {marker.lng.toFixed(5)}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

export const SiteLocationMap: React.FC<SiteLocationMapProps> = ({
  markers,
  companyAddress,
  companyName,
  allowAddressSearch = true,
  allowGpsCapture = true,
  onGpsDetected,
  heightClass = 'h-[320px]',
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const [addressQuery, setAddressQuery] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [transientGpsMarker, setTransientGpsMarker] = useState<SiteMapMarker | null>(null);
  const [hqMarker, setHqMarker] = useState<SiteMapMarker>({
    id: 'hq-mysan',
    label: companyName,
    subtitle: `Siège fixe : ${companyAddress}`,
    lat: TOUBA_DEFAULT_CENTER.lat,
    lng: TOUBA_DEFAULT_CENTER.lng,
    kind: 'hq',
  });

  const allMarkers = useMemo(() => {
    const list: SiteMapMarker[] = [hqMarker, ...markers];
    if (transientGpsMarker) {
      list.push(transientGpsMarker);
    }
    return list;
  }, [hqMarker, markers, transientGpsMarker]);

  const mapCenter = useMemo(() => {
    if (transientGpsMarker) {
      return { lat: transientGpsMarker.lat, lng: transientGpsMarker.lng };
    }
    if (markers.length > 0) {
      return { lat: markers[0].lat, lng: markers[0].lng };
    }
    return { lat: hqMarker.lat, lng: hqMarker.lng };
  }, [transientGpsMarker, markers, hqMarker]);

  const reverseGeocodeServer = async (lat: number, lng: number): Promise<string | undefined> => {
    try {
      const res = await fetch('/api/maps/reverse-geocode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat, lng, languageCode: 'fr' }),
      });
      if (res.status === 429) {
        window.dispatchEvent(new Event('gmp-quota-exceeded'));
        return undefined;
      }
      if (!res.ok) return undefined;
      const data = (await res.json()) as { result?: { formattedAddress?: string } };
      return data.result?.formattedAddress;
    } catch {
      return undefined;
    }
  };

  // Explicit consent-gated GPS capture (NEVER auto-invoked on mount)
  const handleDetectGpsWithConsent = () => {
    setErrorMessage(null);
    setStatusMessage(null);
    if (!navigator.geolocation) {
      setErrorMessage('La géolocalisation GPS n’est pas disponible sur cet appareil.');
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const resolvedAddress = await reverseGeocodeServer(lat, lng);
        const gpsPin: SiteMapMarker = {
          id: 'current-gps-consent',
          label: 'Ma position GPS (autorisée)',
          subtitle: resolvedAddress || `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
          lat,
          lng,
          kind: 'gps',
        };
        setTransientGpsMarker(gpsPin);
        setSelectedId(gpsPin.id);
        setStatusMessage(
          resolvedAddress
            ? `Position GPS détectée avec votre autorisation : ${resolvedAddress}`
            : `Position GPS détectée avec votre autorisation : ${lat.toFixed(5)}, ${lng.toFixed(5)}`
        );
        setGpsLoading(false);
        if (onGpsDetected) {
          onGpsDetected({ lat, lng, address: resolvedAddress });
        }
      },
      (err) => {
        setGpsLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setErrorMessage(
            'Autorisation GPS refusée. Vous pouvez utiliser l’adresse fixe de l’entreprise sans activer le GPS.'
          );
        } else {
          setErrorMessage('Impossible d’obtenir la position GPS actuellement. Utilisez l’adresse fixe ou réessayez.');
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  const handleUseFixedCompanyAddress = async () => {
    setErrorMessage(null);
    setTransientGpsMarker(null);
    setGeoLoading(true);
    try {
      const res = await fetch('/api/maps/geocode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address: companyAddress, languageCode: 'fr' }),
      });
      if (res.status === 429) {
        window.dispatchEvent(new Event('gmp-quota-exceeded'));
      }
      if (res.ok) {
        const data = (await res.json()) as {
          result?: { lat: number; lng: number; formattedAddress?: string };
        };
        if (data.result) {
          setHqMarker({
            id: 'hq-mysan',
            label: companyName,
            subtitle: `Adresse fixe officielle (sans GPS) : ${data.result.formattedAddress || companyAddress}`,
            lat: data.result.lat,
            lng: data.result.lng,
            kind: 'hq',
          });
        }
      }
    } catch {
      // Fallback to Touba coordinates silently
    } finally {
      setGeoLoading(false);
      setSelectedId('hq-mysan');
      setStatusMessage(`Adresse fixe proposée (sans GPS) : ${companyAddress}`);
    }
  };

  const handleSearchAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = addressQuery.trim();
    if (!q) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setGeoLoading(true);
    try {
      const res = await fetch('/api/maps/geocode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address: q, languageCode: 'fr' }),
      });
      if (res.status === 429) {
        window.dispatchEvent(new Event('gmp-quota-exceeded'));
        throw new Error('Quota de géocodage Google Maps atteint temporairement.');
      }
      const data = (await res.json()) as {
        error?: string;
        result?: { lat: number; lng: number; formattedAddress: string } | null;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Adresse introuvable.');
      }
      if (!data.result) {
        throw new Error('Aucun résultat trouvé pour cette adresse.');
      }
      const foundPin: SiteMapMarker = {
        id: 'searched-address',
        label: q,
        subtitle: data.result.formattedAddress,
        lat: data.result.lat,
        lng: data.result.lng,
        kind: 'site',
      };
      setTransientGpsMarker(foundPin);
      setSelectedId(foundPin.id);
      setStatusMessage(`Adresse localisée : ${data.result.formattedAddress}`);
      if (onGpsDetected) {
        onGpsDetected({
          lat: data.result.lat,
          lng: data.result.lng,
          address: data.result.formattedAddress,
        });
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Erreur de recherche d’adresse.');
    } finally {
      setGeoLoading(false);
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
          <ShieldCheck className="h-4 w-4 text-blue-700" />
          <span>Géolocalisation GPS avec autorisation & Carte Chantiers</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleUseFixedCompanyAddress()}
            disabled={geoLoading}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-blue-900 hover:bg-blue-100"
          >
            <Building2 className="h-3.5 w-3.5" />
            <span>Adresse fixe MYSAN (sans GPS)</span>
          </button>

          {allowGpsCapture && (
            <button
              type="button"
              onClick={handleDetectGpsWithConsent}
              disabled={gpsLoading}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-orange-500 px-3 text-xs font-semibold text-white hover:bg-orange-600 disabled:opacity-60"
            >
              <LocateFixed className="h-3.5 w-3.5" />
              <span>{gpsLoading ? 'Localisation…' : 'Autoriser & détecter mon GPS'}</span>
            </button>
          )}
        </div>
      </div>

      {allowAddressSearch && (
        <form onSubmit={(e) => void handleSearchAddress(e)} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={addressQuery}
              onChange={(e) => setAddressQuery(e.target.value)}
              placeholder="Rechercher une adresse ou un chantier (ex. Touba Alieu, Diourbel)…"
              className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-9 text-xs text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
            />
          </div>
          <button
            type="submit"
            disabled={geoLoading || !addressQuery.trim()}
            className="min-h-[40px] rounded-xl bg-blue-700 px-3.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            {geoLoading ? '…' : 'Localiser'}
          </button>
        </form>
      )}

      {statusMessage && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
          <span className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
            <span>{statusMessage}</span>
          </span>
          <button type="button" onClick={() => setStatusMessage(null)} className="ml-2 text-emerald-700">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <span>{errorMessage}</span>
          <button type="button" onClick={() => setErrorMessage(null)} className="ml-2 text-amber-700">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {MAPS_API_KEY ? (
        <div className={`${heightClass} w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100`}>
          <APIProvider apiKey={MAPS_API_KEY}>
            <GoogleMap
              defaultCenter={mapCenter}
              center={mapCenter}
              defaultZoom={12}
              mapId="DEMO_MAP_ID"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              gestureHandling="greedy"
              className="h-full w-full"
            >
              {allMarkers.map((m) => (
                <MarkerWithInfo
                  key={m.id}
                  marker={m}
                  isSelected={selectedId === m.id}
                  onSelect={() => setSelectedId(m.id)}
                  onClose={() => setSelectedId(null)}
                />
              ))}
            </GoogleMap>
          </APIProvider>
        </div>
      ) : (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          Clé Google Maps client (`VITE_GOOGLE_MAPS_API_KEY`) non détectée. Redémarrez l’application pour charger la carte interactive.
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-blue-700" />
          Siège fixe : {companyAddress}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-orange-500" />
          Chantiers localisés ({markers.filter((m) => m.kind === 'site').length})
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
          GPS personnel (uniquement sur autorisation)
        </span>
      </div>
    </div>
  );
};
