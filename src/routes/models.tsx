import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Boxes, Rocket, Trophy } from "lucide-react";
import { AppLayout } from "@/components/AppLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import { MODELS, rocCurve, type ModelRow } from "@/lib/mlops";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from "recharts";

export const Route = createFileRoute("/models")({
  head: () => ({
    meta: [
      { title: "Registre MLflow des modèles — CreditRisk MLOps" },
      {
        name: "description",
        content:
          "Comparez les versions de modèles de scoring crédit : ROC-AUC, F1, coût métier, courbes ROC et statut de déploiement.",
      },
      { property: "og:title", content: "Registre MLflow des modèles — CreditRisk MLOps" },
      {
        property: "og:description",
        content: "Suivi des versions, métriques comparées et promotion en production.",
      },
    ],
  }),
  component: ModelsPage,
});

const AXIS = { stroke: "hsl(var(--muted-foreground))", fontSize: 11 } as const;

function statusVariant(status: ModelRow["status"]) {
  if (status === "Production") return "border-success/40 text-success";
  if (status === "Staging") return "border-warning/40 text-warning";
  return "border-border text-muted-foreground";
}

function ModelsPage() {
  const [selected, setSelected] = useState<string[]>([
    MODELS[0]?.version,
    MODELS[1]?.version,
  ].filter(Boolean) as string[]);

  const toggle = (v: string) =>
    setSelected((s) => (s.includes(v) ? s.filter((x) => x !== v) : [...s.slice(-1), v]));

  const chosen = MODELS.filter((m) => selected.includes(m.version));
  const best = MODELS.reduce((a, b) => (b.rocAuc > a.rocAuc ? b : a));

  const first = chosen[0] ?? best;
  const second = chosen[1];
  const roc = rocCurve(first.rocAuc).map((p, i) => ({
    fpr: p.fpr,
    a: p.tpr,
    b: second ? rocCurve(second.rocAuc)[i]?.tpr : undefined,
    diag: p.fpr,
  }));

  return (
    <AppLayout title="Registre MLflow" subtitle="Versions, métriques et promotion des modèles de scoring">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Modèles enregistrés" value={String(MODELS.length)} icon={Boxes} />
        <Stat label="Meilleur ROC-AUC" value={best.rocAuc.toFixed(2)} icon={Trophy} tone="var(--color-success)" />
        <Stat
          label="En production"
          value={MODELS.find((m) => m.status === "Production")?.version ?? "—"}
          icon={Rocket}
        />
        <Stat
          label="Coût métier min."
          value={`${Math.min(...MODELS.map((m) => m.cost)).toLocaleString("fr-FR")} €`}
          icon={Trophy}
        />
      </div>

      <Card className="glass">
        <CardHeader>
          <CardTitle>Modèles enregistrés</CardTitle>
          <CardDescription>
            Sélectionnez jusqu'à deux versions pour comparer leurs courbes ROC et métriques.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Version</TableHead>
                  <TableHead>Algorithme</TableHead>
                  <TableHead>ROC-AUC</TableHead>
                  <TableHead>F1</TableHead>
                  <TableHead>Coût métier</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {MODELS.map((m) => (
                  <TableRow
                    key={m.version}
                    data-state={selected.includes(m.version) ? "selected" : undefined}
                  >
                    <TableCell className="font-mono text-xs">{m.version}</TableCell>
                    <TableCell>{m.algo}</TableCell>
                    <TableCell className="font-mono tabular-nums">{m.rocAuc.toFixed(2)}</TableCell>
                    <TableCell className="font-mono tabular-nums">{m.f1.toFixed(2)}</TableCell>
                    <TableCell className="font-mono tabular-nums">
                      {m.cost.toLocaleString("fr-FR")} €
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {new Date(m.date).toLocaleDateString("fr-FR")}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={statusVariant(m.status)}>
                        {m.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant={selected.includes(m.version) ? "default" : "outline"}
                          onClick={() => toggle(m.version)}
                        >
                          Comparer
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={m.status === "Production"}
                          onClick={() =>
                            toast.success("Promotion demandée", {
                              description: `${m.version} sera promu en production après validation.`,
                            })
                          }
                        >
                          Promouvoir
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="glass">
          <CardHeader>
            <CardTitle>Courbes ROC comparées</CardTitle>
            <CardDescription>
              {chosen.map((c) => c.version).join(" vs ") || "Sélectionnez un modèle"}
            </CardDescription>
          </CardHeader>
          <CardContent className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={roc}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.12} />
                <XAxis dataKey="fpr" {...AXIS} tickFormatter={(v) => Number(v).toFixed(1)} />
                <YAxis {...AXIS} />
                <RTooltip
                  contentStyle={{
                    background: "var(--color-popover)",
                    border: "1px solid var(--color-border)",
                    borderRadius: 12,
                  }}
                />
                <Legend />
                <Line
                  name={chosen[0]?.version ?? "Modèle A"}
                  type="monotone"
                  dataKey="a"
                  stroke="var(--color-chart-1)"
                  strokeWidth={2}
                  dot={false}
                />
                {chosen[1] && (
                  <Line
                    name={chosen[1].version}
                    type="monotone"
                    dataKey="b"
                    stroke="var(--color-chart-4)"
                    strokeWidth={2}
                    dot={false}
                  />
                )}
                <Line
                  name="Aléatoire"
                  type="monotone"
                  dataKey="diag"
                  stroke="var(--color-muted-foreground)"
                  strokeDasharray="4 4"
                  strokeWidth={1}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="glass">
          <CardHeader>
            <CardTitle>Coût métier par version</CardTitle>
            <CardDescription>Coût total des erreurs de classification (€)</CardDescription>
          </CardHeader>
          <CardContent className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={MODELS}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.12} />
                <XAxis dataKey="version" {...AXIS} tickFormatter={(v: string) => v.split("_")[1] ?? v} />
                <YAxis {...AXIS} />
                <RTooltip
                  contentStyle={{
                    background: "var(--color-popover)",
                    border: "1px solid var(--color-border)",
                    borderRadius: 12,
                  }}
                />
                <Bar dataKey="cost" fill="var(--color-chart-3)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}

function Stat({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: string;
}) {
  return (
    <Card className="glass">
      <CardContent className="flex items-center gap-4 p-5">
        <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
          <Icon className="size-5" />
        </div>
        <div className="min-w-0">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
          <p
            className="truncate text-lg font-semibold tabular-nums"
            style={tone ? { color: tone } : undefined}
          >
            {value}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
