# e-nvoice - Générateur Factur-X & EN 16931 (WebMCP & 100% Client-Side)

![Deploy to GitHub Pages](https://github.com/SetiZ/e-nvoice/actions/workflows/deploy.yml/badge.svg)
![Conforme EN 16931](https://img.shields.io/badge/Norme-EN%2016931%20%2F%20Factur--X-blue.svg)
![WebMCP Ready](https://img.shields.io/badge/WebMCP-IA%20Ready-60a5fa.svg)
![Client Side Only](https://img.shields.io/badge/Privacy-100%25%20C%C3%B4t%C3%A9%20Client-emerald.svg)

**e-nvoice** est un générateur gratuit, rapide et 100% sécurisé de factures électroniques au format **Factur-X / EN 16931** (PDF/A-3 hybride contenant le fichier XML structuré UN/CEFACT CrossIndustryInvoice).

Prêt pour la **réforme française 2026 de la facturation électronique B2B**, l'application fonctionne entièrement dans le navigateur sans envoyer aucune donnée financière sur un serveur distant.

🌐 **Demo en ligne** : [https://e-nvoice.pages.dev/](https://e-nvoice.pages.dev/)

---

## ✨ Fonctionnalités Clés

- 📄 **Conformité Factur-X / EN 16931** : Génère un document PDF/A-3 embarquant automatiquement le schéma XML obligatoire (`factur-x.xml` conforme UN/CEFACT CII).
- 💾 **Export Direct XML Factur-X** : Téléchargez directement le fichier XML brut `factur-x.xml` pour vos intégrations ou vos outils comptables.
- 💾 **Persistance Locale du Profil Émetteur** : Mémorisation automatique et 100% locale (navigateur `localStorage`) de vos coordonnées d'entreprise (nom, SIRET, adresse, IBAN, mentions) sans jamais avoir à les retaper.
- 👤 **Support Particuliers (B2C) & Entreprises (B2B)** : Basculez en 1 clic entre facturation B2B et facturation B2C (omission automatique des SIRET/TVA non applicables aux particuliers).
- 🌍 **Factures Internationales & Multi-Devises** : Prise en charge des devises EUR (€), USD ($), GBP (£), CHF et des identifiants fiscaux étrangers pour vos clients hors de France.
- 🏦 **Coordonnées Bancaires & Mentions Légales** : Intègre les champs IBAN/BIC dans le XML et le PDF, ainsi que les mentions obligatoires françaises (pénalités de retard, indemnité forfaitaire de 40 € pour frais de recouvrement, escompte, option TVA sur les débits, motifs d'exonération de TVA).
- 🏛️ **Chorus Pro & Marchés Publics (B2G)** : Prise en charge native de l'Engagement Juridique (EJ), du Code Service Exécutant, guide interactif anti-rejet et module de télétransmission directe via Cloudflare Worker proxy (`chorus-worker/`).
- 🔒 **Confidentialité Totale (100% Côté Client)** : La création du PDF et du XML s'effectue localement en JavaScript. Zéro serveur, zéro traqueur.
- ⚡ **Support WebMCP (Model Context Protocol)** : Intègre un serveur MCP natif au navigateur permettant aux agents IA (Claude, ChatGPT, Chrome AI) de pré-remplir, valider ou générer des factures via `window.mcp` et `postMessage`.
- 🌐 **Multilingue (FR / EN)** : Interface et factures générables en Français (par défaut) et en Anglais.
- 🔍 **Optimisé SEO / AEO / GEO** : Métadonnées structurées JSON-LD (`SoftwareApplication` & `FAQPage`), manifestes `llms.txt` et `/.well-known/mcp.json` pour le référencement par les moteurs de recherche génératifs (Perplexity, SearchGPT, Gemini).

---

## 🤖 WebMCP (Model Context Protocol)

**e-nvoice** expose une API **WebMCP** disponible directement dans la fenêtre du navigateur (`window.mcp`) ainsi qu'un écouteur JSON-RPC 2.0 via `window.postMessage`. Là où le navigateur expose l'API native (`document.modelContext` — Chrome isolé à l'origine / origin trial), les outils sont aussi enregistrés via `document.modelContext.registerTool` ; `window.postMessage` reste la voie de repli toujours fonctionnelle.

### Outils Disponibles pour les Agents IA :

| Outil | Description |
| :--- | :--- |
| `calculate_invoice_totals` | Calcule les sous-totaux HT, montants de TVA et total TTC à partir des lignes de facturation. |
| `validate_invoice_data` | Vérifie la présence des champs obligatoires (SIRET ou tax ID étranger pour le B2B, TVA, dates, lignes) selon la norme EN 16931. |
| `generate_facturx_xml` | Génère le flux XML brut UN/CEFACT CrossIndustryInvoice v100. |
| `generate_facturx_invoice` | Déclenche la création et le téléchargement du fichier PDF/A-3 hybride Factur-X. |

---

## 🇫🇷 Compatibilité Chorus Pro & Marchés Publics (B2G)

**e-nvoice génère des factures 100% compatibles avec [Chorus Pro](https://portail.chorus-pro.gouv.fr/)**, la plateforme gouvernementale française pour la facturation des entités publiques (ministères, collectivités, hôpitaux, universités).

### ✅ Ce qui est intégré :
- Format **Factur-X / EN 16931** (PDF/A-3 hybride avec XML UN/CEFACT D16B).
- **Numéro d'Engagement Juridique (EJ) / Bon de commande** : encodé dans `<ram:BuyerOrderReferencedDocument><ram:IssuerAssignedID>` (BT-13).
- **Code Service Exécutant** : encodé dans `<ram:BuyerTradeParty><ram:DefinedTradeContact><ram:DepartmentName>`.
- **Transmission directe Chorus Pro (API / Cloudflare Worker)** : module intégré permettant de transmettre la facture directement via le proxy Cloudflare Worker (`chorus-worker/`) ou de tester en mode simulation bac à sable.
- **Guide interactif dans l'application** : accessible via le bouton `🏛️ Chorus Pro` avec tutoriel en 5 étapes, checklist anti-rejet et interface de télétransmission.
- **Documentation d'intégration API** : consultez [`CHORUS_PRO_GUIDE.md`](./CHORUS_PRO_GUIDE.md) (guide pratique & explications EJ/Code Service/PISTE), [`CHORUS_PRO_INTEGRATION_PLAN.md`](./CHORUS_PRO_INTEGRATION_PLAN.md) et [`chorus-worker/README.md`](./chorus-worker/README.md).

### 📥 Comment déposer sur Chorus Pro :
1. Renseignez votre facture avec le SIRET de l'administration publique, l'EJ et le Code Service.
2. Téléchargez le PDF Factur-X généré par e-nvoice.
3. Connectez-vous sur [portail.chorus-pro.gouv.fr](https://portail.chorus-pro.gouv.fr).
4. Rendez-vous dans **"Factures émises"** → **"Déposer une facture"** et choisissez **"Fichier structuré / mixte (Factur-X)"**.
5. Déposez votre fichier : toutes les données comptables, lignes et références sont extraites instantanément par Chorus Pro !

### 💡 Conseils Anti-Rejet :
- **Engagement Juridique (EJ)** : demandez toujours ce numéro à votre contact administratif avant facturation.
- **Code Service** : indispensable pour les structures comportant plusieurs services comptables (hôpitaux, rectorats, ministères).
- Déposez toujours en mode **"Fichier structuré (Factur-X)"** pour déclencher la validation automatique instantanée.

---

## 🤖 WebMCP (Beta) - Intégration IA ⚠️

**e-nvoice** expose une API **WebMCP** (Model Context Protocol) **en version bêta** directement dans le navigateur.

> ⚠️ **Statut Beta**: Le support WebMCP/MCP par les plateformes IA évolue rapidement. Les fonctionnalités décrites ci-dessous reflètent l'état **août 2026** et peuvent changer. L'API `window.mcp` fonctionne de manière fiable **uniquement depuis la page e-nvoice elle-même**.

**e-nvoice** permet aux développeurs et scripts d'interagir avec l'application pour pré-remplir, valider ou générer des factures de manière programmatique.

### 🛠️ Outils Disponibles

| Outil | Description | Paramètres |
| :--- | :--- | :--- |
| `calculate_invoice_totals` | Calcule HT, TVA et TTC à partir des lignes | `items: Array<{quantity, unitPrice, vatRate}>` |
| `validate_invoice_data` | Vérifie les champs obligatoires EN 16931 | `number, date, seller: {name, siret}, buyer: {name, siret}, buyerType, items` |
| `generate_facturx_xml` | Génère le XML UN/CEFACT brut | `invoice: Invoice` |
| `generate_facturx_invoice` | Génère et télécharge le PDF Factur-X | `invoice: Invoice, lang: 'fr'/'en'` |

### 🌐 Méthodes de Connexion

> ⚠️ **Important**: L'API WebMCP d'e-nvoice (`window.mcp`) **ne fonctionne que depuis la page e-nvoice elle-même** en raison des restrictions de sécurité des navigateurs. Les plateformes IA externes **ne peuvent pas y accéder directement**.

| Méthode | Description | Fonctionne avec |
|---------|-------------|-----------------|
| **Console Navigateur (DevTools)** | `window.mcp.callTool()` directement | ✅ Tous navigateurs |
| **Extensions Navigateur** | Scripts injectés dans la page | ✅ Extensions Chrome/Edge |
| **Bookmarklets** | JavaScript bookmark | ✅ Tous navigateurs |
| **Clients MCP locaux** | Connexion via `.well-known/mcp.json` | ✅ Claude Desktop, clients MCP |
| **ChatGPT Actions** | Import OpenAPI | ❌ **Non** (nécessite un serveur) |
| **Claude.ai (web)** | Accès direct | ❌ **Non** (restrictions cross-origin) |
| **Gemini.google.com** | Accès direct | ❌ **Non** (restrictions cross-origin) |
| **Mistral Le Chat** | Accès direct | ❌ **Non** (pas de support MCP) |

> ❓ **Pourquoi Chrome DevTools > Application > WebMCP ne montre pas les outils ?**
> Chrome's WebMCP viewer affiche uniquement les serveurs MCP **enregistrés avec Chrome** (via `chrome://settings/ai`). L'API `window.mcp` d'e-nvoice est une implémentation **custom** qui n'apparaît pas dans cette section. C'est normal en développement local.

> ✨ **WebMCP natif Chrome** : e-nvoice enregistre également ses outils via l'API WebMCP native de Chrome (`document.modelContext.registerTool`), ce qui leur permet d'apparaître dans l'inspecteur WebMCP et d'être découverts par les agents Chrome. Cette fonctionnalité est **automatique et progressive** : elle s'active uniquement lorsque le navigateur expose `document.modelContext` (Chrome + isolation d'origine), et bascule en silence sur l'API `window.mcp` sinon.

### 📖 Méthodes Fonctionnelles

#### ✅ **1. Console Navigateur (Tous navigateurs)**
La méthode la plus simple et universelle :

```javascript
// Sur la page e-nvoice, ouvrez DevTools (F12) puis :
await window.mcp.callTool('generate_facturx_invoice', {
  invoice: {
    number: 'INV-2026-001',
    date: '2026-08-11',
    seller: { name: 'Mon Entreprise', siret: '12345678900012', vatNumber: 'FRXX123456789' },
    buyer: { name: 'Client SA', siret: '98765432100010' },
    items: [{ description: 'Service', quantity: 1, unitPrice: 1000, vatRate: 20 }]
  },
  lang: 'fr'
});
```

#### ✅ **2. JSON-RPC via postMessage (Extensions, iframes)**
Pour les intégrations qui ne peuvent pas accéder directement à `window.mcp` :

```javascript
// Envoyer une requête
window.postMessage({
  jsonrpc: '2.0',
  id: 1,
  method: 'tools/call',
  params: {
    name: 'calculate_invoice_totals',
    arguments: { items: [{ quantity: 2, unitPrice: 500, vatRate: 20 }] }
  }
}, '*');

// Recevoir la réponse
window.addEventListener('message', (event) => {
  if (event.data?.jsonrpc === '2.0' && event.data.id === 1) {
    console.log('Résultat:', event.data.result);
  }
});
```

#### ⚠️ **3. Claude Desktop (MCP natif)**
Claude Desktop peut découvrir le manifest MCP, mais **ne peut pas accéder à `window.mcp`** de votre navigateur. Pour une intégration locale, vous auriez besoin d'un serveur MCP séparé (non inclus dans e-nvoice).

#### ❌ **4. ChatGPT Actions / Autres plateformes web**
Ces méthodes **ne fonctionnent PAS** avec e-nvoice car :
- ChatGPT Actions nécessite un **endpoint HTTP server-side** (e-nvoice est 100% client-side)
- Claude.ai, Gemini, Mistral Le Chat **ne peuvent pas accéder** au `window` d'autres onglets pour des raisons de sécurité

> 💡 **Solution alternative pour les plateformes web** : Guidez l'utilisateur pour qu'il exécute manuellement le code JavaScript dans la console de la page e-nvoice.

### 🔗 Ressources de Découverte
- **Manifest MCP** : `/.well-known/mcp.json`
- **Fichier LLM** : `/llms.txt` (pour Perplexity, SearchGPT)
- **OpenAPI** : `/openapi.json` (pour ChatGPT, Postman)

---

## 🚀 Développement Local

### Prérequis
- [Node.js](https://nodejs.org/) (v18 ou supérieur)
- npm

### Installation & Lancement

```bash
# Cloner le dépôt
git clone https://github.com/SetiZ/e-nvoice.git
cd e-nvoice

# Installer les dépendances
npm install

# Lancer le serveur de développement Vite
npm run dev
```

### Build de Production

```bash
npm run build
```

---

## 🛠️ Stack Technique

- **Framework** : React 19 + TypeScript + Vite
- **Génération PDF & XML** : `jspdf`, `pdf-lib`
- **Icônes & UI** : `lucide-react`, Glassmorphism CSS avec police Google *Outfit*
- **Standards** : Factur-X 1.0.06 / EN 16931-1 / UN/CEFACT CII D16B

---

## 📜 Licence

Projet sous licence MIT - Libre d'utilisation et de modification.
