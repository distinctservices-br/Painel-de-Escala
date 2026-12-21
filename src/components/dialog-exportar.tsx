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
import { temaAtual, gerarPngTecnico, gerarPngGeral } from "@/lib/export-png";
import { baixarBlob, montarPdf } from "@/lib/export-pdf";
import { getEscala } from "@/lib/storage";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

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
  const [formato, setFormato] = useState<"pdf" | "excel" | "png">("pdf");
  const [arquivoUnico, setArquivoUnico] = useState(false);
  const [tipo, setTipo] = useState<"tecnico" | "geral">("tecnico");
  const [ano, setAno] = useState(anoAtual);
  const [mes, setMes] = useState(mesAtual);
  const [escala, setEscala] = useState<EscalaMensal | null>(null);
  const [loadingEscala, setLoadingEscala] = useState(false);
  
  const tecsAtivos = tecnicos.filter(t => t.ativo);
  const [tecsSelecionados, setTecsSelecionados] = useState<string[]>(
    tecsAtivos.map(t => t.id)
  );
  const [loading, setLoading] = useState(false);
  const [progresso, setProgresso] = useState<{ atual: number; total: number } | null>(null);

  // Ao abrir, volta para o mês da tela e marca todos os técnicos
  useEffect(() => {
    if (!open) return;
    setAno(anoAtual);
    setMes(mesAtual);
    setFormato("pdf");
    setArquivoUnico(false);
    setTipo("tecnico");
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

  function toggleTec(id: string) {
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
      if (tipo === "geral" && formato !== "excel") {
        const logoUrl = await carregarLogo();
        const proxima = await getEscala(mes === 12 ? ano + 1 : ano, mes === 12 ? 1 : mes + 1);
        const folha = await gerarPngGeral(escala, tecnicos, nomeMes, ano, logoUrl, regras, temaAtual(), proxima, formato === "png");
        if (formato === "pdf") baixarBlob(await montarPdf([folha]), `Escala_Geral_${nomeMes}_${ano}.pdf`);
      } else if (formato === "excel") {
        const tecsFiltrados = tipo === "geral" ? tecsAtivos : tecnicos.filter(t => tecsSelecionados.includes(t.id));
        await exportarExcel(escala, tecsFiltrados, nomeMes, ano, regras);
      } else if (formato === "pdf") {
        const selecionados = tecsAtivos.filter(t => tecsSelecionados.includes(t.id));
        const logoUrl = await carregarLogo();
        const proxima = await getEscala(mes === 12 ? ano + 1 : ano, mes === 12 ? 1 : mes + 1);
        const folhas: HTMLCanvasElement[] = [];
        for (let i = 0; i < selecionados.length; i++) {
          setProgresso({ atual: i + 1, total: selecionados.length });
          const folha = await gerarPngTecnico(escala, selecionados[i], nomeMes, ano, logoUrl, regras, temaAtual(), proxima, false);
          if (arquivoUnico) {
            folhas.push(folha);
          } else {
            baixarBlob(await montarPdf([folha]), `Escala_${selecionados[i].nome}_${nomeMes}_${ano}.pdf`);
            if (i < selecionados.length - 1) await new Promise(r => setTimeout(r, 700));
          }
        }
        if (arquivoUnico && folhas.length) {
          baixarBlob(await montarPdf(folhas), `Escala_${nomeMes}_${ano}.pdf`);
        }
      } else {
        // Uma imagem por técnico, em sequência
        const selecionados = tecsAtivos.filter(t => tecsSelecionados.includes(t.id));
        const logoUrl = await carregarLogo();
        const proxima = await getEscala(mes === 12 ? ano + 1 : ano, mes === 12 ? 1 : mes + 1);
        for (let i = 0; i < selecionados.length; i++) {
          setProgresso({ atual: i + 1, total: selecionados.length });
          await gerarPngTecnico(escala, selecionados[i], nomeMes, ano, logoUrl, regras, temaAtual(), proxima);
          // pausa curta para o navegador aceitar vários downloads
          if (i < selecionados.length - 1) await new Promise(r => setTimeout(r, 700));
        }
      }
      onClose();
    } catch (e) {
      toast.error("Erro ao exportar", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setLoading(false);
      setProgresso(null);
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
            <Label className="text-xs text-muted-foreground uppercase tracking-wide">O que exportar</Label>
            <Tabs value={tipo} onValueChange={v => setTipo(v as "tecnico" | "geral")}>
              <TabsList className="w-full">
                <TabsTrigger value="tecnico" className="flex-1">Por técnico</TabsTrigger>
                <TabsTrigger value="geral" className="flex-1">Escala geral do mês</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground uppercase tracking-wide">Formato</Label>
            <Tabs value={formato} onValueChange={v => setFormato(v as "pdf" | "excel" | "png")}>
              <TabsList className="w-full">
                <TabsTrigger value="pdf" className="flex-1">PDF</TabsTrigger>
                <TabsTrigger value="png" className="flex-1">PNG</TabsTrigger>
                <TabsTrigger value="excel" className="flex-1">XLSX</TabsTrigger>
              </TabsList>
            </Tabs>
            {formato === "pdf" && tipo === "tecnico" && (
              <div
                role="button"
                onClick={() => setArquivoUnico(v => !v)}
                className="mt-2 flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-secondary/40"
              >
                <Checkbox checked={arquivoUnico} className="pointer-events-none" tabIndex={-1} />
                <span>Arquivo único</span>
                <span className="ml-auto text-xs text-muted-foreground">
                  {arquivoUnico ? "1 PDF com todos" : "1 PDF por técnico"}
                </span>
              </div>
            )}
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

          {tipo === "tecnico" && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground uppercase tracking-wide">
                Técnicos {tecsSelecionados.length > 0 && `(${tecsSelecionados.length})`}
              </Label>
              <button
                type="button"
                className="text-xs text-muted-foreground hover:text-foreground"
                onClick={() => setTecsSelecionados(todosChecked ? [] : tecsAtivos.map(t => t.id))}
              >
                {todosChecked ? "Desmarcar todos" : "Marcar todos"}
              </button>
            </div>

            <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
              {tecsAtivos.map(tec => (
                <div
                  key={tec.id}
                  role="button"
                  className={cn(
                    "flex items-center gap-2.5 px-3 py-2 rounded-lg cursor-pointer border transition-colors",
                    tecsSelecionados.includes(tec.id) ? "border-primary/40 bg-secondary/60" : "border-border hover:bg-secondary/40"
                  )}
                  onClick={() => toggleTec(tec.id)}
                >
                  <Checkbox checked={tecsSelecionados.includes(tec.id)} className="pointer-events-none" tabIndex={-1} />
                  <div>
                    <p className="text-sm font-medium leading-none">{tec.nome}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{tec.horarioPadrao}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          )}

          {tipo === "tecnico" && (formato === "png" || (formato === "pdf" && !arquivoUnico)) && tecsSelecionados.length > 1 && (
            <p className="text-xs text-muted-foreground">
              Vai baixar um arquivo por técnico, um depois do outro. Se o navegador perguntar, permita vários downloads.
            </p>
          )}

          <Button className="w-full" onClick={handleExportar} disabled={!escala || (tipo === "tecnico" && tecsSelecionados.length === 0) || loading || loadingEscala}>
            <Download className="w-4 h-4 mr-2" />
            {loading
              ? progresso ? `Gerando ${progresso.atual} de ${progresso.total}...` : "Gerando..."
              : tipo === "geral"
                ? `Exportar escala geral (${formato === "excel" ? "XLSX" : formato.toUpperCase()})`
              : formato === "excel"
                ? "Exportar XLSX"
                : formato === "pdf"
                  ? arquivoUnico || tecsSelecionados.length === 1 ? "Exportar PDF" : `Exportar ${tecsSelecionados.length} PDFs`
                  : tecsSelecionados.length > 1 ? `Exportar ${tecsSelecionados.length} imagens` : "Exportar imagem"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}