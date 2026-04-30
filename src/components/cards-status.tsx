import { CheckCircle2, AlertTriangle, CalendarDays, Flame } from "lucide-react";
import { EscalaMensal, RegrasConfig, Tecnico } from "@/lib/types";
import {
  diasNoMes,
  weekdayMon0,
  validarEscala,
  maiorSequencia,
} from "@/lib/validador";

export function CardsStatus({
  escala,
  tecnicos,
  regras,
}: {
  escala: EscalaMensal;
  tecnicos: Tecnico[];
  regras: RegrasConfig;
}) {
  const ativos = tecnicos.filter((t) => t.ativo);
  const nd = diasNoMes(escala.ano, escala.mes);
  const sabados: number[] = [];
  const domingos: number[] = [];
  for (let d = 1; d <= nd; d++) {
    const wd = weekdayMon0(escala.ano, escala.mes, d);
    if (wd === 5) sabados.push(d);
    if (wd === 6) domingos.push(d);
  }
  const fdsDias = [...sabados, ...domingos];

  const issues = validarEscala(escala, tecnicos, regras);
  const issuesCobertura = issues.filter((i) => i.tipo === "cobertura");

  const folgasSabAtribuidas = ativos.reduce(
    (acc, t) =>
      acc +
      sabados.filter(
        (d) => escala.celulas[`${t.id}:${d}`]?.status === "folga"
      ).length,
    0
  );
  const folgasSabAlvo = ativos.length * regras.folgasSabadoPorTecnico;
  const folgasDomAtribuidas = ativos.reduce(
    (acc, t) =>
      acc +
      domingos.filter(
        (d) => escala.celulas[`${t.id}:${d}`]?.status === "folga"
      ).length,
    0
  );
  const folgasDomAlvo = ativos.length * regras.folgasDomingoPorTecnico;

  let maiorSeq = 0;
  let donoSeq: string | null = null;
  for (const t of ativos) {
    const s = maiorSequencia(escala, t.id);
    if (s > maiorSeq) {
      maiorSeq = s;
      donoSeq = t.nome;
    }
  }

  const plantoesPorTec = ativos
    .map((t) => {
      const n = fdsDias.filter(
        (d) => {
          const c = escala.celulas[`${t.id}:${d}`];
          return c && c.status !== "folga";
        }
      ).length;
      return { nome: t.nome, n };
    })
    .filter((x) => x.n > 0);
  const totalPlantoes = plantoesPorTec.reduce((a, b) => a + b.n, 0);

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {/* Cobertura */}
      <div className="rounded-xl border bg-card p-4">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Cobertura mínima</span>
          {issuesCobertura.length === 0 ? (
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
          ) : (
            <AlertTriangle className="h-3.5 w-3.5 text-destructive" />
          )}
        </div>
        <div className="mt-2 text-base font-medium">
          {issuesCobertura.length === 0
            ? "Tudo ok"
            : `${issuesCobertura.length} ${issuesCobertura.length === 1 ? "dia" : "dias"} em falha`}
        </div>
        <div className="mt-3 flex flex-wrap gap-1">
          {fdsDias.map((d) => {
            const trab = ativos.filter(
              (t) => escala.celulas[`${t.id}:${d}`]?.status !== "folga"
            ).length;
            const ok = trab >= regras.minTrabalhandoFimSemana;
            return (
              <span
                key={d}
                title={`Dia ${d}: ${trab} trabalhando`}
                className={
                  "h-1.5 w-1.5 rounded-full " +
                  (ok ? "bg-emerald-500/70" : "bg-destructive")
                }
              />
            );
          })}
        </div>
      </div>

      {/* Folgas */}
      <div className="rounded-xl border bg-card p-4">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Folgas distribuídas</span>
          <CalendarDays className="h-3.5 w-3.5" />
        </div>
        <div className="mt-2 text-base font-medium tabular-nums">
          {folgasSabAtribuidas} / {folgasSabAlvo}
          <span className="ml-1 text-xs font-normal text-muted-foreground">
            sábados
          </span>
        </div>
        <div className="mt-1 text-sm text-muted-foreground tabular-nums">
          {folgasDomAtribuidas} / {folgasDomAlvo} domingos
        </div>
      </div>

      {/* Maior sequência */}
      <div className="rounded-xl border bg-card p-4">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Maior sequência</span>
          <Flame className="h-3.5 w-3.5" />
        </div>
        <div className="mt-2 flex items-baseline gap-1.5">
          <span className="text-2xl font-medium tabular-nums">{maiorSeq}</span>
          <span className="text-xs text-muted-foreground">dias</span>
        </div>
        <div className="mt-1 truncate text-sm text-muted-foreground">
          {donoSeq ?? "—"}
        </div>
      </div>

      {/* Plantões */}
      <div className="rounded-xl border bg-card p-4">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Plantões no mês</span>
        </div>
        <div className="mt-2 text-2xl font-medium tabular-nums">
          {totalPlantoes}
        </div>
        <div className="mt-1 line-clamp-2 text-xs text-muted-foreground">
          {plantoesPorTec.length === 0
            ? "—"
            : plantoesPorTec
                .map((p) => `${p.nome} (${p.n})`)
                .join(" · ")}
        </div>
      </div>
    </div>
  );
}
