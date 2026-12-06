import type { Env, SubmitResult } from '../types.ts';
import { getChorusAccessToken } from './auth.ts';

export async function handleStatus(flowId: string, env: Env): Promise<SubmitResult> {
  if (!flowId) {
    throw new Error('Flow ID is required.');
  }

  const hasCredentials = Boolean(env.CHORUS_CLIENT_ID && env.CHORUS_CLIENT_SECRET);
  if (!hasCredentials || flowId.startsWith('CPP-FLUX-') || flowId.startsWith('CHORUS-MOCK-')) {
    return {
      success: true,
      flowId,
      status: 'MISE_A_DISPOSITION',
      message: 'Facture mise à disposition du service destinataire (Sandbox).',
      timestamp: new Date().toISOString()
    };
  }

  const token = await getChorusAccessToken(env);
  const baseUrl = (env.CHORUS_API_BASE_URL || 'https://sandbox-api.piste.gouv.fr/cpro/factures/v1').replace(/\/+$/, '');
  const endpoint = `${baseUrl}/factures/consulter/historique`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json'
    },
    body: JSON.stringify({ idFlux: flowId })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Chorus Pro API Error (${response.status}): ${errorText}`);
  }

  const resultData = (await response.json()) as Record<string, unknown>;

  return {
    success: true,
    flowId,
    status: (resultData.codeStatut as SubmitResult['status']) || 'MISE_A_DISPOSITION',
    message: String(resultData.libelleStatut || 'Statut récupéré avec succès.'),
    timestamp: new Date().toISOString(),
    details: resultData
  };
}
