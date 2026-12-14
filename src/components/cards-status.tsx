import { CalendarCheck2, CheckCircle2, AlertTriangle, Flame, Sun } from "lucide-react";
import { EscalaMensal, RegrasConfig, Tecnico } from "@/lib/types";
import { primeiroDia5x2 } from "@/lib/datas";
import { fdsCompletosDeFolga, maiorSequencia, ValidationIssue } from "@/lib/validador";
import { cn } from "@/lib/utils";
import { entradaCurta } from "@/lib/horarios";

function Card({
  titulo,
  icone,
  ok,
  valor,
  detalhe,
}: {
  titulo: string;
  icone: React.ReactNode;
  ok?: boolean;
  valor: React.ReactNode;
  detalhe?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{titulo}</span>
        {ok === undefined ? icone : ok ? <CheckCircle2 className="h-4 w-4 text-status-ok" /> : <AlertTriangle className="h-4 w-4 text-destructive" />}
      </div>
      <div className="mt-2 text-lg font-semibold tabular-nums">{valor}</div>
      {detalhe && <div className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{detalhe}</div>}
    </div>
  );
}

export function CardsStatus({
  escala,
  tecnicos,
  regras,
  issues,
}: {
  escala: EscalaMensal;
  tecnicos: Tecnico[];
  regras: RegrasConfig;
  issues: ValidationIssue[];
}) {
  const ativos = tecnicos.filter((t) => t.ativo);
  const primeiro = primeiroDia5x2(escala.ano, escala.mes, regras.dataInicio5x2) ?? 1;

  const falhasCobertura = issues.filter((i) => i.tipo === "cobertura-fds" || i.tipo === "turno-fds");
  const falhas5x2 = issues.filter((i) => i.tipo === "folgas-semana" || i.tipo === "sequencia");
  const tecs5x2ComErro = new Set(falhas5x2.map((i) => i.tecnicoRelacionado));

  const comFds = ativos.filter((t) => t.trabalhaFds);
  const semFdsCompleto = comFds.filter((t) => fdsCompletosDeFolga(escala, t.id, primeiro) < Math.max(1, regras.minFdsCompletoFolga));

  let maiorSeq = 0;
  let donoSeq = "";
  for (const t of ativos) {
    const s = maiorSequencia(escala, t.id, primeiro);
    if (s > maiorSeq) {
      maiorSeq = s;
      donoSeq = t.nome;
    }
  }

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Card
        titulo="Cobertura no fim de semana"
        icone={<Sun className="h-4 w-4" />}
        ok={falhasCobertura.length === 0}
        valor={falhasCobertura.length === 0 ? "Tudo coberto" : `${falhasCobertura.length} ${falhasCobertura.length === 1 ? "dia" : "dias"} com falta`}
        detalhe={`Mínimo ${regras.minTrabalhandoFimSemana} por dia, entrando às ${entradaCurta(regras.turnoFdsA)} e às ${entradaCurta(regras.turnoFdsB)}`}
      />
      <Card
        titulo="Escala 5x2"
        icone={<CalendarCheck2 className="h-4 w-4" />}
        ok={tecs5x2ComErro.size === 0}
        valor={tecs5x2ComErro.size === 0 ? "Todos certos" : `${tecs5x2ComErro.size} com problema`}
        detalhe="2 folgas seguidas por semana"
      />
      <Card
        titulo="Fim de semana completo de folga"
        icone={<CalendarCheck2 className="h-4 w-4" />}
        valor={
          <span>
            {comFds.length - semFdsCompleto.length}
            <span className="text-sm font-normal text-muted-foreground"> de {comFds.length} técnicos</span>
          </span>
        }
        detalhe={semFdsCompleto.length ? `Sem: ${semFdsCompleto.map((t) => t.nome).join(", ")}` : "Todos têm pelo menos um"}
      />
      <Card
        titulo="Maior sequência trabalhando"
        icone={<Flame className={cn("h-4 w-4", maiorSeq > regras.maxDiasConsecutivos && "text-destructive")} />}
        valor={
          <span className={cn(maiorSeq > regras.maxDiasConsecutivos && "text-destructive")}>
            {maiorSeq} <span className="text-sm font-normal text-muted-foreground">dias</span>
          </span>
        }
        detalhe={donoSeq ? `${donoSeq} · máximo ${regras.maxDiasConsecutivos}` : undefined}
      />
    </div>
  );
}
