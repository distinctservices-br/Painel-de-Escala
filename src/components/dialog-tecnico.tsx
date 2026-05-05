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

function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    || `tec-${Date.now()}`;
}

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
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  initial?: Tecnico | null;
  onSave: (t: Tecnico) => void;
}) {
  const [nome, setNome] = useState("");
  const [horario, setHorario] = useState("08h00 - 16h20");
  const [hubs, setHubs] = useState<string[]>([]);
  const [hubInput, setHubInput] = useState("");
  const [ativo, setAtivo] = useState(true);
  const [lojasPorDia, setLojasPorDia] = useState<Record<number, string[]>>({});

  useEffect(() => {
    if (open) {
      setNome(initial?.nome ?? "");
      setHorario(initial?.horarioPadrao ?? "08h00 - 16h20");
      setHubs(initial?.hubs ?? []);
      setAtivo(initial?.ativo ?? true);
      setLojasPorDia(initial?.lojasPorDia ?? {});
      setHubInput("");
    }
  }, [open, initial]);

  const addHub = () => {
    const v = hubInput.trim();
    if (v && !hubs.includes(v)) setHubs([...hubs, v]);
    setHubInput("");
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
      id: initial?.id ?? slugify(nome),
      nome: nome.trim(),
      horarioPadrao: horario.trim(),
      hubs,
      ativo,
      lojasPorDia,
    };
    onSave(t);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto scrollbar-thin">
        <DialogHeader>
          <DialogTitle className="font-medium">
            {initial ? "Editar técnico" : "Adicionar técnico"}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-6 py-2">
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="nome">Nome</Label>
              <Input
                id="nome"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex: Ygor"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="horario">Horário padrão</Label>
              <Input
                id="horario"
                value={horario}
                onChange={(e) => setHorario(e.target.value)}
                placeholder="08h00 - 16h20"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="hubs">Hubs (Lojas que atende)</Label>
              <Input
                id="hubs"
                value={hubInput}
                onChange={(e) => setHubInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addHub();
                  }
                }}
                placeholder="Digite e pressione Enter"
              />
              {hubs.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {hubs.map((h) => (
                    <Badge key={h} variant="secondary" className="font-normal gap-1">
                      {h}
                      <button
                        type="button"
                        onClick={() => setHubs(hubs.filter((x) => x !== h))}
                        aria-label={`Remover ${h}`}
                        className="ml-0.5 opacity-60 hover:opacity-100"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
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
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={submit}>Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}