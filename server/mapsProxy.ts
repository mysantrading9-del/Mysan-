export interface GeocodedResult {
  formattedAddress: string;
  placeId?: string;
  lat: number;
  lng: number;
  granularity?: string;
  plusCode?: string;
  provider: 'google-geocoding-v4';
}

export class MapsProxyError extends Error {
  statusCode: number;
  statusText: string;

  constructor(message: string, statusCode = 500, statusText = 'INTERNAL') {
    super(message);
    this.statusCode = statusCode;
    this.statusText = statusText;
  }
}

function getMapsApiKey(): string {
  const key = (process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  if (!key) {
    throw new MapsProxyError(
      'Service cartographique Google Maps non configuré sur le serveur.',
      503,
      'FAILED_PRECONDITION'
    );
  }
  return key;
}

interface GeocodingV4Response {
  results?: Array<{
    placeId?: string;
    formattedAddress?: string;
    granularity?: string;
    location?: { latitude?: number; longitude?: number };
    plusCode?: { globalCode?: string; compoundCode?: string };
  }>;
  plusCode?: { globalCode?: string; compoundCode?: string };
  error?: { code?: number; status?: string; message?: string };
}

export async function reverseGeocodeCoords(lat: number, lng: number, languageCode = 'fr'): Promise<GeocodedResult | null> {
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    throw new MapsProxyError('Coordonnées GPS invalides.', 400, 'INVALID_ARGUMENT');
  }
  const apiKey = getMapsApiKey();

  const url = new URL('https://geocode.googleapis.com/v4/geocode/location');
  url.searchParams.set('location.latitude', String(lat));
  url.searchParams.set('location.longitude', String(lng));
  url.searchParams.set('languageCode', languageCode || 'fr');
  url.searchParams.set('regionCode', 'SN');

  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': 'results.placeId,results.formattedAddress,results.location,results.granularity,plusCode',
      'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
    },
  });

  if (response.status === 429) {
    throw new MapsProxyError('Quota Google Maps temporairement atteint.', 429, 'RESOURCE_EXHAUSTED');
  }

  const data = (await response.json()) as GeocodingV4Response;
  if (!response.ok) {
    const statusText = data.error?.status || 'MAPS_ERROR';
    throw new MapsProxyError(
      data.error?.message || `Erreur du service de géocodage (${response.status}).`,
      response.status,
      statusText
    );
  }

  const top = data.results?.[0];
  if (!top || !top.formattedAddress) {
    return null;
  }

  return {
    formattedAddress: top.formattedAddress,
    placeId: top.placeId,
    lat: top.location?.latitude ?? lat,
    lng: top.location?.longitude ?? lng,
    granularity: top.granularity,
    plusCode: top.plusCode?.compoundCode || data.plusCode?.compoundCode,
    provider: 'google-geocoding-v4',
  };
}

export async function geocodeAddressQuery(address: string, languageCode = 'fr'): Promise<GeocodedResult | null> {
  const clean = (address || '').trim().slice(0, 240);
  if (!clean) {
    throw new MapsProxyError('Adresse requise pour le géocodage.', 400, 'INVALID_ARGUMENT');
  }
  const apiKey = getMapsApiKey();

  const encodedPath = encodeURIComponent(clean);
  const url = new URL(`https://geocode.googleapis.com/v4/geocode/address/${encodedPath}`);
  url.searchParams.set('languageCode', languageCode || 'fr');
  url.searchParams.set('regionCode', 'SN');

  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': 'results.placeId,results.location,results.formattedAddress,results.granularity,results.plusCode',
      'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
    },
  });

  if (response.status === 429) {
    throw new MapsProxyError('Quota Google Maps temporairement atteint.', 429, 'RESOURCE_EXHAUSTED');
  }

  const data = (await response.json()) as GeocodingV4Response;
  if (!response.ok) {
    const statusText = data.error?.status || 'MAPS_ERROR';
    console.error('Geocode v4 error:', JSON.stringify(data));
    throw new MapsProxyError(
      data.error?.message || `Erreur du service de géocodage (${response.status}).`,
      response.status,
      statusText
    );
  }

  const top = data.results?.[0];
  if (!top || typeof top.location?.latitude !== 'number' || typeof top.location?.longitude !== 'number') {
    return null;
  }

  return {
    formattedAddress: top.formattedAddress || clean,
    placeId: top.placeId,
    lat: top.location.latitude,
    lng: top.location.longitude,
    granularity: top.granularity,
    plusCode: top.plusCode?.compoundCode || data.plusCode?.compoundCode,
    provider: 'google-geocoding-v4',
  };
}
