import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ChevronDown, Loader2, Sparkles, Wand2 } from "lucide-react";
import { AppLayout } from "@/components/AppLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { PRESETS, postPredict, type PredictPayload, type PredictResponse } from "@/lib/mlops";
import {
  Bar,
  BarChart,
  Cell,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from "recharts";

export const Route = createFileRoute("/evaluator")({
  head: () => ({
    meta: [
      { title: "Évaluateur de risque crédit — CreditRisk MLOps" },
      {
        name: "description",
        content:
          "Simulez une demande de crédit et obtenez la probabilité de défaut, la décision, le niveau de risque et l'explicabilité SHAP.",
      },
      { property: "og:title", content: "Évaluateur de risque crédit — CreditRisk MLOps" },
      {
        property: "og:description",
        content: "Scoring instantané avec jauge de risque, analyse coût-bénéfice et explicabilité SHAP.",
      },
    ],
  }),
  component: EvaluatorPage,
});

const EMPLOYMENT = [
  { v: "cdi", l: "CDI" },
  { v: "cdd", l: "CDD" },
  { v: "independant", l: "Indépendant" },
  { v: "chomage", l: "Sans emploi" },
];
const HOUSING = [
  { v: "proprietaire", l: "Propriétaire" },
  { v: "locataire", l: "Locataire" },
  { v: "gratuit", l: "Logé gratuitement" },
];
const JOBS = [
  { v: "cadre", l: "Cadre / dirigeant" },
  { v: "qualifie", l: "Employé qualifié" },
  { v: "non_qualifie", l: "Non qualifié" },
  { v: "non_resident", l: "Non résident" },
];
const PURPOSES = [
  { v: "voiture", l: "Voiture" },
  { v: "immobilier", l: "Immobilier" },
  { v: "education", l: "Éducation" },
  { v: "mobilier", l: "Mobilier / équipement" },
  { v: "business", l: "Business" },
  { v: "autre", l: "Autre" },
];
const SAVINGS = [
  { v: "faible", l: "< 500 €" },
  { v: "moyen", l: "500 – 5 000 €" },
  { v: "eleve", l: "> 5 000 €" },
];
const CHECKING = [
  { v: "negatif", l: "Solde négatif" },
  { v: "positif", l: "Solde positif" },
  { v: "aucun", l: "Aucun compte" },
];

const HISTORY = [
  { v: "0", l: "Aucun crédit / tous remboursés" },
  { v: "1", l: "Crédits de cette banque remboursés" },
  { v: "2", l: "Crédits en cours remboursés à temps" },
  { v: "3", l: "Retards de paiement passés" },
  { v: "4", l: "Compte critique" },
];
const INSTALL_RATE = [
  { v: "1", l: "Moins de 20 %" },
  { v: "2", l: "20 à 25 %" },
  { v: "3", l: "25 à 35 %" },
  { v: "4", l: "Plus de 35 %" },
];
const PRESENT_RESIDENT = [
  { v: "1", l: "Moins d'un an" },
  { v: "2", l: "1 à 4 ans" },
  { v: "3", l: "4 à 7 ans" },
  { v: "4", l: "Plus de 7 ans" },
];

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function euros(n: number) {
  return n.toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
}

function ResultPanel({ result }: { result: PredictResponse }) {
  const pct = (result.default_probability ?? 0) * 100;
  const approved = result.decision === "APPROVED";
  const riskLabel =
    { LOW: "FAIBLE", MEDIUM: "MOYEN", HIGH: "ÉLEVÉ", UNKNOWN: "INCONNU" }[result.risk_level] ?? "INCONNU";
  const color = pct < 20 ? "var(--color-chart-1)" : pct < 45 ? "var(--color-chart-3)" : "var(--color-chart-4)";

  const shap = Object.entries(result.shap_values ?? {})
    .filter(([, value]) => Number.isFinite(value))
    .map(([feature, value]) => ({ feature, value: Number((value * 100).toFixed(1)) }))
    .sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
    .slice(0, 8);

  return (
    <div className="space-y-4">
      <Card className={`glass border-0 ${approved ? "glow-success" : "glow-danger"}`}>
        <CardHeader className="pb-0">
          <CardTitle>Résultat du scoring</CardTitle>
          <CardDescription>Probabilité de défaut estimée par le modèle</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="relative mx-auto h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadialBarChart
                innerRadius="72%"
                outerRadius="100%"
                startAngle={220}
                endAngle={-40}
                data={[{ name: "risque", value: pct, fill: color }]}
              >
                <RadialBar background={{ fill: "var(--color-secondary)" }} dataKey="value" cornerRadius={20} />
              </RadialBarChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-4xl font-semibold tracking-tight" style={{ color }}>
                {pct.toFixed(1)}%
              </span>
              <span className="text-xs text-muted-foreground">risque de défaut</span>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
            <Badge
              className={`px-4 py-1.5 text-sm ${approved ? "bg-primary text-primary-foreground" : "bg-danger text-danger-foreground"}`}
            >
              {approved ? "ACCORDÉ" : "REFUSÉ"}
            </Badge>
            <Badge variant="outline" className="px-4 py-1.5 text-sm" style={{ borderColor: color, color }}>
              Risque {riskLabel}
            </Badge>
          </div>
        </CardContent>
      </Card>

      <Card className="glass border-0">
        <CardHeader>
          <CardTitle className="text-base">Analyse coût-bénéfice</CardTitle>
          <CardDescription>Estimation de la valeur attendue du dossier</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Profit attendu (remboursement)</span>
            <span className="font-medium text-primary">+{euros(result.expected_profit)}</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Perte attendue (défaut)</span>
            <span className="font-medium text-danger">−{euros(result.expected_loss)}</span>
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Valeur espérée</span>
            <span
              className={`text-lg font-semibold ${result.expected_value >= 0 ? "text-primary" : "text-danger"}`}
            >
              {euros(result.expected_value)}
            </span>
          </div>
        </CardContent>
      </Card>

      <Card className="glass border-0">
        <CardHeader>
          <CardTitle className="text-base">Explicabilité SHAP</CardTitle>
          <CardDescription>Contribution des variables au score (points de %)</CardDescription>
        </CardHeader>
        <CardContent className="h-[320px]">
          {shap.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Contributions SHAP non fournies par cette réponse d’API.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={shap} layout="vertical" margin={{ left: 30 }}>
                <XAxis type="number" stroke="var(--color-muted-foreground)" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis
                  type="category"
                  dataKey="feature"
                  width={120}
                  stroke="var(--color-muted-foreground)"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <RTooltip
                  cursor={{ fill: "var(--color-secondary)", opacity: 0.4 }}
                  contentStyle={{
                    background: "var(--color-popover)",
                    border: "1px solid var(--color-border)",
                    borderRadius: 12,
                  }}
                />
                <Bar dataKey="value" radius={6}>
                  {shap.map((s) => (
                    <Cell key={s.feature} fill={s.value >= 0 ? "var(--color-chart-4)" : "var(--color-chart-1)"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

type FormErrors = Partial<Record<keyof PredictPayload, string>>;

const DEFAULT_PRESET = PRESETS["Client standard"]!;

function EvaluatorPage() {
  const [form, setForm] = useState<PredictPayload>(DEFAULT_PRESET);
  const [errors, setErrors] = useState<FormErrors>({});

  const mutation = useMutation({
    mutationFn: postPredict,
    onSuccess: ({ source }) =>
      toast.success("Scoring terminé", {
        description: source === "mock" ? "Backend hors ligne — données simulées" : "Réponse du backend FastAPI",
      }),
  });

  function set<K extends keyof PredictPayload>(key: K, value: PredictPayload[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function validate() {
    const e: FormErrors = {};
    if (form.age < 18 || form.age > 90) e.age = "L'âge doit être compris entre 18 et 90 ans.";
    if (form.duration < 4 || form.duration > 84) e.duration = "Durée entre 4 et 84 mois.";
    if (form.amount < 250 || form.amount > 200000) e.amount = "Montant entre 250 € et 200 000 €.";
    if (form.existing_credits < 1 || form.existing_credits > 4) e.existing_credits = "Entre 1 et 4.";
    if (form.dependents < 1 || form.dependents > 2) e.dependents = "1 ou 2 (2 = deux ou plus).";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  return (
    <AppLayout title="Évaluateur de risque crédit" subtitle="Scoring instantané via POST /predict">
      <div className="flex flex-wrap gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="secondary" size="sm" className="gap-2">
              <Wand2 className="size-3.5" />
              Préréglages
              <ChevronDown className="size-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {Object.keys(PRESETS).map((name) => (
              <DropdownMenuItem
                key={name}
                onClick={() => {
                  const preset = PRESETS[name];
                  if (!preset) return;
                  setForm(preset);
                  setErrors({});
                  toast.info(`Préréglage appliqué : ${name}`);
                }}
              >
                {name}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.15fr_1fr]">
        <Card className="glass border-0">
          <CardHeader>
            <CardTitle>Dossier de demande</CardTitle>
            <CardDescription>Renseignez les informations du demandeur</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <section className="space-y-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">Demandeur</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Âge">
                  <Input
                    type="number"
                    value={form.age}
                    onChange={(e) => set("age", Number(e.target.value))}
                    aria-invalid={!!errors.age}
                  />
                  {errors.age && <p className="text-xs text-danger">{errors.age}</p>}
                </Field>
                <Field label="Situation professionnelle">
                  <Select value={form.employment} onValueChange={(v) => set("employment", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {EMPLOYMENT.map((o) => (
                        <SelectItem key={o.v} value={o.v}>{o.l}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Logement">
                  <Select value={form.housing} onValueChange={(v) => set("housing", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {HOUSING.map((o) => (
                        <SelectItem key={o.v} value={o.v}>{o.l}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Classification d'emploi">
                  <Select value={form.job} onValueChange={(v) => set("job", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {JOBS.map((o) => (
                        <SelectItem key={o.v} value={o.v}>{o.l}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </div>
            </section>

            <Separator />

            <section className="space-y-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">Crédit demandé</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Durée (mois)">
                  <Input
                    type="number"
                    value={form.duration}
                    onChange={(e) => set("duration", Number(e.target.value))}
                    aria-invalid={!!errors.duration}
                  />
                  {errors.duration && <p className="text-xs text-danger">{errors.duration}</p>}
                </Field>
                <Field label="Montant (€)">
                  <Input
                    type="number"
                    value={form.amount}
                    onChange={(e) => set("amount", Number(e.target.value))}
                    aria-invalid={!!errors.amount}
                  />
                  {errors.amount && <p className="text-xs text-danger">{errors.amount}</p>}
                </Field>
                <Field label="Objet du crédit">
                  <Select value={form.purpose} onValueChange={(v) => set("purpose", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {PURPOSES.map((o) => (
                        <SelectItem key={o.v} value={o.v}>{o.l}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </div>
            </section>

            <Separator />

            <section className="space-y-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">Historique financier</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Épargne">
                  <Select value={form.savings} onValueChange={(v) => set("savings", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {SAVINGS.map((o) => (
                        <SelectItem key={o.v} value={o.v}>{o.l}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Compte courant">
                  <Select value={form.checking} onValueChange={(v) => set("checking", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {CHECKING.map((o) => (
                        <SelectItem key={o.v} value={o.v}>{o.l}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Crédits en cours">
                  <Input
                    type="number"
                    value={form.existing_credits}
                    onChange={(e) => set("existing_credits", Number(e.target.value))}
                    aria-invalid={!!errors.existing_credits}
                  />
                  {errors.existing_credits && <p className="text-xs text-danger">{errors.existing_credits}</p>}
                </Field>
                <Field label="Personnes à charge">
                  <Input
                    type="number"
                    value={form.dependents}
                    onChange={(e) => set("dependents", Number(e.target.value))}
                    aria-invalid={!!errors.dependents}
                  />
                  {errors.dependents && <p className="text-xs text-danger">{errors.dependents}</p>}
                </Field>
                <Field label="Historique de crédit">
                  <Select value={String(form.history)} onValueChange={(v) => set("history", Number(v))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {HISTORY.map((o) => (
                        <SelectItem key={o.v} value={o.v}>{o.l}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Taux d'effort (mensualité / revenu)">
                  <Select value={String(form.install_rate)} onValueChange={(v) => set("install_rate", Number(v))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {INSTALL_RATE.map((o) => (
                        <SelectItem key={o.v} value={o.v}>{o.l}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Ancienneté de résidence">
                  <Select value={String(form.present_resident)} onValueChange={(v) => set("present_resident", Number(v))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {PRESENT_RESIDENT.map((o) => (
                        <SelectItem key={o.v} value={o.v}>{o.l}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </div>
            </section>

            <Button
              className="w-full"
              size="lg"
              disabled={mutation.isPending}
              onClick={() => {
                if (!validate()) {
                  toast.error("Formulaire invalide", { description: "Corrigez les champs signalés." });
                  return;
                }
                mutation.mutate(form);
              }}
            >
              {mutation.isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Scoring en cours…
                </>
              ) : (
                <>
                  <Sparkles className="size-4" /> Évaluer le dossier
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        <div>
          {mutation.data ? (
            <ResultPanel result={mutation.data.data} />
          ) : (
            <Alert className="glass border-0">
              <Sparkles className="size-4" />
              <AlertTitle>Aucun scoring pour le moment</AlertTitle>
              <AlertDescription>
                Choisissez un préréglage ou complétez le formulaire, puis lancez l'évaluation pour afficher la
                jauge de risque, la décision et l'explicabilité SHAP.
              </AlertDescription>
            </Alert>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
