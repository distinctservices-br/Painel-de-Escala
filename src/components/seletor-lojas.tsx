import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Lista de lojas com busca e caixas de marcar */
export function SeletorLojas({
  opcoes,
  selecionadas,
  onToggle,
  destaque = [],
  alturaMax = "max-h-48",
  vazio = "Nenhuma loja cadastrada. Cadastre em Configurações > Lojas.",
}: {
  opcoes: string[];
  selecionadas: string[];
  onToggle: (loja: string) => void;
  /** Lojas mostradas primeiro (ex.: as do técnico) */
  destaque?: string[];
  alturaMax?: string;
  vazio?: string;
}) {
  const [busca, setBusca] = useState("");
  const lista = useMemo(() => {
    const todas = Array.from(new Set([...destaque, ...selecionadas, ...opcoes]));
    const b = busca.trim().toLowerCase();
    const filtradas = b ? todas.filter((l) => l.toLowerCase().includes(b)) : todas;
    const peso = (l: string) => (selecionadas.includes(l) ? 0 : destaque.includes(l) ? 1 : 2);
    return filtradas.sort((a, z) => peso(a) - peso(z) || a.localeCompare(z, "pt-BR"));
  }, [opcoes, selecionadas, destaque, busca]);

  if (opcoes.length === 0 && selecionadas.length === 0) {
    return <p className="text-xs text-muted-foreground">{vazio}</p>;
  }

  return (
    <div className="space-y-1.5">
      <div className="relative">
        <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Pesquisar loja"
          maxLength={60}
          className="h-8 pl-7 text-xs"
        />
      </div>
      <div className={cn("space-y-0.5 overflow-y-auto rounded-md border p-1 scrollbar-thin", alturaMax)}>
        {lista.length === 0 && <p className="px-2 py-1.5 text-xs text-muted-foreground">Nenhuma loja encontrada</p>}
        {lista.map((l) => {
          const marcada = selecionadas.includes(l);
          const foraDaLista = !opcoes.includes(l);
          return (
            <button
              type="button"
              key={l}
              onClick={() => onToggle(l)}
              className={cn(
                "flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs hover:bg-secondary",
                marcada && "font-medium"
              )}
            >
              <Checkbox checked={marcada} className="pointer-events-none" tabIndex={-1} />
              <span className="flex-1 truncate">{l}</span>
              {foraDaLista && <span className="text-[10px] text-amber-600 dark:text-amber-400">fora da lista</span>}
              {!foraDaLista && destaque.includes(l) && !marcada && (
                <span className="text-[10px] text-muted-foreground">do técnico</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
