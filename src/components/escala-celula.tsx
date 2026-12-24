import { memo, useEffect, useRef, useState } from "react";
import { CelulaEscala, RegrasConfig, StatusDia, Tecnico, TurnoFds } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { HorarioInput } from "@/components/horario-input";
import { SeletorLojas } from "@/components/seletor-lojas";
import { useLojas } from "@/hooks/use-lojas";
import { getLojasParaDia } from "@/lib/lojas-utils";
import { entradaCurta, horarioDaCelula, horarioDoTurno, HORARIO_EXAUSTAO_PADRAO } from "@/lib/horarios";
import { NOMES_DIA, NOMES_MES } from "@/lib/datas";
import { RotateCcw, X } from "lucide-react";

type Props = {
  tecnico: Tecnico;
  dia: number;
  ano: number;
  mes: number;
  wd: number;
  celula: CelulaEscala | undefined;
  regras: RegrasConfig;
  antesDoInicio: boolean;
  inicioSemana?: boolean;
  /** Dia do mês seguinte (coluna de largura fixa, fora da área visível) */
  extra?: boolean;
  isProblema?: boolean;
  onChange: (tecId: string, dia: number, patch: Partial<CelulaEscala>) => void;
};

function EscalaCelulaBase({ tecnico, dia, ano, mes, wd, celula, regras, antesDoInicio, inicioSemana, extra, isProblema, onChange }: Props) {
  const [open, setOpen] = useState(false);
  // Ao fechar (X ou clique fora), aplica o que ficou pendente no editor
  const pendente = useRef<(() => void) | null>(null);
  const mudarAberto = (o: boolean) => {
    if (!o) pendente.current?.();
    setOpen(o);
  };
  const isWeekend = wd >= 5;
  const status = celula?.status;
  const set = (patch: Partial<CelulaEscala>) => onChange(tecnico.id, dia, patch);

  const horario = horarioDaCelula(tecnico, celula, regras);
  const lojas = celula && status !== "folga" && status !== "ferias" ? getLojasParaDia(tecnico, dia, ano, mes, celula) : [];
  const personalizado = !!celula?.horarioOverride;

  let conteudo: React.ReactNode;
  let fundo = "";
  if (!celula) {
    fundo = antesDoInicio ? "bg-hachura" : "";
    conteudo = <span className="text-xs text-muted-foreground/60">—</span>;
  } else if (status === "folga") {
    fundo = "bg-status-folga-bg";
    conteudo = <span className="text-xs font-semibold text-status-folga-fg">Folga</span>;
  } else if (status === "ferias") {
    fundo = "bg-status-ferias-bg";
    conteudo = <span className="text-xs font-semibold text-status-ferias-fg">Férias</span>;
  } else if (status === "exaustao") {
    fundo = "bg-status-exaustao-bg";
    conteudo = (
      <span className="text-[11px] font-semibold leading-tight text-status-exaustao-fg">
        Exaust.
        {celula.horarioExaustaoOverride && (
          <span className="block font-normal">{entradaCurta(celula.horarioExaustaoOverride)}</span>
        )}
      </span>
    );
  } else if (status === "plantao") {
    const b = celula.turno === "B";
    fundo = b ? "bg-status-turnob-bg" : "bg-status-plantao-bg";
    conteudo = (
      <span className={cn("text-sm font-semibold tabular-nums", b ? "text-status-turnob-fg" : "text-status-plantao-fg")}>
        {entradaCurta(horario)}
      </span>
    );
  } else {
    fundo = isWeekend ? "bg-weekend" : "";
    conteudo = <span className="text-xs tabular-nums text-muted-foreground">{entradaCurta(horario)}</span>;
  }

  return (
    <>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={`${tecnico.nome}, dia ${dia}`}
          className={cn(
            "relative flex h-[60px] flex-col overflow-hidden",
            extra ? "w-[64px] flex-none" : "min-w-[42px] flex-1 basis-0",
            " items-center justify-center gap-0.5 border-b border-r border-border outline-none transition-colors",
            inicioSemana && "shadow-[inset_2px_0_0_hsl(var(--foreground)/0.85)]",
            "after:pointer-events-none after:absolute after:inset-0 group-hover:after:bg-foreground/[0.04]",
            "hover:brightness-95 dark:hover:brightness-125 focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
            fundo,
            isWeekend && !celula && !antesDoInicio && "bg-weekend",
            isProblema && "z-10 ring-2 ring-inset ring-destructive",
            open && "z-10 ring-2 ring-inset ring-primary"
          )}
        >
          {conteudo}
          {lojas.length > 0 && (
            <span className="max-w-full truncate px-0.5 text-[10px] leading-none text-muted-foreground" title={lojas.join(", ")}>
              {lojas[0]}
              {lojas.length > 1 && ` +${lojas.length - 1}`}
            </span>
          )}
          {personalizado && status !== "folga" && (
            <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-primary/70" title="Horário personalizado" />
          )}
        </button>
      <Dialog open={open} onOpenChange={mudarAberto}>
      <DialogContent
        className="max-h-[85vh] w-[calc(100vw-2rem)] max-w-sm gap-0 overflow-y-auto p-0 scrollbar-thin"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        {open && (
          <EditorCelula
            tecnico={tecnico}
            dia={dia}
            ano={ano}
            mes={mes}
            wd={wd}
            celula={celula}
            regras={regras}
            lojas={celula ? getLojasParaDia(tecnico, dia, ano, mes, celula) : []}
            set={set}
            pendente={pendente}
            fechar={() => setOpen(false)}
          />
        )}
      </DialogContent>
      </Dialog>
    </>
  );
}

export const EscalaCelula = memo(EscalaCelulaBase);

function EditorCelula({
  tecnico,
  dia,
  ano,
  mes,
  wd,
  celula,
  regras,
  lojas,
  set,
  pendente,
  fechar,
}: {
  tecnico: Tecnico;
  dia: number;
  ano: number;
  mes: number;
  wd: number;
  celula: CelulaEscala | undefined;
  regras: RegrasConfig;
  lojas: string[];
  set: (patch: Partial<CelulaEscala>) => void;
  pendente: React.MutableRefObject<(() => void) | null>;
  fechar: () => void;
}) {
  const isWeekend = wd >= 5;
  const status = celula?.status;
  const horarioAtual = horarioDaCelula(tecnico, celula, regras);
  const [horario, setHorario] = useState(horarioAtual);
  const [exaustao, setExaustao] = useState(celula?.horarioExaustaoOverride ?? HORARIO_EXAUSTAO_PADRAO);
  const { nomes: todasLojas } = useLojas();

  useEffect(() => setHorario(horarioAtual), [horarioAtual]);

  // Salva horários digitados e não aplicados quando o modal fecha
  const exaustaoAtual = celula?.horarioExaustaoOverride ?? HORARIO_EXAUSTAO_PADRAO;
  pendente.current = () => {
    if (!status || status === "folga") return;
    const patch: Partial<CelulaEscala> = {};
    if (horario && horario !== horarioAtual) patch.horarioOverride = horario;
    if (status === "exaustao" && exaustao && exaustao !== exaustaoAtual) patch.horarioExaustaoOverride = exaustao;
    if (Object.keys(patch).length) set(patch);
  };

  const trabalhoStatus: StatusDia = isWeekend ? "plantao" : "trabalho";
  const opcoes: { valor: StatusDia; label: string }[] = [
    { valor: trabalhoStatus, label: "Trabalha" },
    { valor: "folga", label: "Folga" },
    { valor: "exaustao", label: "Exaustão" },
  ];

  const escolherStatus = (s: StatusDia) => {
    if (s === "plantao") set({ status: s, turno: celula?.turno ?? "A" });
    else set({ status: s });
    // Folga não tem mais nada para ajustar: fecha na hora
    if (s === "folga") fechar();
  };

  const escolherTurno = (t: TurnoFds) => set({ status: "plantao", turno: t, horarioOverride: null });

  const toggleLoja = (l: string) => {
    const nova = lojas.includes(l) ? lojas.filter((x) => x !== l) : [...lojas, l];
    set({ lojasOverride: nova });
  };


  return (
    <div className="divide-y divide-border text-sm">
      <div className="px-4 py-3 pr-12">
        <DialogTitle className="text-base font-semibold">{tecnico.nome}</DialogTitle>
        <DialogDescription className="text-sm">
          {NOMES_DIA[wd]}, {dia} de {NOMES_MES[mes - 1].toLowerCase()} de {ano}
        </DialogDescription>
      </div>

      <div className="space-y-2 px-4 py-3">
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-secondary p-1">
          {opcoes.map((o) => {
            const ativo = status === o.valor || (o.valor === "trabalho" && !status && !isWeekend);
            return (
              <button
                key={o.valor}
                type="button"
                onClick={() => escolherStatus(o.valor)}
                className={cn(
                  "rounded-md px-2 py-1.5 text-xs font-medium transition-colors",
                  ativo ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {o.label}
              </button>
            );
          })}
        </div>

        {isWeekend && status === "plantao" && (
          <div className="grid grid-cols-2 gap-1">
            {(["A", "B"] as TurnoFds[]).map((t) => {
              const ativo = (celula?.turno ?? "A") === t && !celula?.horarioOverride;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => escolherTurno(t)}
                  className={cn(
                    "rounded-md border px-2 py-1.5 text-xs transition-colors",
                    ativo
                      ? t === "A"
                        ? "border-transparent bg-status-plantao-bg font-semibold text-status-plantao-fg"
                        : "border-transparent bg-status-turnob-bg font-semibold text-status-turnob-fg"
                      : "border-border text-muted-foreground hover:text-foreground"
                  )}
                >
                  {horarioDoTurno(t, regras).replace(" - ", " às ")}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {status && status !== "folga" && (
        <div className="space-y-2 px-4 py-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Horário deste dia</span>
            {celula?.horarioOverride && (
              <button
                type="button"
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                onClick={() => set({ horarioOverride: null })}
              >
                <RotateCcw className="h-3 w-3" /> Padrão
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <HorarioInput value={horario} onChange={setHorario} />
          </div>
          {horario !== horarioAtual && (
            <Button size="sm" className="h-7 w-full text-xs" onClick={() => set({ horarioOverride: horario })}>
              Aplicar horário
            </Button>
          )}

          {status === "exaustao" && (
            <>
              <span className="block pt-1 text-xs font-medium text-muted-foreground">Horário da exaustão (opcional)</span>
              <div className="flex items-center gap-2">
                <HorarioInput value={exaustao} onChange={setExaustao} duracaoSeVazio={4 * 60} />
                {exaustao && (
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 shrink-0"
                    aria-label="Limpar horário da exaustão"
                    onClick={() => {
                      setExaustao("");
                      set({ horarioExaustaoOverride: null });
                    }}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
              {exaustao && exaustao !== (celula?.horarioExaustaoOverride ?? HORARIO_EXAUSTAO_PADRAO) && (
                <Button size="sm" className="h-7 w-full text-xs" onClick={() => set({ horarioExaustaoOverride: exaustao })}>
                  Aplicar exaustão
                </Button>
              )}
            </>
          )}
        </div>
      )}

      {status && status !== "folga" && (
        <div className="space-y-2 px-4 py-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Lojas</span>
            {celula?.lojasOverride && (
              <button
                type="button"
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                onClick={() => set({ lojasOverride: null })}
              >
                <RotateCcw className="h-3 w-3" /> Padrão
              </button>
            )}
          </div>
          <SeletorLojas
            opcoes={todasLojas}
            selecionadas={lojas}
            destaque={tecnico.hubs}
            onToggle={toggleLoja}
            alturaMax="max-h-40"
          />
        </div>
      )}
    </div>
  );
}
