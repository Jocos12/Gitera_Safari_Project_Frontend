# TimberTrace IT — Frontend (React)

Interface **React + Vite + TypeScript** pour le backend **TimberTrace** (`/api/v1`), avec le design vert / sombre du mockup fourni (sidebar, cartes, thème clair/sombre).

## Prérequis

- Node.js 18+
- Backend Spring Boot sur **http://localhost:8080**

## Installation & dev

```bash
cd timbertrace-frontend
npm install
npm run dev
```

Ouvre **http://localhost:5173**. Le proxy Vite redirige `/api` vers `http://localhost:8080` (voir `vite.config.ts`).

## Build production

```bash
npm run build
```

Sortie dans `dist/`. Configurez le serveur web pour servir `index.html` (SPA) et proxy `/api` vers le backend, ou définissez `VITE_API_BASE` vers l’URL publique du backend.

## Variables d’environnement

| Variable | Description |
|----------|-------------|
| `VITE_API_BASE` | URL du backend (ex. `https://api.example.com`). Vide = même origine + proxy en dev. |

## Authentification

1. **Connexion** : `POST /api/v1/auth/login` → OTP envoyé  
2. **Vérification** : `POST /api/v1/auth/verify-otp` → JWT + `user`  
3. Les requêtes utilisent `Authorization: Bearer …` ; refresh via `POST /api/v1/auth/refresh-token`

## Rôles & écrans

- **ADMIN / MANAGER** : dashboard manager, inventaire, stock, fournisseurs, commandes, livraisons, factures, dettes (actions), analytics, traçabilité, rapports, utilisateurs (**ADMIN**), diffusion (**ADMIN**).
- **CUSTOMER** : dashboard client, mes commandes / dettes / livraisons / factures.

## Assets

- `public/logo-timbertrace.svg` — logo texte + arbre  
- `public/favicon.svg`

## API

Tous les appels sont centralisés dans `src/api/api.ts` et `src/api/client.ts`.
