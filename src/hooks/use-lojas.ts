import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { addLoja, apagarLoja, getLojas, renomearLoja } from "@/lib/storage";
import { Tecnico } from "@/lib/types";

export function useLojas() {
  const qc = useQueryClient();
  const { data: lojas = [], isLoading } = useQuery({ queryKey: ["lojas"], queryFn: getLojas, staleTime: 60_000 });

  const depois = () => {
    qc.invalidateQueries({ queryKey: ["lojas"] });
    qc.invalidateQueries({ queryKey: ["tecnicos"] });
    qc.invalidateQueries({ queryKey: ["escala"] });
  };
  const erro = (e: Error) => toast.error(e.message);

  const adicionar = useMutation({ mutationFn: addLoja, onSuccess: depois, onError: erro });
  const renomear = useMutation({
    mutationFn: (v: { id: string; antigo: string; novo: string; tecnicos: Tecnico[] }) =>
      renomearLoja(v.id, v.antigo, v.novo, v.tecnicos),
    onSuccess: depois,
    onError: erro,
  });
  const apagar = useMutation({
    mutationFn: (v: { id: string; nome: string; tecnicos: Tecnico[] }) => apagarLoja(v.id, v.nome, v.tecnicos),
    onSuccess: depois,
    onError: erro,
  });

  return {
    lojas,
    nomes: lojas.map((l) => l.nome),
    isLoading,
    adicionar: adicionar.mutateAsync,
    renomear: renomear.mutate,
    apagar: apagar.mutate,
  };
}
