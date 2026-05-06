import { useMemo } from "react";
import { EscalaMensal, Tecnico, CelulaEscala } from "@/lib/types";
import { diasNoMes, nomeDia, weekdayMon0, ValidationIssue } from "@/lib/validador";
import { cn } from "@/lib/utils";
import { EscalaCelula } from "./escala-celula";

export function EscalaTabela({
  ano,
  mes,
  tecnicos,
  escala,
  issues,
  onSelecionarTecnico,
  onCelulaChange,
  onLojasChange,
  onHorarioChange,
  onHorarioExaustaoChange,
}: {
  ano: number;
  mes: number;
  tecnicos: Tecnico[];
  escala: EscalaMensal;
  issues: ValidationIssue[];
  onSelecionarTecnico: (id: string) => void;
  onCelulaChange: (tecId: string, dia: number, patch: Partial<CelulaEscala>) => void;
  onLojasChange: (tecId: string, dia: number, novasLojas: string[]) => void;
  onHorarioChange: (tecId: string, dia: number, novoHorario: string | null) => void;
  onHorarioExaustaoChange: (tecId: string, dia: number, novoHorario: string | null) => void;
}) {
  const ativos = tecnicos.filter((t) => t.ativo);
  const nd = diasNoMes(ano, mes);
  const dias = useMemo(
    () =>
      Array.from({ length: nd }, (_, i) => {
        const d = i + 1;
        return { dia: d, wd: weekdayMon0(ano, mes, d) };
      }),
    [ano, mes, nd]
  );

  const problemaSet = useMemo(() => {
    const s = new Set<string>();
    for (const i of issues) {
      if ((i.tipo === "cobertura" || i.tipo === "folga-dia-util") && i.diaRelacionado) {
        if (i.tipo === "cobertura") {
          for (const t of ativos) s.add(`${t.id}:${i.diaRelacionado}`);
        } else if (i.tecnicoRelacionado) {
          s.add(`${i.tecnicoRelacionado}:${i.diaRelacionado}`);
        }
      }
      if (i.tipo === "sequencia" && i.tecnicoRelacionado) {
        s.add(`${i.tecnicoRelacionado}:seq`);
      }
    }
    return s;
  }, [issues, ativos]);

  return (
    <div className="rounded-xl border bg-card overflow-hidden">
      <div className="overflow-x-auto scrollbar-thin">
        <div className="inline-block min-w-full align-top">
          {/* Header */}
          <div className="flex sticky top-0 z-20 bg-card border-b border-border h-12">
            <div className="sticky left-0 z-30 w-[140px] shrink-0 border-r border-border bg-card px-3 py-2 text-xs font-medium text-muted-foreground flex items-center">
              Técnico
            </div>
            {dias.map(({ dia, wd }) => {
              const isWeekend = wd >= 5;
              return (
                <div
                  key={dia}
                  className={cn(
                    "w-[64px] shrink-0 border-r border-border last:border-r-0 flex flex-col items-center justify-center uppercase tracking-wide",
                    isWeekend ? "bg-weekend text-foreground/70" : "text-muted-foreground"
                  )}
                >
                  <span className="text-xs">{nomeDia(wd)}</span>
                  <span className="text-sm font-medium tabular-nums text-foreground">
                    {dia}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Rows */}
          {ativos.map((tec) => {
            const seqProblema = problemaSet.has(`${tec.id}:seq`);
            return (
              <div key={tec.id} className="flex group">
                <button
                  type="button"
                  onClick={() => onSelecionarTecnico(tec.id)}
                  className={cn(
                    "sticky left-0 z-10 w-[140px] shrink-0 border-r border-b border-border bg-card px-3 py-2 text-left hover:bg-secondary transition-colors",
                    seqProblema && "text-destructive"
                  )}
                  aria-label={`Abrir detalhes de ${tec.nome}`}
                >
                  <div className="truncate text-sm font-medium">{tec.nome}</div>
                  <div className="truncate text-xs font-normal text-muted-foreground">
                    {tec.horarioPadrao}
                  </div>
                </button>
                {dias.map(({ dia, wd }) => {
                  const key = `${tec.id}:${dia}`;
                  const celula =
                    escala.celulas[key] ?? ({ status: "trabalho" } as CelulaEscala);
                  const isWeekend = wd >= 5;
                  const isProblema = problemaSet.has(key);
                  return (
                    <EscalaCelula
                      key={dia}
                      tecnico={tec}
                      dia={dia}
                      ano={ano}
                      mes={mes}
                      isWeekend={isWeekend}
                      celula={celula}
                      isProblema={isProblema}
                      onChange={(patch) => onCelulaChange(tec.id, dia, patch)}
                      onLojasChange={(novasLojas) => onLojasChange(tec.id, dia, novasLojas)}
                      onHorarioChange={(novoHorario) => onHorarioChange(tec.id, dia, novoHorario)}
                      onHorarioExaustaoChange={(novoHorario) => onHorarioExaustaoChange(tec.id, dia, novoHorario)}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}