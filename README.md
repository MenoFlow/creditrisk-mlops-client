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

## Configuration

L'URL de base du backend FastAPI est définie dans `.env` :

```sh
VITE_MLOPS_API_URL=http://localhost:8000
```

Voir `.env.example`. Le backend Python associé se trouve dans `../backend`.
