import type { Env } from '../types.ts';
import { getChorusAccessToken } from './auth.ts';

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
 * Uses the PISTE API: RechercherServicesParStructure
 */
export async function handleServices(siret: string, env: Env): Promise<ServicesResult> {
  if (!siret || siret.length !== 14) {
    throw new Error('A valid 14-digit SIRET is required.');
  }

  const hasCredentials = Boolean(env.CHORUS_CLIENT_ID && env.CHORUS_CLIENT_SECRET);
  const isMockAllowed = env.ALLOW_MOCK_FALLBACK !== 'false';

  // Mock mode: return sample services
  if (!hasCredentials && isMockAllowed) {
    return {
      success: true,
      siret,
      structureName: `Structure publique (${siret})`,
      services: [
        { code: 'COMPTABILITE', label: 'Service Comptabilité' },
        { code: 'DRH', label: 'Direction des Ressources Humaines' },
        { code: 'DSI', label: 'Direction des Systèmes d\'Information' },
        { code: 'FINANCES', label: 'Direction Financière' },
        { code: 'MARCHES_PUBLICS', label: 'Service des Marchés Publics' },
      ],
      message: 'Services récupérés en mode simulation (sandbox).',
      timestamp: new Date().toISOString(),
    };
  }

  // Real PISTE API call
  const token = await getChorusAccessToken(env);
  const rawBaseUrl = (env.CHORUS_API_BASE_URL || 'https://sandbox-api.piste.gouv.fr/cpro/structures/v1').replace(/\/+$/, '');
  const baseUrl = rawBaseUrl.replace(/\/factures\/v\d+$/, '/structures/v1');

  const endpoint = `${baseUrl}/rechercher/services`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      identifiantStructure: siret,
      typeIdentifiantStructure: 'SIRET',
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Chorus Pro Structures API error (${response.status}): ${errorText}`);
  }

  const data = (await response.json()) as Record<string, unknown>;

  // Parse the services list from the PISTE response
  const listeServices = (data.listeServices || data.parametresRetour || []) as Array<Record<string, string>>;

  const services: ChorusService[] = listeServices.map((s) => ({
    code: s.codeService || s.code || '',
    label: s.libelleService || s.libelle || s.codeService || s.code || '',
  }));

  return {
    success: true,
    siret,
    structureName: (data.raisonSociale || data.designationStructure || '') as string,
    services,
    message: `${services.length} service(s) trouvé(s) pour le SIRET ${siret}.`,
    timestamp: new Date().toISOString(),
  };
}
