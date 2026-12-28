import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  ArrowRight,
  Boxes,
  CircleCheck,
  CircleAlert,
  Cpu,
  Gauge,
  TrendingUp,
} from "lucide-react";
import { AppLayout } from "@/components/AppLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { fetchHealth, pingEndpoints, postEvaluateDrift } from "@/lib/mlops";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from "recharts";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Vue d'ensemble — CreditRisk MLOps" },
      {
        name: "description",
        content:
          "Tableau de bord MLOps : santé de l'API de scoring crédit, modèle actif, volume de prédictions et statut de dérive des données.",
      },
      { property: "og:title", content: "Vue d'ensemble — CreditRisk MLOps" },
      {
        property: "og:description",
        content: "Supervision temps réel du scoring de risque crédit et de la dérive des données.",
      },
    ],
  }),
  component: OverviewPage,
});

const VOLUME = Array.from({ length: 14 }, (_, i) => ({
  jour: `J-${13 - i}`,
  predictions: 800 + Math.round(Math.sin(i / 2) * 220 + i * 45),
  refus: 180 + Math.round(Math.cos(i / 3) * 60 + i * 9),
}));

function KpiCard({
  icon: Icon,
  label,
  value,
  hint,
  tone = "primary",
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  hint: string;
  tone?: "primary" | "warning" | "danger";
}) {
  const toneClass =
    tone === "danger"
      ? "bg-danger/15 text-danger"
      : tone === "warning"
        ? "bg-warning/15 text-warning"
        : "bg-primary/15 text-primary";
  return (
    <Card className="glass border-0">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardDescription>{label}</CardDescription>
        <span className={`grid size-9 place-items-center rounded-lg ${toneClass}`}>
          <Icon className="size-4" />
        </span>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-semibold tracking-tight">{value}</p>
        <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}

function OverviewPage() {
  const health = useQuery({ queryKey: ["health"], queryFn: fetchHealth, refetchInterval: 30000 });
  const endpoints = useQuery({ queryKey: ["endpoints"], queryFn: pingEndpoints, refetchInterval: 30000 });
  const drift = useQuery({
    queryKey: ["drift", "credit_drifted.csv"],
    queryFn: () => postEvaluateDrift("credit_drifted.csv"),
  });

  const h = health.data?.data;
  const d = drift.data?.data;

  return (
    <AppLayout title="Vue d'ensemble & santé du système" subtitle="Supervision de la plateforme de scoring de risque crédit">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          icon={Activity}
          label="Statut de l'API"
          value={h ? (h.status === "healthy" ? "En ligne" : "Dégradé") : "…"}
          hint={h ? `${h.latency_ms === null ? "Latence indisponible" : `Latence ${h.latency_ms} ms`} · v${h.version}` : "Vérification…"}
        />
        <KpiCard
          icon={Cpu}
          label="Modèle actif"
          value={h?.model ?? "…"}
          hint={h ? `ROC-AUC ${h.roc_auc?.toFixed(2) ?? "indisponible"} · en production` : "Chargement…"}
        />
        <KpiCard
          icon={TrendingUp}
          label="Prédictions traitées"
          value={h ? h.total_predictions.toLocaleString("fr-FR") : "…"}
          hint={`Uptime ${h?.uptime ?? "—"}`}
        />
        <KpiCard
          icon={Gauge}
          tone={d?.drift_detected ? "danger" : "primary"}
          label="Dernière dérive"
          value={d ? (d.drift_detected ? "Dérive détectée" : "Normal") : "…"}
          hint={d ? `PSI ${d.psi_score?.toFixed(2) ?? "indisponible"} · ${d.drifted_features.length}/${d.total_features} features` : "Analyse…"}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="glass border-0 lg:col-span-2">
          <CardHeader>
            <CardTitle>Volume de prédictions (14 jours)</CardTitle>
            <CardDescription>Demandes scorées et décisions de refus</CardDescription>
          </CardHeader>
          <CardContent className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={VOLUME}>
                <defs>
                  <linearGradient id="gPred" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--color-chart-1)" stopOpacity={0.6} />
                    <stop offset="95%" stopColor="var(--color-chart-1)" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gRef" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--color-chart-4)" stopOpacity={0.5} />
                    <stop offset="95%" stopColor="var(--color-chart-4)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                <XAxis dataKey="jour" stroke="var(--color-muted-foreground)" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--color-muted-foreground)" fontSize={11} tickLine={false} axisLine={false} />
                <RTooltip
                  contentStyle={{
                    background: "var(--color-popover)",
                    border: "1px solid var(--color-border)",
                    borderRadius: 12,
                    color: "var(--color-popover-foreground)",
                  }}
                />
                <Area type="monotone" dataKey="predictions" name="Prédictions" stroke="var(--color-chart-1)" fill="url(#gPred)" strokeWidth={2} />
                <Area type="monotone" dataKey="refus" name="Refus" stroke="var(--color-chart-4)" fill="url(#gRef)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="glass border-0">
          <CardHeader>
            <CardTitle>Moniteur des endpoints</CardTitle>
            <CardDescription>Contrôle temps réel du backend FastAPI</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {(endpoints.data ?? []).map((e) => (
              <div key={e.path} className="flex items-center justify-between rounded-xl bg-secondary/40 px-3 py-2.5">
                <div className="flex items-center gap-2">
                  {e.ok ? (
                    <CircleCheck className="size-4 text-primary" />
                  ) : (
                    <CircleAlert className="size-4 text-danger" />
                  )}
                  <div>
                    <p className="font-mono text-sm">{e.path}</p>
                    <p className="text-xs text-muted-foreground">
                      {e.method} · {e.source === "mock" ? "simulé" : "live"}
                    </p>
                  </div>
                </div>
                <Badge variant="outline" className="border-primary/30 text-primary">
                  {e.latency} ms
                </Badge>
              </div>
            ))}
            <Separator />
            <div>
              <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
                <span>Disponibilité (30j)</span>
                <span>99,4 %</span>
              </div>
              <Progress value={99.4} />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="glass border-0">
        <CardHeader>
          <CardTitle>Actions rapides</CardTitle>
          <CardDescription>Raccourcis vers les opérations MLOps courantes</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button asChild>
            <Link to="/evaluator">
              Tester un crédit <ArrowRight className="size-4" />
            </Link>
          </Button>
          <Button asChild variant="secondary">
            <Link to="/monitoring">
              <Activity className="size-4" /> Lancer une analyse de dérive
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/models">
              <Boxes className="size-4" /> Voir le registre MLflow
            </Link>
          </Button>
        </CardContent>
      </Card>
    </AppLayout>
  );
}
