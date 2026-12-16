import { useEffect, useMemo, useRef } from "react";
import { CelulaEscala, EscalaMensal, RegrasConfig, Tecnico } from "@/lib/types";
import { diasNoMes, nomeDia, weekdayMon0, primeiroDia5x2 } from "@/lib/datas";
import { ValidationIssue, resumoDias } from "@/lib/validador";
import { entradaCurta } from "@/lib/horarios";
import { cn } from "@/lib/utils";
import { EscalaCelula } from "./escala-celula";

export function EscalaTabela({
  ano,
  mes,
  tecnicos,
  escala,
  regras,
  issues,
  onSelecionarTecnico,
  onCelulaChange,
  escalaProxima,
  onCelulaProximaChange,
}: {
  ano: number;
  mes: number;
  tecnicos: Tecnico[];
  escala: EscalaMensal;
  regras: RegrasConfig;
  issues: ValidationIssue[];
  onSelecionarTecnico: (id: string) => void;
  onCelulaChange: (tecId: string, dia: number, patch: Partial<CelulaEscala>) => void;
  /** Escala do mês seguinte, para completar a última semana */
  escalaProxima?: EscalaMensal | null;
  onCelulaProximaChange?: (tecId: string, dia: number, patch: Partial<CelulaEscala>) => void;
}) {
  const ativos = useMemo(() => tecnicos.filter((t) => t.ativo), [tecnicos]);
  const nd = diasNoMes(ano, mes);
  const primeiro = primeiroDia5x2(ano, mes, regras.dataInicio5x2) ?? nd + 1;
  const hoje = new Date();
  const diaHoje = hoje.getFullYear() === ano && hoje.getMonth() + 1 === mes ? hoje.getDate() : -1;

  // Dias antes do início da 5x2 sem nada preenchido ficam escondidos
  const dias = useMemo(
    () =>
      Array.from({ length: nd }, (_, i) => ({ dia: i + 1, wd: weekdayMon0(ano, mes, i + 1) })).filter(
        ({ dia }) => dia >= primeiro || ativos.some((t) => escala.celulas[`${t.id}:${dia}`])
      ),
    [ano, mes, nd, primeiro, ativos, escala]
  );

  // Dias do mês seguinte que completam a última semana (até domingo)
  const anoProx = mes === 12 ? ano + 1 : ano;
  const mesProx = mes === 12 ? 1 : mes + 1;
  const wdUltimo = weekdayMon0(ano, mes, nd);
  const extras = useMemo(
    () => Array.from({ length: 6 - wdUltimo }, (_, i) => ({ dia: i + 1, wd: wdUltimo + 1 + i })),
    [wdUltimo]
  );
  const escalaExtra: EscalaMensal = escalaProxima ?? { ano: anoProx, mes: mesProx, celulas: {} };
  const resumoExtra = useMemo(
    () => resumoDias(escalaExtra, tecnicos).filter((r) => r.dia <= extras.length),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [escalaProxima, tecnicos, extras.length]
  );
  const LARG_EXTRA = 64;
  const nomeMesProx = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"][mesProx - 1];

  // Ao abrir o mês atual, rola até perto de hoje
  const rolagem = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = rolagem.current;
    if (!el) return;
    // os dias do mês sempre cabem na tela; começa do início
    el.scrollLeft = 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ano, mes]);

  const resumo = useMemo(() => {
    const visiveis = new Set(dias.map((d) => d.dia));
    return resumoDias(escala, tecnicos).filter((r) => visiveis.has(r.dia));
  }, [escala, tecnicos, dias]);

  const { celulasProblema, diasProblema, tecsProblema } = useMemo(() => {
    const celulasProblema = new Set<string>();
    const diasProblema = new Set<number>();
    const tecsProblema = new Set<string>();
    for (const i of issues) {
      if (i.severidade !== "erro") continue;
      if ((i.tipo === "cobertura-fds" || i.tipo === "turno-fds") && i.diaRelacionado) diasProblema.add(i.diaRelacionado);
      if (i.tecnicoRelacionado) tecsProblema.add(i.tecnicoRelacionado);
      if (i.tipo === "folgas-semana" && i.tecnicoRelacionado && i.diaRelacionado) {
        for (let d = i.diaRelacionado; d < i.diaRelacionado + 7 && d <= nd; d++) {
          celulasProblema.add(`${i.tecnicoRelacionado}:${d}`);
        }
      }
    }
    return { celulasProblema, diasProblema, tecsProblema };
  }, [issues, nd]);

  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <div ref={rolagem} className="scroll-laranja overflow-x-auto scroll-smooth">
        <div
          style={{
            width: `calc(100% + ${extras.length * LARG_EXTRA}px)`,
            minWidth: 160 + dias.length * 42 + extras.length * LARG_EXTRA,
          }}
        >
          {/* Cabeçalho */}
          <div className="flex border-b-2 border-border bg-status-grade">
            <div className="sticky left-0 z-20 flex h-14 w-[160px] shrink-0 items-end border-r-2 border-border bg-status-grade px-4 pb-2 text-xs font-semibold text-muted-foreground">
              Técnico
            </div>
            {dias.map(({ dia, wd }) => (
              <div
                key={dia}
                className={cn(
                  "flex h-14 min-w-[42px] flex-1 basis-0 flex-col items-center justify-center border-r border-border",
                  wd === 0 && "shadow-[inset_2px_0_0_hsl(var(--foreground)/0.85)]",
                  diasProblema.has(dia) && "bg-destructive/15"
                )}
              >
                <span className={cn("text-[10px] uppercase tracking-wide", wd >= 5 ? "font-semibold text-foreground/80" : "text-muted-foreground")}>
                  {nomeDia(wd)}
                </span>
                <span
                  className={cn(
                    "mt-0.5 flex h-6 w-6 items-center justify-center rounded-full text-sm font-medium tabular-nums",
                    dia === diaHoje && "bg-primary text-primary-foreground"
                  )}
                >
                  {dia}
                </span>
              </div>
            ))}
            {extras.map(({ dia, wd }, i) => (
              <div
                key={`x${dia}`}
                className={cn(
                  "flex h-14 w-[64px] flex-none flex-col items-center justify-center border-r border-border bg-orange-500/10",
                  i === 0 && "shadow-[inset_3px_0_0_rgb(249_115_22)]"
                )}
                title="Dias do mês seguinte que fecham a semana"
              >
                <span className="text-[10px] uppercase tracking-wide text-orange-700 dark:text-orange-300">
                  {nomeDia(wd)} · {nomeMesProx}
                </span>
                <span className="mt-0.5 text-sm font-medium tabular-nums">{dia}</span>
              </div>
            ))}
          </div>

          {/* Linhas */}
          {ativos.map((tec) => (
            <div key={tec.id} className="group flex">
              <button
                type="button"
                onClick={() => onSelecionarTecnico(tec.id)}
                className="sticky left-0 z-10 flex h-[60px] w-[160px] shrink-0 flex-col justify-center border-b border-r-2 border-border bg-status-grade px-4 text-left transition-colors group-hover:bg-status-grade-hover"
                aria-label={`Ver resumo de ${tec.nome}`}
              >
                <div className={cn("flex items-center gap-1.5 text-sm font-medium", tecsProblema.has(tec.id) && "text-destructive")}>
                  <span className="truncate">{tec.nome}</span>
                  {tecsProblema.has(tec.id) && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-destructive" />}
                </div>
                <div className="truncate text-[11px] text-muted-foreground">{tec.horarioPadrao.replace(" - ", " às ")}</div>
                {!tec.trabalhaFds && <div className="text-[10px] leading-tight text-muted-foreground">só seg a sex</div>}
              </button>
              {dias.map(({ dia, wd }) => {
                const key = `${tec.id}:${dia}`;
                return (
                  <EscalaCelula
                    key={dia}
                    tecnico={tec}
                    dia={dia}
                    ano={ano}
                    mes={mes}
                    wd={wd}
                    celula={escala.celulas[key]}
                    regras={regras}
                    antesDoInicio={dia < primeiro}
                    inicioSemana={wd === 0}
                    isProblema={celulasProblema.has(key)}
                    onChange={onCelulaChange}
                  />
                );
              })}
              {onCelulaProximaChange &&
                extras.map(({ dia, wd }, i) => (
                  <div key={`x${dia}`} className="relative flex">
                    <EscalaCelula
                      tecnico={tec}
                      dia={dia}
                      ano={anoProx}
                      mes={mesProx}
                      wd={wd}
                      celula={escalaExtra.celulas[`${tec.id}:${dia}`]}
                      regras={regras}
                      antesDoInicio={false}
                      extra
                      onChange={onCelulaProximaChange}
                    />
                    {i === 0 && <span className="pointer-events-none absolute inset-y-0 left-0 w-[3px] bg-orange-500" />}
                  </div>
                ))}
            </div>
          ))}

          {/* Cobertura */}
          <div className="flex border-t-2 border-border bg-status-grade">
            <div className="sticky left-0 z-10 flex h-14 w-[160px] shrink-0 flex-col justify-center border-r-2 border-border bg-status-grade px-4">
              <div className="text-xs font-medium">Trabalhando</div>
              <div className="text-[10px] text-muted-foreground">
                FDS: {entradaCurta(regras.turnoFdsA)} / {entradaCurta(regras.turnoFdsB)}
              </div>
            </div>
            {resumo.map((r) => {
              const semEscala = !ativos.some((t) => escala.celulas[`${t.id}:${r.dia}`]);
              const antes = r.dia < primeiro || semEscala;
              const fds = r.wd >= 5;
              const falhaFds =
                fds && !antes && (r.trabalhando < regras.minTrabalhandoFimSemana || (regras.minTrabalhandoFimSemana >= 2 && (r.turnoA === 0 || r.turnoB === 0)));
              const falhaUtil = !fds && !antes && regras.minTrabalhandoDiaUtil > 0 && r.trabalhando < regras.minTrabalhandoDiaUtil;
              return (
                <div
                  key={r.dia}
                  className={cn(
                    "flex h-14 min-w-[42px] flex-1 basis-0 flex-col items-center justify-center border-r border-border tabular-nums",
                    r.wd === 0 && "shadow-[inset_2px_0_0_hsl(var(--foreground)/0.85)]",
                    falhaFds && "bg-destructive/15 text-destructive",
                    falhaUtil && "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                  )}
                  title={fds ? `${r.turnoA} entrando ${entradaCurta(regras.turnoFdsA)} · ${r.turnoB} entrando ${entradaCurta(regras.turnoFdsB)}` : `${r.trabalhando} trabalhando`}
                >
                  {antes ? (
                    <span className="text-xs text-muted-foreground/60">—</span>
                  ) : (
                    <>
                      <span className="text-sm font-semibold">{r.trabalhando}</span>
                      {fds && (
                        <span className="text-[10px] leading-none text-muted-foreground">
                          {r.turnoA}·{r.turnoB}
                        </span>
                      )}
                    </>
                  )}
                </div>
              );
            })}
            {resumoExtra.map((r, i) => {
              const vazio = !ativos.some((t) => escalaExtra.celulas[`${t.id}:${r.dia}`]);
              return (
                <div
                  key={`x${r.dia}`}
                  className={cn(
                    "relative flex h-14 w-[64px] flex-none flex-col items-center justify-center border-r border-border bg-orange-500/10 tabular-nums"
                  )}
                >
                  {i === 0 && <span className="pointer-events-none absolute inset-y-0 left-0 w-[3px] bg-orange-500" />}
                  {vazio ? (
                    <span className="text-xs text-muted-foreground/60">—</span>
                  ) : (
                    <>
                      <span className="text-sm font-semibold">{r.trabalhando}</span>
                      {r.wd >= 5 && (
                        <span className="text-[10px] leading-none text-muted-foreground">
                          {r.turnoA}·{r.turnoB}
                        </span>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
