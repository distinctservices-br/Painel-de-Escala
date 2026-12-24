import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { addFerias, apagarFerias, getFerias } from "@/lib/storage";

export function useFerias() {
  const qc = useQueryClient();
  const { data: ferias = [], isLoading } = useQuery({ queryKey: ["ferias"], queryFn: getFerias, staleTime: 60_000 });
  const depois = () => {
    qc.invalidateQueries({ queryKey: ["ferias"] });
    qc.invalidateQueries({ queryKey: ["escala"] });
  };
  const erro = (e: Error) => toast.error(e.message);
  const adicionar = useMutation({ mutationFn: addFerias, onSuccess: depois, onError: erro });
  const apagar = useMutation({ mutationFn: apagarFerias, onSuccess: depois, onError: erro });
  return {
    ferias,
    isLoading,
    adicionar: adicionar.mutateAsync,
    salvando: adicionar.isPending,
    apagar: apagar.mutate,
  };
}
