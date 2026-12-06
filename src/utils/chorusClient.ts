import type { Invoice } from '../types.ts';
import { generateFacturXXml } from './facturx.ts';

export interface ChorusSubmitRequest {
  invoice: Invoice;
  xmlContent?: string;
  pdfBase64?: string;
  isMock?: boolean;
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

export async function submitToChorusPro(
  workerUrl: string,
  request: ChorusSubmitRequest
): Promise<ChorusSubmitResponse> {
  const xml = request.xmlContent || generateFacturXXml(request.invoice);

  // Mode mock / simulation locale si sélectionné ou si aucune URL de worker n'est spécifiée
  if (request.isMock || !workerUrl || workerUrl.trim() === '') {
    await new Promise(resolve => setTimeout(resolve, 1200));
    const randomFlow = `CHORUS-MOCK-${Math.floor(100000 + Math.random() * 900000)}`;
    return {
      success: true,
      flowId: randomFlow,
      invoiceId: request.invoice.number,
      status: 'DEPOSEE',
      message: 'Simulation sandbox Chorus Pro réussie : facture enregistrée avec le statut DÉPOSÉE.',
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

  // Envoi réel vers le proxy Cloudflare Worker
  const cleanUrl = workerUrl.replace(/\/+$/, '');
  const response = await fetch(`${cleanUrl}/api/chorus/submit`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      invoiceNumber: request.invoice.number,
      buyerSiret: request.invoice.buyer.siret?.replace(/\s+/g, ''),
      purchaseOrder: request.invoice.purchaseOrder?.trim(),
      serviceCode: request.invoice.serviceCode?.trim(),
      xmlData: xml,
      pdfBase64: request.pdfBase64,
      isMock: false
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    let errorJson;
    try {
      errorJson = JSON.parse(errorText);
    } catch {
      // not json
    }
    throw new Error(errorJson?.message || `Erreur Worker Chorus Pro (${response.status}): ${errorText}`);
  }

  return (await response.json()) as ChorusSubmitResponse;
}

export async function checkChorusStatus(
  workerUrl: string,
  flowId: string
): Promise<ChorusSubmitResponse> {
  if (!workerUrl || workerUrl.trim() === '' || flowId.startsWith('CHORUS-MOCK-')) {
    await new Promise(resolve => setTimeout(resolve, 800));
    return {
      success: true,
      flowId,
      status: 'MISE_A_DISPOSITION',
      message: 'Statut simulé : Facture mise à disposition du service destinataire.',
      timestamp: new Date().toISOString()
    };
  }

  const cleanUrl = workerUrl.replace(/\/+$/, '');
  const res = await fetch(`${cleanUrl}/api/chorus/status/${encodeURIComponent(flowId)}`);
  if (!res.ok) {
    throw new Error(`Impossible de récupérer le statut (${res.status})`);
  }
  return (await res.json()) as ChorusSubmitResponse;
}
