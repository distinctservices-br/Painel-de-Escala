import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { EscalaMensal, CelulaEscala } from "@/lib/types";
import { getEscala, saveEscala } from "@/lib/storage";
import { toast } from "sonner";
import { useCallback } from "react";

export function useEscala(ano: number, mes: number) {
  const queryClient = useQueryClient();

  const { data: escala = null, isLoading } = useQuery({
    queryKey: ["escala", ano, mes],
    queryFn: () => getEscala(ano, mes),
  });

  const saveMutation = useMutation({
    mutationFn: saveEscala,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["escala", ano, mes] });
    },
    onError: (error: any) => {
      toast.error("Erro ao salvar escala", { description: error.message });
    }
  });

  const atualizarCelula = (tecId: string, dia: number, patch: Partial<CelulaEscala>) => {
    if (!escala) return;
    const key = `${tecId}:${dia}`;
    const atual = escala.celulas[key] ?? { status: "trabalho" };
    const nova: EscalaMensal = {
      ...escala,
      celulas: { ...escala.celulas, [key]: { ...atual, ...patch } },
    };
    saveMutation.mutate(nova);
  };

  const atualizarLojas = useCallback((tecId: string, dia: number, novasLojas: string[]) => {
    if (!escala) return;
    const key = `${tecId}:${dia}`;
    const atual = escala.celulas[key] ?? { status: "trabalho" };
    const novaCelula: CelulaEscala = {
      ...atual,
      lojasOverride: novasLojas.length > 0 ? novasLojas : null,
    };
    const novaEscala: EscalaMensal = {
      ...escala,
      celulas: { ...escala.celulas, [key]: novaCelula },
    };
    saveMutation.mutate(novaEscala);
  }, [escala, saveMutation]);

  const atualizarHorario = useCallback((tecId: string, dia: number, novoHorario: string | null) => {
    if (!escala) return;
    const key = `${tecId}:${dia}`;
    const atual = escala.celulas[key] ?? { status: "trabalho" };
    const novaCelula: CelulaEscala = {
      ...atual,
      horarioOverride: novoHorario,
    };
    const novaEscala: EscalaMensal = {
      ...escala,
      celulas: { ...escala.celulas, [key]: novaCelula },
    };
    saveMutation.mutate(novaEscala);
  }, [escala, saveMutation]);

  const atualizarHorarioExaustao = useCallback((tecId: string, dia: number, novoHorario: string | null) => {
    if (!escala) return;
    const key = `${tecId}:${dia}`;
    const atual = escala.celulas[key] ?? { status: "trabalho" };
    const novaCelula: CelulaEscala = {
      ...atual,
      horarioExaustaoOverride: novoHorario,
    };
    const novaEscala: EscalaMensal = {
      ...escala,
      celulas: { ...escala.celulas, [key]: novaCelula },
    };
    saveMutation.mutate(novaEscala);
  }, [escala, saveMutation]);

  return { 
    escala, 
    isLoading,
    substituirEscala: saveMutation.mutate, 
    atualizarCelula,
    atualizarLojas,
    atualizarHorario,
    atualizarHorarioExaustao
  };
}