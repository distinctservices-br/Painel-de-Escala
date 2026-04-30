import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

const NOMES_MES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

export function NavegacaoMes({
  ano,
  mes,
  onChange,
}: {
  ano: number;
  mes: number;
  onChange: (ano: number, mes: number) => void;
}) {
  const ir = (delta: number) => {
    let m = mes + delta;
    let a = ano;
    if (m < 1) { m = 12; a -= 1; }
    if (m > 12) { m = 1; a += 1; }
    onChange(a, m);
  };

  return (
    <div className="flex items-center gap-1">
      <Button
        variant="ghost"
        size="icon"
        aria-label="Mês anterior"
        onClick={() => ir(-1)}
        className="h-8 w-8"
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>
      <div className="min-w-[140px] text-center text-sm font-medium tabular-nums">
        {NOMES_MES[mes - 1]} {ano}
      </div>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Próximo mês"
        onClick={() => ir(1)}
        className="h-8 w-8"
      >
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
}
