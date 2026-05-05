import { useState } from "react";
import { CelulaEscala, StatusDia, Tecnico } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { useRegras } from "@/hooks/use-regras";
import { REGRAS_PADRAO } from "@/lib/types";
import { getLojasParaDia } from "@/lib/lojas-utils";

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
  
  if (folgaApenasFds) {
    return status === "trabalho" ? "exaustao" : "trabalho";
  }
  
  if (status === "trabalho") return "folga";
  if (status === "folga") return "exaustao";
  return "trabalho";
}

export function EscalaCelula({
  tecnico,
  dia,
  ano,
  mes,
  isWeekend,
  celula,
  isProblema,
  onChange,
  onLojasChange,
}: {
  tecnico: Tecnico;
  dia: number;
  ano: number;
  mes: number;
  isWeekend: boolean;
  celula: CelulaEscala;
  isProblema?: boolean;
  onChange: (patch: Partial<CelulaEscala>) => void;
  onLojasChange: (novasLojas: string[]) => void;
}) {
  const { regras = REGRAS_PADRAO } = useRegras();
  const [editingLojas, setEditingLojas] = useState(false);
  const [customLoja, setCustomLoja] = useState("");
  
  const status = celula.status;
  const isFolga = status === "folga";
  const isPlantao = status === "plantao";
  const isTrabalho = status === "trabalho";
  
  const lojas = getLojasParaDia(tecnico, dia, ano, mes, celula);
  const isFolgaInvalida = !isWeekend && isFolga && regras.folgaApenasFds;

  const handleStatusClick = () => {
    onChange({ status: ciclar(status, isWeekend, regras.folgaApenasFds) });
  };

  const toggleLoja = (hub: string) => {
    const current = lojas.includes(hub)
      ? lojas.filter(l => l !== hub)
      : [...lojas, hub];
    onLojasChange(current);
  };

  const addCustomLoja = () => {
    const val = customLoja.trim();
    if (val && !lojas.includes(val)) {
      onLojasChange([...lojas, val]);
      setCustomLoja("");
    }
  };

  const removeLoja = (l: string) => {
    onLojasChange(lojas.filter(x => x !== l));
  };

  const handleResetToDefault = () => {
    onChange({ lojasOverride: null });
    setEditingLojas(false);
  };

  const stopPropagation = (e: React.SyntheticEvent | React.PointerEvent | React.MouseEvent | React.TouchEvent) => {
    e.stopPropagation();
  };

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div 
          className={cn(
            "relative flex flex-col w-[64px] min-h-[72px] select-none transition-colors duration-150 outline-none",
            "border-r border-b border-border last:border-r-0",
            "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset focus-visible:z-10",
            isWeekend && isTrabalho && "bg-weekend",
            isProblema && "ring-2 ring-destructive ring-inset z-10",
            isFolgaInvalida && "ring-2 ring-red-500 ring-inset z-10"
          )}
        >
          {/* Zone 1: Status area — top portion, triggers status toggle */}
          <div
            className="flex items-center justify-center flex-1 cursor-pointer"
            onClick={handleStatusClick}
          >
            <span className={cn(
              "text-sm font-semibold leading-none px-2 py-1 rounded",
              isFolga && "bg-rose-900/60 text-rose-300",
              isPlantao && "bg-amber-900/60 text-amber-300",
              isTrabalho && "text-zinc-500 dark:text-zinc-400",
              status === "exaustao" && "bg-blue-900/60 text-blue-300"
            )}>
              {STATUS_GLYPH[status]}
            </span>
          </div>

          {/* Zone 2: Store area — bottom portion, isolated from Zone 1 */}
          {!isFolga && (
            <div
              className="flex justify-center pb-1.5"
              onClick={stopPropagation}
              onMouseDown={stopPropagation}
              onMouseUp={stopPropagation}
              onPointerDown={stopPropagation}
              onPointerUp={stopPropagation}
              onTouchStart={stopPropagation}
              onTouchEnd={stopPropagation}
            >
              <Popover open={editingLojas} onOpenChange={setEditingLojas}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    title={lojas.length > 0 ? lojas.join(", ") : "Clique para definir loja"}
                    className={cn(
                      "flex items-center justify-center gap-0.5 max-w-full",
                      "text-[11px] leading-none font-medium",
                      "px-1.5 py-0.5 rounded-sm border",
                      "transition-colors duration-100",
                      lojas.length > 0
                        ? "border-zinc-300 dark:border-zinc-600 text-zinc-700 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 hover:border-zinc-400 dark:hover:border-zinc-500"
                        : "border-dashed border-zinc-300 dark:border-zinc-700 text-zinc-400 dark:text-zinc-600 hover:border-zinc-400 dark:hover:border-zinc-500 hover:text-zinc-500 dark:hover:text-zinc-400",
                    )}
                  >
                    {lojas.length > 0 ? (
                      <>
                        <span className="truncate max-w-[52px] inline-block">
                          {lojas[0].length > 8 ? lojas[0].slice(0, 8) + "…" : lojas[0]}
                        </span>
                        {lojas.length > 1 && (
                          <span className="shrink-0 text-zinc-400 dark:text-zinc-500 ml-0.5">+{lojas.length - 1}</span>
                        )}
                      </>
                    ) : (
                      <span>+loja</span>
                    )}
                  </button>
                </PopoverTrigger>
                <PopoverContent 
                  className="w-64 p-3" 
                  side="bottom" 
                  align="center"
                  onOpenAutoFocus={(e) => e.preventDefault()}
                  onCloseAutoFocus={(e) => e.preventDefault()}
                  onInteractOutside={(e) => {
                    e.stopPropagation();
                  }}
                >
                  <div className="space-y-3">
                    <p className="text-xs font-medium text-muted-foreground">
                      Lojas — {tecnico.nome}, dia {dia}/{mes}
                    </p>

                    <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1 scrollbar-thin">
                      {tecnico.hubs.map(hub => (
                        <label key={hub} className="flex items-center gap-2 cursor-pointer hover:bg-secondary/50 p-1 rounded transition-colors">
                          <Checkbox
                            checked={lojas.includes(hub)}
                            onCheckedChange={() => toggleLoja(hub)}
                          />
                          <span className="text-sm">{hub}</span>
                        </label>
                      ))}
                    </div>

                    <div className="flex gap-1">
                      <Input
                        placeholder="Outra loja..."
                        value={customLoja}
                        onChange={e => setCustomLoja(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCustomLoja(); } }}
                        className="h-7 text-xs"
                      />
                      <Button size="sm" variant="outline" onClick={addCustomLoja} className="h-7 px-2 text-xs">
                        +
                      </Button>
                    </div>

                    {lojas.filter(l => !tecnico.hubs.includes(l)).length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {lojas.filter(l => !tecnico.hubs.includes(l)).map(l => (
                          <Badge key={l} variant="secondary" className="gap-1 text-[10px] py-0 h-5">
                            {l}
                            <button onClick={() => removeLoja(l)} className="hover:text-destructive">×</button>
                          </Badge>
                        ))}
                      </div>
                    )}

                    <div className="flex gap-1 pt-1">
                      <Button size="sm" className="flex-1 h-7 text-xs" onClick={() => setEditingLojas(false)}>
                        Fechar
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 text-xs px-2"
                        onClick={handleResetToDefault}
                        title="Voltar ao padrão do dia da semana"
                      >
                        ↺
                      </Button>
                    </div>
                  </div>
                </PopoverContent>
              </Popover>
            </div>
          )}
        </div>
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