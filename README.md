# CreditRisk MLOps — Frontend

Tableau de bord MLOps pour le scoring de risque crédit : évaluation de dossiers, monitoring de la dérive des données, registre de modèles et versioning des datasets.

## Stack

- React 19 + TypeScript
- TanStack Start v1 / TanStack Router / TanStack Query
- Tailwind CSS v4 + Shadcn UI + Lucide
- Recharts

## Développement

```sh
bun install
bun run dev
```

## Build

```sh
bun run build
```

## Déploiement sur Vercel

Lors de l'import du dépôt dans Vercel, définir **Root Directory** sur `frontend` et laisser le preset **TanStack Start** détecté (déclaré aussi dans `vercel.json`). Vercel utilise alors Nitro pour déployer le rendu serveur et les routes de l'application.

Dans **Settings → Environment Variables**, ajouter `VITE_MLOPS_API_URL` pour Production, Preview et Development avec l'URL HTTPS publique du backend FastAPI. Cette valeur est intégrée au bundle du navigateur au moment du build : redéployer après toute modification. L'URL locale `http://localhost:8000` du fichier `.env.example` sert uniquement au développement et ne doit pas être utilisée en production.

## Configuration

L'URL de base du backend FastAPI est définie dans `.env` :

```sh
VITE_MLOPS_API_URL=http://localhost:8000
```

Voir `.env.example`. Le backend Python associé se trouve dans `../backend`.
