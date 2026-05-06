import { useState, useEffect } from "react";
import { CelulaEscala, StatusDia, Tecnico } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { useRegras } from "@/hooks/use-regras";
import { REGRAS_PADRAO } from "@/lib/types";
import { getLojasParaDia } from "@/lib/lojas-utils";
import { Clock, RotateCcw } from "lucide-react";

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
  onHorarioChange,
  onHorarioExaustaoChange,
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
  onHorarioChange: (novoHorario: string | null) => void;
  onHorarioExaustaoChange: (novoHorario: string | null) => void;
}) {
  const { regras = REGRAS_PADRAO } = useRegras();
  const [editingLojas, setEditingLojas] = useState(false);
  const [editandoHorario, setEditandoHorario] = useState(false);
  const [editandoHorarioExaustao, setEditandoHorarioExaustao] = useState(false);
  const [customLoja, setCustomLoja] = useState("");
  
  const status = celula.status;
  const isFolga = status === "folga";
  const isPlantao = status === "plantao";
  const isTrabalho = status === "trabalho";
  const isExaustao = status === "exaustao";
  
  const lojas = getLojasParaDia(tecnico, dia, ano, mes, celula);
  const isFolgaInvalida = !isWeekend && isFolga && regras.folgaApenasFds;
  
  const horarioEfetivo = celula?.horarioOverride ?? tecnico.horarioPadrao;
  const horarioExaustao = celula?.horarioExaustaoOverride ?? "05h00 - 09h00";

  function parseHorario(h: string) {
    const match = h.match(/(\d{2})h(\d{2})\s*-\s*(\d{2})h(\d{2})/);
    if (match) return {
      entradaH: match[1], entradaM: match[2],
      saidaH: match[3],   saidaM: match[4],
    };
    return { entradaH: "08", entradaM: "00", saidaH: "16", saidaM: "20" };
  }

  const [horario, setHorario] = useState({
    entradaH: "08", entradaM: "00", saidaH: "16", saidaM: "20"
  });

  const [horarioExaustaoEdit, setHorarioExaustaoEdit] = useState({
    entradaH: "05", entradaM: "00", saidaH: "09", saidaM: "00"
  });

  useEffect(() => {
    if (editandoHorario) {
      setHorario(parseHorario(horarioEfetivo));
    }
  }, [editandoHorario, horarioEfetivo]);

  useEffect(() => {
    if (editandoHorarioExaustao) {
      setHorarioExaustaoEdit(parseHorario(horarioExaustao));
    }
  }, [editandoHorarioExaustao, horarioExaustao]);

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
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <ContextMenu>
          <TooltipTrigger asChild>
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
                <Dialog open={editandoHorario} onOpenChange={setEditandoHorario}>
                  <DialogContent
                    className="max-w-xs p-4"
                    onOpenAutoFocus={e => e.preventDefault()}
                    onPointerDownOutside={e => e.preventDefault()}
                    onInteractOutside={e => e.preventDefault()}
                  >
                    <DialogHeader>
                      <DialogTitle className="text-sm font-medium">
                        Horário — {tecnico.nome}, dia {dia}/{mes}
                      </DialogTitle>
                    </DialogHeader>

                    <div className="space-y-4 pt-1">
                      <div className="space-y-1.5">
                        <label className="text-xs text-zinc-400">Entrada</label>
                        <div className="flex items-center gap-2">
                          <Input
                            className="w-16 h-9 text-center text-sm"
                            maxLength={2}
                            value={horario.entradaH}
                            onChange={e => setHorario(h => ({
                              ...h,
                              entradaH: e.target.value.replace(/\D/g, '').slice(0, 2)
                            }))}
                            placeholder="08"
                          />
                          <span className="text-zinc-400 font-medium">h</span>
                          <Input
                            className="w-16 h-9 text-center text-sm"
                            maxLength={2}
                            value={horario.entradaM}
                            onChange={e => setHorario(h => ({
                              ...h,
                              entradaM: e.target.value.replace(/\D/g, '').slice(0, 2)
                            }))}
                            placeholder="00"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs text-zinc-400">Saída</label>
                        <div className="flex items-center gap-2">
                          <Input
                            className="w-16 h-9 text-center text-sm"
                            maxLength={2}
                            value={horario.saidaH}
                            onChange={e => setHorario(h => ({
                              ...h,
                              saidaH: e.target.value.replace(/\D/g, '').slice(0, 2)
                            }))}
                            placeholder="16"
                          />
                          <span className="text-zinc-400 font-medium">h</span>
                          <Input
                            className="w-16 h-9 text-center text-sm"
                            maxLength={2}
                            value={horario.saidaM}
                            onChange={e => setHorario(h => ({
                              ...h,
                              saidaM: e.target.value.replace(/\D/g, '').slice(0, 2)
                            }))}
                            placeholder="20"
                          />
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <Button
                          className="flex-1 h-8 text-sm"
                          onClick={() => {
                            const formatted = `${horario.entradaH}h${horario.entradaM} - ${horario.saidaH}h${horario.saidaM}`;
                            onHorarioChange(formatted);
                            setEditandoHorario(false);
                          }}
                        >
                          Aplicar
                        </Button>
                        <Button
                          variant="outline"
                          className="h-8 text-sm px-3"
                          onClick={() => setEditandoHorario(false)}
                        >
                          Cancelar
                        </Button>
                      </div>

                      {celula?.horarioOverride && (
                        <button
                          type="button"
                          className="w-full text-xs text-zinc-500 hover:text-zinc-300 text-center pt-1"
                          onClick={() => {
                            onHorarioChange(null);
                            setEditandoHorario(false);
                          }}
                        >
                          ↺ Restaurar horário padrão ({tecnico.horarioPadrao})
                        </button>
                      )}
                    </div>
                  </DialogContent>
                </Dialog>

                <Dialog open={editandoHorarioExaustao} onOpenChange={setEditandoHorarioExaustao}>
                  <DialogContent
                    className="max-w-xs p-4"
                    onOpenAutoFocus={e => e.preventDefault()}
                    onPointerDownOutside={e => e.preventDefault()}
                    onInteractOutside={e => e.preventDefault()}
                  >
                    <DialogHeader>
                      <DialogTitle className="text-sm font-medium text-blue-400">
                        Horário de exaustão — {tecnico.nome}, dia {dia}/{mes}
                      </DialogTitle>
                    </DialogHeader>

                    <div className="space-y-4 pt-1">
                      <div className="space-y-1.5">
                        <label className="text-xs text-zinc-400">Entrada</label>
                        <div className="flex items-center gap-2">
                          <Input
                            className="w-16 h-9 text-center text-sm"
                            maxLength={2}
                            value={horarioExaustaoEdit.entradaH}
                            onChange={e => setHorarioExaustaoEdit(h => ({
                              ...h, entradaH: e.target.value.replace(/\D/g, '').slice(0, 2)
                            }))}
                            placeholder="05"
                          />
                          <span className="text-zinc-400 font-medium">h</span>
                          <Input
                            className="w-16 h-9 text-center text-sm"
                            maxLength={2}
                            value={horarioExaustaoEdit.entradaM}
                            onChange={e => setHorarioExaustaoEdit(h => ({
                              ...h, entradaM: e.target.value.replace(/\D/g, '').slice(0, 2)
                            }))}
                            placeholder="00"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs text-zinc-400">Saída</label>
                        <div className="flex items-center gap-2">
                          <Input
                            className="w-16 h-9 text-center text-sm"
                            maxLength={2}
                            value={horarioExaustaoEdit.saidaH}
                            onChange={e => setHorarioExaustaoEdit(h => ({
                              ...h, saidaH: e.target.value.replace(/\D/g, '').slice(0, 2)
                            }))}
                            placeholder="09"
                          />
                          <span className="text-zinc-400 font-medium">h</span>
                          <Input
                            className="w-16 h-9 text-center text-sm"
                            maxLength={2}
                            value={horarioExaustaoEdit.saidaM}
                            onChange={e => setHorarioExaustaoEdit(h => ({
                              ...h, saidaM: e.target.value.replace(/\D/g, '').slice(0, 2)
                            }))}
                            placeholder="00"
                          />
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <Button
                          className="flex-1 h-8 text-sm bg-blue-900 hover:bg-blue-800 text-blue-100"
                          onClick={() => {
                            const formatted = `${horarioExaustaoEdit.entradaH}h${horarioExaustaoEdit.entradaM} - ${horarioExaustaoEdit.saidaH}h${horarioExaustaoEdit.saidaM}`;
                            onHorarioExaustaoChange(formatted);
                            setEditandoHorarioExaustao(false);
                          }}
                        >
                          Aplicar
                        </Button>
                        <Button
                          variant="outline"
                          className="h-8 text-sm px-3"
                          onClick={() => setEditandoHorarioExaustao(false)}
                        >
                          Cancelar
                        </Button>
                      </div>

                      {celula?.horarioExaustaoOverride && (
                        <button
                          type="button"
                          className="w-full text-xs text-zinc-500 hover:text-zinc-300 text-center pt-1"
                          onClick={() => {
                            onHorarioExaustaoChange(null);
                            setEditandoHorarioExaustao(false);
                          }}
                        >
                          ↺ Restaurar padrão (05h00 - 09h00)
                        </button>
                      )}
                    </div>
                  </DialogContent>
                </Dialog>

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
          </TooltipTrigger>
          <TooltipContent side="top" className="text-xs space-y-1">
            <p className="font-medium text-zinc-200">{horarioEfetivo}</p>
            {isExaustao && (
              <p className="font-medium text-blue-400">{horarioExaustao}</p>
            )}
            {celula?.horarioOverride && (
              <p className="text-zinc-500">Horário personalizado</p>
            )}
            {celula?.horarioExaustaoOverride && (
              <p className="text-zinc-500">Exaustão personalizada</p>
            )}
            {lojas.length > 0 && (
              <p className="text-zinc-400">{lojas.join(" · ")}</p>
            )}
          </TooltipContent>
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
            <ContextMenuItem onSelect={() => {
              setTimeout(() => setEditandoHorario(true), 50);
            }}>
              <Clock className="w-3.5 h-3.5 mr-2" />
              Alterar horário
            </ContextMenuItem>
            {celula?.horarioOverride && (
              <ContextMenuItem
                onSelect={() => onHorarioChange(null)}
                className="text-zinc-500"
              >
                <RotateCcw className="w-3.5 h-3.5 mr-2" />
                Restaurar horário padrão
              </ContextMenuItem>
            )}
            {isExaustao && (
              <>
                <ContextMenuSeparator />
                <ContextMenuItem
                  onSelect={() => setTimeout(() => setEditandoHorarioExaustao(true), 50)}
                >
                  <Clock className="w-3.5 h-3.5 mr-2 text-blue-400" />
                  <span className="text-blue-400">Alterar horário de exaustão</span>
                </ContextMenuItem>
                {celula?.horarioExaustaoOverride && (
                  <ContextMenuItem
                    onSelect={() => onHorarioExaustaoChange(null)}
                    className="text-zinc-500"
                  >
                    <RotateCcw className="w-3.5 h-3.5 mr-2" />
                    Restaurar exaustão padrão (05h00 - 09h00)
                  </ContextMenuItem>
                )}
              </>
            )}
          </ContextMenuContent>
        </ContextMenu>
      </Tooltip>
    </TooltipProvider>
  );
}