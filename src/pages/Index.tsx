import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CalendarOff, Download, Palmtree, History, Loader2, LogOut, Settings, Shuffle, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { NavegacaoMes } from "@/components/navegacao-mes";
import { CardsStatus } from "@/components/cards-status";
import { EscalaTabela } from "@/components/escala-tabela";
import { PainelTecnico } from "@/components/painel-tecnico";
import { BannerAlertas } from "@/components/banner-alertas";
import { DialogGerar } from "@/components/dialog-gerar";
import { DialogExportar } from "@/components/dialog-exportar";
import { DialogHistorico } from "@/components/dialog-historico";
import { useEscala } from "@/hooks/use-escala";
import { useTecnicos } from "@/hooks/use-tecnicos";
import { useRegras } from "@/hooks/use-regras";
import { useFerias } from "@/hooks/use-ferias";
import { useKeyboardShortcuts } from "@/hooks/use-keyboard-shortcuts";
import { gerarEscala } from "@/lib/gerador-escala";
import { validarEscala } from "@/lib/validador";
import { getEscala, getEscalaAnterior } from "@/lib/storage";
import { formatarDataCurta, NOMES_MES, primeiroDia5x2 } from "@/lib/datas";
import { entradaCurta } from "@/lib/horarios";
import { supabase } from "@/lib/supabase";

const Index = () => {
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();
  const hoje = new Date();
  const ano = parseInt(params.get("ano") || String(hoje.getFullYear()), 10);
  const mes = parseInt(params.get("mes") || String(hoje.getMonth() + 1), 10);

  const { tecnicos, isLoading: loadingTecs } = useTecnicos();
  const { escala, substituirEscala, atualizarCelula, limpar, salvando, isLoading: loadingEscala } = useEscala(ano, mes);
  // Mês seguinte: os dias que fecham a última semana aparecem e são editados aqui também
  const anoProx = mes === 12 ? ano + 1 : ano;
  const mesProx = mes === 12 ? 1 : mes + 1;
  const proxima = useEscala(anoProx, mesProx);
  const { regras, isLoading: loadingRegras } = useRegras();
  const { ferias } = useFerias();

  const [dialogGerarOpen, setDialogGerarOpen] = useState(false);
  const [dialogExportarOpen, setDialogExportarOpen] = useState(false);
  const [dialogLimparOpen, setDialogLimparOpen] = useState(false);
  const [dialogOutraOpen, setDialogOutraOpen] = useState(false);
  const [dialogHistoricoOpen, setDialogHistoricoOpen] = useState(false);
  const [tecSelecionado, setTecSelecionado] = useState<string | null>(null);
  const [gerando, setGerando] = useState(false);

  const setMes = useCallback(
    (novoAno: number, novoMes: number) => {
      const next = new URLSearchParams(params);
      next.set("ano", String(novoAno));
      next.set("mes", String(novoMes));
      setParams(next, { replace: true });
    },
    [params, setParams]
  );

  const atalhos = useMemo(
    () => ({
      ArrowLeft: () => (mes === 1 ? setMes(ano - 1, 12) : setMes(ano, mes - 1)),
      ArrowRight: () => (mes === 12 ? setMes(ano + 1, 1) : setMes(ano, mes + 1)),
    }),
    [ano, mes, setMes]
  );
  useKeyboardShortcuts(atalhos);

  // Carrega antes o mês anterior e o próximo, para trocar de mês sem esperar
  useEffect(() => {
    const ant = mes === 1 ? [ano - 1, 12] : [ano, mes - 1];
    const prox = mes === 12 ? [ano + 1, 1] : [ano, mes + 1];
    for (const [a, m] of [ant, prox]) {
      queryClient.prefetchQuery({ queryKey: ["escala", a, m], queryFn: () => getEscala(a, m), staleTime: 60_000 });
    }
  }, [ano, mes, queryClient]);

  const issues = useMemo(() => (escala ? validarEscala(escala, tecnicos, regras) : []), [escala, tecnicos, regras]);

  const primeiro = primeiroDia5x2(ano, mes, regras.dataInicio5x2);
  const antesDa5x2 = primeiro === null;

  const executarGeracao = async () => {
    setGerando(true);
    // deixa a tela mostrar o "gerando" antes do cálculo
    await new Promise((r) => setTimeout(r, 30));
    try {
      const anterior = escala;
      const escalaAnterior = await getEscalaAnterior(ano, mes);
      const escalaProxima = (await getEscala(anoProx, mesProx)) ?? null;
      const { escala: nova, temViolacao, celulasProximo } = gerarEscala({
        ano,
        mes,
        tecnicos,
        regras,
        escalaAnterior,
        escalaAtual: escala,
        escalaProxima,
        ferias,
        seed: escala ? Math.floor(Math.random() * 1e6) + 2 : 1,
      });
      substituirEscala(nova);
      // Dias do mês seguinte que fecham a semana (só os que ainda não existiam)
      const novosProx = Object.keys(celulasProximo).length > 0;
      if (novosProx) {
        const base = escalaProxima ?? { ano: anoProx, mes: mesProx, celulas: {} };
        proxima.substituirEscala({ ...base, celulas: { ...base.celulas, ...celulasProximo } });
      }
      const desfazer = anterior
        ? {
            label: "Desfazer",
            onClick: () => {
              substituirEscala(anterior);
              if (novosProx) proxima.substituirEscala(escalaProxima ?? { ano: anoProx, mes: mesProx, celulas: {} });
            },
          }
        : undefined;
      if (temViolacao) {
        toast.warning("Escala gerada, mas com regras não cumpridas", {
          description: "Veja os pontos em vermelho e ajuste as regras ou edite os dias.",
          action: desfazer,
          duration: 10000,
        });
      } else {
        toast.success("Escala gerada", { action: desfazer, duration: 8000 });
      }
    } catch (e) {
      toast.error("Não foi possível gerar a escala", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setGerando(false);
    }
  };

  const tecObj = tecnicos.find((t) => t.id === tecSelecionado) ?? null;
  const isLoading = loadingTecs || loadingEscala || loadingRegras;
  const semTecnicos = !isLoading && tecnicos.filter((t) => t.ativo).length === 0;

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-[1800px] items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-2">
            <img src="/logo.png" alt="" className="h-7 w-7 rounded object-contain" onError={(e) => (e.currentTarget.style.display = "none")} />
            <span className="truncate text-sm font-semibold">Painel de Escala</span>
          </div>
          <NavegacaoMes ano={ano} mes={mes} onChange={setMes} />
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" asChild className="h-9 gap-1.5 px-2.5">
              <Link to="/ferias">
                <Palmtree className="h-4 w-4" />
                <span className="hidden sm:inline">Férias</span>
              </Link>
            </Button>
            <Button variant="ghost" size="icon" asChild className="h-9 w-9" aria-label="Configurações">
              <Link to="/configuracoes">
                <Settings className="h-4 w-4" />
              </Link>
            </Button>
            <ThemeToggle />
            <Button variant="ghost" size="icon" className="h-9 w-9" aria-label="Sair" onClick={async () => {
                await supabase.auth.signOut();
                queryClient.clear();
              }}>
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1800px] space-y-5 px-4 py-6">
        <div className="flex flex-wrap items-center gap-2">
          <div className="mr-auto">
            <h1 className="text-xl font-semibold">
              {NOMES_MES[mes - 1]} {ano}
            </h1>
            <p className="text-sm text-muted-foreground">
              {antesDa5x2
                ? `A escala 5x2 começa em ${formatarDataCurta(regras.dataInicio5x2)}`
                : primeiro && primeiro > 1
                  ? `Escala 5x2 a partir do dia ${primeiro}`
                  : "Escala 5x2"}
              {salvando && " · salvando..."}
            </p>
          </div>
          {escala && (
            <>
              <Button variant="outline" onClick={() => setDialogOutraOpen(true)} disabled={gerando || antesDa5x2} className="gap-2">
                <Shuffle className="h-4 w-4" />
                <span className="hidden sm:inline">Outra opção</span>
              </Button>
              <Button variant="outline" onClick={() => setDialogExportarOpen(true)} className="gap-2">
                <Download className="h-4 w-4" />
                <span className="hidden sm:inline">Exportar</span>
              </Button>
              <Button variant="ghost" size="icon" onClick={() => setDialogLimparOpen(true)} aria-label="Apagar escala do mês">
                <Trash2 className="h-4 w-4" />
              </Button>
            </>
          )}
          <Button variant="ghost" size="icon" onClick={() => setDialogHistoricoOpen(true)} aria-label="Histórico de versões" title="Histórico de versões">
            <History className="h-4 w-4" />
          </Button>
          <Button onClick={() => setDialogGerarOpen(true)} className="gap-2" disabled={isLoading || gerando || antesDa5x2 || semTecnicos}>
            {gerando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {escala ? "Gerar de novo" : "Gerar escala"}
          </Button>
        </div>

        {isLoading ? (
          <div className="space-y-5" aria-busy="true" aria-label="Carregando">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-[104px] animate-pulse rounded-xl border bg-secondary/50" />
              ))}
            </div>
            <div className="h-[520px] animate-pulse rounded-xl border bg-secondary/50" />
          </div>
        ) : !escala ? (
          <EstadoVazio
            titulo={semTecnicos ? "Nenhum técnico ativo" : `Sem escala para ${NOMES_MES[mes - 1]} ${ano}`}
            texto={
              semTecnicos
                ? "Cadastre os técnicos em Configurações para gerar a escala."
                : antesDa5x2
                  ? `Este mês é anterior ao início da escala 5x2 (${formatarDataCurta(regras.dataInicio5x2)}).`
                  : "Clique em Gerar escala. O sistema monta as folgas 5x2 e a cobertura do fim de semana. Depois é só ajustar o que quiser clicando nos dias."
            }
          />
        ) : (
          <>
            <CardsStatus escala={escala} tecnicos={tecnicos} regras={regras} issues={issues} />
            <BannerAlertas issues={issues} />
            <EscalaTabela
              ano={ano}
              mes={mes}
              tecnicos={tecnicos}
              escala={escala}
              regras={regras}
              issues={issues}
              onSelecionarTecnico={setTecSelecionado}
              onCelulaChange={atualizarCelula}
              escalaProxima={proxima.escala}
              onCelulaProximaChange={proxima.atualizarCelula}
            />
            <Legenda turnoA={entradaCurta(regras.turnoFdsA)} turnoB={entradaCurta(regras.turnoFdsB)} />
          </>
        )}
      </main>

      <PainelTecnico
        tecnico={tecObj}
        escala={escala}
        regras={regras}
        open={!!tecSelecionado}
        onOpenChange={(o) => !o && setTecSelecionado(null)}
      />

      <DialogGerar
        open={dialogGerarOpen}
        onOpenChange={setDialogGerarOpen}
        ano={ano}
        mes={mes}
        regras={regras}
        temEscala={!!escala}
        onConfirm={() => {
          setDialogGerarOpen(false);
          executarGeracao();
        }}
      />

      <DialogExportar
        open={dialogExportarOpen}
        onClose={() => setDialogExportarOpen(false)}
        tecnicos={tecnicos}
        regras={regras}
        anoAtual={ano}
        mesAtual={mes}
      />

      <DialogHistorico open={dialogHistoricoOpen} onOpenChange={setDialogHistoricoOpen} ano={ano} mes={mes} />

      <AlertDialog open={dialogOutraOpen} onOpenChange={setDialogOutraOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Gerar outra opção de {NOMES_MES[mes - 1]} {ano}?</AlertDialogTitle>
            <AlertDialogDescription>
              A escala atual será trocada por uma nova, e os ajustes feitos à mão neste mês serão perdidos. Você pode desfazer logo depois.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setDialogOutraOpen(false);
                executarGeracao();
              }}
            >
              Sim, gerar outra
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={dialogLimparOpen} onOpenChange={setDialogLimparOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Apagar a escala de {NOMES_MES[mes - 1]} {ano}?</AlertDialogTitle>
            <AlertDialogDescription>Todos os dias e ajustes deste mês serão apagados. Isso não pode ser desfeito.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                try {
                  await limpar();
                  toast.success("Escala apagada");
                } catch (e) {
                  toast.error("Erro ao apagar", { description: e instanceof Error ? e.message : undefined });
                }
              }}
            >
              Apagar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

function EstadoVazio({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-20 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
        <CalendarOff className="h-5 w-5" />
      </div>
      <h2 className="mt-4 text-base font-medium">{titulo}</h2>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">{texto}</p>
    </div>
  );
}

function Legenda({ turnoA, turnoB }: { turnoA: string; turnoB: string }) {
  const items = [
    { cls: "bg-status-folga-bg", label: "Folga" },
    { cls: "bg-status-plantao-bg", label: `Fim de semana ${turnoA}` },
    { cls: "bg-status-turnob-bg", label: `Fim de semana ${turnoB}` },
    { cls: "bg-status-exaustao-bg", label: "Exaustão" },
    { cls: "bg-status-ferias-bg", label: "Férias" },
    { cls: "bg-hachura", label: "Antes da 5x2" },
  ];
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
      {items.map((i) => (
        <span key={i.label} className="flex items-center gap-1.5">
          <span className={`inline-block h-3 w-3 rounded-sm border border-border ${i.cls}`} />
          {i.label}
        </span>
      ))}
      <span className="flex items-center gap-1.5">
        <span className="inline-block h-1.5 w-1.5 rounded-full bg-primary/70" /> Horário personalizado
      </span>
      <span className="ml-auto hidden md:block">Clique num dia para editar · clique no nome para ver o resumo · ← → muda o mês</span>
    </div>
  );
}

export default Index;
