import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Download, Loader2 } from "lucide-react";
import { Tecnico, EscalaMensal, RegrasConfig } from "@/lib/types";
import { exportarExcel } from "@/lib/export-excel";
import { gerarPngTecnico } from "@/lib/export-png";
import { getEscala } from "@/lib/storage";
import { cn } from "@/lib/utils";

const MESES = [
  "Janeiro","Fevereiro","Março","Abril","Maio","Junho",
  "Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"
];

type Props = {
  open: boolean;
  onClose: () => void;
  tecnicos: Tecnico[];
  regras: RegrasConfig;
  anoAtual: number;
  mesAtual: number;
};

export function DialogExportar({ open, onClose, tecnicos, regras, anoAtual, mesAtual }: Props) {
  const [formato, setFormato] = useState<"excel" | "png">("excel");
  const [ano, setAno] = useState(anoAtual);
  const [mes, setMes] = useState(mesAtual);
  const [escala, setEscala] = useState<EscalaMensal | null>(null);
  const [loadingEscala, setLoadingEscala] = useState(false);
  
  const tecsAtivos = tecnicos.filter(t => t.ativo);
  const [tecsSelecionados, setTecsSelecionados] = useState<string[]>(
    tecsAtivos.map(t => t.id)
  );
  const [loading, setLoading] = useState(false);

  // Ao abrir, volta para o mês da tela e marca todos os técnicos
  useEffect(() => {
    if (!open) return;
    setAno(anoAtual);
    setMes(mesAtual);
    setFormato("excel");
    setTecsSelecionados(tecnicos.filter(t => t.ativo).map(t => t.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    
    let cancelled = false;
    setEscala(null);
    setLoadingEscala(true);

    getEscala(ano, mes).then(result => {
      if (!cancelled) {
        setEscala(result);
        setLoadingEscala(false);
      }
    }).catch(() => {
      if (!cancelled) setLoadingEscala(false);
    });

    return () => { cancelled = true; };
  }, [ano, mes, open]);

  const tecPngSelecionado = tecsSelecionados[0] ?? tecsAtivos[0]?.id ?? "";

  function toggleTec(id: string) {
    if (formato === "png") {
      setTecsSelecionados([id]);
      return;
    }
    setTecsSelecionados(prev =>
      prev.includes(id) ? prev.filter(t => t !== id) : [...prev, id]
    );
  }

  async function carregarLogo(): Promise<string | undefined> {
    try {
      const response = await fetch("/logo.png");
      const blob = await response.blob();
      return new Promise(resolve => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => resolve(undefined);
        reader.readAsDataURL(blob);
      });
    } catch {
      return undefined;
    }
  }

  async function handleExportar() {
    if (!escala) return;
    setLoading(true);
    try {
      const nomeMes = MESES[mes - 1];
      if (formato === "excel") {
        const tecsFiltrados = tecnicos.filter(t => tecsSelecionados.includes(t.id));
        await exportarExcel(escala, tecsFiltrados, nomeMes, ano, regras);
      } else {
        const tec = tecnicos.find(t => t.id === tecPngSelecionado);
        if (tec) {
          const logoUrl = await carregarLogo();
          await gerarPngTecnico(escala, tec, nomeMes, ano, logoUrl, regras);
        }
      }
      onClose();
    } finally {
      setLoading(false);
    }
  }

  const anos = [anoAtual - 1, anoAtual, anoAtual + 1];
  const todosChecked = tecsSelecionados.length === tecsAtivos.length;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Exportar escala</DialogTitle>
        </DialogHeader>

        <div className="space-y-5 pt-1">
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground uppercase tracking-wide">Formato</Label>
            <Tabs value={formato} onValueChange={v => {
              setFormato(v as "excel" | "png");
              if (v === "png") setTecsSelecionados([tecsAtivos[0]?.id ?? ""]);
              else setTecsSelecionados(tecsAtivos.map(t => t.id));
            }}>
              <TabsList className="w-full">
                <TabsTrigger value="excel" className="flex-1">Excel (.xlsx)</TabsTrigger>
                <TabsTrigger value="png" className="flex-1">Imagem (.png)</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground uppercase tracking-wide">Período</Label>
            <div className="flex gap-2">
              <Select value={String(mes)} onValueChange={v => setMes(Number(v))}>
                <SelectTrigger className="flex-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MESES.map((nome, i) => (
                    <SelectItem key={i + 1} value={String(i + 1)}>{nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={String(ano)} onValueChange={v => setAno(Number(v))}>
                <SelectTrigger className="w-28">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {anos.map(a => (
                    <SelectItem key={a} value={String(a)}>{a}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            {loadingEscala && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                <Loader2 className="h-3 w-3 animate-spin" />
                Verificando escala...
              </div>
            )}
            {!loadingEscala && !escala && (
              <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                Nenhuma escala gerada para {MESES[mes - 1]}/{ano}.
              </p>
            )}
            {!loadingEscala && escala && (
              <p className="text-xs text-status-ok mt-1">
                Escala disponível para exportação.
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground uppercase tracking-wide">
                {formato === "png" ? "Técnico" : "Técnicos"}
              </Label>
              {formato === "excel" && (
                <button
                  type="button"
                  className="text-xs text-muted-foreground hover:text-foreground"
                  onClick={() => setTecsSelecionados(todosChecked ? [] : tecsAtivos.map(t => t.id))}
                >
                  {todosChecked ? "Desmarcar todos" : "Marcar todos"}
                </button>
              )}
            </div>

            <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
              {tecsAtivos.map(tec => (
                <div
                  key={tec.id}
                  role="button"
                  className={cn(
                    "flex items-center gap-2.5 px-3 py-2 rounded-lg cursor-pointer border transition-colors",
                    formato === "png" && tecPngSelecionado === tec.id ? "border-primary bg-secondary" : 
                    formato === "excel" && tecsSelecionados.includes(tec.id) ? "border-primary/40 bg-secondary/60" : "border-border hover:bg-secondary/40"
                  )}
                  onClick={() => toggleTec(tec.id)}
                >
                  {formato === "excel" ? (
                    <Checkbox checked={tecsSelecionados.includes(tec.id)} className="pointer-events-none" tabIndex={-1} />
                  ) : (
                    <div className={cn("w-3.5 h-3.5 rounded-full border-2", tecPngSelecionado === tec.id ? "border-primary bg-primary" : "border-muted-foreground/50")} />
                  )}
                  <div>
                    <p className="text-sm font-medium leading-none">{tec.nome}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{tec.horarioPadrao}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <Button className="w-full" onClick={handleExportar} disabled={!escala || tecsSelecionados.length === 0 || loading || loadingEscala}>
            <Download className="w-4 h-4 mr-2" />
            {loading ? "Gerando..." : `Exportar ${formato === "excel" ? "Excel" : "PNG"}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}