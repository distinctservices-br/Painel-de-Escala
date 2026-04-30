import { useCallback, useEffect, useState } from "react";
import { EscalaMensal, CelulaEscala } from "@/lib/types";
import { getEscala, saveEscala } from "@/lib/storage";

export function useEscala(ano: number, mes: number) {
  const [escala, setEscala] = useState<EscalaMensal | null>(() =>
    getEscala(ano, mes)
  );

  useEffect(() => {
    setEscala(getEscala(ano, mes));
  }, [ano, mes]);

  const substituirEscala = useCallback((nova: EscalaMensal) => {
    saveEscala(nova);
    setEscala(nova);
  }, []);

  const atualizarCelula = useCallback(
    (tecId: string, dia: number, patch: Partial<CelulaEscala>) => {
      setEscala((prev) => {
        const base: EscalaMensal =
          prev ?? { ano, mes, celulas: {} };
        const key = `${tecId}:${dia}`;
        const atual = base.celulas[key] ?? { status: "trabalho" };
        const nova: EscalaMensal = {
          ...base,
          celulas: { ...base.celulas, [key]: { ...atual, ...patch } },
        };
        saveEscala(nova);
        return nova;
      });
    },
    [ano, mes]
  );

  return { escala, substituirEscala, atualizarCelula, setEscala };
}
