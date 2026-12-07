import type { Env, SubmitResult } from '../types.ts';
import { getChorusAccessToken, getCproAccountHeader, hasChorusCredentials } from './auth.ts';

export async function handleStatus(flowId: string, env: Env): Promise<SubmitResult> {
  if (!flowId) {
    throw new Error('Invoice / Flow ID is required.');
  }

  const isMockAllowed = env.ALLOW_MOCK_FALLBACK === 'true';
  if (flowId.startsWith('CPP-FLUX-') || flowId.startsWith('CHORUS-MOCK-')) {
    if (!isMockAllowed) {
      throw new Error('Mock status lookup is disabled on this Worker deployment.');
    }
    return {
      success: true,
      flowId,
      status: 'MISE_A_DISPOSITION',
      message: 'Facture mise à disposition du service destinataire (Simulation).',
      timestamp: new Date().toISOString()
    };
  }

  if (!hasChorusCredentials(env)) {
    throw new Error('Chorus Pro credentials are not configured on this Worker.');
  }

  const token = await getChorusAccessToken(env);
  const cproAccount = getCproAccountHeader(env);
  const baseUrl = (env.CHORUS_API_BASE_URL || 'https://sandbox-api.piste.gouv.fr/cpro/factures/v1').replace(/\/+$/, '');
  const endpoint = `${baseUrl}/consulter/fournisseur`;

  const numericId = Number(flowId);
  const payload = Number.isFinite(numericId)
    ? { identifiantFactureCPP: numericId }
    : { identifiantFactureCPP: flowId };

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'cpro-account': cproAccount,
      'Content-Type': 'application/json',
      Accept: 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Chorus Pro API Error (${response.status}): ${errorText}`);
  }

  const resultData = (await response.json()) as Record<string, unknown>;
  const facture = (resultData.facture || resultData) as Record<string, unknown>;

  return {
    success: true,
    flowId,
    status: (facture.codeStatut as SubmitResult['status']) || (facture.statut as SubmitResult['status']) || 'MISE_A_DISPOSITION',
    message: String(facture.libelleStatut || resultData.libelle || 'Statut récupéré avec succès.'),
    timestamp: new Date().toISOString(),
    details: resultData
  };
}
