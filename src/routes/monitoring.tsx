import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Activity, AlertTriangle, CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import { AppLayout } from "@/components/AppLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import {
  DRIFT_DISTRIBUTIONS,
  FEATURE_PSI,
  postEvaluateDrift,
  type DriftResponse,
} from "@/lib/mlops";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from "recharts";

export const Route = createFileRoute("/monitoring")({
  head: () => ({
    meta: [
      { title: "Dérive des données & PSI — CreditRisk MLOps" },
      {
        name: "description",
        content:
          "Surveillez la dérive des données de production : score PSI global, variables dérivées et comparaison des distributions référence / production.",
      },
      { property: "og:title", content: "Dérive des données & PSI — CreditRisk MLOps" },
      {
        property: "og:description",
        content: "Détection de drift avec rapport de type Evidently, PSI par variable et histogrammes comparés.",
      },
    ],
  }),
  component: MonitoringPage,
});

const DATASETS = [
  { v: "german_credit_train.csv", l: "german_credit_train.csv (référence)" },
  { v: "production_2026_q3.csv", l: "production_2026_q3.csv" },
  { v: "production_crisis.csv", l: "production_crisis.csv (scénario crise)" },
];

const AXIS = { stroke: "hsl(var(--muted-foreground))", fontSize: 11 } as const;

function psiTone(psi: number) {
  if (psi < 0.1) return { label: "Stable", color: "var(--color-success)" };
  if (psi < 0.2) return { label: "À surveiller", color: "var(--color-warning)" };
  return { label: "Dérive", color: "var(--color-danger)" };
}

function MonitoringPage() {
  const [dataset, setDataset] = useState(DATASETS[1]?.v ?? DATASETS[0]?.v ?? "");
  const [result, setResult] = useState<DriftResponse | null>(null);
  const [source, setSource] = useState<"live" | "mock" | null>(null);

  const mutation = useMutation({
    mutationFn: () => postEvaluateDrift(dataset),
    onSuccess: ({ data, source }) => {
      setResult(data);
      setSource(source);
      toast[data.drift_detected ? "warning" : "success"](
        data.drift_detected ? "Dérive détectée" : "Aucune dérive significative",
        { description: `PSI global : ${data.psi_score?.toFixed(3) ?? "indisponible"}` },
      );
    },
  });

  const psi = result?.psi_score ?? 0;
  const tone = psiTone(psi);

  const timeline = Array.from({ length: 12 }, (_, i) => ({
    week: `S${i + 1}`,
    psi: Number((0.03 + i * 0.021 + (i % 3) * 0.008).toFixed(3)),
  }));

  return (
    <AppLayout
      title="Dérive des données"
      subtitle="Population Stability Index, distributions comparées et rapport de monitoring"
    >
      <Card className="glass">
        <CardHeader className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Activity className="size-5 text-primary" />
              Analyse de dérive
            </CardTitle>
            <CardDescription>
              Comparez un jeu de données de production au jeu de référence d'entraînement.
            </CardDescription>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Select value={dataset} onValueChange={setDataset}>
              <SelectTrigger className="w-full sm:w-80 font-mono text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DATASETS.map((d) => (
                  <SelectItem key={d.v} value={d.v} className="font-mono text-xs">
                    {d.l}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button onClick={() => mutation.mutate()} disabled={mutation.isPending} className="gap-2">
              {mutation.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <RefreshCw className="size-4" />
              )}
              Lancer l'analyse
            </Button>
          </div>
        </CardHeader>
        {result && (
          <CardContent className="space-y-6">
            <Alert
              className={
                result.drift_detected
                  ? "border-danger/40 bg-danger/10"
                  : "border-success/40 bg-success/10"
              }
            >
              {result.drift_detected ? (
                <AlertTriangle className="size-4 text-danger" />
              ) : (
                <CheckCircle2 className="size-4 text-success" />
              )}
              <AlertTitle>
                {result.drift_detected
                  ? "Dérive détectée sur les données de production"
                  : "Distribution stable"}
              </AlertTitle>
              <AlertDescription>
                {result.drifted_features.length > 0
                  ? `Variables concernées : ${result.drifted_features.join(", ")} — un réentraînement est recommandé.`
                  : "Aucune variable ne dépasse le seuil PSI de 0,2. Le modèle en production reste fiable."}
              </AlertDescription>
            </Alert>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Metric
                label="PSI global"
                value={result.psi_score?.toFixed(3) ?? "—"}
                hint={result.psi_score === null ? "indisponible" : tone.label}
                color={tone.color}
              />
              <Metric
                label="Variables dérivées"
                value={`${result.drifted_features.length}/${result.total_features}`}
                hint="au-dessus du seuil 0,2"
              />
              <Metric
                label="Statut"
                value={result.drift_detected ? "ALERTE" : "OK"}
                color={result.drift_detected ? "var(--color-danger)" : "var(--color-success)"}
                hint={source === "mock" ? "données simulées" : "backend en ligne"}
              />
              <Metric
                label="Généré le"
                value={new Date(result.generated_at).toLocaleDateString("fr-FR")}
                hint={new Date(result.generated_at).toLocaleTimeString("fr-FR")}
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Seuil d'alerte PSI (0,2)</span>
                <span className="font-mono">{result.psi_score?.toFixed(3) ?? "—"}</span>
              </div>
              <Progress value={Math.min(100, (psi / 0.4) * 100)} />
            </div>
          </CardContent>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="glass">
          <CardHeader>
            <CardTitle>PSI par variable</CardTitle>
            <CardDescription>Rouge au-delà du seuil de 0,2</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={FEATURE_PSI} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.12} horizontal={false} />
                <XAxis type="number" {...AXIS} />
                <YAxis type="category" dataKey="feature" width={80} {...AXIS} />
                <RTooltip
                  contentStyle={{
                    background: "var(--color-popover)",
                    border: "1px solid var(--color-border)",
                    borderRadius: 12,
                  }}
                />
                <Bar dataKey="psi" radius={[0, 6, 6, 0]}>
                  {FEATURE_PSI.map((f) => (
                    <Cell key={f.feature} fill={psiTone(f.psi).color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="glass">
          <CardHeader>
            <CardTitle>Évolution du PSI global</CardTitle>
            <CardDescription>12 dernières semaines</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timeline}>
                <defs>
                  <linearGradient id="psiGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-chart-1)" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="var(--color-chart-1)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" opacity={0.12} />
                <XAxis dataKey="week" {...AXIS} />
                <YAxis {...AXIS} />
                <RTooltip
                  contentStyle={{
                    background: "var(--color-popover)",
                    border: "1px solid var(--color-border)",
                    borderRadius: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="psi"
                  stroke="var(--color-chart-1)"
                  fill="url(#psiGrad)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card className="glass">
        <CardHeader>
          <CardTitle>Distributions référence vs production</CardTitle>
          <CardDescription>Histogrammes comparés des variables les plus instables</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="Duration">
            <TabsList>
              {Object.keys(DRIFT_DISTRIBUTIONS).map((k) => (
                <TabsTrigger key={k} value={k}>
                  {k}
                </TabsTrigger>
              ))}
            </TabsList>
            {Object.entries(DRIFT_DISTRIBUTIONS).map(([k, data]) => (
              <TabsContent key={k} value={k} className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.12} />
                    <XAxis dataKey="bin" {...AXIS} />
                    <YAxis {...AXIS} />
                    <RTooltip
                      contentStyle={{
                        background: "var(--color-popover)",
                        border: "1px solid var(--color-border)",
                        borderRadius: 12,
                      }}
                    />
                    <Legend />
                    <Bar
                      name="Référence"
                      dataKey="reference"
                      fill="var(--color-chart-2)"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      name="Production"
                      dataKey="production"
                      fill="var(--color-chart-4)"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>

      <Card className="glass">
        <CardHeader>
          <CardTitle>Rapport de monitoring</CardTitle>
          <CardDescription>Synthèse par variable, style Evidently</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Variable</TableHead>
                <TableHead>PSI</TableHead>
                <TableHead>Test</TableHead>
                <TableHead className="text-right">Statut</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {FEATURE_PSI.map((f) => {
                const t = psiTone(f.psi);
                return (
                  <TableRow key={f.feature}>
                    <TableCell className="font-medium">{f.feature}</TableCell>
                    <TableCell className="font-mono">{f.psi.toFixed(3)}</TableCell>
                    <TableCell className="text-muted-foreground">Kolmogorov–Smirnov</TableCell>
                    <TableCell className="text-right">
                      <Badge variant="outline" style={{ color: t.color, borderColor: t.color }}>
                        {t.label}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </AppLayout>
  );
}

function Metric({
  label,
  value,
  hint,
  color,
}: {
  label: string;
  value: string;
  hint?: string;
  color?: string;
}) {
  return (
    <div className="rounded-xl border border-border/60 bg-card/40 p-4">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums" style={color ? { color } : undefined}>
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
