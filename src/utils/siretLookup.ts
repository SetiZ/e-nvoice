/**
 * SIRET / Company Lookup via API Recherche Entreprises (api.gouv.fr)
 * Free, no authentication required.
 * https://recherche-entreprises.api.gouv.fr
 */

export interface CompanyInfo {
  name: string;
  siret: string;
  siren: string;
  address: string;
  city: string;
  zip: string;
  country: string;
  vatNumber: string;
  isPublicEntity: boolean; // SIRET starts with 1 or 2 (public administration)
  naf: string;
  legalForm: string;
  active: boolean;
}

interface APIEtablissement {
  siret: string;
  adresse: string;
  code_postal: string;
  libelle_commune: string;
  est_siege: boolean;
}

interface APIResult {
  siren: string;
  nom_complet: string;
  nom_raison_sociale: string;
  nature_juridique: string;
  activite_principale: string;
  etat_administratif: string;
  siege: {
    siret: string;
    adresse: string;
    code_postal: string;
    libelle_commune: string;
  };
  matching_etablissements?: APIEtablissement[];
}

interface APIResponse {
  results: APIResult[];
  total_results: number;
}

/**
 * Compute French intra-community VAT number from SIREN.
 * Formula: FR + key + SIREN, where key = (12 + 3 * (SIREN mod 97)) mod 97
 */
function computeVatNumber(siren: string): string {
  const sirenNum = parseInt(siren, 10);
  if (isNaN(sirenNum)) return '';
  const key = (12 + 3 * (sirenNum % 97)) % 97;
  return `FR${String(key).padStart(2, '0')}${siren}`;
}

/**
 * Detect if a SIRET belongs to a public entity.
 * French public entities have a SIREN starting with 1 or 2.
 */
function isPublicSiret(siret: string): boolean {
  const firstChar = siret.charAt(0);
  return firstChar === '1' || firstChar === '2';
}

/**
 * Lookup company information by SIRET number.
 * Uses the free API Recherche Entreprises (api.gouv.fr) — no auth needed.
 */
export async function lookupSiret(siret: string): Promise<CompanyInfo | null> {
  const cleanSiret = siret.replace(/\s+/g, '');
  if (cleanSiret.length !== 14 || !/^\d{14}$/.test(cleanSiret)) {
    return null;
  }

  try {
    const response = await fetch(
      `https://recherche-entreprises.api.gouv.fr/search?q=${cleanSiret}&mtm_campaign=e-nvoice`
    );

    if (!response.ok) {
      console.warn(`SIRET lookup failed (${response.status})`);
      return null;
    }

    const data = (await response.json()) as APIResponse;

    if (!data.results || data.results.length === 0) {
      return null;
    }

    const company = data.results[0];
    const siren = company.siren;

    // Try to find the exact matching établissement by SIRET
    const matchingEtab = company.matching_etablissements?.find(
      (e) => e.siret === cleanSiret
    );

    const address = matchingEtab?.adresse || company.siege.adresse || '';
    const zip = matchingEtab?.code_postal || company.siege.code_postal || '';
    const city = matchingEtab?.libelle_commune || company.siege.libelle_commune || '';

    return {
      name: company.nom_complet || company.nom_raison_sociale || '',
      siret: cleanSiret,
      siren,
      address,
      city,
      zip,
      country: 'FR',
      vatNumber: computeVatNumber(siren),
      isPublicEntity: isPublicSiret(cleanSiret),
      naf: company.activite_principale || '',
      legalForm: company.nature_juridique || '',
      active: company.etat_administratif === 'A',
    };
  } catch (error) {
    console.warn('SIRET lookup error:', error);
    return null;
  }
}
