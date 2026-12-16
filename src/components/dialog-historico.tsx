import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { History, Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import { NOMES_MES } from "@/lib/datas";

type Versao = { id: number; salvo_em: string; dias: number; excluido: boolean };

/** Versões salvas automaticamente da escala do mês (uma a cada pausa de 5 min) */
export function DialogHistorico({
  open,
  onOpenChange,
  ano,
  mes,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  ano: number;
  mes: number;
}) {
  const qc = useQueryClient();
  const [restaurando, setRestaurando] = useState<number | null>(null);
  const [confirmar, setConfirmar] = useState<Versao | null>(null);

  const { data: versoes = [], isLoading } = useQuery({
    queryKey: ["historico", ano, mes],
    enabled: open,
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("versoes_escala", { p_ano: ano, p_mes: mes });
      if (error) throw error;
      return (data ?? []) as Versao[];
    },
  });

  const restaurar = async (v: Versao) => {
    setRestaurando(v.id);
    const { error } = await supabase.rpc("restaurar_escala", { p_id: v.id });
    setRestaurando(null);
    setConfirmar(null);
    if (error) {
      toast.error("Não foi possível restaurar", { description: error.message });
      return;
    }
    await qc.invalidateQueries({ queryKey: ["escala", ano, mes] });
    await qc.invalidateQueries({ queryKey: ["historico", ano, mes] });
    toast.success("Versão restaurada", { description: "A versão de antes também ficou salva no histórico." });
    onOpenChange(false);
  };

  const fmt = (iso: string) =>
    new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-md overflow-y-auto scrollbar-thin">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="h-4 w-4" /> Histórico de {NOMES_MES[mes - 1]} {ano}
          </DialogTitle>
          <DialogDescription>
            O sistema guarda uma versão a cada vez que você mexe e para por 5 minutos. As versões ficam guardadas por 180 dias.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : versoes.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma versão salva ainda.</p>
        ) : (
          <div className="divide-y divide-border rounded-lg border">
            {versoes.map((v, i) => (
              <div key={v.id} className="flex items-center gap-3 px-3 py-2.5">
                <div className="flex-1">
                  <div className="text-sm font-medium tabular-nums">{fmt(v.salvo_em)}</div>
                  <div className="text-xs text-muted-foreground">
                    {v.excluido ? "Antes de apagar a escala" : i === 0 ? "Versão atual" : `${v.dias} dias preenchidos`}
                  </div>
                </div>
                {confirmar?.id === v.id ? (
                  <div className="flex items-center gap-1">
                    <Button size="sm" className="h-7 px-2 text-xs" disabled={restaurando !== null} onClick={() => restaurar(v)}>
                      {restaurando === v.id ? <Loader2 className="h-3 w-3 animate-spin" /> : "Sim, restaurar"}
                    </Button>
                    <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setConfirmar(null)}>
                      Não
                    </Button>
                  </div>
                ) : (
                  (i > 0 || v.excluido) && (
                    <Button size="sm" variant="outline" className="h-7 gap-1 px-2 text-xs" onClick={() => setConfirmar(v)}>
                      <RotateCcw className="h-3 w-3" /> Restaurar
                    </Button>
                  )
                )}
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
