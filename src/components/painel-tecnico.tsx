import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { EscalaMensal, RegrasConfig, Tecnico } from "@/lib/types";
import { diasNoMes, weekdayMon0, nomeDia, primeiroDia5x2 } from "@/lib/datas";
import { fdsCompletosDeFolga, maiorSequencia } from "@/lib/validador";
import { entradaCurta } from "@/lib/horarios";
import { cn } from "@/lib/utils";

export function PainelTecnico({
  tecnico,
  escala,
  regras,
  open,
  onOpenChange,
}: {
  tecnico: Tecnico | null;
  escala: EscalaMensal | null;
  regras: RegrasConfig;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  if (!tecnico || !escala) return null;
  const nd = diasNoMes(escala.ano, escala.mes);
  const primeiro = primeiroDia5x2(escala.ano, escala.mes, regras.dataInicio5x2) ?? 1;

  const folgas: { dia: number; wd: number }[] = [];
  let fdsTrab = 0, turnoA = 0, turnoB = 0;
  for (let d = 1; d <= nd; d++) {
    const c = escala.celulas[`${tecnico.id}:${d}`];
    const wd = weekdayMon0(escala.ano, escala.mes, d);
    if (!c) continue;
    if (c.status === "folga") folgas.push({ dia: d, wd });
    else if (wd >= 5) {
      fdsTrab++;
      if (c.turno === "B") turnoB++;
      else turnoA++;
    }
  }
  const seq = maiorSequencia(escala, tecnico.id, primeiro);
  const completos = fdsCompletosDeFolga(escala, tecnico.id, primeiro);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[340px] sm:max-w-[340px]">
        <SheetHeader>
          <SheetTitle>{tecnico.nome}</SheetTitle>
        </SheetHeader>
        <p className="mt-1 text-sm text-muted-foreground">
          {tecnico.horarioPadrao.replace(" - ", " às ")}
          {tecnico.trabalhaFds ? " · trabalha no fim de semana" : " · só de segunda a sexta"}
        </p>

        <div className="mt-6 space-y-3">
          <Stat label="Folgas no mês" value={folgas.length} />
          {tecnico.trabalhaFds && (
            <>
              <Stat label="Dias de fim de semana trabalhados" value={fdsTrab} />
              <Stat label={`Entrando ${entradaCurta(regras.turnoFdsA)} / ${entradaCurta(regras.turnoFdsB)}`} value={`${turnoA} / ${turnoB}`} />
              <Stat label="Fins de semana completos de folga" value={completos} ok={completos >= Math.max(1, regras.minFdsCompletoFolga)} />
            </>
          )}
          <Stat label="Maior sequência trabalhando" value={`${seq} dias`} ok={seq <= regras.maxDiasConsecutivos} />
        </div>

        <div className="mt-6">
          <div className="mb-2 text-xs font-medium text-muted-foreground">Dias de folga</div>
          <div className="flex flex-wrap gap-1.5">
            {folgas.length === 0 && <span className="text-sm text-muted-foreground">Nenhum</span>}
            {folgas.map((f) => (
              <span key={f.dia} className="rounded-md bg-status-folga-bg px-2 py-0.5 text-xs font-medium tabular-nums text-status-folga-fg">
                {nomeDia(f.wd)} {f.dia}
              </span>
            ))}
          </div>
        </div>

        {tecnico.hubs.length > 0 && (
          <div className="mt-6">
            <div className="mb-2 text-xs font-medium text-muted-foreground">Lojas que atende</div>
            <div className="flex flex-wrap gap-1.5">
              {tecnico.hubs.map((h) => (
                <Badge key={h} variant="secondary" className="font-normal">
                  {h}
                </Badge>
              ))}
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Stat({ label, value, ok }: { label: string; value: string | number; ok?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span
        className={cn(
          "text-sm font-medium tabular-nums",
          ok === false && "text-destructive",
          ok === true && "text-status-ok"
        )}
      >
        {value}
      </span>
    </div>
  );
}
