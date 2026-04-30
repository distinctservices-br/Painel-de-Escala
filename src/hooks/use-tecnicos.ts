import { useCallback, useEffect, useState } from "react";
import { Tecnico } from "@/lib/types";
import { getTecnicos, saveTecnicos } from "@/lib/storage";

export function useTecnicos() {
  const [tecnicos, setTecnicos] = useState<Tecnico[]>(() => getTecnicos());

  useEffect(() => {
    const onStorage = () => setTecnicos(getTecnicos());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const upsert = useCallback((t: Tecnico) => {
    setTecnicos((prev) => {
      const exists = prev.some((p) => p.id === t.id);
      const next = exists ? prev.map((p) => (p.id === t.id ? t : p)) : [...prev, t];
      saveTecnicos(next);
      return next;
    });
  }, []);

  const remove = useCallback((id: string) => {
    setTecnicos((prev) => {
      const next = prev.filter((p) => p.id !== id);
      saveTecnicos(next);
      return next;
    });
  }, []);

  const replaceAll = useCallback((arr: Tecnico[]) => {
    saveTecnicos(arr);
    setTecnicos(arr);
  }, []);

  return { tecnicos, upsert, remove, replaceAll };
}
