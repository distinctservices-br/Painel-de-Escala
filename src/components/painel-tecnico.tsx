import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { EscalaMensal, Tecnico } from "@/lib/types";
import { diasNoMes, weekdayMon0, maiorSequencia } from "@/lib/validador";
import { cn } from "@/lib/utils";

export function PainelTecnico({
  tecnico,
  escala,
  open,
  onOpenChange,
  folgasSabAlvo,
  folgasDomAlvo,
}: {
  tecnico: Tecnico | null;
  escala: EscalaMensal;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  folgasSabAlvo: number;
  folgasDomAlvo: number;
}) {
  if (!tecnico) return null;
  const nd = diasNoMes(escala.ano, escala.mes);
  let total = 0;
  let fSab = 0;
  let fDom = 0;
  const diasFolga: number[] = [];
  for (let d = 1; d <= nd; d++) {
    const c = escala.celulas[`${tecnico.id}:${d}`];
    if (c?.status === "folga") {
      total++;
      diasFolga.push(d);
      const wd = weekdayMon0(escala.ano, escala.mes, d);
      if (wd === 5) fSab++;
      if (wd === 6) fDom++;
    }
  }
  const seq = maiorSequencia(escala, tecnico.id);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[320px] sm:max-w-[320px] sm:w-[320px]">
        <SheetHeader>
          <SheetTitle className="font-medium">{tecnico.nome}</SheetTitle>
        </SheetHeader>
        <div className="mt-2 text-xs text-muted-foreground">
          {tecnico.horarioPadrao}
        </div>

        <div className="mt-5">
          <div className="text-xs font-medium text-muted-foreground mb-2">Hubs</div>
          <div className="flex flex-wrap gap-1.5">
            {tecnico.hubs.map((h) => (
              <Badge key={h} variant="secondary" className="font-normal">
                {h}
              </Badge>
            ))}
          </div>
        </div>

        <div className="mt-6 space-y-3">
          <div className="text-xs font-medium text-muted-foreground">
            Estatísticas do mês
          </div>
          <Stat label="Total de folgas" value={total} />
          <Stat
            label="Sábados folga"
            value={`${fSab} / ${folgasSabAlvo}`}
            ok={fSab === folgasSabAlvo}
          />
          <Stat
            label="Domingos folga"
            value={`${fDom} / ${folgasDomAlvo}`}
            ok={fDom === folgasDomAlvo}
          />
          <Stat label="Maior sequência" value={`${seq} dias`} />
        </div>

        <div className="mt-6">
          <div className="text-xs font-medium text-muted-foreground mb-2">
            Dias de folga
          </div>
          <div className="flex flex-wrap gap-1.5">
            {diasFolga.length === 0 && (
              <span className="text-sm text-muted-foreground">Nenhum</span>
            )}
            {diasFolga.map((d) => (
              <span
                key={d}
                className="rounded-md bg-status-folga-bg px-2 py-0.5 text-xs font-medium text-status-folga-fg tabular-nums"
              >
                {d}
              </span>
            ))}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Stat({
  label,
  value,
  ok,
}: {
  label: string;
  value: string | number;
  ok?: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span
        className={cn(
          "text-sm font-medium tabular-nums",
          ok === false && "text-destructive",
          ok === true && "text-emerald-600 dark:text-emerald-400"
        )}
      >
        {value}
      </span>
    </div>
  );
}
