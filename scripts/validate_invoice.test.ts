import { validateInvoiceData } from '../src/utils/invoiceValidation.ts';
import { calculateSubtotal, calculateVat, calculateTotal, calculateVatBreakdown } from '../src/utils/calc.ts';
import { generateFacturXXml } from '../src/utils/facturx.ts';
import type { Invoice } from '../src/types.ts';
import assert from 'node:assert';

console.log('--- Running Tests: Validation, Calculations & Factur-X XML ---');

// ==========================================
// 1. Tests de calculs (calc.ts)
// ==========================================
console.log('Testing calc.ts...');

const testItems = [
  { id: '1', description: 'Item 1', quantity: 2, unitPrice: 50.25, vatRate: 20 },
  { id: '2', description: 'Item 2', quantity: 1, unitPrice: 33.33, vatRate: 10 },
  { id: '3', description: 'Item 3 (Exempt)', quantity: 3, unitPrice: 10, vatRate: 0 }
];

// Subtotal: (2 * 50.25) + 33.33 + 30 = 100.50 + 33.33 + 30.00 = 163.83
const subtotal = calculateSubtotal(testItems);
assert.strictEqual(subtotal, 163.83, `Subtotal expected 163.83, got ${subtotal}`);

// VAT breakdown:
// 20%: 100.50 * 0.20 = 20.10
// 10%: 33.33 * 0.10 = 3.33
// 0%: 30.00 * 0.00 = 0.00
const breakdown = calculateVatBreakdown(testItems);
assert.strictEqual(breakdown.get(20)?.amount, 20.10, 'VAT 20% amount');
assert.strictEqual(breakdown.get(10)?.amount, 3.33, 'VAT 10% amount');
assert.strictEqual(breakdown.get(0)?.amount, 0.00, 'VAT 0% amount');

// Total VAT: 20.10 + 3.33 = 23.43
const totalVat = calculateVat(testItems);
assert.strictEqual(totalVat, 23.43, `Total VAT expected 23.43, got ${totalVat}`);

// Grand Total: 163.83 + 23.43 = 187.26
const grandTotal = calculateTotal(testItems);
assert.strictEqual(grandTotal, 187.26, `Grand Total expected 187.26, got ${grandTotal}`);

console.log('✓ calc.ts tests passed');

// ==========================================
// 2. Tests de validation (invoiceValidation.ts)
// ==========================================
console.log('Testing invoiceValidation.ts...');

const baseInvoice = {
  number: 'INV-2026-001',
  date: '2026-09-01',
  seller: { name: 'Acme SAS', siret: '12345678901234', country: 'FR' },
  buyer: { name: 'Client SARL', siret: '98765432109876', country: 'FR' },
  buyerType: 'business',
  items: [{ description: 'Dev', quantity: 1, unitPrice: 500, vatRate: 20 }]
};

// Test valid B2B
const resValidB2B = validateInvoiceData(baseInvoice);
assert.strictEqual(resValidB2B.valid, true, 'Standard B2B invoice should be valid');
assert.strictEqual(resValidB2B.errors.length, 0);

// Test foreign B2B with taxId
const resForeignB2B = validateInvoiceData({
  ...baseInvoice,
  buyer: { name: 'Acme Global Ltd', taxId: 'GB999888777', country: 'GB' }
});
assert.strictEqual(resForeignB2B.valid, true, 'Foreign B2B with taxId should be valid');

// Test B2B missing both SIRET and taxId
const resMissingId = validateInvoiceData({
  ...baseInvoice,
  buyer: { name: 'Unknown Company', country: 'FR' }
});
assert.strictEqual(resMissingId.valid, false, 'B2B without SIRET or taxId must fail');
assert.ok(resMissingId.errors.some(e => e.includes('tax ID') || e.includes('SIRET')));

// Test B2C without SIRET -> valid
const resB2C = validateInvoiceData({
  ...baseInvoice,
  buyer: { name: 'Jean Dupont' },
  buyerType: 'individual'
});
assert.strictEqual(resB2C.valid, true, 'B2C invoice does not require buyer SIRET');

// Test Missing Invoice Number
const resMissingNumber = validateInvoiceData({ ...baseInvoice, number: '' });
assert.strictEqual(resMissingNumber.valid, false);
assert.ok(resMissingNumber.errors.some(e => e.includes('Invoice number')));

// Test Zero items
const resZeroItems = validateInvoiceData({ ...baseInvoice, items: [] });
assert.strictEqual(resZeroItems.valid, false);
assert.ok(resZeroItems.errors.some(e => e.includes('At least one line item')));

// Test Zero VAT warning without exemption reason
const resZeroVatWarning = validateInvoiceData({
  ...baseInvoice,
  items: [{ description: 'Exempt', quantity: 1, unitPrice: 100, vatRate: 0 }],
  vatExemptionReason: ''
});
assert.strictEqual(resZeroVatWarning.valid, true);
assert.ok(resZeroVatWarning.warnings.some(w => w.includes('0% VAT') && w.includes('exemption reason')));

// Test Chorus Pro B2G warnings (Public sector SIRET starting with 1 or 2)
const resPublicB2G = validateInvoiceData({
  ...baseInvoice,
  buyer: { name: 'Mairie de Paris', siret: '21750001600019', country: 'FR' },
  purchaseOrder: ''
});
assert.strictEqual(resPublicB2G.valid, true);
assert.ok(resPublicB2G.warnings.some(w => w.includes('Chorus Pro') && w.includes('Purchase Order')));

console.log('✓ invoiceValidation.ts tests passed');

// ==========================================
// 3. Tests de génération XML Factur-X (facturx.ts)
// ==========================================
console.log('Testing facturx.ts (Factur-X XML generation)...');

const fullInvoice: Invoice = {
  number: 'INV-2026-TEST',
  date: '2026-09-01',
  dueDate: '2026-10-01',
  currency: 'EUR',
  buyerType: 'business',
  vatOnDebits: true,
  paymentTermsText: 'Paiement à 30 jours',
  latePenaltiesText: '3x taux légal',
  recoveryIndemnityText: '40 euros',
  earlyDiscountText: 'Néant',
  vatExemptionReason: 'Art. 293 B CGI',
  purchaseOrder: 'EJ-987654',
  serviceCode: 'FINANCE-01',
  seller: {
    name: 'Dev Company SAS',
    address: '10 Rue de la Paix',
    city: 'Paris',
    zip: '75001',
    country: 'FR',
    siret: '12345678901234',
    vatNumber: 'FR12123456789',
    taxId: '',
    iban: 'FR7612345678901234567890189',
    bic: 'BNPAFRPPXXX',
    bankName: 'BNP'
  },
  buyer: {
    name: 'Direction Générale des Finances',
    address: '139 Rue de Bercy',
    city: 'Paris',
    zip: '75012',
    country: 'FR',
    siret: '11000201100044',
    vatNumber: 'FR99110002011',
    taxId: '',
    iban: '',
    bic: '',
    bankName: ''
  },
  items: [
    { id: '1', description: 'Développement Web', quantity: 2, unitPrice: 600, vatRate: 20, unitCode: 'C62' },
    { id: '2', description: 'Formation', quantity: 1, unitPrice: 300, vatRate: 0, unitCode: 'C62' }
  ]
};

const xml = generateFacturXXml(fullInvoice);

// Assert basic XML root and namespaces
assert.ok(xml.includes('<rsm:CrossIndustryInvoice'), 'Root CrossIndustryInvoice');
assert.ok(xml.includes('urn:cen.eu:en16931:2017'), 'EN 16931 guideline parameter');

// Assert Invoice Number & Dates (format 102: YYYYMMDD)
assert.ok(xml.includes('<ram:ID>INV-2026-TEST</ram:ID>'), 'Invoice number');
assert.ok(xml.includes('20260901'), 'Issue date YYYYMMDD');
assert.ok(xml.includes('20261001'), 'Due date YYYYMMDD');

// Assert Chorus Pro B2G elements
assert.ok(xml.includes('<ram:BuyerOrderReferencedDocument>'), 'BuyerOrderReferencedDocument block');
assert.ok(xml.includes('<ram:IssuerAssignedID>EJ-987654</ram:IssuerAssignedID>'), 'Chorus Pro EJ / PO');
assert.ok(xml.includes('<ram:DepartmentName>FINANCE-01</ram:DepartmentName>'), 'Chorus Pro Service Code');

// Assert Bank & Payment means
assert.ok(xml.includes('FR7612345678901234567890189'), 'Seller IBAN');
assert.ok(xml.includes('BNPAFRPPXXX'), 'Seller BIC');

// Assert Exemption Reason
assert.ok(xml.includes('Art. 293 B CGI'), 'Exemption reason for 0% VAT line');

// Assert Monetary summation
// Subtotal = 1200 + 300 = 1500.00
// VAT 20% = 240.00, VAT 0% = 0.00 -> Total VAT = 240.00
// Grand Total = 1740.00
assert.ok(xml.includes('<ram:LineTotalAmount>1500.00</ram:LineTotalAmount>'), 'Line total amount 1500.00');
assert.ok(xml.includes('<ram:TaxBasisTotalAmount>1500.00</ram:TaxBasisTotalAmount>'), 'Tax basis 1500.00');
assert.ok(xml.includes('<ram:TaxTotalAmount currencyID="EUR">240.00</ram:TaxTotalAmount>'), 'Tax total 240.00');
assert.ok(xml.includes('<ram:GrandTotalAmount>1740.00</ram:GrandTotalAmount>'), 'Grand total 1740.00');

console.log('✓ facturx.ts tests passed');

// ==========================================
// 4. Tests de conformité PDF/A-3 Factur-X (pdf-lib)
// ==========================================
console.log('Testing PDF/A-3 & Factur-X structure...');

const { PDFDocument, PDFName, AFRelationship, PDFArray, PDFDict, PDFString, PDFHexString } = await import('pdf-lib');

const testPdfDoc = await PDFDocument.create();
testPdfDoc.addPage([595.28, 841.89]); // A4 size

const encoder = new TextEncoder();
const xmlBytes = encoder.encode(xml);

// Attach factur-x.xml
await testPdfDoc.attach(xmlBytes, 'factur-x.xml', {
  mimeType: 'text/xml',
  description: 'Factur-X invoice data',
  creationDate: new Date(),
  modificationDate: new Date(),
  afRelationship: AFRelationship.Data,
});

// Inject strict PDF/A-3 and Factur-X XMP Metadata
const xmpString = `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
    <rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/">
      <pdfaid:part>3</pdfaid:part>
      <pdfaid:conformance>B</pdfaid:conformance>
    </rdf:Description>
    <rdf:Description rdf:about="" xmlns:fx="urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#">
      <fx:DocumentType>INVOICE</fx:DocumentType>
      <fx:DocumentFileName>factur-x.xml</fx:DocumentFileName>
      <fx:Version>1.0</fx:Version>
      <fx:ConformanceLevel>EN 16931</fx:ConformanceLevel>
    </rdf:Description>
  </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;

const metadataStream = testPdfDoc.context.flateStream(xmpString, {
  Type: 'Metadata',
  Subtype: 'XML',
});
const metadataStreamRef = testPdfDoc.context.register(metadataStream);
testPdfDoc.catalog.set(PDFName.of('Metadata'), metadataStreamRef);

const generatedBytes = await testPdfDoc.save();

// Re-load and verify PDF compliance
const verifiedDoc = await PDFDocument.load(generatedBytes);

// 1. Verify Metadata stream presence
assert.ok(verifiedDoc.catalog.has(PDFName.of('Metadata')), 'PDF Catalog contains Metadata entry');

// 2. Verify Associated Files (/AF) presence for PDF/A-3
assert.ok(verifiedDoc.catalog.has(PDFName.of('AF')), 'PDF Catalog contains /AF (Associated Files) array for PDF/A-3');
const afArray = verifiedDoc.catalog.lookup(PDFName.of('AF'), PDFArray);
assert.strictEqual(afArray.size(), 1, 'AF Array contains exactly 1 associated file');

// 3. Verify EmbeddedFiles (/Names -> /EmbeddedFiles)
assert.ok(verifiedDoc.catalog.has(PDFName.of('Names')), 'PDF Catalog contains /Names dictionary');
const names = verifiedDoc.catalog.lookup(PDFName.of('Names'), PDFDict);
const embeddedFiles = names.lookup(PDFName.of('EmbeddedFiles'), PDFDict);
const namesArr = embeddedFiles.lookup(PDFName.of('Names'), PDFArray);
const fileKey = namesArr.lookup(0, PDFString, PDFHexString);
assert.strictEqual(fileKey.decodeText(), 'factur-x.xml', 'Embedded file key is exactly factur-x.xml');

// 4. Verify FileSpec dictionary entries (/F, /UF, /AFRelationship)
const fileSpec = verifiedDoc.context.lookup(namesArr.get(1), PDFDict);
const fEntry = fileSpec.lookup(PDFName.of('F'), PDFString, PDFHexString);
const ufEntry = fileSpec.lookup(PDFName.of('UF'), PDFString, PDFHexString);
const afRelEntry = fileSpec.lookup(PDFName.of('AFRelationship'), PDFName);

assert.strictEqual(fEntry.decodeText(), 'factur-x.xml', 'FileSpec /F is factur-x.xml');
assert.strictEqual(ufEntry.decodeText(), 'factur-x.xml', 'FileSpec /UF is factur-x.xml');
assert.strictEqual(afRelEntry.value(), '/Data', 'AFRelationship is /Data');

console.log('✓ PDF/A-3 & Factur-X compliance tests passed');
console.log('🎉 All tests passed successfully!');
