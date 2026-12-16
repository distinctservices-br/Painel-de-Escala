import { useCallback, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CelulaEscala, EscalaMensal } from "@/lib/types";
import { deleteEscala, getEscala, saveEscala } from "@/lib/storage";

/**
 * Escala do mês com atualização imediata na tela (otimista).
 * Os salvamentos vão em fila, sempre com o estado mais recente,
 * para que cliques rápidos não se percam.
 */
export function useEscala(ano: number, mes: number) {
  const queryClient = useQueryClient();
  const key = ["escala", ano, mes];
  const fila = useRef<Promise<unknown>>(Promise.resolve());
  const [salvando, setSalvando] = useState(0);

  const { data: escala = null, isLoading } = useQuery({
    queryKey: key,
    queryFn: () => getEscala(ano, mes),
  });

  const persistir = useCallback(
    (nova: EscalaMensal) => {
      queryClient.setQueryData(["escala", nova.ano, nova.mes], nova);
      setSalvando((n) => n + 1);
      fila.current = fila.current
        .then(() => {
          // salva sempre o estado mais novo do cache
          const atual = queryClient.getQueryData<EscalaMensal>(["escala", nova.ano, nova.mes]) ?? nova;
          return saveEscala(atual);
        })
        .catch((error: Error) => {
          toast.error("Erro ao salvar a escala", { description: error.message });
          queryClient.invalidateQueries({ queryKey: ["escala", nova.ano, nova.mes] });
        })
        .finally(() => setSalvando((n) => n - 1));
    },
    [queryClient]
  );

  const atualizarCelula = useCallback(
    (tecId: string, dia: number, patch: Partial<CelulaEscala>) => {
      // Se o mês ainda não tem escala (ex.: dias do mês seguinte), cria uma vazia
      const atual = queryClient.getQueryData<EscalaMensal | null>(["escala", ano, mes]) ?? { ano, mes, celulas: {} };
      const k = `${tecId}:${dia}`;
      const base = atual.celulas[k] ?? { status: "trabalho" as const };
      persistir({ ...atual, celulas: { ...atual.celulas, [k]: { ...base, ...patch } } });
    },
    [queryClient, ano, mes, persistir]
  );

  const limpar = useCallback(async () => {
    await fila.current;
    await deleteEscala(ano, mes);
    queryClient.setQueryData(["escala", ano, mes], null);
  }, [ano, mes, queryClient]);

  return {
    escala,
    isLoading,
    salvando: salvando > 0,
    substituirEscala: persistir,
    atualizarCelula,
    limpar,
  };
}
