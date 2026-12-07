# Guide Pratique : Facturer sur Chorus Pro & Transmission Automatique (PISTE)

Ce guide détaille tout ce que vous devez savoir pour facturer les entités publiques françaises (ministères, mairies, universités, hôpitaux, établissements publics) sans rejet, ainsi que le fonctionnement de la télétransmission automatique via l'API PISTE et le Worker Cloudflare.

---

## 🏛️ 1. Les 3 Identifiants Indispensables pour Facturer le Secteur Public

Pour qu'une facture soit acceptée et payée par une administration publique sans être rejetée par le logiciel de comptabilité publique (Chorus), elle doit comporter **trois informations clés** :

| Champ e-nvoice | Balise Factur-X / EN 16931 | Obligatoire ? | Rôle dans le traitement comptable |
| :--- | :--- | :--- | :--- |
| **SIRET Destinataire** | `<ram:BuyerTradeParty>` | **Oui (100%)** | Identifie légalement l'entité publique acheteuse. |
| **Code Service Exécutant** | `<ram:DefinedTradeContact><ram:DepartmentName>` (convention Chorus Pro) | **Oui pour l'État & les grandes structures** | Aiguille la facture vers le bon bureau comptable interne. |
| **Engagement Juridique (EJ)** | `<ram:BuyerOrderReferencedDocument>` (BT-13) | **Oui pour l'État & recommandé pour tous** | Lie la facture à la réservation budgétaire officielle. |

---

### A. Le SIRET de l'acheteur (14 chiffres)

* **C'est quoi ?** Le numéro unique d'identification de l'établissement public destinataire.
* **Comment l'obtenir / le vérifier ?**
  1. **Sur le portail Chorus Pro** : allez dans la rubrique publique *"Rechercher une structure"* (accessible même sans connexion) et tapez le nom de la ville, de l'hôpital ou de l'école.
  2. **Sur l'annuaire des entreprises** : [annuaire-entreprises.data.gouv.fr](https://annuaire-entreprises.data.gouv.fr/).
  3. **Sur le bon de commande ou devis** signé par votre client public.

---

### B. Le Code Service Exécutant

#### C'est quoi ?
C'est un code interne propre à l'administration publique qui désigne **le service, le département ou la direction qui a commandé la prestation et qui doit la viser comptablement** (exemples : `FINANCES`, `COMPTA`, `DSI`, `DIR-BATIMENT`, `SERVICE-COMMUNICATION`).

Une même mairie ou un même ministère n'a qu'un seul SIRET, mais peut avoir des dizaines de services comptables différents. Le Code Service permet à votre facture de ne pas être bloquée dans un sas général.

#### Est-il obligatoire ?
* **Obligatoire** pour tous les services de l'État (ministères, préfectures, académies/rectorats) et pour les établissements publics qui l'ont activé (hôpitaux, universités, grandes métropoles).
* **Facultatif** pour les petites communes ou syndicats intercommunaux qui n'ont qu'un seul service de comptabilité unique.

#### Comment l'obtenir ?
1. **Sur le bon de commande officiel** : il est généralement mentionné sous l'intitulé *"Code service"*, *"Service destinataire"* ou *"Code exécutant"*.
2. **Sur l'annuaire Chorus Pro** :
   * Rendez-vous sur [portail.chorus-pro.gouv.fr](https://portail.chorus-pro.gouv.fr).
   * Utilisez la fonction *"Rechercher une structure"* avec le SIRET de votre client.
   * La fiche affiche la liste de tous les codes services actifs de la structure et précise s'ils sont obligatoires.
3. **Par e-mail à votre contact administratif** :
   > *"Bonjour, afin de déposer ma facture sur Chorus Pro, pourriez-vous m'indiquer le Code Service Exécutant de votre direction ?"*

---

### C. Le Numéro d'Engagement Juridique (EJ)

#### C'est quoi ?
L'Engagement Juridique (EJ) est **le numéro d'enregistrement budgétaire interne** créé par l'administration dans le progiciel financier de l'État (Chorus) avant d'engager une dépense.

En comptabilité publique française, un fonctionnaire ne peut pas commander une prestation sans avoir au préalable **réservé l'argent sur une ligne budgétaire**. L'EJ est la preuve formelle que les fonds sont bloqués pour payer votre facture.

#### Pourquoi est-il crucial ? (Cause n°1 de rejet)
* Pour les services de l'État, si le numéro d'EJ est manquant ou erroné, **la facture est rejetée automatiquement en moins de 60 secondes** par le robot Chorus Pro, sans même qu'un agent humain ne l'ait regardée !
* **Format typique** : souvent un numéro à 10 chiffres (ex: `4500123456` ou `4700012345` pour les services ministériels) ou une référence de bon de commande (`BC-2026-089`).

#### Comment l'obtenir ?
1. **Sur le Bon de Commande officiel** : l'administration doit obligatoirement vous transmettre un Bon de Commande (ou ordre de service) mentionnant le numéro d'Engagement Juridique avant que vous ne commenciez votre travail.
2. **Par e-mail à votre donneur d'ordre avant d'émettre la facture** :
   > *"Bonjour, la prestation étant finalisée, je prépare la facture Factur-X. Pourriez-vous me communiquer le numéro d'Engagement Juridique (EJ) ou le numéro de Bon de Commande à faire figurer dans le flux Chorus Pro ?"*

> 💡 **Règle d'or** : Ne facturez JAMAIS un service de l'État sans numéro d'EJ sous peine de rejet immédiat.

---

## 🔄 2. Comment Chorus Pro Associe la Facture au Bon Compte

### A. Côté Destinataire (L'Acheteur public)
Grâce au trio :
$$\text{SIRET Destinataire} \longrightarrow \text{Code Service} \longrightarrow \text{Numéro d'EJ}$$
Chorus Pro sait exactement à quelle ligne de budget imputer la facture et dans quelle bannette de validation comptable l'envoyer.

### B. Côté Émetteur (Votre Entreprise)
Dans le fichier Factur-X généré par e-nvoice, la balise `<ram:SellerTradeParty>` contient **votre propre SIRET**.

Chorus Pro associe donc la facture à l'espace de votre entreprise. Deux architectures sont possibles pour la transmission automatique :

| Modèle | Description | Avantages | Pour qui ? |
| :--- | :--- | :--- | :--- |
| **Option 1 : Worker Cloudflare Propre (Auto-hébergé)** | L'utilisateur déploie son propre Worker gratuit et y met ses clés API PISTE personnelles. | **100% souverain, zéro intermédiaire**, aucune donnée ne transite par un serveur tiers. | Indépendants, agences, PME voulant contrôler leurs accès. |
| **Option 2 : e-nvoice en Déposant Technique** | e-nvoice déploie un Worker centralisé. L'utilisateur délègue le dépôt à e-nvoice depuis son compte Chorus Pro. | L'utilisateur n'a pas besoin de créer de compte développeur PISTE. | Mode clé en main / SaaS. |

---

## ⚡ 3. Créer une Application sur PISTE (Pas-à-pas)

PISTE ([piste.gouv.fr](https://piste.gouv.fr)) est le portail officiel de l'État français qui distribue les accès aux API Chorus Pro (géré par l'AIFE).

### Étape 1 : Créer son compte PISTE
1. Rendez-vous sur [piste.gouv.fr](https://piste.gouv.fr).
2. Cliquez sur **S'inscrire** et utilisez une adresse e-mail professionnelle.
3. Validez l'e-mail de confirmation.

### Étape 2 : Créer une application
1. Connectez-vous et allez dans **Mes Applications** > **Créer une application**.
2. Nommez votre application (ex: `e-nvoice-chorus-proxy`).
3. L'application génère un couple d'identifiants :
   * **`Client ID`**
   * **`Client Secret`**

### Étape 3 : Souscrire à l'API Chorus Pro Factures
1. Allez dans le **Catalogue d'API**.
2. Recherchez **Chorus Pro** ou **AIFE - Facturation**.
3. Choisissez l'API **Chorus Pro Factures (v1)**.
4. Souscrivez en choisissant l'environnement **Sandbox** (Bac à sable de test gratuit et immédiat).
5. Rattachez l'API à votre application créée à l'étape 2.

---

## 🛠️ 4. Configurer et Déployer le Worker Cloudflare (`chorus-worker/`)

Le projet inclut déjà le code complet du Worker proxy dans le dossier `chorus-worker/`.

### 1. Enregistrer les clés PISTE dans Wrangler
Dans votre terminal :
```bash
cd chorus-worker

# Renseignez les identifiants obtenus à l'étape 2 sur PISTE
wrangler secret put CHORUS_CLIENT_ID
wrangler secret put CHORUS_CLIENT_SECRET

# Renseignez les identifiants de votre compte technique Chorus Pro (header cpro-account)
wrangler secret put CHORUS_TECH_LOGIN
wrangler secret put CHORUS_TECH_PASSWORD

# Clé API protégeant l'accès à votre Worker proxy (envoyée en Bearer depuis e-nvoice)
wrangler secret put WORKER_API_KEY
```

### 2. Déployer sur Cloudflare
```bash
npm run deploy
```
Wrangler affiche alors votre URL publique, par exemple :
`https://e-nvoice-chorus-proxy.votre-compte.workers.dev`

---

## 🧪 5. Comment Tester la Transmission (3 Niveaux de Test)

Dans e-nvoice, cliquez sur le bouton `🏛️ Chorus Pro` puis sur l'onglet `Transmission Directe (API)` :

```
┌─────────────────────────────────────────────────────────────────┐
│                    Niveaux de Test e-nvoice                     │
├───────────────────┬──────────────────────────┬──────────────────┤
│ Niveau 1 (UI)     │ Sans URL, simulation     │ Test instantané  │
│ Niveau 2 (Local)  │ http://localhost:8787    │ Test réseau HTTP │
│ Niveau 3 (PISTE)  │ https://*.workers.dev    │ Test réel sandbox│
└───────────────────┴──────────────────────────┴──────────────────┘
```

1. **Niveau 1 (Dans l'interface, sans rien déployer)** :
   * Laissez le champ URL vide.
   * Laissez la case **Mode Simulation / Sandbox** cochée.
   * Cliquez sur **Transmettre à Chorus Pro** : e-nvoice valide le flux et génère un accusé avec le numéro `CHORUS-MOCK-XXXXXX` et statut `DÉPOSÉE`.
2. **Niveau 2 (En local avec Wrangler)** :
   * Lancez `npm run dev` dans `chorus-worker/`.
   * Indiquez `http://localhost:8787` dans l'application e-nvoice.
   * Vous testez les requêtes réelles et les en-têtes CORS entre le navigateur et le Worker.
3. **Niveau 3 (En bac à sable officiel PISTE)** :
   * Indiquez l'URL de votre Worker déployé (`https://*.workers.dev`).
   * Décochez la case **Mode Simulation**.
   * Cliquez sur **Transmettre** : la facture est réellement envoyée sur le portail de test de l'État !

---

## ✅ 6. Checklist Anti-Rejet pour Facturer le Secteur Public

Avant de cliquer sur "Générer" ou "Transmettre" :

- [ ] **SIRET Acheteur** : 14 chiffres exacts vérifiés sur l'annuaire public.
- [ ] **Engagement Juridique (EJ)** : renseigné d'après le bon de commande reçu.
- [ ] **Code Service Exécutant** : renseigné si requis par la structure (ministères, rectorats, hôpitaux).
- [ ] **Taux de TVA à 0%** : si vous êtes auto-entrepreneur ou en franchise en base, avez-vous coché/renseigné la mention légale d'exonération (`TVA non applicable, art. 293 B du CGI`) ?
- [ ] **IBAN / BIC** : bien complétés pour recevoir le virement du Trésor Public (DGFiP).
