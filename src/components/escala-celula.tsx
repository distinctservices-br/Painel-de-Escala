import { CelulaEscala, StatusDia, Tecnico } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { useRegras } from "@/hooks/use-regras";
import { REGRAS_PADRAO } from "@/lib/types";

const STATUS_LABEL: Record<StatusDia, string> = {
  trabalho: "Trabalho",
  folga: "Folga",
  plantao: "Plantão",
  exaustao: "Exaustão",
};

const STATUS_GLYPH: Record<StatusDia, string> = {
  trabalho: "·",
  folga: "F",
  plantao: "P",
  exaustao: "E",
};

function ciclar(status: StatusDia, isFds: boolean, folgaApenasFds: boolean): StatusDia {
  if (isFds) {
    if (status === "folga") return "plantao";
    return "folga";
  }
  
  // Dias úteis
  if (folgaApenasFds) {
    // Se folga apenas no FDS, cicla apenas entre trabalho e exaustão
    return status === "trabalho" ? "exaustao" : "trabalho";
  }
  
  if (status === "trabalho") return "folga";
  if (status === "folga") return "exaustao";
  return "trabalho";
}

export function EscalaCelula({
  tecnico,
  dia,
  isWeekend,
  celula,
  isProblema,
  onChange,
}: {
  tecnico: Tecnico;
  dia: number;
  isWeekend: boolean;
  celula: CelulaEscala;
  isProblema?: boolean;
  onChange: (patch: Partial<CelulaEscala>) => void;
}) {
  const { regras = REGRAS_PADRAO } = useRegras();
  const status = celula.status;
  
  // Verifica se é uma folga inválida em dia útil
  const isFolgaInvalida = !isWeekend && status === "folga" && regras.folgaApenasFds;

  const baseClasses = cn(
    "relative h-9 w-9 select-none cursor-pointer transition-colors duration-150 outline-none",
    "border-r border-b border-border last:border-r-0",
    "flex items-center justify-center text-xs font-medium tabular-nums",
    "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset focus-visible:z-10",
    isWeekend && status === "trabalho" && "bg-weekend",
    !isWeekend && status === "trabalho" && "text-zinc-400 dark:text-zinc-600",
    status === "folga" && "bg-status-folga-bg text-status-folga-fg",
    status === "plantao" && "bg-status-plantao-bg text-status-plantao-fg",
    status === "exaustao" && "bg-status-exaustao-bg text-status-exaustao-fg",
    isProblema && "ring-2 ring-destructive ring-inset z-10",
    isFolgaInvalida && "ring-2 ring-red-500 ring-inset z-10"
  );

  const ariaLabel = `${tecnico.nome}, dia ${dia}, ${STATUS_LABEL[status]}${
    celula.hub ? `, ${celula.hub}` : ""
  }`;

  const handleClick = () => {
    onChange({ status: ciclar(status, isWeekend, regras.folgaApenasFds), hub: celula.hub });
  };

  const title = isFolgaInvalida 
    ? "Folgas são permitidas apenas nos fins de semana"
    : `${STATUS_LABEL[status]}${celula.hub ? ` — ${celula.hub}` : ""}`;

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <button
          type="button"
          role="gridcell"
          aria-label={ariaLabel}
          onClick={handleClick}
          className={baseClasses}
          title={title}
        >
          {STATUS_GLYPH[status]}
        </button>
      </ContextMenuTrigger>
      <ContextMenuContent className="w-52">
        {(!regras.folgaApenasFds || isWeekend) && (
          <ContextMenuItem onSelect={() => onChange({ status: "folga" })}>
            Marcar folga
          </ContextMenuItem>
        )}
        <ContextMenuItem onSelect={() => onChange({ status: "plantao" })}>
          Marcar plantão
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => onChange({ status: "exaustao" })}>
          Marcar exaustão
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => onChange({ status: "trabalho" })}>
          Marcar trabalho
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}