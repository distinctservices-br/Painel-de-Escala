import { AlertTriangle } from "lucide-react";
import { ValidationIssue } from "@/lib/validador";

export function BannerAlertas({ issues }: { issues: ValidationIssue[] }) {
  if (issues.length === 0) return null;
  return (
    <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 animate-fade-in">
      <div className="mb-2 flex items-center gap-2 text-sm font-medium text-destructive">
        <AlertTriangle className="h-4 w-4" />
        Atenção — regras não cumpridas
      </div>
      <ul className="space-y-1 text-sm text-foreground/80">
        {issues.map((i, idx) => (
          <li key={idx} className="flex gap-2">
            <span className="text-destructive">•</span>
            <span>{i.mensagem}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
