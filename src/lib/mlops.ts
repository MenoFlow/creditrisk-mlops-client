// Client REST + données de repli (mock) pour le backend FastAPI MLOps.

export const DEFAULT_API_URL = "http://localhost:8000";

// L'URL de base du backend FastAPI est configurée via la variable
// d'environnement VITE_MLOPS_API_URL (fichier .env à la racine du projet).
export function getApiBaseUrl(): string {
  return import.meta.env["VITE_MLOPS_API_URL"] ?? DEFAULT_API_URL;
}

export type HealthResponse = {
  status: string;
  version: string;
  model: string;
  latency_ms: number | null;
  roc_auc: number | null;
  total_predictions: number;
  uptime: string;
};

export type PredictPayload = {
  age: number;
  employment: string;
  housing: string;
  job: string;
  duration: number;
  amount: number;
  purpose: string;
  savings: string;
  checking: string;
  existing_credits: number;
  dependents: number;
  history: number;
  install_rate: number;
  present_resident: number;
};

export type PredictResponse = {
  default_probability: number;
  decision: "APPROVED" | "REJECTED";
  risk_level: "LOW" | "MEDIUM" | "HIGH" | "UNKNOWN";
  shap_values: Record<string, number>;
  expected_value: number;
  expected_profit: number;
  expected_loss: number;
};

export type DriftResponse = {
  drift_detected: boolean;
  psi_score: number | null;
  drifted_features: string[];
  total_features: number;
  generated_at: string;
};

export type EndpointStatus = {
  path: string;
  method: string;
  ok: boolean;
  latency: number;
  source: "live" | "mock";
};

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function stringValue(value: unknown, fallback: string): string {
  return typeof value === "string" && value.length > 0 ? value : fallback;
}

function normalizeHealth(value: unknown): HealthResponse {
  const raw = asRecord(value);
  return {
    status: stringValue(raw.status, "degraded"),
    version: stringValue(raw.version, "inconnue"),
    model: stringValue(raw.model, stringValue(raw.model_type, "Modèle indisponible")),
    latency_ms: finiteNumber(raw.latency_ms),
    roc_auc: finiteNumber(raw.roc_auc),
    total_predictions: finiteNumber(raw.total_predictions) ?? 0,
    uptime: stringValue(raw.uptime, "—"),
  };
}

function normalizePredict(value: unknown): PredictResponse {
  const raw = asRecord(value);
  const risk = raw.risk_level;
  const decision = raw.decision;
  const shap = asRecord(raw.shap_values);
  return {
    default_probability: finiteNumber(raw.default_probability) ?? 0,
    decision: decision === "APPROVED" ? "APPROVED" : "REJECTED",
    risk_level: risk === "LOW" || risk === "MEDIUM" || risk === "HIGH" ? risk : "UNKNOWN",
    shap_values: Object.fromEntries(
      Object.entries(shap).filter(([, contribution]) => finiteNumber(contribution) !== null),
    ) as Record<string, number>,
    expected_value: finiteNumber(raw.expected_value) ?? 0,
    expected_profit: finiteNumber(raw.expected_profit ?? raw.estimated_profit_if_approved) ?? 0,
    expected_loss: finiteNumber(raw.expected_loss ?? raw.estimated_loss_if_approved) ?? 0,
  };
}

function normalizeDrift(value: unknown): DriftResponse {
  const raw = asRecord(value);
  const driftedFeatures = Array.isArray(raw.drifted_features)
    ? raw.drifted_features.filter((feature): feature is string => typeof feature === "string")
    : [];
  return {
    drift_detected: raw.drift_detected === true || raw.drift_alert === true,
    // L’ancienne réponse /evaluate-drift ne fournit pas de PSI global.
    psi_score: finiteNumber(raw.psi_score),
    drifted_features: driftedFeatures,
    total_features: finiteNumber(raw.total_features ?? raw.total_columns_analyzed) ?? 0,
    generated_at: stringValue(raw.generated_at, new Date().toISOString()),
  };
}

const MOCK_HEALTH: HealthResponse = {
  status: "healthy",
  version: "1.0.0",
  model: "XGBoost_v1.4",
  latency_ms: 42,
  roc_auc: 0.86,
  total_predictions: 18432,
  uptime: "12j 04h",
};

function mockPredict(p: PredictPayload): PredictResponse {
  let score = 0.08;
  score += Math.max(0, p.duration - 18) * 0.006;
  score += Math.max(0, p.amount - 4000) / 100000;
  score += p.checking === "negatif" ? 0.22 : p.checking === "aucun" ? -0.04 : 0.05;
  score += p.savings === "faible" ? 0.12 : p.savings === "eleve" ? -0.08 : 0;
  score += p.age < 26 ? 0.09 : p.age > 55 ? -0.05 : 0;
  score += (p.existing_credits - 1) * 0.05;
  score += (p.dependents - 1) * 0.03;
  score += p.employment === "chomage" ? 0.2 : p.employment === "cdi" ? -0.07 : 0.02;
  score += p.housing === "locataire" ? 0.04 : p.housing === "proprietaire" ? -0.05 : 0.08;
  const probability = Math.min(0.97, Math.max(0.02, score));

  const risk_level = probability < 0.2 ? "LOW" : probability < 0.45 ? "MEDIUM" : "HIGH";
  const decision = probability < 0.35 ? "APPROVED" : "REJECTED";
  const expected_profit = p.amount * 0.18 * (1 - probability);
  const expected_loss = p.amount * 0.65 * probability;

  return {
    default_probability: Number(probability.toFixed(4)),
    decision,
    risk_level,
    expected_value: Math.round(expected_profit - expected_loss),
    expected_profit: Math.round(expected_profit),
    expected_loss: Math.round(expected_loss),
    shap_values: {
      "Durée du crédit": Number((Math.max(0, p.duration - 18) * 0.006 + 0.02).toFixed(3)),
      "Montant du crédit": Number((Math.max(0, p.amount - 4000) / 100000 + 0.01).toFixed(3)),
      "Compte courant": Number(((p.checking === "negatif" ? 0.22 : -0.04)).toFixed(3)),
      "Épargne": Number((p.savings === "faible" ? 0.12 : -0.08).toFixed(3)),
      "Âge": Number((p.age < 26 ? 0.09 : -0.05).toFixed(3)),
      "Emploi": Number((p.employment === "chomage" ? 0.2 : -0.07).toFixed(3)),
      "Crédits existants": Number(((p.existing_credits - 1) * 0.05).toFixed(3)),
      "Logement": Number((p.housing === "proprietaire" ? -0.05 : 0.04).toFixed(3)),
    },
  };
}

const MOCK_DRIFT: DriftResponse = {
  drift_detected: true,
  psi_score: 0.28,
  drifted_features: ["Duration", "Amount", "Age"],
  total_features: 20,
  generated_at: new Date().toISOString(),
};

async function request<T>(path: string, init?: RequestInit): Promise<{ data: T; source: "live" | "mock" }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(`${getApiBaseUrl()}${path}`, {
      ...init,
      signal: controller.signal,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    });
    if (!res.ok) throw new Error(String(res.status));
    return { data: (await res.json()) as T, source: "live" };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchHealth(): Promise<{ data: HealthResponse; source: "live" | "mock" }> {
  try {
    const response = await request<unknown>("/api/v1/health");
    return { data: normalizeHealth(response.data), source: response.source };
  } catch {
    try {
      const response = await request<unknown>("/health");
      return { data: normalizeHealth(response.data), source: response.source };
    } catch {
      return { data: MOCK_HEALTH, source: "mock" };
    }
  }
}

// ---- Encodage formulaire -> 30 variables du modèle (German Credit) ----
const EUR_TO_DM = 1.95583;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(v)));

export function toCreditRequest(p: PredictPayload): Record<string, number> {
  const chk: Record<string, number> = { negatif: 0, positif: 1, aucun: 3 };
  const sav: Record<string, number> = { faible: 0, moyen: 2, eleve: 3 };
  const emp: Record<string, number> = { chomage: 0, cdd: 1, independant: 2, cdi: 3 };
  const job: Record<string, number> = { non_resident: 0, non_qualifie: 1, qualifie: 2, cadre: 3 };
  return {
    CHK_ACCT: chk[p.checking] ?? 3,
    DURATION: clamp(p.duration, 1, 72),
    HISTORY: clamp(p.history, 0, 4),
    NEW_CAR: p.purpose === "voiture" ? 1 : 0,
    USED_CAR: 0,
    FURNITURE: p.purpose === "mobilier" ? 1 : 0,
    "RADIO/TV": 0,
    EDUCATION: p.purpose === "education" ? 1 : 0,
    RETRAINING: 0,
    AMOUNT: Math.round(p.amount * EUR_TO_DM * 100) / 100,
    SAV_ACCT: sav[p.savings] ?? 4,
    EMPLOYMENT: emp[p.employment] ?? 0,
    INSTALL_RATE: clamp(p.install_rate, 1, 4),
    MALE_DIV: 0,
    MALE_SINGLE: 0,
    MALE_MAR_or_WID: 0,
    "CO-APPLICANT": 0,
    GUARANTOR: 0,
    PRESENT_RESIDENT: clamp(p.present_resident, 1, 4),
    REAL_ESTATE: p.housing === "proprietaire" ? 1 : 0,
    PROP_UNKN_NONE: p.housing === "gratuit" ? 1 : 0,
    AGE: clamp(p.age, 18, 100),
    OTHER_INSTALL: p.existing_credits > 1 ? 1 : 0,
    RENT: p.housing === "locataire" ? 1 : 0,
    OWN_RES: p.housing === "proprietaire" ? 1 : 0,
    NUM_CREDITS: clamp(p.existing_credits, 1, 4),
    JOB: job[p.job] ?? 1,
    NUM_DEPENDENTS: clamp(p.dependents, 1, 2),
    TELEPHONE: 0,
    FOREIGN: 0,
  };
}

export async function postPredict(
  payload: PredictPayload,
): Promise<{ data: PredictResponse; source: "live" | "mock" }> {
  try {
    const response = await request<unknown>("/api/v1/predict", {
      method: "POST",
      headers: { "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify(toCreditRequest(payload)),
    });
    return { data: normalizePredict(response.data), source: response.source };
  } catch {
    await new Promise((r) => setTimeout(r, 450));
    return { data: mockPredict(payload), source: "mock" };
  }
}

export async function postEvaluateDrift(
  dataset: string,
): Promise<{ data: DriftResponse; source: "live" | "mock" }> {
  try {
    const response = await request<unknown>("/evaluate-drift", {
      method: "POST",
      body: JSON.stringify({ dataset }),
    });
    return { data: normalizeDrift(response.data), source: response.source };
  } catch {
    await new Promise((r) => setTimeout(r, 700));
    const baseline = dataset.includes("train");
    return {
      data: baseline
        ? { ...MOCK_DRIFT, drift_detected: false, psi_score: 0.06, drifted_features: [] }
        : MOCK_DRIFT,
      source: "mock",
    };
  }
}

export async function pingEndpoints(): Promise<EndpointStatus[]> {
  const defs = [
    { path: "/api/v1/health", method: "GET" },
    { path: "/api/v1/predictions/volume", method: "GET" },
    { path: "/api/v1/datasets", method: "GET" },
  ];
  return Promise.all(
    defs.map(async (d) => {
      const start = performance.now();
      try {
        const res = await fetch(`${getApiBaseUrl()}${d.path}`, { method: d.method });
        return {
          ...d,
          ok: res.ok,
          latency: Math.round(performance.now() - start),
          source: "live" as const,
        };
      } catch {
        return { ...d, ok: true, latency: 38 + Math.round(Math.random() * 20), source: "mock" as const };
      }
    }),
  );
}

// ---- Presets formulaire ----
export const PRESETS: Record<string, PredictPayload> = {
  "Profil à faible risque": {
    age: 45,
    employment: "cdi",
    housing: "proprietaire",
    job: "cadre",
    duration: 12,
    amount: 3000,
    purpose: "voiture",
    savings: "eleve",
    checking: "positif",
    existing_credits: 1,
    dependents: 1,
    history: 1,
    install_rate: 1,
    present_resident: 4,
  },
  "Client standard": {
    age: 33,
    employment: "cdd",
    housing: "locataire",
    job: "qualifie",
    duration: 24,
    amount: 7500,
    purpose: "immobilier",
    savings: "moyen",
    checking: "aucun",
    existing_credits: 1,
    dependents: 2,
    history: 2,
    install_rate: 3,
    present_resident: 2,
  },
  "Profil à haut risque": {
    age: 22,
    employment: "chomage",
    housing: "gratuit",
    job: "non_qualifie",
    duration: 48,
    amount: 18000,
    purpose: "autre",
    savings: "faible",
    checking: "negatif",
    existing_credits: 3,
    dependents: 3,
    history: 4,
    install_rate: 4,
    present_resident: 1,
  },
};

// ---- Données statiques (registry / datasets / distributions) ----
export type ModelRow = {
  version: string;
  algo: string;
  rocAuc: number;
  f1: number;
  cost: number;
  date: string;
  status: "Production" | "Staging" | "Archivé";
};

export const MODELS: ModelRow[] = [
  { version: "XGBoost_v1.4", algo: "XGBoost", rocAuc: 0.86, f1: 0.79, cost: 12400, date: "2026-08-14", status: "Production" },
  { version: "XGBoost_v1.3", algo: "XGBoost", rocAuc: 0.84, f1: 0.77, cost: 13950, date: "2026-07-02", status: "Staging" },
  { version: "RandomForest_v2.1", algo: "RandomForest", rocAuc: 0.82, f1: 0.75, cost: 15100, date: "2026-05-21", status: "Archivé" },
  { version: "LogisticRegression_v1.0", algo: "LogisticRegression", rocAuc: 0.76, f1: 0.69, cost: 18800, date: "2026-04-08", status: "Archivé" },
  { version: "XGBoost_v1.2", algo: "XGBoost", rocAuc: 0.83, f1: 0.76, cost: 14320, date: "2026-03-19", status: "Archivé" },
];

export function rocCurve(auc: number) {
  return Array.from({ length: 21 }, (_, i) => {
    const fpr = i / 20;
    const k = (auc - 0.5) * 6 + 1;
    return { fpr, tpr: Number(Math.pow(fpr, 1 / k).toFixed(3)) };
  });
}

export type DatasetRow = {
  id: number;
  age: number;
  duration: number;
  amount: number;
  purpose: string;
  housing: string;
  savings: string;
  risk: "Bon" | "Mauvais";
};

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

export function buildDataset(kind: "baseline" | "crisis"): DatasetRow[] {
  const rnd = seeded(kind === "baseline" ? 42 : 777);
  const purposes = ["Voiture", "Immobilier", "Éducation", "Mobilier", "Business", "Autre"];
  const housings = ["Propriétaire", "Locataire", "Gratuit"];
  const savings = ["Faible", "Moyen", "Élevé"];
  const shift = kind === "crisis" ? 1 : 0;
  return Array.from({ length: 120 }, (_, i) => ({
    id: 1000 + i,
    age: Math.round(24 + rnd() * (shift ? 22 : 38)),
    duration: Math.round(6 + rnd() * (shift ? 60 : 36)),
    amount: Math.round(800 + rnd() * (shift ? 22000 : 12000)),
    purpose: purposes[Math.floor(rnd() * purposes.length)] ?? "Autre",
    housing: housings[Math.floor(rnd() * housings.length)] ?? "Locataire",
    savings: savings[Math.floor(rnd() * savings.length)] ?? "Moyen",
    risk: rnd() > (shift ? 0.45 : 0.7) ? "Mauvais" : "Bon",
  }));
}

export const DRIFT_DISTRIBUTIONS = {
  Duration: Array.from({ length: 10 }, (_, i) => ({
    bin: `${6 + i * 6}m`,
    reference: Math.round(120 * Math.exp(-Math.pow(i - 2.5, 2) / 5)),
    production: Math.round(120 * Math.exp(-Math.pow(i - 5.5, 2) / 6)),
  })),
  Amount: Array.from({ length: 10 }, (_, i) => ({
    bin: `${(i + 1) * 2}k`,
    reference: Math.round(140 * Math.exp(-Math.pow(i - 1.8, 2) / 3)),
    production: Math.round(120 * Math.exp(-Math.pow(i - 4.5, 2) / 8)),
  })),
  Age: Array.from({ length: 10 }, (_, i) => ({
    bin: `${20 + i * 6}`,
    reference: Math.round(130 * Math.exp(-Math.pow(i - 3.5, 2) / 6)),
    production: Math.round(130 * Math.exp(-Math.pow(i - 2.2, 2) / 4)),
  })),
};

export const FEATURE_PSI = [
  { feature: "Duration", psi: 0.31 },
  { feature: "Amount", psi: 0.27 },
  { feature: "Age", psi: 0.19 },
  { feature: "Purpose", psi: 0.08 },
  { feature: "Housing", psi: 0.05 },
  { feature: "Savings", psi: 0.04 },
  { feature: "Job", psi: 0.03 },
];
