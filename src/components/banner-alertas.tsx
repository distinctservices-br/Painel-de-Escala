import { useState } from "react";
import { AlertTriangle, ChevronDown, Info } from "lucide-react";
import { ValidationIssue } from "@/lib/validador";
import { cn } from "@/lib/utils";

export function BannerAlertas({ issues }: { issues: ValidationIssue[] }) {
  const erros = issues.filter((i) => i.severidade === "erro");
  const avisos = issues.filter((i) => i.severidade === "aviso");
  if (issues.length === 0) return null;

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {erros.length > 0 && <Bloco tipo="erro" titulo={`${erros.length} regra(s) não cumprida(s)`} itens={erros} />}
      {avisos.length > 0 && <Bloco tipo="aviso" titulo={`${avisos.length} ponto(s) de atenção`} itens={avisos} />}
    </div>
  );
}

function Bloco({ tipo, titulo, itens }: { tipo: "erro" | "aviso"; titulo: string; itens: ValidationIssue[] }) {
  const [aberto, setAberto] = useState(tipo === "erro");
  const erro = tipo === "erro";
  return (
    <div className={cn("rounded-xl border p-4", erro ? "border-destructive/30 bg-destructive/5" : "border-amber-500/30 bg-amber-500/5")}>
      <button type="button" onClick={() => setAberto(!aberto)} className="flex w-full items-center gap-2 text-left text-sm font-medium">
        {erro ? <AlertTriangle className="h-4 w-4 text-destructive" /> : <Info className="h-4 w-4 text-amber-600 dark:text-amber-400" />}
        <span className={erro ? "text-destructive" : "text-amber-700 dark:text-amber-300"}>{titulo}</span>
        <ChevronDown className={cn("ml-auto h-4 w-4 text-muted-foreground transition-transform", aberto && "rotate-180")} />
      </button>
      {aberto && (
        <ul className="mt-2 space-y-1 text-sm text-foreground/80">
          {itens.map((i, idx) => (
            <li key={idx}>{i.mensagem}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
