import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Database, Download, GitBranch, Search } from "lucide-react";
import { AppLayout } from "@/components/AppLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import { buildDataset } from "@/lib/mlops";

export const Route = createFileRoute("/datasets")({
  head: () => ({
    meta: [
      { title: "Datasets & versioning DVC — CreditRisk MLOps" },
      {
        name: "description",
        content:
          "Explorez les jeux de données versionnés avec DVC : échantillons, statistiques descriptives et historique des commits.",
      },
      { property: "og:title", content: "Datasets & versioning DVC — CreditRisk MLOps" },
      {
        property: "og:description",
        content: "Explorateur de données avec recherche, pagination et suivi des versions DVC.",
      },
    ],
  }),
  component: DatasetsPage,
});

const COMMITS = [
  { hash: "a3f9c21", msg: "Ajout des données de production Q3 2026", date: "2026-08-20", size: "4,2 Mo" },
  { hash: "7b1e004", msg: "Nettoyage des valeurs manquantes (Savings)", date: "2026-07-11", size: "3,9 Mo" },
  { hash: "12cd88a", msg: "Import initial German Credit Data", date: "2026-04-02", size: "3,7 Mo" },
];

const PAGE_SIZE = 10;

function DatasetsPage() {
  const [kind, setKind] = useState<"baseline" | "crisis">("baseline");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);

  const rows = useMemo(() => buildDataset(kind), [kind]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      [r.id, r.purpose, r.housing, r.savings, r.risk].join(" ").toLowerCase().includes(q),
    );
  }, [rows, query]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const slice = filtered.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE);

  const avg = (k: "age" | "duration" | "amount") =>
    Math.round(rows.reduce((s, r) => s + r[k], 0) / rows.length);
  const badRate = Math.round((rows.filter((r) => r.risk === "Mauvais").length / rows.length) * 100);

  return (
    <AppLayout title="Datasets & DVC" subtitle="Exploration des jeux de données versionnés">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Lignes" value={rows.length.toLocaleString("fr-FR")} />
        <Stat label="Âge moyen" value={`${avg("age")} ans`} />
        <Stat label="Montant moyen" value={`${avg("amount").toLocaleString("fr-FR")} €`} />
        <Stat
          label="Taux de mauvais risques"
          value={`${badRate} %`}
          tone={badRate > 35 ? "var(--color-danger)" : "var(--color-success)"}
        />
      </div>

      <Card className="glass">
        <CardHeader className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Database className="size-5 text-primary" />
              Explorateur de données
            </CardTitle>
            <CardDescription>
              {kind === "baseline"
                ? "german_credit_train.csv — jeu de référence"
                : "production_crisis.csv — scénario de crise"}
            </CardDescription>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Tabs
              value={kind}
              onValueChange={(v) => {
                setKind(v as "baseline" | "crisis");
                setPage(0);
              }}
            >
              <TabsList>
                <TabsTrigger value="baseline">Référence</TabsTrigger>
                <TabsTrigger value="crisis">Production</TabsTrigger>
              </TabsList>
            </Tabs>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(0);
                }}
                placeholder="Rechercher…"
                className="pl-9 sm:w-56"
              />
            </div>
            <Button
              variant="outline"
              className="gap-2"
              onClick={() => toast.success("Export CSV lancé", { description: `${filtered.length} lignes` })}
            >
              <Download className="size-4" />
              Exporter
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Âge</TableHead>
                  <TableHead>Durée</TableHead>
                  <TableHead>Montant</TableHead>
                  <TableHead>Objet</TableHead>
                  <TableHead>Logement</TableHead>
                  <TableHead>Épargne</TableHead>
                  <TableHead className="text-right">Risque</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {slice.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-mono text-xs">{r.id}</TableCell>
                    <TableCell className="tabular-nums">{r.age}</TableCell>
                    <TableCell className="tabular-nums">{r.duration} mois</TableCell>
                    <TableCell className="tabular-nums">{r.amount.toLocaleString("fr-FR")} €</TableCell>
                    <TableCell>{r.purpose}</TableCell>
                    <TableCell>{r.housing}</TableCell>
                    <TableCell>{r.savings}</TableCell>
                    <TableCell className="text-right">
                      <Badge
                        variant="outline"
                        className={
                          r.risk === "Bon"
                            ? "border-success/40 text-success"
                            : "border-danger/40 text-danger"
                        }
                      >
                        {r.risk}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
                {slice.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                      Aucun résultat pour « {query} »
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>
              {filtered.length} ligne(s) — page {current + 1} / {pages}
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={current === 0}
                onClick={() => setPage(current - 1)}
              >
                Précédent
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={current >= pages - 1}
                onClick={() => setPage(current + 1)}
              >
                Suivant
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="glass">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <GitBranch className="size-5 text-primary" />
            Historique des versions DVC
          </CardTitle>
          <CardDescription>Suivi des commits du pipeline de données</CardDescription>
        </CardHeader>
        <CardContent>
          <ol className="relative space-y-6 border-l border-border/60 pl-6">
            {COMMITS.map((c) => (
              <li key={c.hash}>
                <span className="absolute -left-[7px] mt-1.5 size-3 rounded-full bg-primary" />
                <div className="flex flex-wrap items-center gap-2">
                  <code className="rounded bg-muted px-2 py-0.5 font-mono text-xs">{c.hash}</code>
                  <span className="text-sm font-medium">{c.msg}</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {new Date(c.date).toLocaleDateString("fr-FR")} · {c.size}
                </p>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </AppLayout>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <Card className="glass">
      <CardContent className="p-5">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
        <p
          className="mt-1 text-2xl font-semibold tabular-nums"
          style={tone ? { color: tone } : undefined}
        >
          {value}
        </p>
      </CardContent>
    </Card>
  );
}
