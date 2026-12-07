import type { Invoice } from '../types.ts';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  compliantStandard: string;
}

export function validateInvoiceData(rawArgs: Invoice | Record<string, unknown>): ValidationResult {
  const args = rawArgs as Record<string, unknown>;
  const errors: string[] = [];
  const warnings: string[] = [];

  const seller = (args.seller || {}) as Record<string, unknown>;
  const buyer = (args.buyer || {}) as Record<string, unknown>;

  // EN 16931 BR-1 & BR-2: Number & Date
  if (!args.number || String(args.number).trim() === '') {
    errors.push('Invoice number is missing (BR-1).');
  }
  if (!args.date || String(args.date).trim() === '') {
    errors.push('Invoice issue date is missing (BR-2).');
  }

  // Currency
  const currency = String(args.currency || 'EUR');
  if (!['EUR', 'USD', 'GBP', 'CHF'].includes(currency)) {
    warnings.push(`Currency "${currency}" is not standard for this generator.`);
  }

  // Seller checks (BR-CO-04, BR-CO-05, BR-CO-09)
  if (!seller.name || String(seller.name).trim() === '') {
    errors.push('Seller company name is required (BR-CO-04).');
  }
  const sellerCountry = String(seller.country || 'FR').toUpperCase();
  const cleanSellerSiret = String(seller.siret || '').replace(/\s+/g, '');
  if (sellerCountry === 'FR' && cleanSellerSiret) {
    if (!/^\d{14}$/.test(cleanSellerSiret)) {
      warnings.push('Seller SIRET should consist of exactly 14 digits.');
    }
  }

  // Buyer checks (BR-07, BR-FR-CO-02)
  if (!buyer.name || String(buyer.name).trim() === '') {
    errors.push('Buyer company/client name is required (BR-07).');
  }

  const isBusiness = args.buyerType === 'business' || !args.buyerType;
  if (isBusiness) {
    if (!buyer.siret && !buyer.taxId && !buyer.vatNumber) {
      errors.push('Buyer SIREN/SIRET (or tax ID for foreign buyers) is required for B2B invoices.');
    }
  }

  const cleanBuyerSiret = String(buyer.siret || '').replace(/\s+/g, '');
  const buyerCountry = String(buyer.country || 'FR').toUpperCase();
  if (buyerCountry === 'FR' && cleanBuyerSiret && !/^\d{14}$/.test(cleanBuyerSiret)) {
    warnings.push('Buyer SIRET should consist of exactly 14 digits.');
  }

  // Line items checks (BR-16)
  const items = Array.isArray(args.items) ? (args.items as Array<Record<string, unknown>>) : [];
  if (items.length === 0) {
    errors.push('At least one line item is required (BR-16).');
  } else {
    let hasZeroVat = false;
    items.forEach((item, index) => {
      const lineNum = index + 1;
      const qty = Number(item.quantity ?? 1);
      const price = Number(item.unitPrice ?? 0);
      const vatRate = Number(item.vatRate ?? 0);

      if (qty <= 0) {
        errors.push(`Line item ${lineNum}: quantity must be greater than 0.`);
      }
      if (price < 0) {
        warnings.push(`Line item ${lineNum}: negative unit price detected.`);
      }
      if (vatRate === 0) {
        hasZeroVat = true;
      }
    });

    // Zero VAT exemption reason (BR-O-01)
    if (hasZeroVat && (!args.vatExemptionReason || String(args.vatExemptionReason).trim() === '')) {
      warnings.push('A line item has 0% VAT. A VAT exemption reason (e.g. "Franchise en base art. 293 B du CGI") is strongly recommended (BR-O-01).');
    }
  }

  // Chorus Pro (B2G) specific checks
  const purchaseOrder = String(args.purchaseOrder || '').trim();
  const serviceCode = String(args.serviceCode || '').trim();
  // Public sector SIRET in France often starts with 1 or 2 (ministères, collectivités, universités, hôpitaux)
  const isLikelyFrenchPublicSector = buyerCountry === 'FR' && /^[12]\d{13}$/.test(cleanBuyerSiret);

  if (isLikelyFrenchPublicSector || purchaseOrder || serviceCode) {
    if (!purchaseOrder) {
      warnings.push('Chorus Pro (B2G): Purchase Order / Engagement Juridique (EJ) is required by public administrations to avoid invoice rejection.');
    }
    if (!serviceCode && isLikelyFrenchPublicSector) {
      warnings.push('Chorus Pro (B2G): Service Code may be required for large public entities (e.g. ministries, hospitals, universities).');
    }
  }

  // Bank details check
  const iban = String(seller.iban || '').replace(/\s+/g, '');
  if (iban && !/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/i.test(iban)) {
    warnings.push('Seller IBAN format appears invalid.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    compliantStandard: 'EN 16931 / Factur-X / CIUS-FR'
  };
}
