import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { DateRange } from "react-day-picker";
import { ptBR } from "date-fns/locale";
import { ArrowLeft, Loader2, Palmtree, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ThemeToggle } from "@/components/theme-toggle";
import { useTecnicos } from "@/hooks/use-tecnicos";
import { useFerias } from "@/hooks/use-ferias";
import { Ferias as FeriasT } from "@/lib/types";

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const br = (s: string) => s.split("-").reverse().join("/");
const dias = (a: string, b: string) =>
  Math.round((new Date(b + "T12:00").getTime() - new Date(a + "T12:00").getTime()) / 86400000) + 1;

export default function Ferias() {
  const { tecnicos } = useTecnicos();
  const { ferias, isLoading, adicionar, salvando, apagar } = useFerias();
  const ativos = tecnicos.filter((t) => t.ativo);
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);

  const [tecId, setTecId] = useState<string>("");
  const [mesVisto, setMesVisto] = useState<Date>(new Date(hoje.getFullYear(), hoje.getMonth(), 1));
  const [periodo, setPeriodo] = useState<DateRange | undefined>();
  const [remover, setRemover] = useState<FeriasT | null>(null);

  const nome = (id: string) => tecnicos.find((t) => t.id === id)?.nome ?? "Técnico";

  // Dias já em férias do técnico escolhido (para mostrar no calendário)
  const jaMarcados = useMemo(
    () =>
      ferias
        .filter((f) => f.tecnicoId === tecId)
        .map((f) => ({ from: new Date(f.inicio + "T12:00"), to: new Date(f.fim + "T12:00") })),
    [ferias, tecId]
  );

  const salvar = async () => {
    if (!tecId || !periodo?.from) return;
    const inicio = iso(periodo.from);
    const fim = iso(periodo.to ?? periodo.from);
    const choca = ferias.some((f) => f.tecnicoId === tecId && f.inicio <= fim && inicio <= f.fim);
    if (choca) {
      toast.error("Esse técnico já tem férias nesse período");
      return;
    }
    if (dias(inicio, fim) > 91) {
      toast.error("O período passa de 90 dias");
      return;
    }
    await adicionar({ tecnicoId: tecId, inicio, fim });
    toast.success(`Férias de ${nome(tecId)} lançadas: ${br(inicio)} a ${br(fim)}`);
    setPeriodo(undefined);
  };

  const anos = [hoje.getFullYear(), hoje.getFullYear() + 1];
  const meses = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" asChild className="h-9 w-9" aria-label="Voltar">
              <Link to="/">
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
            <h1 className="text-sm font-semibold">Lançar férias</h1>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl gap-6 px-4 py-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="space-y-4 rounded-lg border border-border bg-card p-4">
          <div className="space-y-1.5">
            <Label>Técnico</Label>
            <Select value={tecId} onValueChange={(v) => { setTecId(v); setPeriodo(undefined); }}>
              <SelectTrigger>
                <SelectValue placeholder="Escolha o técnico" />
              </SelectTrigger>
              <SelectContent>
                {ativos.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Mês</Label>
              <Select
                value={String(mesVisto.getMonth())}
                onValueChange={(v) => setMesVisto(new Date(mesVisto.getFullYear(), Number(v), 1))}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {meses.map((m, i) => (
                    <SelectItem key={m} value={String(i)}>{m}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Ano</Label>
              <Select
                value={String(mesVisto.getFullYear())}
                onValueChange={(v) => setMesVisto(new Date(Number(v), mesVisto.getMonth(), 1))}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {anos.map((a) => (
                    <SelectItem key={a} value={String(a)}>{a}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Dias de férias (clique no primeiro e no último dia)</Label>
            <div className="flex justify-center rounded-md border border-border">
              <Calendar
                mode="range"
                locale={ptBR}
                month={mesVisto}
                onMonthChange={setMesVisto}
                selected={periodo}
                onSelect={setPeriodo}
                disabled={[{ before: hoje }, ...jaMarcados]}
                modifiers={{ ferias: jaMarcados }}
                modifiersClassNames={{ ferias: "bg-status-ferias-bg text-status-ferias-fg" }}
                numberOfMonths={1}
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              {periodo?.from
                ? `${br(iso(periodo.from))} a ${br(iso(periodo.to ?? periodo.from))} · ${dias(iso(periodo.from), iso(periodo.to ?? periodo.from))} dia(s)`
                : "Nenhum dia escolhido"}
            </p>
            <Button onClick={salvar} disabled={!tecId || !periodo?.from || salvando}>
              {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Palmtree className="h-4 w-4" />}
              Lançar férias
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Nesses dias o técnico não entra na escala. Ele volta trabalhando, sem folga no dia da volta.
            Quando passa o último dia, as férias somem desta lista sozinhas.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-sm font-semibold">Férias lançadas</h2>
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          ) : ferias.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma férias em andamento ou marcada.</p>
          ) : (
            <ul className="space-y-2">
              {ferias.map((f) => (
                <li key={f.id} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{nome(f.tecnicoId)}</p>
                    <p className="text-xs text-muted-foreground">
                      {br(f.inicio)} a {br(f.fim)} · {dias(f.inicio, f.fim)} dia(s)
                    </p>
                  </div>
                  <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Remover férias" onClick={() => setRemover(f)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>

      <AlertDialog open={!!remover} onOpenChange={(o) => !o && setRemover(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover férias?</AlertDialogTitle>
            <AlertDialogDescription>
              {remover && `${nome(remover.tecnicoId)}, ${br(remover.inicio)} a ${br(remover.fim)}. `}
              Os dias que ainda não passaram voltam como dia de trabalho na escala. Revise depois.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (remover) apagar(remover); setRemover(null); }}>Remover</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
