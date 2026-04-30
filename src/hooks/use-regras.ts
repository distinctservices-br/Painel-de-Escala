import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { RegrasConfig } from "@/lib/types";
import { getRegras, saveRegras } from "@/lib/storage";
import { toast } from "sonner";

export function useRegras() {
  const queryClient = useQueryClient();

  const { data: regras, isLoading } = useQuery({
    queryKey: ["regras"],
    queryFn: getRegras,
  });

  const mutation = useMutation({
    mutationFn: saveRegras,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["regras"] });
      toast.success("Regras salvas com sucesso");
    },
    onError: (error: any) => {
      toast.error("Erro ao salvar regras", { description: error.message });
    }
  });

  return {
    regras,
    isLoading,
    salvarRegras: mutation.mutate
  };
}