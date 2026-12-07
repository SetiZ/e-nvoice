import type { Env } from '../types.ts';
import { getChorusAccessToken, getCproAccountHeader, hasChorusCredentials } from './auth.ts';

export interface ChorusService {
  code: string;
  label: string;
}

export interface ServicesResult {
  success: boolean;
  siret: string;
  structureName?: string;
  services: ChorusService[];
  message: string;
  timestamp: string;
}

/**
 * Look up available services for a public entity (by SIRET) in the Chorus Pro directory.
 * Uses PISTE Structures API:
 *   1. POST /cpro/structures/v1/rechercher (SIRET -> idStructureCPP)
 *   2. POST /cpro/structures/v1/rechercher/services (idStructure -> listeServices)
 */
export async function handleServices(
  siret: string,
  env: Env,
  options: { isMock?: boolean } = {}
): Promise<ServicesResult> {
  if (!siret || !/^\d{14}$/.test(siret)) {
    throw new Error('A valid 14-digit SIRET is required.');
  }

  const isMockAllowed = env.ALLOW_MOCK_FALLBACK === 'true';

  if (options.isMock) {
    if (!isMockAllowed) {
      throw new Error('Mock mode is disabled on this Worker deployment.');
    }
    return {
      success: true,
      siret,
      structureName: `Structure publique (${siret})`,
      services: [
        { code: 'COMPTABILITE', label: 'Service Comptabilité' },
        { code: 'DRH', label: 'Direction des Ressources Humaines' },
        { code: 'DSI', label: "Direction des Systèmes d'Information" },
        { code: 'FINANCES', label: 'Direction Financière' },
        { code: 'MARCHES_PUBLICS', label: 'Service des Marchés Publics' }
      ],
      message: 'Services récupérés en mode simulation (sandbox).',
      timestamp: new Date().toISOString()
    };
  }

  if (!hasChorusCredentials(env)) {
    throw new Error('Chorus Pro credentials are not configured on this Worker.');
  }

  const token = await getChorusAccessToken(env);
  const cproAccount = getCproAccountHeader(env);
  const rawBaseUrl = (env.CHORUS_API_BASE_URL || 'https://sandbox-api.piste.gouv.fr/cpro/structures/v1').replace(/\/+$/, '');
  const baseUrl = rawBaseUrl.replace(/\/factures\/v\d+$/, '/structures/v1');

  const commonHeaders = {
    Authorization: `Bearer ${token}`,
    'cpro-account': cproAccount,
    'Content-Type': 'application/json',
    Accept: 'application/json'
  };

  // Step 1: Resolve SIRET -> idStructureCPP
  const searchRes = await fetch(`${baseUrl}/rechercher`, {
    method: 'POST',
    headers: commonHeaders,
    body: JSON.stringify({
      structure: {
        typeIdentifiantStructure: 'SIRET',
        identifiantStructure: siret,
        typeStructure: 'PUBLIQUE'
      }
    })
  });

  if (!searchRes.ok) {
    const errorText = await searchRes.text();
    throw new Error(`Chorus Pro Structures search error (${searchRes.status}): ${errorText}`);
  }

  const searchData = (await searchRes.json()) as {
    listeStructures?: Array<{
      idStructureCPP?: number;
      designationStructure?: string;
      statut?: string;
    }>;
  };

  const structure = searchData.listeStructures?.[0];
  if (!structure?.idStructureCPP) {
    return {
      success: true,
      siret,
      services: [],
      message: `Aucune structure publique active trouvée dans Chorus Pro pour le SIRET ${siret}.`,
      timestamp: new Date().toISOString()
    };
  }

  // Step 2: Fetch services for idStructureCPP
  const servicesRes = await fetch(`${baseUrl}/rechercher/services`, {
    method: 'POST',
    headers: commonHeaders,
    body: JSON.stringify({
      idStructure: structure.idStructureCPP,
      parametresRechercherServicesStructure: {
        nbResultatsParPage: 1000
      }
    })
  });

  if (!servicesRes.ok) {
    const errorText = await servicesRes.text();
    throw new Error(`Chorus Pro Services API error (${servicesRes.status}): ${errorText}`);
  }

  const servicesData = (await servicesRes.json()) as {
    listeServices?: Array<{
      idService?: number;
      codeService?: string;
      nomService?: string;
      libelleService?: string;
    }>;
  };

  const listeServices = servicesData.listeServices || [];

  // Preserve exact codeService string (never trim: Chorus rejects GFT_MSG_01.033 if altered)
  const services: ChorusService[] = listeServices
    .filter((s) => typeof s.codeService === 'string' && s.codeService.length > 0)
    .map((s) => ({
      code: s.codeService as string,
      label: s.nomService || s.libelleService || (s.codeService as string)
    }));

  return {
    success: true,
    siret,
    structureName: structure.designationStructure || '',
    services,
    message: `${services.length} service(s) trouvé(s) pour le SIRET ${siret}.`,
    timestamp: new Date().toISOString()
  };
}
