import { memo, useEffect, useState } from "react";
import { CelulaEscala, RegrasConfig, StatusDia, Tecnico, TurnoFds } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { HorarioInput } from "@/components/horario-input";
import { getLojasParaDia } from "@/lib/lojas-utils";
import { entradaCurta, horarioDaCelula, horarioDoTurno, HORARIO_EXAUSTAO_PADRAO } from "@/lib/horarios";
import { nomeDia } from "@/lib/datas";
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
  isProblema?: boolean;
  onChange: (tecId: string, dia: number, patch: Partial<CelulaEscala>) => void;
};

function EscalaCelulaBase({ tecnico, dia, ano, mes, wd, celula, regras, antesDoInicio, isProblema, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const isWeekend = wd >= 5;
  const status = celula?.status;
  const set = (patch: Partial<CelulaEscala>) => onChange(tecnico.id, dia, patch);

  const horario = horarioDaCelula(tecnico, celula, regras);
  const lojas = celula && status !== "folga" ? getLojasParaDia(tecnico, dia, ano, mes, celula) : [];
  const personalizado = !!celula?.horarioOverride;

  let conteudo: React.ReactNode;
  let fundo = "";
  if (!celula) {
    fundo = antesDoInicio ? "bg-hachura" : "";
    conteudo = <span className="text-xs text-muted-foreground/60">—</span>;
  } else if (status === "folga") {
    fundo = "bg-status-folga-bg";
    conteudo = <span className="text-xs font-semibold text-status-folga-fg">Folga</span>;
  } else if (status === "exaustao") {
    fundo = "bg-status-exaustao-bg";
    conteudo = (
      <span className="text-[11px] font-semibold leading-tight text-status-exaustao-fg">
        Exaust.
        <span className="block font-normal">{entradaCurta(celula.horarioExaustaoOverride ?? HORARIO_EXAUSTAO_PADRAO)}</span>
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
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`${tecnico.nome}, dia ${dia}`}
          className={cn(
            "relative flex h-14 w-[52px] shrink-0 flex-col items-center justify-center gap-0.5 border-b border-r border-border outline-none transition-colors",
            "hover:brightness-95 dark:hover:brightness-125 focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
            fundo,
            isWeekend && !celula && !antesDoInicio && "bg-weekend",
            isProblema && "z-10 ring-2 ring-inset ring-destructive",
            open && "z-10 ring-2 ring-inset ring-primary"
          )}
        >
          {conteudo}
          {lojas.length > 0 && (
            <span className="max-w-[46px] truncate text-[9px] leading-none text-muted-foreground" title={lojas.join(", ")}>
              {lojas[0]}
              {lojas.length > 1 && ` +${lojas.length - 1}`}
            </span>
          )}
          {personalizado && status !== "folga" && (
            <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-primary/70" title="Horário personalizado" />
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-0" align="center" side="bottom" onOpenAutoFocus={(e) => e.preventDefault()}>
        {open && (
          <EditorCelula
            tecnico={tecnico}
            dia={dia}
            mes={mes}
            wd={wd}
            celula={celula}
            regras={regras}
            lojas={celula ? getLojasParaDia(tecnico, dia, ano, mes, celula) : []}
            set={set}
            fechar={() => setOpen(false)}
          />
        )}
      </PopoverContent>
    </Popover>
  );
}

export const EscalaCelula = memo(EscalaCelulaBase);

function EditorCelula({
  tecnico,
  dia,
  mes,
  wd,
  celula,
  regras,
  lojas,
  set,
  fechar,
}: {
  tecnico: Tecnico;
  dia: number;
  mes: number;
  wd: number;
  celula: CelulaEscala | undefined;
  regras: RegrasConfig;
  lojas: string[];
  set: (patch: Partial<CelulaEscala>) => void;
  fechar: () => void;
}) {
  const isWeekend = wd >= 5;
  const status = celula?.status;
  const horarioAtual = horarioDaCelula(tecnico, celula, regras);
  const [horario, setHorario] = useState(horarioAtual);
  const [exaustao, setExaustao] = useState(celula?.horarioExaustaoOverride ?? HORARIO_EXAUSTAO_PADRAO);
  const [novaLoja, setNovaLoja] = useState("");

  useEffect(() => setHorario(horarioAtual), [horarioAtual]);

  const trabalhoStatus: StatusDia = isWeekend ? "plantao" : "trabalho";
  const opcoes: { valor: StatusDia; label: string }[] = [
    { valor: trabalhoStatus, label: "Trabalha" },
    { valor: "folga", label: "Folga" },
    { valor: "exaustao", label: "Exaustão" },
  ];

  const escolherStatus = (s: StatusDia) => {
    if (s === "plantao") set({ status: s, turno: celula?.turno ?? "A" });
    else set({ status: s });
  };

  const escolherTurno = (t: TurnoFds) => set({ status: "plantao", turno: t, horarioOverride: null });

  const toggleLoja = (l: string) => {
    const nova = lojas.includes(l) ? lojas.filter((x) => x !== l) : [...lojas, l];
    set({ lojasOverride: nova });
  };

  const extras = lojas.filter((l) => !tecnico.hubs.includes(l));

  return (
    <div className="divide-y divide-border text-sm">
      <div className="flex items-center justify-between px-3 py-2">
        <div>
          <div className="font-medium">{tecnico.nome}</div>
          <div className="text-xs text-muted-foreground">
            {nomeDia(wd)}, {String(dia).padStart(2, "0")}/{String(mes).padStart(2, "0")}
          </div>
        </div>
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={fechar} aria-label="Fechar">
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="space-y-2 px-3 py-3">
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
        <div className="space-y-2 px-3 py-3">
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
              <span className="block pt-1 text-xs font-medium text-muted-foreground">Horário da exaustão</span>
              <HorarioInput value={exaustao} onChange={setExaustao} />
              {exaustao !== (celula?.horarioExaustaoOverride ?? HORARIO_EXAUSTAO_PADRAO) && (
                <Button size="sm" className="h-7 w-full text-xs" onClick={() => set({ horarioExaustaoOverride: exaustao })}>
                  Aplicar exaustão
                </Button>
              )}
            </>
          )}
        </div>
      )}

      {status && status !== "folga" && (
        <div className="space-y-2 px-3 py-3">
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
          {tecnico.hubs.length > 0 && (
            <div className="max-h-32 space-y-1 overflow-y-auto scrollbar-thin">
              {tecnico.hubs.map((h) => (
                <label key={h} className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 hover:bg-secondary">
                  <Checkbox checked={lojas.includes(h)} onCheckedChange={() => toggleLoja(h)} />
                  <span className="text-xs">{h}</span>
                </label>
              ))}
            </div>
          )}
          {extras.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {extras.map((l) => (
                <span key={l} className="flex items-center gap-1 rounded bg-secondary px-1.5 py-0.5 text-[11px]">
                  {l}
                  <button type="button" onClick={() => toggleLoja(l)} aria-label={`Remover ${l}`}>
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
          <form
            className="flex gap-1"
            onSubmit={(e) => {
              e.preventDefault();
              const v = novaLoja.trim();
              if (v && !lojas.includes(v)) set({ lojasOverride: [...lojas, v] });
              setNovaLoja("");
            }}
          >
            <Input value={novaLoja} onChange={(e) => setNovaLoja(e.target.value)} placeholder="Outra loja" maxLength={40} className="h-7 text-xs" />
            <Button type="submit" size="sm" variant="outline" className="h-7 px-2 text-xs">
              Adicionar
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}
