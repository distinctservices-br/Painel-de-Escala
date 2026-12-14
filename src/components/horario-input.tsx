import { Input } from "@/components/ui/input";
import { formatarHorario, parseHorario } from "@/lib/horarios";
import { cn } from "@/lib/utils";

/** Campo de horário de entrada e saída. Valor no formato "08h00 - 17h24". */
export function HorarioInput({
  value,
  onChange,
  className,
  id,
}: {
  value: string;
  onChange: (v: string) => void;
  className?: string;
  id?: string;
}) {
  const h = parseHorario(value) ?? { entrada: "08:00", saida: "17:24" };
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <Input
        id={id}
        type="time"
        aria-label="Entrada"
        value={h.entrada}
        onChange={(e) => e.target.value && onChange(formatarHorario({ ...h, entrada: e.target.value }))}
        className="h-9 w-[7.5rem] tabular-nums"
      />
      <span className="text-sm text-muted-foreground">às</span>
      <Input
        type="time"
        aria-label="Saída"
        value={h.saida}
        onChange={(e) => e.target.value && onChange(formatarHorario({ ...h, saida: e.target.value }))}
        className="h-9 w-[7.5rem] tabular-nums"
      />
    </div>
  );
}
