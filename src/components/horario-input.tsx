import { Input } from "@/components/ui/input";
import { formatarHorario, parseHorario } from "@/lib/horarios";
import { cn } from "@/lib/utils";

const DURACAO_PADRAO = 9 * 60 + 24; // 9h24

const paraMin = (s: string) => {
  const [h, m] = s.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};
const paraHora = (min: number) => {
  const t = ((min % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};

/**
 * Campo de horário de entrada e saída. Valor no formato "08h00 - 17h24".
 * Ao mudar a entrada, a saída acompanha (mantém a mesma duração), e vice-versa.
 */
export function HorarioInput({
  value,
  onChange,
  className,
  id,
  duracaoSeVazio = DURACAO_PADRAO,
}: {
  value: string;
  onChange: (v: string) => void;
  className?: string;
  id?: string;
  /** Duração usada quando o campo começa vazio (em minutos) */
  duracaoSeVazio?: number;
}) {
  const vazio = !value;
  const h = parseHorario(value) ?? (vazio ? { entrada: "", saida: "" } : { entrada: "08:00", saida: "17:24" });
  const dur = vazio ? duracaoSeVazio : ((paraMin(h.saida) - paraMin(h.entrada) + 1440) % 1440) || DURACAO_PADRAO;

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <Input
        id={id}
        type="time"
        aria-label="Entrada"
        value={h.entrada}
        onChange={(e) => {
          const v = e.target.value;
          if (v) onChange(formatarHorario({ entrada: v, saida: paraHora(paraMin(v) + dur) }));
        }}
        className="h-9 w-[7.5rem] tabular-nums"
      />
      <span className="text-sm text-muted-foreground">às</span>
      <Input
        type="time"
        aria-label="Saída"
        value={h.saida}
        onChange={(e) => {
          const v = e.target.value;
          if (v) onChange(formatarHorario({ entrada: paraHora(paraMin(v) - dur), saida: v }));
        }}
        className="h-9 w-[7.5rem] tabular-nums"
      />
    </div>
  );
}
