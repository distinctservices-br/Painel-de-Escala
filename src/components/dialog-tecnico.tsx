import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tecnico } from "@/lib/types";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { HorarioInput } from "@/components/horario-input";
import { SeletorLojas } from "@/components/seletor-lojas";

const DIAS_SEMANA = [
  { wd: 0, label: "Segunda" },
  { wd: 1, label: "Terça" },
  { wd: 2, label: "Quarta" },
  { wd: 3, label: "Quinta" },
  { wd: 4, label: "Sexta" },
  { wd: 5, label: "Sábado" },
  { wd: 6, label: "Domingo" },
];

export function DialogTecnico({
  open,
  onOpenChange,
  initial,
  onSave,
  lojasConhecidas = [],
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  initial?: Tecnico | null;
  onSave: (t: Tecnico) => void;
  /** Lojas cadastradas em Configurações */
  lojasConhecidas?: string[];
}) {
  const [nome, setNome] = useState("");
  const [horario, setHorario] = useState("08h00 - 17h24");
  const [trabalhaFds, setTrabalhaFds] = useState(true);
  const [hubs, setHubs] = useState<string[]>([]);
  const [ativo, setAtivo] = useState(true);
  const [lojasPorDia, setLojasPorDia] = useState<Record<number, string[]>>({});
  const [confirmando, setConfirmando] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setNome(initial?.nome ?? "");
      setHorario(initial?.horarioPadrao ?? "08h00 - 17h24");
      setTrabalhaFds(initial?.trabalhaFds ?? true);
      setHubs(initial?.hubs ?? []);
      setAtivo(initial?.ativo ?? true);
      setLojasPorDia(initial?.lojasPorDia ?? {});
      setConfirmando(null);
    }
  }, [open, initial]);

  // Remove a loja e tira ela de todos os dias da semana
  const removerHub = (hub: string) => {
    setHubs(hubs.filter((x) => x !== hub));
    const novo: Record<number, string[]> = {};
    for (const [wd, lojas] of Object.entries(lojasPorDia)) novo[Number(wd)] = lojas.filter((l) => l !== hub);
    setLojasPorDia(novo);
    setConfirmando(null);
  };

  const toggleHub = (hub: string) => {
    if (!hubs.includes(hub)) {
      setHubs([...hubs, hub]);
      return;
    }
    const usada = Object.values(lojasPorDia).some((ls) => ls.includes(hub));
    if (usada) setConfirmando(hub);
    else removerHub(hub);
  };

  const toggleLojaDia = (wd: number, hub: string) => {
    const current = lojasPorDia[wd] ?? [];
    const next = current.includes(hub)
      ? current.filter(h => h !== hub)
      : [...current, hub];
    setLojasPorDia({ ...lojasPorDia, [wd]: next });
  };

  const submit = () => {
    if (!nome.trim()) return;
    const t: Tecnico = {
      id: initial?.id ?? "",
      nome: nome.trim(),
      horarioPadrao: horario.trim(),
      trabalhaFds,
      hubs,
      ativo,
      lojasPorDia,
    };
    onSave(t);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] max-w-md flex-col gap-0 p-0">
        <DialogHeader className="shrink-0 border-b px-6 py-4">
          <DialogTitle className="font-medium">
            {initial ? "Editar técnico" : "Adicionar técnico"}
          </DialogTitle>
        </DialogHeader>
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-4 scrollbar-thin">
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="nome">Nome</Label>
              <Input
                id="nome"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex: Ygor" autoFocus maxLength={60}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="horario">Horário de segunda a sexta</Label>
              <HorarioInput id="horario" value={horario} onChange={setHorario} />
              <p className="text-[11px] text-muted-foreground">
                No fim de semana vale o turno definido em Regras. Dá para mudar o horário de um dia específico clicando nele na escala.
              </p>
            </div>
            <div className="flex items-start justify-between gap-4 rounded-lg border p-3">
              <div>
                <Label htmlFor="fds">Trabalha no fim de semana</Label>
                <p className="text-[11px] text-muted-foreground">
                  Desligado: trabalha só de segunda a sexta e folga sábado e domingo.
                </p>
              </div>
              <Switch id="fds" checked={trabalhaFds} onCheckedChange={setTrabalhaFds} />
            </div>
            <div className="space-y-1.5">
              <Label>Lojas que atende</Label>
              <SeletorLojas opcoes={lojasConhecidas} selecionadas={hubs} onToggle={toggleHub} />
              {confirmando && (
                <div className="flex items-center gap-2 rounded-md border border-destructive/40 bg-destructive/5 px-2 py-1.5 text-xs">
                  <span className="flex-1">Remover {confirmando}? Ela sai também dos dias marcados.</span>
                  <Button size="sm" variant="destructive" className="h-6 px-2 text-xs" onClick={() => removerHub(confirmando)}>
                    Sim
                  </Button>
                  <Button size="sm" variant="ghost" className="h-6 px-2 text-xs" onClick={() => setConfirmando(null)}>
                    Não
                  </Button>
                </div>
              )}
            </div>
          </div>

          {hubs.length > 0 && (
            <div className="space-y-3 border-t pt-4">
              <div className="space-y-1">
                <Label className="text-sm font-medium">Lojas padrão por dia da semana</Label>
                <p className="text-[11px] text-muted-foreground">
                  Define qual loja o técnico atende em cada dia.
                </p>
              </div>

              <div className="space-y-3">
                {DIAS_SEMANA.map(({ wd, label }) => (
                  <div key={wd} className="space-y-1.5">
                    <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">{label}</span>
                    <div className="flex flex-wrap gap-1">
                      {hubs.map(hub => (
                        <button
                          key={hub}
                          type="button"
                          onClick={() => toggleLojaDia(wd, hub)}
                          className={cn(
                            "text-[10px] px-2 py-0.5 rounded border transition-colors",
                            lojasPorDia[wd]?.includes(hub)
                              ? "bg-primary border-primary text-primary-foreground"
                              : "border-border text-muted-foreground hover:border-muted-foreground"
                          )}
                        >
                          {hub}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between border-t pt-4">
            <Label htmlFor="ativo">Ativo</Label>
            <Switch id="ativo" checked={ativo} onCheckedChange={setAtivo} />
          </div>
        </div>
        <DialogFooter className="shrink-0 border-t px-6 py-4">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={submit}>Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}