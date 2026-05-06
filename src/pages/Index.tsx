import { useCallback, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  CalendarPlus,
  Download,
  Settings,
  Sparkles,
  CalendarOff,
  Loader2,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { NavegacaoMes } from "@/components/navegacao-mes";
import { CardsStatus } from "@/components/cards-status";
import { EscalaTabela } from "@/components/escala-tabela";
import { PainelTecnico } from "@/components/painel-tecnico";
import { BannerAlertas } from "@/components/banner-alertas";
import { DialogGerar } from "@/components/dialog-gerar";
import { DialogExportar } from "@/components/dialog-exportar";
import { useEscala } from "@/hooks/use-escala";
import { useTecnicos } from "@/hooks/use-tecnicos";
import { useRegras } from "@/hooks/use-regras";
import { useKeyboardShortcuts } from "@/hooks/use-keyboard-shortcuts";
import { gerarEscala } from "@/lib/gerador-escala";
import { validarEscala, maiorSequencia } from "@/lib/validador";
import { EscalaMensal, REGRAS_PADRAO } from "@/lib/types";
import { getEscalaAnterior } from "@/lib/storage";

const NOMES_MES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

const Index = () => {
  const [params, setParams] = useSearchParams();
  const hoje = new Date();
  const ano = parseInt(params.get("ano") || String(hoje.getFullYear()), 10);
  const mes = parseInt(params.get("mes") || String(hoje.getMonth() + 1), 10);

  const { tecnicos, isLoading: loadingTecs } = useTecnicos();
  const { 
    escala, 
    substituirEscala, 
    atualizarCelula, 
    atualizarLojas, 
    atualizarHorario, 
    atualizarHorarioExaustao,
    isLoading: loadingEscala 
  } = useEscala(ano, mes);
  const { regras = REGRAS_PADRAO, isLoading: loadingRegras } = useRegras();

  const [dialogGerarOpen, setDialogGerarOpen] = useState(false);
  const [dialogExportarOpen, setDialogExportarOpen] = useState(false);
  const [tecSelecionado, setTecSelecionado] = useState<string | null>(null);

  const setMes = useCallback(
    (novoAno: number, novoMes: number) => {
      const next = new URLSearchParams(params);
      next.set("ano", String(novoAno));
      next.set("mes", String(novoMes));
      setParams(next, { replace: true });
    },
    [params, setParams]
  );

  useKeyboardShortcuts({
    ArrowLeft: () => {
      let m = mes - 1, a = ano;
      if (m < 1) { m = 12; a -= 1; }
      setMes(a, m);
    },
    ArrowRight: () => {
      let m = mes + 1, a = ano;
      if (m > 12) { m = 1; a += 1; }
      setMes(a, m);
    },
  });

  const issues = useMemo(
    () => (escala ? validarEscala(escala, tecnicos, regras) : []),
    [escala, tecnicos, regras]
  );

  const executarGeracao = async () => {
    try {
      const anterior = escala;
      const escalaMesAnterior = await getEscalaAnterior(ano, mes);
      const nova = gerarEscala(ano, mes, tecnicos, regras, escalaMesAnterior);
      substituirEscala(nova);
      
      let maxSeq = 0;
      for (const t of tecnicos.filter((x) => x.ativo)) {
        const s = maiorSequencia(nova, t.id);
        if (s > maxSeq) maxSeq = s;
      }
      
      const folgasSab = tecnicos.filter((t) => t.ativo).length * regras.folgasSabadoPorTecnico;
      const folgasDom = tecnicos.filter((t) => t.ativo).length * regras.folgasDomingoPorTecnico;
      
      toast.success("Escala gerada", {
        description: `${folgasSab} folgas em sábados, ${folgasDom} em domingos, sequência máxima de ${maxSeq} dias`,
        action: anterior
          ? {
              label: "Desfazer",
              onClick: () => substituirEscala(anterior),
            }
          : undefined,
        duration: 10000,
      });
    } catch (e) {
      toast.error("Não foi possível gerar a escala", {
        description: e instanceof Error ? e.message : undefined,
      });
    }
  };

  const tecObj = tecnicos.find((t) => t.id === tecSelecionado) ?? null;
  const isLoading = loadingTecs || loadingEscala || loadingRegras;

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-4 px-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/" className="flex items-center gap-2 min-w-0">
              <span className="truncate text-sm font-medium">Gerador de Escala</span>
            </Link>
          </div>
          <NavegacaoMes ano={ano} mes={mes} onChange={setMes} />
          <div className="flex items-center gap-1">
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] px-3 py-6 md:py-8 space-y-6">
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => setDialogGerarOpen(true)} className="gap-2" disabled={isLoading}>
            <Sparkles className="h-4 w-4" />
            <span className="hidden sm:inline">Gerar escala automática</span>
            <span className="sm:hidden">Gerar</span>
          </Button>
          <Button variant="outline" onClick={() => setDialogExportarOpen(true)} className="gap-2" disabled={isLoading}>
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">Exportar</span>
          </Button>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="ghost" asChild className="gap-2">
              <Link to="/configuracoes">
                <Settings className="h-4 w-4" />
                <span className="hidden sm:inline">Configurações</span>
              </Link>
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="flex h-64 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : !escala ? (
          <EmptyState ano={ano} mes={mes} onGerar={() => setDialogGerarOpen(true)} />
        ) : (
          <>
            <CardsStatus escala={escala} tecnicos={tecnicos} regras={regras} />
            <EscalaTabela
              ano={ano}
              mes={mes}
              tecnicos={tecnicos}
              escala={escala}
              issues={issues}
              onSelecionarTecnico={setTecSelecionado}
              onCelulaChange={atualizarCelula}
              onLojasChange={atualizarLojas}
              onHorarioChange={atualizarHorario}
              onHorarioExaustaoChange={atualizarHorarioExaustao}
            />
            <Legenda />
            <BannerAlertas issues={issues} />
          </>
        )}
      </main>

      <PainelTecnico
        tecnico={tecObj}
        escala={escala ?? ({ ano, mes, celulas: {} } as EscalaMensal)}
        open={!!tecSelecionado}
        onOpenChange={(o) => !o && setTecSelecionado(null)}
        folgasSabAlvo={regras.folgasSabadoPorTecnico}
        folgasDomAlvo={regras.folgasDomingoPorTecnico}
      />

      <DialogGerar
        open={dialogGerarOpen}
        onOpenChange={setDialogGerarOpen}
        ano={ano}
        mes={mes}
        onConfirm={() => {
          setDialogGerarOpen(false);
          executarGeracao();
        }}
      />

      <DialogExportar
        open={dialogExportarOpen}
        onClose={() => setDialogExportarOpen(false)}
        tecnicos={tecnicos}
        anoAtual={ano}
        mesAtual={mes}
      />
    </div>
  );
};

function EmptyState({
  ano,
  mes,
  onGerar,
}: {
  ano: number;
  mes: number;
  onGerar: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-20 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
        <CalendarOff className="h-5 w-5" />
      </div>
      <h2 className="mt-4 text-base font-medium">
        Sem escala para {NOMES_MES[mes - 1]} {ano}
      </h2>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        Gere automaticamente uma escala balanceada respeitando as regras 6x1
        e o mínimo de cobertura nos fins de semana.
      </p>
      <Button onClick={onGerar} className="mt-5 gap-2">
        <CalendarPlus className="h-4 w-4" />
        Gerar escala automática
      </Button>
    </div>
  );
}

function Legenda() {
  const items = [
    { cls: "bg-status-folga-bg text-status-folga-fg", label: "Folga" },
    { cls: "bg-status-plantao-bg text-status-plantao-fg", label: "Plantão" },
    { cls: "bg-status-exaustao-bg text-status-exaustao-fg", label: "Exaustão" },
    { cls: "bg-weekend text-foreground/70", label: "Fim de semana" },
  ];
  return (
    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
      <span>Legenda:</span>
      {items.map((i) => (
        <span key={i.label} className="flex items-center gap-1.5">
          <span className={`inline-block h-3 w-3 rounded-sm border border-border ${i.cls}`} />
          {i.label}
        </span>
      ))}
      <span className="ml-auto hidden md:block">
        Clique para alternar · Botão direito para mais opções · ← → muda o mês
      </span>
    </div>
  );
}

export default Index;