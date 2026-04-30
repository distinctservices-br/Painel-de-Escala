import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Tecnico } from "@/lib/types";
import { getTecnicos, saveTecnico, deleteTecnico } from "@/lib/storage";
import { toast } from "sonner";

export function useTecnicos() {
  const queryClient = useQueryClient();

  const { data: tecnicos = [], isLoading } = useQuery({
    queryKey: ["tecnicos"],
    queryFn: getTecnicos,
  });

  const upsertMutation = useMutation({
    mutationFn: saveTecnico,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tecnicos"] });
    },
    onError: (error: any) => {
      toast.error("Erro ao salvar técnico", { description: error.message });
    }
  });

  const removeMutation = useMutation({
    mutationFn: deleteTecnico,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tecnicos"] });
    },
    onError: (error: any) => {
      toast.error("Erro ao remover técnico", { description: error.message });
    }
  });

  return { 
    tecnicos, 
    isLoading,
    upsert: upsertMutation.mutate, 
    remove: removeMutation.mutate 
  };
}