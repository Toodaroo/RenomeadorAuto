import * as fs from "fs";
import * as path from "path";

const USAGE_PATH = path.join(process.cwd(), "data", "ai_usage.json");
const MAX_ENTRIES = 500;

export interface AiUsageEntry {
  ts: string;
  docType: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  status: "ok" | "error" | "fallback";
}

/* Preço por 1 M tokens (entrada, saída) em USD. */
const MODEL_PRICES: Array<[string, number, number]> = [
  ["gpt-4o-mini",  0.15,  0.60],
  ["gpt-4o",       2.50, 10.00],
  ["gpt-4-turbo", 10.00, 30.00],
  ["gpt-4",       30.00, 60.00],
  ["gpt-3.5",      0.50,  1.50],
];

function priceForModel(model: string): [number, number] {
  for (const [key, inp, out] of MODEL_PRICES) {
    if (model.toLowerCase().includes(key)) return [inp, out];
  }
  if (model.includes("nano")) return [0.10, 0.40];
  if (model.includes("mini")) return [0.15, 0.60];
  return [1.00, 3.00]; // estimativa conservadora para modelo desconhecido
}

export function estimateAiCost(model: string, inputTokens: number, outputTokens: number): number {
  const [inP, outP] = priceForModel(model);
  return (inputTokens * inP + outputTokens * outP) / 1_000_000;
}

function loadEntries(): AiUsageEntry[] {
  try {
    if (fs.existsSync(USAGE_PATH)) {
      return JSON.parse(fs.readFileSync(USAGE_PATH, "utf-8")) as AiUsageEntry[];
    }
  } catch { /* ignore */ }
  return [];
}

function saveEntries(entries: AiUsageEntry[]): void {
  try {
    fs.mkdirSync(path.dirname(USAGE_PATH), { recursive: true });
    fs.writeFileSync(USAGE_PATH, JSON.stringify(entries.slice(-MAX_ENTRIES), null, 2), "utf-8");
  } catch { /* ignore */ }
}

export function logAiUsage(entry: AiUsageEntry): void {
  const entries = loadEntries();
  entries.push(entry);
  saveEntries(entries);
}

export interface AiUsageSummary {
  totalCalls: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalCostUsd: number;
  byDocType: Record<string, { calls: number; costUsd: number }>;
  byModel: Record<string, { calls: number; costUsd: number }>;
  lastCalls: AiUsageEntry[];
}

export function getAiUsageSummary(): AiUsageSummary {
  const entries = loadEntries();

  const summary: AiUsageSummary = {
    totalCalls: entries.length,
    totalInputTokens: 0,
    totalOutputTokens: 0,
    totalCostUsd: 0,
    byDocType: {},
    byModel: {},
    lastCalls: entries.slice(-10).reverse(),
  };

  for (const e of entries) {
    summary.totalInputTokens += e.inputTokens;
    summary.totalOutputTokens += e.outputTokens;
    summary.totalCostUsd += e.estimatedCostUsd;

    const dt = summary.byDocType[e.docType] ?? { calls: 0, costUsd: 0 };
    dt.calls++;
    dt.costUsd += e.estimatedCostUsd;
    summary.byDocType[e.docType] = dt;

    const m = summary.byModel[e.model] ?? { calls: 0, costUsd: 0 };
    m.calls++;
    m.costUsd += e.estimatedCostUsd;
    summary.byModel[e.model] = m;
  }

  summary.totalCostUsd = Math.round(summary.totalCostUsd * 1_000_000) / 1_000_000;

  return summary;
}
