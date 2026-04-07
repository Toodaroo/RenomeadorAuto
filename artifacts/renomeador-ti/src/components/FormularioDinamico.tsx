import { Plus, Trash2 } from "lucide-react";
import type {
  DocumentType,
  FormularioData,
  IdentificadorTipo,
  Identificador,
} from "@/types/document";
import { NELMAC_TERMO_OPTIONS } from "@/types/document";

interface Props {
  tipo: DocumentType;
  formulario: Partial<FormularioData>;
  onChange: (dados: Partial<FormularioData>) => void;
}

const inputClass =
  "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all";

const labelClass = "block text-xs font-medium text-muted-foreground mb-1";

function ListaDinamica({
  valores,
  onChange,
  placeholder,
  label,
  prefixo,
}: {
  valores: string[];
  onChange: (v: string[]) => void;
  placeholder: string;
  label: string;
  prefixo?: string;
}) {
  const adicionar = () => onChange([...valores, ""]);
  const remover = (i: number) => {
    const novo = [...valores];
    novo.splice(i, 1);
    onChange(novo);
  };
  const atualizar = (i: number, val: string) => {
    const novo = [...valores];
    novo[i] = val;
    onChange(novo);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className={labelClass}>{label}</span>
        <button
          type="button"
          onClick={adicionar}
          className="flex items-center gap-1 text-xs text-primary hover:text-primary-hover font-medium transition-colors"
        >
          <Plus className="h-3 w-3" />
          Adicionar
        </button>
      </div>
      {valores.map((v, i) => (
        <div key={i} className="flex gap-2 items-center">
          {prefixo && (
            <span className="text-xs font-mono text-primary/80 bg-primary/10 px-2 py-2 rounded-md border border-primary/20 whitespace-nowrap">
              {prefixo}
            </span>
          )}
          <input
            value={v}
            onChange={(e) => atualizar(i, e.target.value)}
            placeholder={placeholder}
            className={inputClass + " flex-1"}
          />
          <button
            type="button"
            onClick={() => remover(i)}
            aria-label="Remover"
            className="p-2 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
      {valores.length === 0 && (
        <p className="text-xs text-muted-foreground italic">
          Nenhum item adicionado. Clique em "Adicionar".
        </p>
      )}
    </div>
  );
}

function ListaIdentificadores({
  identificadores,
  onChange,
}: {
  identificadores: Identificador[];
  onChange: (ids: Identificador[]) => void;
}) {
  const adicionar = () => {
    const novoId = Math.random().toString(36).slice(2);
    onChange([...identificadores, { id: novoId, tipo: "PAT", valor: "" }]);
  };
  const remover = (id: string) => onChange(identificadores.filter((i) => i.id !== id));
  const atualizarTipo = (id: string, tipo: IdentificadorTipo) =>
    onChange(identificadores.map((i) => (i.id === id ? { ...i, tipo } : i)));
  const atualizarValor = (id: string, valor: string) =>
    onChange(identificadores.map((i) => (i.id === id ? { ...i, valor } : i)));

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className={labelClass}>Identificadores</span>
        <button
          type="button"
          onClick={adicionar}
          className="flex items-center gap-1 text-xs text-primary hover:text-primary-hover font-medium transition-colors"
        >
          <Plus className="h-3 w-3" />
          Adicionar
        </button>
      </div>
      {identificadores.map((id) => (
        <div key={id.id} className="flex gap-2 items-center">
          <select
            value={id.tipo}
            onChange={(e) => atualizarTipo(id.id, e.target.value as IdentificadorTipo)}
            className="rounded-lg border border-border bg-background px-2 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary transition-all"
          >
            <option value="PAT">PAT</option>
            <option value="NELMAC">NELMAC</option>
            <option value="SÉRIE">SÉRIE</option>
            <option value="IMEI">IMEI</option>
            <option value="LINHA">LINHA</option>
          </select>
          <input
            value={id.valor}
            onChange={(e) => atualizarValor(id.id, e.target.value)}
            placeholder="Valor"
            className={inputClass + " flex-1"}
          />
          <button
            type="button"
            onClick={() => remover(id.id)}
            aria-label="Remover identificador"
            className="p-2 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
      {identificadores.length === 0 && (
        <p className="text-xs text-muted-foreground italic">
          Nenhum identificador adicionado.
        </p>
      )}
    </div>
  );
}

export function FormularioDinamico({ tipo, formulario, onChange }: Props) {
  const f = formulario as Record<string, unknown>;

  const field = <T,>(key: string, fallback: T): T =>
    (f[key] as T) ?? fallback;

  const update = (key: string, value: unknown) => {
    onChange({ ...formulario, tipo, [key]: value } as Partial<FormularioData>);
  };

  if (tipo === "desktop" || tipo === "notebook" || tipo === "monitor") {
    const titulo =
      tipo === "desktop"
        ? "Desktop"
        : tipo === "notebook"
        ? "Notebook"
        : "Monitor";
    return (
      <div className="space-y-4">
        <div>
          <label className={labelClass}>Nome do Colaborador *</label>
          <input
            value={field<string>("nome", "")}
            onChange={(e) => update("nome", e.target.value)}
            placeholder="Ex: JOÃO SILVA"
            className={inputClass}
          />
        </div>
        <ListaDinamica
          valores={field<string[]>("pats", [])}
          onChange={(v) => update("pats", v)}
          placeholder="Número do PAT"
          label={`PATs do ${titulo} *`}
          prefixo="PAT"
        />
      </div>
    );
  }

  if (tipo === "radio") {
    return (
      <div className="space-y-4">
        <div>
          <label className={labelClass}>Nome do Colaborador *</label>
          <input
            value={field<string>("nome", "")}
            onChange={(e) => update("nome", e.target.value)}
            placeholder="Ex: JOÃO SILVA"
            className={inputClass}
          />
        </div>
        <ListaDinamica
          valores={field<string[]>("series", [])}
          onChange={(v) => update("series", v)}
          placeholder="Número de série"
          label="Números de Série *"
          prefixo="SÉRIE"
        />
      </div>
    );
  }

  if (tipo === "nelmac") {
    return (
      <div className="space-y-4">
        <div>
          <label className={labelClass}>Tipo de Termo *</label>
          <select
            value={field<string>("termo", "")}
            onChange={(e) => update("termo", e.target.value)}
            className={inputClass}
          >
            <option value="">Selecione o termo...</option>
            {NELMAC_TERMO_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass}>Nome do Colaborador *</label>
          <input
            value={field<string>("nome", "")}
            onChange={(e) => update("nome", e.target.value)}
            placeholder="Ex: JOÃO SILVA"
            className={inputClass}
          />
        </div>
        <ListaDinamica
          valores={field<string[]>("nelmacs", [])}
          onChange={(v) => update("nelmacs", v)}
          placeholder="Número NELMAC"
          label="NELMACs *"
          prefixo="NELMAC"
        />
        <ListaDinamica
          valores={field<string[]>("pats", [])}
          onChange={(v) => update("pats", v)}
          placeholder="Número do PAT"
          label="PATs (opcional)"
          prefixo="PAT"
        />
      </div>
    );
  }

  if (tipo === "celular") {
    return (
      <div className="space-y-4">
        <div>
          <label className={labelClass}>Nome do Colaborador *</label>
          <input
            value={field<string>("nome", "")}
            onChange={(e) => update("nome", e.target.value)}
            placeholder="Ex: JOÃO SILVA"
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Linha (opcional)</label>
          <input
            value={field<string>("linha", "")}
            onChange={(e) => update("linha", e.target.value)}
            placeholder="Ex: 11919476323"
            className={inputClass}
          />
        </div>
      </div>
    );
  }

  if (tipo === "devolucao") {
    return (
      <div className="space-y-4">
        <div>
          <label className={labelClass}>Nome do Colaborador *</label>
          <input
            value={field<string>("nome", "")}
            onChange={(e) => update("nome", e.target.value)}
            placeholder="Ex: JOÃO SILVA"
            className={inputClass}
          />
        </div>
        <ListaIdentificadores
          identificadores={field<Identificador[]>("identificadores", [])}
          onChange={(ids) => update("identificadores", ids)}
        />
      </div>
    );
  }

  if (tipo === "requisicao-materiais") {
    return (
      <div>
        <label className={labelClass}>Objeto *</label>
        <input
          value={field<string>("objeto", "")}
          onChange={(e) => update("objeto", e.target.value)}
          placeholder="Ex: NOTEBOOK DELL LATITUDE"
          className={inputClass}
        />
      </div>
    );
  }

  if (tipo === "requisicao-servico") {
    return (
      <div>
        <label className={labelClass}>Objeto *</label>
        <input
          value={field<string>("objeto", "")}
          onChange={(e) => update("objeto", e.target.value)}
          placeholder="Ex: MANUTENÇÃO DE IMPRESSORA"
          className={inputClass}
        />
      </div>
    );
  }

  if (tipo === "nfe") {
    return (
      <div className="space-y-4">
        <div>
          <label className={labelClass}>Número da NFE *</label>
          <input
            value={field<string>("numero", "")}
            onChange={(e) => update("numero", e.target.value)}
            placeholder="Ex: 6349"
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Objeto *</label>
          <input
            value={field<string>("objeto", "")}
            onChange={(e) => update("objeto", e.target.value)}
            placeholder="Ex: MICRO COMPUTADOR I5 E MONITOR 24 LENOVO"
            className={inputClass}
          />
        </div>
      </div>
    );
  }

  if (tipo === "contas-claro") {
    return (
      <div className="space-y-4">
        <div>
          <label className={labelClass}>Competência (MMAAAA) *</label>
          <input
            value={field<string>("competencia", "")}
            onChange={(e) => update("competencia", e.target.value)}
            placeholder="Ex: 032025"
            maxLength={6}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Código *</label>
          <input
            value={field<string>("codigo", "")}
            onChange={(e) => update("codigo", e.target.value)}
            placeholder="Ex: 123456789"
            className={inputClass}
          />
        </div>
      </div>
    );
  }

  return null;
}
