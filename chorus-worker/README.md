# e-nvoice Chorus Pro Worker Proxy

Cloudflare Worker assurant le rôle de proxy sécurisé vers l'API Chorus Pro PISTE pour la transmission automatique de factures Factur-X / EN 16931.

## 🚀 Fonctionnalités
- **OAuth2 Client Credentials** automatique avec l'API PISTE AIFE (`/api/oauth/token`)
- **En-tête `cpro-account`** (`base64(login:password)`) pour le compte technique Chorus Pro
- **Cache de token** (in-memory + KV Cloudflare avec marge d'expiration)
- **Authentification appelant** (`Authorization: Bearer <WORKER_API_KEY>`)
- **Soumission directe de factures** (`POST /api/chorus/submit` → `/cpro/factures/v1/deposer/flux`)
- **Consultation de statut** (`GET /api/chorus/status/:identifiantFactureCPP` → `/cpro/factures/v1/consulter/fournisseur`)
- **Annuaire des services** (`GET /api/chorus/services/:siret` → `/cpro/structures/v1/rechercher` + `/rechercher/services`)
- **Mode Simulation** explicite (via `isMock: true` et `ALLOW_MOCK_FALLBACK = "true"`)

## ⚙️ Configuration & Secrets

Configurer les variables et secrets dans Wrangler :
```bash
cd chorus-worker

# Identifiants PISTE AIFE
wrangler secret put CHORUS_CLIENT_ID
wrangler secret put CHORUS_CLIENT_SECRET

# Compte technique Chorus Pro (header cpro-account)
wrangler secret put CHORUS_TECH_LOGIN
wrangler secret put CHORUS_TECH_PASSWORD

# Clé secrète protégeant votre Worker
wrangler secret put WORKER_API_KEY

# (Optionnel) Créer un namespace KV pour le cache de token
wrangler kv:namespace create "TOKEN_KV"
# Puis ajouter l'ID retourné dans wrangler.toml
```

## 💻 Déploiement

```bash
# Tester en local
npm run dev

# Déployer sur Cloudflare Workers
npm run deploy
```

Une fois déployé, renseignez l'URL de votre worker (ex: `https://e-nvoice-chorus-proxy.votre-compte.workers.dev`) dans l'interface e-nvoice pour activer la transmission directe en 1 clic.
