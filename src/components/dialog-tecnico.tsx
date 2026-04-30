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

function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    || `tec-${Date.now()}`;
}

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

  useEffect(() => {
    if (open) {
      setNome(initial?.nome ?? "");
      setHorario(initial?.horarioPadrao ?? "08h00 - 16h20");
      setHubs(initial?.hubs ?? []);
      setAtivo(initial?.ativo ?? true);
      setHubInput("");
    }
  }, [open, initial]);

  const addHub = () => {
    const v = hubInput.trim();
    if (v && !hubs.includes(v)) setHubs([...hubs, v]);
    setHubInput("");
  };

  const submit = () => {
    if (!nome.trim()) return;
    const t: Tecnico = {
      id: initial?.id ?? slugify(nome),
      nome: nome.trim(),
      horarioPadrao: horario.trim(),
      hubs,
      ativo,
    };
    onSave(t);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-medium">
            {initial ? "Editar técnico" : "Adicionar técnico"}
          </DialogTitle>
        </DialogHeader>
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
            <Label htmlFor="hubs">Hubs</Label>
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
          <div className="flex items-center justify-between">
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
