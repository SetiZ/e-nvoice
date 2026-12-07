import type { Env, SubmitPayload, SubmitResult } from '../types.ts';
import { getChorusAccessToken, getCproAccountHeader, hasChorusCredentials } from './auth.ts';

function toBase64Utf8(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (const b of bytes) {
    binary += String.fromCharCode(b);
  }
  return btoa(binary);
}

export async function handleSubmit(payload: SubmitPayload, env: Env): Promise<SubmitResult> {
  if (!payload.invoiceNumber) {
    throw new Error('Invoice number is required.');
  }
  if (!payload.xmlData && !payload.pdfBase64) {
    throw new Error('Factur-X XML or PDF data is required.');
  }

  const isMockAllowed = env.ALLOW_MOCK_FALLBACK === 'true';

  // Explicit opt-in simulation only
  if (payload.isMock) {
    if (!isMockAllowed) {
      throw new Error('Mock mode is disabled on this Worker deployment (ALLOW_MOCK_FALLBACK != "true").');
    }
    const randomFlowId = `CPP-FLUX-${Math.floor(10000000 + Math.random() * 90000000)}`;
    return {
      success: true,
      flowId: randomFlowId,
      invoiceId: payload.invoiceNumber,
      status: 'DEPOSEE',
      message: 'Facture soumise avec succès au mode simulation (Statut : DÉPOSÉE).',
      timestamp: new Date().toISOString(),
      details: {
        environment: 'sandbox-simulation',
        buyerSiret: payload.buyerSiret,
        purchaseOrder: payload.purchaseOrder || null,
        serviceCode: payload.serviceCode || null
      }
    };
  }

  if (!hasChorusCredentials(env)) {
    throw new Error(
      'Chorus Pro credentials are not configured on this Worker (CHORUS_CLIENT_ID, CHORUS_CLIENT_SECRET, CHORUS_TECH_LOGIN, CHORUS_TECH_PASSWORD).'
    );
  }

  // Real Chorus Pro PISTE call: POST /cpro/factures/v1/deposer/flux
  const token = await getChorusAccessToken(env);
  const cproAccount = getCproAccountHeader(env);
  const baseUrl = (env.CHORUS_API_BASE_URL || 'https://sandbox-api.piste.gouv.fr/cpro/factures/v1').replace(/\/+$/, '');
  const endpoint = `${baseUrl}/deposer/flux`;

  const safeInvoiceNumber = payload.invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, '_');
  const hasPdf = Boolean(payload.pdfBase64);

  const requestBody = {
    idUtilisateurCourant: 0,
    fichierFlux: hasPdf ? payload.pdfBase64 : toBase64Utf8(payload.xmlData),
    nomFichier: hasPdf ? `${safeInvoiceNumber}.pdf` : `${safeInvoiceNumber}.xml`,
    syntaxeFlux: hasPdf ? 'IN_DP_E2_CII_FACTURX' : 'IN_DP_E1_CII_16B',
    avecSignature: false
  };

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'cpro-account': cproAccount,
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

  if (typeof resultData.codeRetour === 'number' && resultData.codeRetour !== 0) {
    throw new Error(`Chorus Pro rejected flux (${resultData.codeRetour}): ${String(resultData.libelle || 'Unknown error')}`);
  }

  return {
    success: true,
    flowId: String(
      resultData.numeroFluxDepot ||
        resultData.identifiantFlux ||
        resultData.idFlux ||
        payload.invoiceNumber
    ),
    invoiceId: payload.invoiceNumber,
    status: 'DEPOSEE',
    message: 'Facture transmise avec succès à Chorus Pro.',
    timestamp: new Date().toISOString(),
    details: resultData
  };
}
