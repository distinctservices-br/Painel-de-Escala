import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Tecnico } from "@/lib/types";
import { getTecnicos, saveTecnico, deleteTecnico, reordenarTecnicos } from "@/lib/storage";
import { toast } from "sonner";

export function useTecnicos() {
  const queryClient = useQueryClient();

  const { data: tecnicos = [], isLoading } = useQuery({
    queryKey: ["tecnicos"],
    queryFn: getTecnicos,
  });

  const invalidar = () => queryClient.invalidateQueries({ queryKey: ["tecnicos"] });

  const upsertMutation = useMutation({
    mutationFn: saveTecnico,
    onMutate: async (t) => {
      // Atualiza a tela na hora quando é edição
      if (!t.id) return;
      const anteriores = queryClient.getQueryData<Tecnico[]>(["tecnicos"]);
      queryClient.setQueryData<Tecnico[]>(["tecnicos"], (old) =>
        old?.map((x) => (x.id === t.id ? { ...x, ...t } : x))
      );
      return { anteriores };
    },
    onSuccess: invalidar,
    onError: (error: Error, _t, ctx) => {
      if (ctx?.anteriores) queryClient.setQueryData(["tecnicos"], ctx.anteriores);
      toast.error("Erro ao salvar técnico", { description: error.message });
    },
  });

  const removeMutation = useMutation({
    mutationFn: deleteTecnico,
    onSuccess: invalidar,
    onError: (error: Error) => toast.error("Erro ao remover técnico", { description: error.message }),
  });

  const reorderMutation = useMutation({
    mutationFn: reordenarTecnicos,
    onMutate: (ids) => {
      queryClient.setQueryData<Tecnico[]>(["tecnicos"], (old) =>
        old ? [...old].sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)) : old
      );
    },
    onSettled: invalidar,
  });

  return {
    tecnicos,
    isLoading,
    upsert: upsertMutation.mutate,
    remove: removeMutation.mutate,
    reordenar: reorderMutation.mutate,
  };
}
