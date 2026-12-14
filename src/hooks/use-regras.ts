import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { RegrasConfig, REGRAS_PADRAO } from "@/lib/types";
import { getRegras, saveRegras } from "@/lib/storage";
import { toast } from "sonner";

export function useRegras() {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["regras"],
    queryFn: getRegras,
    staleTime: 60_000,
  });

  const mutation = useMutation({
    mutationFn: saveRegras,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["regras"] });
      toast.success("Regras salvas");
    },
    onError: (error: Error) => {
      toast.error("Erro ao salvar regras", { description: error.message });
    },
  });

  return {
    regras: data ?? REGRAS_PADRAO,
    carregou: !!data,
    isLoading,
    salvarRegras: mutation.mutate,
    salvando: mutation.isPending,
  };
}
