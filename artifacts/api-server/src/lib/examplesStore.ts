import * as fs from "fs";
import * as path from "path";

const STORE_PATH = path.join(process.cwd(), "data", "approved_examples.json");
const MAX_PER_TYPE = 20;

export interface ApprovedExample {
  docType: string;
  ocrSnippet: string;
  fields: Record<string, unknown>;
  nomeFinal: string;
  savedAt: string;
}

type ExamplesStore = Record<string, ApprovedExample[]>;

function loadStore(): ExamplesStore {
  try {
    if (fs.existsSync(STORE_PATH)) {
      return JSON.parse(fs.readFileSync(STORE_PATH, "utf-8")) as ExamplesStore;
    }
  } catch { /* ignore */ }
  return {};
}

function persistStore(store: ExamplesStore): void {
  try {
    fs.mkdirSync(path.dirname(STORE_PATH), { recursive: true });
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), "utf-8");
  } catch { /* ignore */ }
}

export function saveExample(example: ApprovedExample): void {
  const store = loadStore();
  const list = store[example.docType] ?? [];
  list.push(example);
  store[example.docType] = list.slice(-MAX_PER_TYPE);
  persistStore(store);
}

export function getExamples(docType: string, limit = 3): ApprovedExample[] {
  const store = loadStore();
  const list = store[docType] ?? [];
  return list.slice(-limit);
}
