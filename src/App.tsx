import React from "react";

// наши кастомные ui-компоненты
import { Button } from "./cui/button";
import { Card, CardContent } from "./cui/card";
import { Switch } from "./cui/switch";
import { Checkbox } from "./cui/checkbox";

// ⚡ сюда вставьте код из Canvas — всю реализацию Dashboard
// (все внутренние компоненты: плитки, графики, матрицы и т.д.)

// пример заглушки:
import { useMemo, useState } from "react";

import {
  ResponsiveContainer,
  ComposedChart,
  BarChart as RBarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  LabelList,
  Cell,
} from "recharts";

/**
 * Дашборд с демо-данными — стабильная сборка
 * — Глобальные фильтры (карточка)
 * — Сравнения: столбцы (факт) + линия (% к прошлому периоду)
 * — Динамика: линии (факт/бюджет/%списаний) + столбцы (откл./LFL)
 * — Матрицы сворачиваемые
 * — Оперметрики: ТОП‑10, «Показать все», бейджи влияний (топ‑3)
 * — КИРы: ТОП‑10, по процессам, динамика
 * — DEV‑тесты
 */

// ===== Константы и утилиты =====
const TERRITORIES_BY_NETWORK: Record<string, string[]> = {
  ТСХ: [
    "Восток",
    "Волга",
    "Мск Юг",
    "Мск Север",
    "Спб Север",
    "Спб Юг",
    "Центр Север",
    "Центр Ю-в",
    "Центр Ю-з",
    "Юг",
  ],
  ТС5: ["Волга", "Центр", "Юг", "СЗ", "Восток", "ДВосток"],
};

const ALL_GROUPS = ["Восток", "Волга", "Центр", "Юг", "СЗ"] as const;

const CATEGORIES = [
  "бакалея",
  "напитки",
  "непрод товары",
  "свежие товар",
  "СП",
  "Сопутка",
  "Товра по спецакции",
  "ФРОВ",
] as const;

const COLORS = [
  "#4F46E5",
  "#22C55E",
  "#F59E0B",
  "#06B6D4",
  "#EF4444",
  "#A855F7",
  "#10B981",
  "#F97316",
];

const clamp = (n: number, min = -1000, max = 1000) =>
  Math.max(min, Math.min(max, n));
const rnd = (seed: number) => {
  let x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
};
const colorByDelta = (deltaPct: number) => {
  if (deltaPct >= 8) return { bg: "bg-red-100", text: "text-red-700" };
  if (deltaPct >= 1) return { bg: "bg-yellow-100", text: "text-yellow-700" };
  return { bg: "bg-green-100", text: "text-green-700" };
};
const formatPct = (v: number) => `${v.toFixed(1)}%`;
const formatMoney = (v: number) => `${v.toFixed(1)} млн ₽`;

function territoriesForNetwork(net: "ТС5" | "ТСХ" | "Все сети"): string[] {
  if (net === "ТС5") return TERRITORIES_BY_NETWORK.ТС5;
  if (net === "ТСХ") return TERRITORIES_BY_NETWORK.ТСХ;
  return [...ALL_GROUPS];
}

function genSeries(kind: "12w" | "12m", seedBase = 1) {
  const len = 12;
  return Array.from({ length: len }, (_, i) => {
    const s = seedBase * 100 + i + 1;
    const fact = 80 + rnd(s) * 40;
    const budget = 85 + rnd(s + 7) * 35;
    const lfl = clamp((rnd(s + 13) - 0.5) * 20);
    const devPlan = ((fact - budget) / Math.max(1, budget)) * 100;
    const share = clamp(
      (fact / Math.max(1, 300)) * 10 + (rnd(s + 17) - 0.5) * 1.5,
      0,
      100
    );
    return {
      period: `${kind === "12w" ? "W" : "M"}${i + 1}`,
      fact,
      budget,
      devPlan,
      lfl,
      share,
    };
  });
}

function genCrossSection(
  territories: string[],
  categories: string[],
  seedBase = 1
) {
  const territoriesData = territories.map((t, ti) => {
    const factPrev = 50 + rnd(seedBase * 10 + ti) * 60;
    const fact = factPrev * (0.9 + rnd(seedBase * 10 + ti + 1) * 0.3);
    const deltaPrev = ((fact - factPrev) / Math.max(1, factPrev)) * 100;
    return { territory: t, fact, deltaPrev };
  });

  const categoriesData = categories.map((c, ci) => {
    const factPrev = 30 + rnd(seedBase * 20 + ci) * 50;
    const fact = factPrev * (0.9 + rnd(seedBase * 20 + ci + 1) * 0.3);
    const deltaPrev = ((fact - factPrev) / Math.max(1, factPrev)) * 100;
    return { category: c, fact, deltaPrev };
  });

  const matrix = categories.map((c, ci) =>
    territories.map((t, ti) => ({
      category: c,
      territory: t,
      fact: 2 + rnd(1000 + ci * 10 + ti) * 8,
      delta: clamp((rnd(2000 + ci * 10 + ti) - 0.5) * 20),
    }))
  );
  return { territories: territoriesData, categories: categoriesData, matrix };
}

function matrixTotals(matrix: { fact: number; delta: number }[][]) {
  const rowTotals = matrix.map((row) => ({
    fact: row.reduce((s, c) => s + (c?.fact ?? 0), 0),
    delta: row.length
      ? row.reduce((s, c) => s + (c?.delta ?? 0), 0) / row.length
      : 0,
  }));
  const numCols = matrix.reduce((m, r) => Math.max(m, r.length), 0);
  const colTotals = Array.from({ length: numCols }, (_, colIdx) => {
    let sumFact = 0,
      sumDelta = 0,
      cnt = 0;
    for (const row of matrix) {
      const cell = row[colIdx];
      if (cell) {
        sumFact += cell.fact;
        sumDelta += cell.delta;
        cnt++;
      }
    }
    return { fact: sumFact, delta: cnt ? sumDelta / cnt : 0 };
  });
  const worstRow = rowTotals.length
    ? rowTotals.map((r, i) => ({ i, v: r.delta })).sort((a, b) => a.v - b.v)[0]
        .i
    : undefined;
  const worstCol = colTotals.length
    ? colTotals.map((c, i) => ({ i, v: c.delta })).sort((a, b) => b.v - a.v)[0]
        .i
    : undefined;
  return { rowTotals, colTotals, worstRow, worstCol };
}

function filterCross(
  cross: ReturnType<typeof genCrossSection>,
  selTer: string[],
  selCat: string[]
) {
  const territories = cross.territories.filter((x) =>
    selTer.includes(x.territory)
  );
  const categories = cross.categories.filter((x) =>
    selCat.includes(x.category)
  );
  const matrix = cross.matrix
    .filter((row) => selCat.includes(row[0].category))
    .map((row) => row.filter((cell) => selTer.includes(cell.territory)));
  return { territories, categories, matrix };
}

// ===== Компонент дашборда =====
export default function Dashboard() {
  const [sections] = useState<Array<"finance" | "ops" | "kpi">>([
    "finance",
    "ops",
    "kpi",
  ]);
  const [showWorst, setShowWorst] = useState(false);

  const [network, setNetwork] = useState<"ТС5" | "ТСХ" | "Все сети">(
    "Все сети"
  );
  const [periodKind, setPeriodKind] = useState<"12w" | "12m">("12w");

  const [attrs, setAttrs] = useState({
    am: true,
    notAm: true,
    stm: true,
    notStm: true,
    promo: true,
    notPromo: true,
    aged: true,
    notAged: true,
    novinka: true,
    regular: true,
  });

  const [selTerritories, setSelTerritories] = useState<string[]>(
    territoriesForNetwork("Все сети")
  );
  const [selCategories, setSelCategories] = useState<string[]>([...CATEGORIES]);

  const [comparePeriodIndex, setComparePeriodIndex] = useState(11);

  const [layers, setLayers] = useState({
    fact: true,
    budget: true,
    devPlan: true,
    lfl: false,
    share: true,
  });

  const [showMatrixFinance, setShowMatrixFinance] = useState(false);
  const [showMatrixOps, setShowMatrixOps] = useState(false);
  const [showMatrixKpi, setShowMatrixKpi] = useState(false);

  const [selectedOpsIdx, setSelectedOpsIdx] = useState<number | null>(null);
  const [showAllOps, setShowAllOps] = useState(false);

  const handleNetworkChange = (val: "ТС5" | "ТСХ" | "Все сети") => {
    setNetwork(val);
    setSelTerritories(territoriesForNetwork(val));
  };

  const series = useMemo(
    () =>
      genSeries(periodKind, network === "ТС5" ? 1 : network === "ТСХ" ? 2 : 3),
    [periodKind, network]
  );
  const netTerritories = useMemo(
    () => territoriesForNetwork(network),
    [network]
  );
  const crossBase = useMemo(
    () =>
      genCrossSection(
        netTerritories,
        [...CATEGORIES],
        network === "ТС5" ? 1 : network === "ТСХ" ? 2 : 3
      ),
    [netTerritories, network]
  );
  const cross = useMemo(
    () => filterCross(crossBase, selTerritories, selCategories),
    [crossBase, selTerritories, selCategories]
  );
  const totals = useMemo(() => matrixTotals(cross.matrix), [cross.matrix]);

  const pnlDevBudget = useMemo(
    () => clamp(series[comparePeriodIndex]?.devPlan || 0),
    [series, comparePeriodIndex]
  );
  const pnlDevLfl = useMemo(
    () => clamp(series[comparePeriodIndex]?.lfl || 0),
    [series, comparePeriodIndex]
  );

  const legendAllNetworks = (
    <div className="text-xs text-muted-foreground">
      Для «Все сети» применяются группировки территорий: <b>Восток</b> = Восток
      (ТСХ) + Восток/ДВосток (ТС5); <b>Волга</b> = Волга (обе сети);
      <b> Центр</b> = Мск Юг, Мск Север, Спб Север, Спб Юг, Центр Север, Центр
      Ю-в, Центр Ю-з (ТСХ) + Центр (ТС5);
      <b> Юг</b> = Юг (обе сети); <b>СЗ</b> = только СЗ (ТС5).
    </div>
  );

  const toggleInList = (
    list: string[],
    setList: (v: string[]) => void,
    value: string
  ) =>
    setList(
      list.includes(value) ? list.filter((x) => x !== value) : [...list, value]
    );
  const setAll = (setList: (v: string[]) => void, all: string[], on: boolean) =>
    setList(on ? [...all] : []);

  const kirsFilter = (i: number) =>
    selectedOpsIdx == null ? true : i % 2 === selectedOpsIdx % 2;

  return (
    <div className="p-6 space-y-6">
      {/* ===== Глобальные фильтры ===== */}
      <Card className="shadow-md border-emerald-200">
        <CardContent className="space-y-4 py-6">
          <h2 className="text-lg font-bold">Глобальные фильтры</h2>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm">
              <Switch
                className="data-[state=checked]:bg-emerald-300 data-[state=unchecked]:bg-gray-200"
                checked={showWorst}
                onCheckedChange={(v) => setShowWorst(!!v)}
              />
              Показать худшие (ТОП-3)
            </label>
            <div className="ml-4 flex flex-wrap gap-4 items-center text-sm">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">Сеть</span>
                <div className="inline-flex rounded-xl overflow-hidden border">
                  {["ТС5", "ТСХ", "Все сети"].map((n) => (
                    <button
                      key={n}
                      onClick={() => handleNetworkChange(n as any)}
                      className={`px-3 py-1.5 text-sm ${
                        network === (n as any)
                          ? "bg-emerald-200"
                          : "bg-white hover:bg-gray-50"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">Период</span>
                <div className="inline-flex rounded-xl overflow-hidden border">
                  {["12w", "12m"].map((p) => (
                    <button
                      key={p}
                      onClick={() => setPeriodKind(p as any)}
                      className={`px-3 py-1.5 text-sm ${
                        periodKind === (p as any)
                          ? "bg-emerald-200"
                          : "bg-white hover:bg-gray-50"
                      }`}
                    >
                      {p === "12w"
                        ? "последние 12 недель"
                        : "последние 12 месяцев"}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Атрибуты */}
          <div className="grid md:grid-cols-5 sm:grid-cols-3 grid-cols-2 gap-3 text-sm">
            {(
              [
                ["am", "АМ"],
                ["notAm", "не АМ"],
                ["stm", "СТМ"],
                ["notStm", "не СТМ"],
                ["promo", "Промо"],
                ["notPromo", "не Промо"],
                ["aged", "Aged"],
                ["notAged", "не Aged"],
                ["novinka", "Новинка"],
                ["regular", "Регуляр"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center gap-2">
                <Checkbox
                  className="data-[state=checked]:bg-emerald-200 border-emerald-300"
                  checked={(attrs as any)[key]}
                  onCheckedChange={(v) => setAttrs({ ...attrs, [key]: !!v })}
                />
                {label}
              </label>
            ))}
          </div>

          {/* Территории и категории */}
          <div className="space-y-4">
            <div className="flex flex-wrap gap-4 items-center">
              <div className="font-medium">Территории:</div>
              <Button
                variant="outline"
                onClick={() =>
                  setAll(
                    setSelTerritories,
                    territoriesForNetwork(network),
                    true
                  )
                }
              >
                Все
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  setAll(
                    setSelTerritories,
                    territoriesForNetwork(network),
                    false
                  )
                }
              >
                Ни одной
              </Button>
              {territoriesForNetwork(network).map((t) => (
                <Button
                  key={t}
                  variant={selTerritories.includes(t) ? "default" : "outline"}
                  onClick={() =>
                    toggleInList(selTerritories, setSelTerritories, t)
                  }
                >
                  {t}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap gap-4 items-center">
              <div className="font-medium">Категории:</div>
              <Button
                variant="outline"
                onClick={() => setAll(setSelCategories, [...CATEGORIES], true)}
              >
                Все
              </Button>
              <Button
                variant="outline"
                onClick={() => setAll(setSelCategories, [...CATEGORIES], false)}
              >
                Ни одной
              </Button>
              {[...CATEGORIES].map((c) => (
                <Button
                  key={c}
                  variant={selCategories.includes(c) ? "default" : "outline"}
                  onClick={() =>
                    toggleInList(selCategories, setSelCategories, c)
                  }
                >
                  {c}
                </Button>
              ))}
            </div>
            {legendAllNetworks}
          </div>
        </CardContent>
      </Card>

      {/* ===== Финансовые показатели ===== */}
      {sections.includes("finance") && (
        <Card className="shadow-md">
          <CardContent className="space-y-6 py-6">
            <h2 className="text-xl font-bold">Финансовые показатели</h2>

            {/* KPI плитки */}
            <div className="grid md:grid-cols-3 gap-4">
              <KpiTile
                title="PnL списаний"
                value={formatMoney(
                  100 + (series[comparePeriodIndex]?.fact || 0) * 0.5
                )}
                deltas={[
                  { label: "к бюдж.", v: pnlDevBudget },
                  { label: "к LFL", v: pnlDevLfl },
                ]}
              />
            </div>

            {/* Сравнение: Bar = факт, Line = % к прошлому периоду */}
            <div className="flex items-center gap-3 text-sm">
              <span>Период сравнения:</span>
              <input
                type="range"
                min={0}
                max={11}
                value={comparePeriodIndex}
                onChange={(e) =>
                  setComparePeriodIndex(parseInt(e.target.value))
                }
              />
              <span className="opacity-70">
                {periodKind === "12w"
                  ? `Неделя W${comparePeriodIndex + 1}`
                  : `Месяц M${comparePeriodIndex + 1}`}
              </span>
            </div>

            <BarLineCompare
              title="Сравнение по территориям"
              data={cross.territories}
              xKey="territory"
              showWorst={showWorst}
            />
            <BarLineCompare
              title="Сравнение по категориям"
              data={cross.categories}
              xKey="category"
              showWorst={showWorst}
            />

            <AttributeDistribution />

            {/* Динамика: линии + столбцы */}
            <Card className="p-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold mb-2">
                  Динамика ({periodKind === "12w" ? "12 недель" : "12 месяцев"})
                </h3>
                <div className="flex gap-4 items-center text-sm flex-wrap">
                  {(
                    [
                      ["fact", "Факт"],
                      ["budget", "Бюджет"],
                      ["share", "% списаний в выручке"],
                      ["devPlan", "Δ к плану"],
                      ["lfl", "LFL"],
                    ] as const
                  ).map(([k, label]) => (
                    <label key={k} className="flex items-center gap-2">
                      <Switch
                        className="data-[state=checked]:bg-emerald-300 data-[state=unchecked]:bg-gray-200"
                        checked={(layers as any)[k]}
                        onCheckedChange={(v) =>
                          setLayers({ ...layers, [k]: !!v })
                        }
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </div>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={series}
                    margin={{ left: 10, right: 10, top: 10, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="period" />
                    <YAxis yAxisId="left" />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      tickFormatter={(v) => `${v}%`}
                    />
                    <Tooltip />
                    <Legend />
                    {layers.fact && (
                      <Line
                        yAxisId="left"
                        type="monotone"
                        dataKey="fact"
                        name="Факт"
                        stroke={COLORS[0]}
                        dot={false}
                      />
                    )}
                    {layers.budget && (
                      <Line
                        yAxisId="left"
                        type="monotone"
                        dataKey="budget"
                        name="Бюджет"
                        stroke={COLORS[1]}
                        dot={false}
                      />
                    )}
                    {layers.share && (
                      <Line
                        yAxisId="right"
                        type="monotone"
                        dataKey="share"
                        name="% списаний в выручке"
                        stroke={COLORS[5]}
                        dot={false}
                      />
                    )}
                    {layers.devPlan && (
                      <Bar
                        yAxisId="right"
                        dataKey="devPlan"
                        name="Δ к плану, %"
                        fill={COLORS[4]}
                      />
                    )}
                    {layers.lfl && (
                      <Bar
                        yAxisId="right"
                        dataKey="lfl"
                        name="LFL, %"
                        fill={COLORS[2]}
                      />
                    )}
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </Card>

            {/* Матрица */}
            <div className="flex items-center gap-2">
              <Switch
                className="data-[state=checked]:bg-emerald-300 data-[state=unchecked]:bg-gray-200"
                checked={showMatrixFinance}
                onCheckedChange={(v) => setShowMatrixFinance(!!v)}
              />
              <span className="text-sm">Показать матрицу</span>
            </div>
            {showMatrixFinance && (
              <Matrix
                title="Матрица категорий × территорий"
                matrix={cross.matrix}
                totals={totals}
                territories={selTerritories}
                categories={selCategories}
              />
            )}
          </CardContent>
        </Card>
      )}

      {/* ===== Оперметрики ===== */}
      {sections.includes("ops") && (
        <Card className="shadow-md">
          <CardContent className="space-y-6 py-6">
            <h2 className="text-xl font-bold">Оперметрики</h2>

            {/* ТОП‑10 + показать все */}
            <div className="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {(() => {
                const ATTRS = [
                  "АМ",
                  "не АМ",
                  "СТМ",
                  "не СТМ",
                  "Промо",
                  "не Промо",
                  "Новинка",
                  "Регуляр",
                  "Aged",
                  "не Aged",
                ] as const;
                type Badge = {
                  label: string;
                  level: "red" | "yellow" | "green";
                };
                const metrics = Array.from({ length: 18 }).map((_, i) => {
                  const fact = 70 + rnd(i + 1) * 30;
                  const dPrev = clamp((rnd(i + 100) - 0.5) * 20);
                  const dPlan = clamp((rnd(i + 200) - 0.5) * 20);
                  const sev = dPrev >= 8 ? 2 : dPrev >= 1 ? 1 : 0;
                  const impacts = ATTRS.map((label, ai) => ({
                    label,
                    val: (rnd(900 + i * 10 + ai) - 0.5) * 20,
                  }));
                  const badges: Badge[] = impacts
                    .sort((a, b) => Math.abs(b.val) - Math.abs(a.val))
                    .slice(0, 3)
                    .map((x) => ({
                      label: x.label,
                      level:
                        Math.abs(x.val) >= 8
                          ? "red"
                          : Math.abs(x.val) >= 1
                          ? "yellow"
                          : "green",
                    }));
                  return { i, fact, dPrev, dPlan, sev, badges };
                });
                const sorted = metrics.sort(
                  (a, b) => b.sev - a.sev || b.dPrev - a.dPrev
                );
                const toShow = showAllOps ? sorted : sorted.slice(0, 10);
                return toShow.map((m) => (
                  <KpiTile
                    key={m.i}
                    title={`Метрика ${m.i + 1}`}
                    value={`${m.fact.toFixed(1)}`}
                    deltas={[
                      { label: "к пред.", v: m.dPrev },
                      { label: "к плану", v: m.dPlan },
                    ]}
                    badges={m.badges}
                    highlight={
                      (showWorst && m.sev === 2) || selectedOpsIdx === m.i
                    }
                    onClick={() => setSelectedOpsIdx(m.i)}
                  />
                ));
              })()}
            </div>
            <div className="flex justify-center">
              <Button
                variant="outline"
                onClick={() => setShowAllOps((v) => !v)}
              >
                {showAllOps ? "Свернуть" : "Показать все"}
              </Button>
            </div>

            {/* Динамика по выбранной метрике */}
            <Card className="p-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold mb-2">
                  Динамика выбранной метрики{" "}
                  {selectedOpsIdx != null
                    ? `#${selectedOpsIdx + 1}`
                    : "(не выбрано)"}
                </h3>
                <div className="flex gap-4 items-center text-sm flex-wrap">
                  {(
                    [
                      ["fact", "Факт"],
                      ["budget", "Бюджет"],
                      ["devPlan", "Δ к плану"],
                      ["lfl", "LFL"],
                    ] as const
                  ).map(([k, label]) => (
                    <label key={k} className="flex items-center gap-2">
                      <Switch
                        className="data-[state=checked]:bg-emerald-300 data-[state=unchecked]:bg-gray-200"
                        checked={(layers as any)[k]}
                        onCheckedChange={(v) =>
                          setLayers({ ...layers, [k]: !!v })
                        }
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={genSeries(periodKind, (selectedOpsIdx ?? 5) + 5)}
                    margin={{ left: 10, right: 10, top: 10, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="period" />
                    <YAxis yAxisId="left" />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      tickFormatter={(v) => `${v}%`}
                    />
                    <Tooltip />
                    <Legend />
                    {layers.fact && (
                      <Line
                        yAxisId="left"
                        type="monotone"
                        dataKey="fact"
                        name="Факт"
                        stroke={COLORS[0]}
                        dot={false}
                      />
                    )}
                    {layers.budget && (
                      <Line
                        yAxisId="left"
                        type="monotone"
                        dataKey="budget"
                        name="Бюджет"
                        stroke={COLORS[1]}
                        dot={false}
                      />
                    )}
                    {layers.devPlan && (
                      <Bar
                        yAxisId="right"
                        dataKey="devPlan"
                        name="Δ к плану, %"
                        fill={COLORS[4]}
                      />
                    )}
                    {layers.lfl && (
                      <Bar
                        yAxisId="right"
                        dataKey="lfl"
                        name="LFL, %"
                        fill={COLORS[2]}
                      />
                    )}
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </Card>

            {/* Матрица */}
            <div className="flex items-center gap-2">
              <Switch
                className="data-[state=checked]:bg-emerald-300 data-[state=unchecked]:bg-gray-200"
                checked={showMatrixOps}
                onCheckedChange={(v) => setShowMatrixOps(!!v)}
              />
              <span className="text-sm">Показать матрицу</span>
            </div>
            {showMatrixOps && (
              <Matrix
                title="Матрица категорий × территорий (Оперметрики)"
                matrix={cross.matrix}
                totals={totals}
                territories={selTerritories}
                categories={selCategories}
              />
            )}
          </CardContent>
        </Card>
      )}

      {/* ===== КИРы ===== */}
      {sections.includes("kpi") && (
        <Card className="shadow-md">
          <CardContent className="space-y-6 py-6">
            <h2 className="text-xl font-bold">
              Ключевые индикаторы риска (КИР)
            </h2>

            <div className="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
              {Array.from({ length: 10 })
                .map((_, i) => i)
                .filter(kirsFilter)
                .map((i) => {
                  const fact = 50 + rnd(300 + i) * 50;
                  const dPrev = clamp((rnd(400 + i) - 0.5) * 30 + 10);
                  const worst = showWorst && dPrev >= 8;
                  return (
                    <KpiTile
                      key={i}
                      title={`КИР ${i + 1}`}
                      value={fact.toFixed(1)}
                      deltas={[{ label: "к пред.", v: dPrev }]}
                      highlight={worst}
                    />
                  );
                })}
            </div>

            <Card className="p-4">
              <h3 className="font-bold mb-2">Динамика выбранного КИР</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={genSeries(periodKind, (selectedOpsIdx ?? 9) + 9)}
                    margin={{ left: 10, right: 10, top: 10, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="period" />
                    <YAxis yAxisId="left" />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      tickFormatter={(v) => `${v}%`}
                    />
                    <Tooltip />
                    <Legend />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="fact"
                      name="Факт"
                      stroke={COLORS[0]}
                      dot={false}
                    />
                    <Bar
                      yAxisId="right"
                      dataKey="devPlan"
                      name="Δ к пред., %"
                      fill={COLORS[4]}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <div className="grid md:grid-cols-3 gap-6">
              {["Логистика", "Операции", "Коммерция"].map((block, bi) => (
                <Card key={block} className="p-4">
                  <h3 className="font-bold mb-2">{block}</h3>
                  <div className="grid grid-cols-2 gap-2">
                    {Array.from({ length: 5 }).map((_, i) => {
                      const d = clamp((rnd(600 + bi * 10 + i) - 0.5) * 30 + 5);
                      const worst = showWorst && d >= 8;
                      return (
                        <KpiTile
                          key={i}
                          title={`${block} КИР ${i + 1}`}
                          value={(40 + rnd(700 + i) * 60).toFixed(1)}
                          deltas={[{ label: "к пред.", v: d }]}
                          highlight={worst}
                        />
                      );
                    })}
                  </div>
                </Card>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <Switch
                className="data-[state=checked]:bg-emerald-300 data-[state=unchecked]:bg-gray-200"
                checked={showMatrixKpi}
                onCheckedChange={(v) => setShowMatrixKpi(!!v)}
              />
              <span className="text-sm">Показать матрицу</span>
            </div>
            {showMatrixKpi && (
              <Matrix
                title="Матрица категорий × территорий (КИР)"
                matrix={cross.matrix}
                totals={totals}
                territories={selTerritories}
                categories={selCategories}
              />
            )}
          </CardContent>
        </Card>
      )}

      {/* Кнопки поручений */}
      <Card className="shadow-none border-dashed">
        <CardContent className="flex flex-wrap gap-3 justify-center">
          <Button>Создать поручение в Логистику</Button>
          <Button variant="outline">Создать поручение в Коммерцию</Button>
          <Button variant="outline">Создать поручение в Операции</Button>
        </CardContent>
      </Card>

      {/* DEV‑панель */}
      <DevTestPanel />
    </div>
  );
}

// ===== Примитивы UI =====
function KpiTile({
  title,
  value,
  deltas,
  onClick,
  highlight,
  badges,
}: {
  title: string;
  value: string;
  deltas: { label: string; v: number }[];
  onClick?: () => void;
  highlight?: boolean;
  badges?: { label: string; level: "red" | "yellow" | "green" }[];
}) {
  const worst = Math.max(...deltas.map((d) => d.v));
  const c = colorByDelta(worst);
  const levelBg = (lvl: "red" | "yellow" | "green") =>
    lvl === "red"
      ? "bg-red-200 text-red-800"
      : lvl === "yellow"
      ? "bg-yellow-200 text-yellow-800"
      : "bg-green-200 text-green-800";
  return (
    <button
      onClick={onClick}
      className={`text-left w-full ${
        highlight ? "border-2 border-red-500 rounded-xl" : ""
      }`}
    >
      <Card
        className={`p-4 rounded-2xl ${c.bg} ${c.text} hover:brightness-95 transition`}
      >
        <div className="text-xs uppercase tracking-wide mb-1">{title}</div>
        <div className="text-2xl font-semibold">{value}</div>
        <div className="mt-1 grid grid-cols-2 gap-2 text-xs">
          {deltas.map((d, i) => (
            <div key={i} className="flex items-center justify-between">
              <span className="opacity-80">{d.label}</span>
              <span className="font-medium">{formatPct(d.v)}</span>
            </div>
          ))}
        </div>
        {badges && badges.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {badges.map((b, i) => (
              <span
                key={i}
                className={`px-2 py-0.5 text-[10px] rounded-full ${levelBg(
                  b.level
                )}`}
              >
                {b.label}
              </span>
            ))}
          </div>
        )}
      </Card>
    </button>
  );
}

function BarLineCompare({
  title,
  data,
  xKey,
  showWorst = false,
}: {
  title: string;
  data: any[];
  xKey: string;
  showWorst?: boolean;
}) {
  const sorted = [...data].sort(
    (a, b) => (b.deltaPrev ?? 0) - (a.deltaPrev ?? 0)
  );
  const worstSet = new Set(sorted.slice(0, 3).map((x) => x[xKey]));
  return (
    <Card className="p-4">
      <h3 className="font-bold mb-2">{title}</h3>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={data}
            margin={{ left: 10, right: 10, top: 10, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey={xKey} />
            <YAxis yAxisId="left" />
            <YAxis
              yAxisId="right"
              orientation="right"
              tickFormatter={(v) => `${v}%`}
            />
            <Tooltip />
            <Legend />
            <Bar yAxisId="left" dataKey="fact" name="Факт">
              {data.map((item, idx) => (
                <Cell
                  key={`c-${idx}`}
                  fill={
                    showWorst && worstSet.has(item[xKey])
                      ? "#EF4444"
                      : COLORS[0]
                  }
                />
              ))}
              <LabelList
                dataKey="fact"
                position="top"
                formatter={(v: number) => Number(v).toFixed(1)}
              />
            </Bar>
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="deltaPrev"
              name="% к прошлому периоду"
              stroke={COLORS[4]}
              dot={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      {showWorst && (
        <div className="text-xs mt-2">
          ТОП-3 худших: {Array.from(worstSet).join(", ")}
        </div>
      )}
    </Card>
  );
}

function AttributeDistribution() {
  const data = [
    { name: "АМ", a: 60, b: 40 },
    { name: "СТМ", a: 45, b: 55 },
    { name: "Промо", a: 30, b: 70 },
    { name: "ЖЦ", a: 35, b: 65 },
    { name: "Aged", a: 10, b: 90 },
  ];
  return (
    <Card className="p-4">
      <h3 className="font-bold mb-2">Распределение по атрибутам</h3>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <RBarChart
            data={data}
            margin={{ left: 10, right: 10, top: 10, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip />
            <Legend />
            <Bar dataKey="a" name="ДА" fill={COLORS[0]} />
            <Bar dataKey="b" name="НЕТ" fill={COLORS[1]} />
          </RBarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

// ===== Матрица =====
function Matrix({
  title,
  matrix,
  totals,
  territories,
  categories,
}: {
  title: string;
  matrix: { fact: number; delta: number }[][];
  totals: ReturnType<typeof matrixTotals>;
  territories: string[];
  categories: string[];
}) {
  const { rowTotals, colTotals, worstRow, worstCol } = totals;
  return (
    <Card className="p-4">
      <h3 className="font-bold mb-3">{title}</h3>
      <div className="overflow-auto">
        <table className="min-w-[720px] w-full text-sm">
          <thead>
            <tr>
              <th className="text-left p-2 sticky left-0 bg-white z-10">
                Категория / Территория
              </th>
              {territories.map((t, i) => (
                <th
                  key={i}
                  className={`p-2 text-right ${
                    worstCol === i ? "bg-red-50" : ""
                  }`}
                >
                  {t}
                </th>
              ))}
              <th className="p-2 text-right">Итого</th>
            </tr>
          </thead>
          <tbody>
            {categories.map((cat, ri) => (
              <tr key={cat} className={worstRow === ri ? "bg-red-50" : ""}>
                <td className="p-2 sticky left-0 bg-white z-10 font-medium">
                  {cat}
                </td>
                {territories.map((_, ci) => {
                  const cell = matrix[ri]?.[ci];
                  const f = Number(cell?.fact ?? 0).toFixed(1);
                  const d = Number(cell?.delta ?? 0).toFixed(1);
                  const c = colorByDelta(Number(cell?.delta ?? 0));
                  return (
                    <td key={ci} className={`p-2 text-right ${c.bg} ${c.text}`}>
                      {f} ({d}%)
                    </td>
                  );
                })}
                <td className="p-2 text-right font-semibold">
                  {Number(rowTotals[ri]?.fact ?? 0).toFixed(1)} (
                  {Number(rowTotals[ri]?.delta ?? 0).toFixed(1)}%)
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td className="p-2 font-semibold text-right">Итого</td>
              {colTotals.map((ct, ci) => (
                <td key={ci} className="p-2 text-right font-semibold">
                  {Number(ct.fact).toFixed(1)} ({Number(ct.delta).toFixed(1)}%)
                </td>
              ))}
              <td className="p-2"></td>
            </tr>
          </tfoot>
        </table>
      </div>
    </Card>
  );
}

// ===== DEV‑тесты =====
function DevTestPanel() {
  const [open, setOpen] = useState(false);
  const tests = useMemo(() => runTests(), []);
  return (
    <Card className="border-dashed">
      <CardContent className="py-3">
        <div className="flex items-center justify-between">
          <div className="font-semibold">DEV Tests</div>
          <Button variant="outline" onClick={() => setOpen((v) => !v)}>
            {open ? "Скрыть" : "Показать"}
          </Button>
        </div>
        {open && (
          <ul className="mt-3 space-y-1 text-sm">
            {tests.map((t, i) => (
              <li key={i} className={t.ok ? "text-green-700" : "text-red-700"}>
                {t.ok ? "✓" : "✗"} {t.name} —{" "}
                {t.ok ? "ok" : `ожидалось: ${t.expected}, получили: ${t.got}`}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function runTests() {
  const out: { name: string; ok: boolean; expected: any; got: any }[] = [];
  const test = (name: string, got: any, expected: any) =>
    out.push({
      name,
      ok: JSON.stringify(got) === JSON.stringify(expected),
      expected,
      got,
    });

  // formatPct
  test("formatPct formats 1.234 -> '1.2%'", formatPct(1.234), "1.2%");
  test("formatPct formats 5 -> '5.0%'", formatPct(5), "5.0%");

  // colorByDelta thresholds
  test("colorByDelta(0.5) -> green", colorByDelta(0.5).text, "text-green-700");
  test("colorByDelta(1) -> yellow", colorByDelta(1).text, "text-yellow-700");
  test("colorByDelta(8) -> red", colorByDelta(8).text, "text-red-700");

  // matrixTotals ragged safety
  const m = [
    [
      { fact: 1, delta: -5 },
      { fact: 2, delta: -2 },
    ],
    [
      { fact: 3, delta: -1 },
      { fact: 4, delta: -3 },
    ],
  ];
  const t = matrixTotals(m as any);
  test("matrixTotals worstRow -> 0", t.worstRow, 0);
  test("matrixTotals worstCol -> 1", t.worstCol, 1);
  const ragged = [
    [{ fact: 1, delta: 5 }],
    [
      { fact: 2, delta: 6 },
      { fact: 3, delta: 7 },
      { fact: 4, delta: 8 },
    ],
  ];
  const tr = matrixTotals(ragged as any);
  test("matrixTotals ragged -> colTotals length 3", tr.colTotals.length, 3);

  // clamp
  test("clamp(2000,0,10) -> 10", clamp(2000, 0, 10), 10);
  test("clamp(-5,0,10) -> 0", clamp(-5, 0, 10), 0);

  // genSeries length & keys
  const s = genSeries("12w", 1);
  test("genSeries('12w') length -> 12", s.length, 12);
  test(
    "genSeries item keys",
    Object.keys(s[0]).sort(),
    ["budget", "devPlan", "fact", "lfl", "period", "share"].sort()
  );

  // formatMoney
  test("formatMoney(12.34) -> '12.3 млн ₽'", formatMoney(12.34), "12.3 млн ₽");

  return out;
}
