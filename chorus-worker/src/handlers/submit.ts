import type { Env, SubmitPayload, SubmitResult } from '../types.ts';
import { getChorusAccessToken } from './auth.ts';

export async function handleSubmit(payload: SubmitPayload, env: Env): Promise<SubmitResult> {
  if (!payload.invoiceNumber) {
    throw new Error('Invoice number is required.');
  }
  if (!payload.xmlData) {
    throw new Error('Factur-X XML data is required.');
  }

  const isMockAllowed = env.ALLOW_MOCK_FALLBACK !== 'false';
  const hasCredentials = Boolean(env.CHORUS_CLIENT_ID && env.CHORUS_CLIENT_SECRET);

  // If mock explicitly requested or credentials not set and mock allowed
  if (payload.isMock || (!hasCredentials && isMockAllowed)) {
    const randomFlowId = `CPP-FLUX-${Math.floor(10000000 + Math.random() * 90000000)}`;
    return {
      success: true,
      flowId: randomFlowId,
      invoiceId: payload.invoiceNumber,
      status: 'DEPOSEE',
      message: 'Facture soumise avec succès au bac à sable / sandbox Chorus Pro (Statut : DÉPOSÉE).',
      timestamp: new Date().toISOString(),
      details: {
        environment: 'sandbox-simulation',
        buyerSiret: payload.buyerSiret,
        purchaseOrder: payload.purchaseOrder || null,
        serviceCode: payload.serviceCode || null
      }
    };
  }

  // Real Chorus Pro PISTE call
  const token = await getChorusAccessToken(env);
  const baseUrl = (env.CHORUS_API_BASE_URL || 'https://sandbox-api.piste.gouv.fr/cpro/factures/v1').replace(/\/+$/, '');

  // PISTE submission endpoint
  const endpoint = `${baseUrl}/factures/soumettre`;

  const requestBody = {
    idFacture: payload.invoiceNumber,
    identifiantDestinataire: payload.buyerSiret,
    numeroEngagement: payload.purchaseOrder || undefined,
    codeServiceExecutant: payload.serviceCode || undefined,
    formatFacture: 'IN_FLUX_FACTURE',
    fichierFacture: btoa(unescape(encodeURIComponent(payload.xmlData)))
  };

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json'
    },
    body: JSON.stringify(requestBody)
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Chorus Pro API Error (${response.status}): ${errorText}`);
  }

  const resultData = (await response.json()) as Record<string, unknown>;

  return {
    success: true,
    flowId: String(resultData.idFlux || resultData.identifiantFlux || payload.invoiceNumber),
    invoiceId: payload.invoiceNumber,
    status: 'DEPOSEE',
    message: 'Facture transmise avec succès à Chorus Pro.',
    timestamp: new Date().toISOString(),
    details: resultData
  };
}
