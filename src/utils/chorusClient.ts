import type { Invoice } from '../types.ts';
import { generateFacturXXml } from './facturx.ts';

export interface ChorusSubmitRequest {
  invoice: Invoice;
  xmlContent?: string;
  pdfBase64?: string;
  isMock?: boolean;
  workerApiKey?: string;
}

export interface ChorusSubmitResponse {
  success: boolean;
  flowId?: string;
  invoiceId?: string;
  status: 'DEPOSEE' | 'MISE_A_DISPOSITION' | 'SERVICE_FAIT' | 'REJETEE' | 'MANDATEE' | 'PAYEE' | 'ERROR';
  message: string;
  timestamp: string;
  details?: Record<string, unknown>;
}

export interface ChorusServiceOption {
  code: string;
  label: string;
}

function buildWorkerHeaders(workerApiKey?: string, includeJsonContentType = false): HeadersInit {
  const headers: Record<string, string> = {};
  if (includeJsonContentType) {
    headers['Content-Type'] = 'application/json';
  }
  if (workerApiKey && workerApiKey.trim() !== '') {
    headers['Authorization'] = `Bearer ${workerApiKey.trim()}`;
  }
  return headers;
}

export async function submitToChorusPro(
  workerUrl: string,
  request: ChorusSubmitRequest
): Promise<ChorusSubmitResponse> {
  const xml = request.xmlContent || generateFacturXXml(request.invoice);

  // Explicit opt-in simulation mode only (never silent fallback)
  if (request.isMock) {
    await new Promise(resolve => setTimeout(resolve, 1200));
    const randomFlow = `CHORUS-MOCK-${Math.floor(100000 + Math.random() * 900000)}`;
    return {
      success: true,
      flowId: randomFlow,
      invoiceId: request.invoice.number,
      status: 'DEPOSEE',
      message: 'Simulation locale Chorus Pro réussie (aucune facture envoyée) : statut simulé DÉPOSÉE.',
      timestamp: new Date().toISOString(),
      details: {
        siretBuyer: request.invoice.buyer.siret,
        engagementJuridique: request.invoice.purchaseOrder || 'N/A',
        serviceCode: request.invoice.serviceCode || 'N/A',
        totalTTC: request.invoice.items.reduce((acc, i) => acc + (i.quantity * i.unitPrice * (1 + i.vatRate / 100)), 0).toFixed(2),
        currency: request.invoice.currency || 'EUR'
      }
    };
  }

  if (!workerUrl || workerUrl.trim() === '') {
    throw new Error(
      'URL du Proxy Cloudflare Worker manquante. Renseignez l\'URL de votre Worker ou cochez le mode simulation pour tester.'
    );
  }

  // Real submission to Cloudflare Worker proxy
  const cleanUrl = workerUrl.trim().replace(/\/+$/, '');
  const response = await fetch(`${cleanUrl}/api/chorus/submit`, {
    method: 'POST',
    headers: buildWorkerHeaders(request.workerApiKey, true),
    body: JSON.stringify({
      invoiceNumber: request.invoice.number,
      buyerSiret: request.invoice.buyer.siret?.replace(/\s+/g, ''),
      purchaseOrder: request.invoice.purchaseOrder?.trim(),
      // Preserve serviceCode verbatim (Chorus rejects GFT_MSG_01.033 if whitespace is altered)
      serviceCode: request.invoice.serviceCode,
      xmlData: xml,
      pdfBase64: request.pdfBase64,
      isMock: false
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    let errorJson: { message?: string } | undefined;
    try {
      errorJson = JSON.parse(errorText) as { message?: string };
    } catch {
      // not json
    }
    throw new Error(errorJson?.message || `Erreur Worker Chorus Pro (${response.status}): ${errorText}`);
  }

  return (await response.json()) as ChorusSubmitResponse;
}

export async function checkChorusStatus(
  workerUrl: string,
  flowId: string,
  options: { isMock?: boolean; workerApiKey?: string } = {}
): Promise<ChorusSubmitResponse> {
  if (options.isMock || flowId.startsWith('CHORUS-MOCK-')) {
    await new Promise(resolve => setTimeout(resolve, 800));
    return {
      success: true,
      flowId,
      status: 'MISE_A_DISPOSITION',
      message: 'Statut simulé : Facture mise à disposition du service destinataire.',
      timestamp: new Date().toISOString()
    };
  }

  if (!workerUrl || workerUrl.trim() === '') {
    throw new Error('URL du Proxy Cloudflare Worker manquante pour vérifier le statut.');
  }

  const cleanUrl = workerUrl.trim().replace(/\/+$/, '');
  const res = await fetch(`${cleanUrl}/api/chorus/status/${encodeURIComponent(flowId)}`, {
    headers: buildWorkerHeaders(options.workerApiKey)
  });
  if (!res.ok) {
    throw new Error(`Impossible de récupérer le statut (${res.status})`);
  }
  return (await res.json()) as ChorusSubmitResponse;
}

export async function fetchChorusServices(
  workerUrl: string,
  siret: string,
  options: { workerApiKey?: string; isMock?: boolean } = {}
): Promise<ChorusServiceOption[]> {
  if (!workerUrl || workerUrl.trim() === '') {
    return [];
  }
  const cleanUrl = workerUrl.trim().replace(/\/+$/, '');
  const query = options.isMock ? '?mock=true' : '';
  const res = await fetch(`${cleanUrl}/api/chorus/services/${encodeURIComponent(siret)}${query}`, {
    headers: buildWorkerHeaders(options.workerApiKey)
  });
  if (!res.ok) {
    throw new Error(`Impossible de charger les services (${res.status})`);
  }
  const data = (await res.json()) as { services?: ChorusServiceOption[] };
  return data.services || [];
}
