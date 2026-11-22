# e-nvoice Chorus Pro Worker Proxy

Cloudflare Worker assurant le rôle de proxy sécurisé vers l'API Chorus Pro PISTE pour la transmission automatique de factures Factur-X / EN 16931.

## 🚀 Fonctionnalités
- **OAuth2 Client Credentials** automatique avec l'API PISTE AIFE (`/oauth/token`)
- **Cache de token** (in-memory + KV Cloudflare)
- **Soumission directe de factures** (`POST /api/chorus/submit`)
- **Consultation de statut de traitement** (`GET /api/chorus/status/:idFlux`)
- **Mode Bac à sable / Simulation** intégré pour tester sans identifiants

## ⚙️ Configuration & Secrets

Configurer les variables et secrets dans Wrangler :
```bash
cd chorus-worker

# Identifiants PISTE AIFE
wrangler secret put CHORUS_CLIENT_ID
wrangler secret put CHORUS_CLIENT_SECRET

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
