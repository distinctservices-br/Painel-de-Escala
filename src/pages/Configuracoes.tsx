import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Pencil, Plus, Trash2, Loader2, AlertCircle, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { toast } from "sonner";
import { ThemeToggle } from "@/components/theme-toggle";
import { DialogTecnico } from "@/components/dialog-tecnico";
import { useTecnicos } from "@/hooks/use-tecnicos";
import { useRegras } from "@/hooks/use-regras";
import { Tecnico, RegrasConfig } from "@/lib/types";
import { cn } from "@/lib/utils";

type ConfigValidationIssue = {
  campo: string;
  mensagem: string;
  sugestao: string;
};

function validarConfiguracoes(
  regras: RegrasConfig,
  numTecnicosAtivos: number,
  mesesParaVerificar: { ano: number; mes: number }[]
): ConfigValidationIssue[] {
  const issues: ConfigValidationIssue[] = [];

  if (numTecnicosAtivos === 0) return issues;

  // Regra 1: Viabilidade de cobertura mínima
  const maxFolgasSabPorDia = Math.ceil((numTecnicosAtivos * regras.folgasSabadoPorTecnico) / 4);
  if (numTecnicosAtivos - maxFolgasSabPorDia < regras.minTrabalhandoFimSemana) {
    issues.push({
      campo: "minTrabalhandoFimSemana",
      mensagem: `Com ${numTecnicosAtivos} técnicos e ${regras.folgasSabadoPorTecnico} folgas de sábado cada, pode restar menos de ${regras.minTrabalhandoFimSemana} trabalhando nos sábados.`,
      sugestao: `Reduza as folgas de sábado para ${Math.floor(numTecnicosAtivos - regras.minTrabalhandoFimSemana)} por técnico, ou reduza o mínimo de cobertura para ${numTecnicosAtivos - maxFolgasSabPorDia}.`,
    });
  }

  const maxFolgasDomPorDia = Math.ceil((numTecnicosAtivos * regras.folgasDomingoPorTecnico) / 4);
  if (numTecnicosAtivos - maxFolgasDomPorDia < regras.minTrabalhandoFimSemana) {
    issues.push({
      campo: "minTrabalhandoFimSemana",
      mensagem: `Com ${numTecnicosAtivos} técnicos e ${regras.folgasDomingoPorTecnico} folgas de domingo cada, pode restar menos de ${regras.minTrabalhandoFimSemana} trabalhando nos domingos.`,
      sugestao: `Reduza as folgas de domingo ou o mínimo de cobertura.`,
    });
  }

  // Regra 2: Viabilidade de sequência (folgaApenasFds = true)
  if (regras.folgaApenasFds) {
    for (const { ano, mes } of mesesParaVerificar) {
      const ndays = new Date(ano, mes, 0).getDate();
      const dias = Array.from({ length: ndays }, (_, i) => {
        const d = i + 1;
        const jsDay = new Date(ano, mes - 1, d).getDay();
        const wd = jsDay === 0 ? 6 : jsDay - 1;
        return { dia: d, wd };
      });
      const fdsPositions = dias.filter(x => x.wd >= 5).map(x => x.dia);
      
      let maxGap = fdsPositions[0] - 1;
      for (let i = 0; i < fdsPositions.length - 1; i++) {
        maxGap = Math.max(maxGap, fdsPositions[i + 1] - fdsPositions[i] - 1);
      }
      maxGap = Math.max(maxGap, ndays - fdsPositions[fdsPositions.length - 1]);
      
      const nomeMes = new Date(ano, mes - 1, 1).toLocaleString('pt-BR', { month: 'long', year: 'numeric' });
      
      if (maxGap > regras.maxDiasConsecutivos) {
        issues.push({
          campo: "maxDiasConsecutivos",
          mensagem: `Em ${nomeMes}, o maior intervalo entre fins de semana é de ${maxGap} dias úteis, superior ao limite de ${regras.maxDiasConsecutivos} configurado.`,
          sugestao: `Aumente o máximo de dias consecutivos para ${maxGap}, ou permita folgas em dias úteis desativando "Folgas apenas em fim de semana".`,
        });
      }
    }
  }

  // Regra 3: Viabilidade total de folgas
  const totalFolgasSabPorMes = numTecnicosAtivos * regras.folgasSabadoPorTecnico;
  const avgSabados = 4.3;
  const maxFolgasPossiveisSab = Math.floor(avgSabados * (numTecnicosAtivos - regras.minTrabalhandoFimSemana));
  
  if (totalFolgasSabPorMes > maxFolgasPossiveisSab) {
    issues.push({
      campo: "folgasSabadoPorTecnico",
      mensagem: `Total de folgas de sábado no mês (${totalFolgasSabPorMes}) excede o máximo possível (${maxFolgasPossiveisSab}) mantendo ${regras.minTrabalhandoFimSemana} técnicos trabalhando.`,
      sugestao: `Com ${numTecnicosAtivos} técnicos, reduza para ${Math.floor(maxFolgasPossiveisSab / numTecnicosAtivos)} folga(s) de sábado por técnico, ou reduza o mínimo de cobertura.`,
    });
  }

  return issues;
}

const Configuracoes = () => {
  const { tecnicos, upsert, remove, isLoading: loadingTecs } = useTecnicos();
  const { regras: regrasDb, salvarRegras, isLoading: loadingRegras } = useRegras();
  
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editando, setEditando] = useState<Tecnico | null>(null);
  const [removendo, setRemovendo] = useState<Tecnico | null>(null);
  const [regrasLocal, setRegrasLocal] = useState<RegrasConfig | null>(null);
  const [validationIssues, setValidationIssues] = useState<ConfigValidationIssue[]>([]);
  const [showRegenDialog, setShowRegenDialog] = useState(false);

  const numTecnicosAtivos = useMemo(() => tecnicos.filter(t => t.ativo).length, [tecnicos]);

  useEffect(() => {
    if (regrasDb) setRegrasLocal(regrasDb);
  }, [regrasDb]);

  const hasChanges = useMemo(() => {
    if (!regrasDb || !regrasLocal) return false;
    return JSON.stringify(regrasDb) !== JSON.stringify(regrasLocal);
  }, [regrasDb, regrasLocal]);

  const handleSaveRegras = () => {
    if (!regrasLocal) return;

    const hoje = new Date();
    const mesesParaVerificar = [
      { ano: hoje.getFullYear(), mes: hoje.getMonth() + 1 },
      { ano: hoje.getMonth() === 11 ? hoje.getFullYear() + 1 : hoje.getFullYear(), mes: (hoje.getMonth() + 1) % 12 + 1 },
      { ano: hoje.getMonth() >= 10 ? hoje.getFullYear() + 1 : hoje.getFullYear(), mes: (hoje.getMonth() + 2) % 12 + 1 },
    ];

    const issues = validarConfiguracoes(regrasLocal, numTecnicosAtivos, mesesParaVerificar);
    setValidationIssues(issues);

    if (issues.length > 0) {
      toast.error("Configurações inválidas", { description: "Verifique os erros indicados abaixo." });
      return;
    }

    salvarRegras(regrasLocal);
    setShowRegenDialog(true);
  };

  if (loadingTecs || loadingRegras || !regrasLocal) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-4 px-4 md:px-6">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" asChild className="h-9 w-9" aria-label="Voltar">
              <Link to="/">
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
            <h1 className="text-sm font-medium">Configurações</h1>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-[1200px] px-4 py-6 md:px-6 md:py-8">
        <Tabs defaultValue="tecnicos">
          <TabsList>
            <TabsTrigger value="tecnicos">Técnicos</TabsTrigger>
            <TabsTrigger value="regras">Regras</TabsTrigger>
            <TabsTrigger value="sobre">Sobre</TabsTrigger>
          </TabsList>

          <TabsContent value="tecnicos" className="mt-6 space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                {tecnicos.length} {tecnicos.length === 1 ? "técnico" : "técnicos"} cadastrados ({numTecnicosAtivos} ativos)
              </p>
              <Button
                onClick={() => {
                  setEditando(null);
                  setDialogOpen(true);
                }}
                className="gap-2"
              >
                <Plus className="h-4 w-4" /> Adicionar técnico
              </Button>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {tecnicos.map((t) => (
                <div key={t.id} className="rounded-xl border bg-card p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium">{t.nome}</div>
                      <div className="text-xs text-muted-foreground">
                        {t.horarioPadrao}
                      </div>
                    </div>
                    <Switch
                      checked={t.ativo}
                      onCheckedChange={(v) => upsert({ ...t, ativo: v })}
                      aria-label={`Técnico ativo: ${t.nome}`}
                    />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {t.hubs.map((h) => (
                      <Badge key={h} variant="secondary" className="font-normal">
                        {h}
                      </Badge>
                    ))}
                  </div>
                  <div className="mt-4 flex justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1.5"
                      onClick={() => {
                        setEditando(t);
                        setDialogOpen(true);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" /> Editar
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1.5 text-destructive hover:text-destructive"
                      onClick={() => setRemovendo(t)}
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remover
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="regras" className="mt-6 max-w-2xl space-y-6">
            {validationIssues.length > 0 && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Configurações inviáveis</AlertTitle>
                <AlertDescription>
                  As regras não podem ser salvas — são matematicamente inviáveis com os {numTecnicosAtivos} técnicos ativos atuais. Ajuste os valores abaixo.
                </AlertDescription>
              </Alert>
            )}

            <div className="grid gap-6 md:grid-cols-2">
              <div className="space-y-4">
                <RegraCampo
                  label="Folgas de sábado por técnico"
                  value={regrasLocal.folgasSabadoPorTecnico}
                  onChange={(v) => setRegrasLocal({ ...regrasLocal, folgasSabadoPorTecnico: v })}
                  min={1}
                  max={4}
                  issue={validationIssues.find(i => i.campo === "folgasSabadoPorTecnico")}
                />
                <RegraCampo
                  label="Folgas de domingo por técnico"
                  value={regrasLocal.folgasDomingoPorTecnico}
                  onChange={(v) => setRegrasLocal({ ...regrasLocal, folgasDomingoPorTecnico: v })}
                  min={1}
                  max={4}
                  issue={validationIssues.find(i => i.campo === "folgasDomingoPorTecnico")}
                />
                <RegraCampo
                  label="Mínimo de técnicos trabalhando no FDS"
                  value={regrasLocal.minTrabalhandoFimSemana}
                  onChange={(v) => setRegrasLocal({ ...regrasLocal, minTrabalhandoFimSemana: v })}
                  min={1}
                  max={6}
                  issue={validationIssues.find(i => i.campo === "minTrabalhandoFimSemana")}
                />
              </div>

              <div className="space-y-4">
                <RegraCampo
                  label="Máximo de dias consecutivos de trabalho"
                  value={regrasLocal.maxDiasConsecutivos}
                  onChange={(v) => setRegrasLocal({ ...regrasLocal, maxDiasConsecutivos: v })}
                  min={1}
                  max={14}
                  issue={validationIssues.find(i => i.campo === "maxDiasConsecutivos")}
                />
                
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm font-medium">Folgas apenas em fim de semana</Label>
                    <Switch
                      checked={regrasLocal.folgaApenasFds}
                      onCheckedChange={(v) => setRegrasLocal({ ...regrasLocal, folgaApenasFds: v })}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Técnicos trabalham sempre de segunda a sexta. Folgas apenas aos sábados e domingos.
                  </p>
                </div>
              </div>
            </div>
            
            <div className="pt-4 space-y-4">
              <Button 
                onClick={handleSaveRegras} 
                className="w-full" 
                disabled={!hasChanges}
              >
                Salvar configurações
              </Button>
              <div className="flex items-center gap-2 text-xs text-muted-foreground justify-center">
                <Info className="h-3 w-3" />
                Validação baseada em {numTecnicosAtivos} técnicos ativos no momento.
              </div>
            </div>
          </TabsContent>

          <TabsContent value="sobre" className="mt-6 max-w-2xl space-y-4 text-sm">
            <div>
              <h2 className="font-medium">Regras 6x1</h2>
              <p className="mt-1 text-muted-foreground">
                A escala 6x1 prevê seis dias de trabalho seguidos por um dia de
                folga. Este painel ajuda a equilibrar folgas em sábados e
                domingos, garantir cobertura mínima nos finais de semana e
                respeitar o limite de dias consecutivos trabalhados.
              </p>
            </div>
            <div>
              <h2 className="font-medium">Versão</h2>
              <p className="mt-1 text-muted-foreground">2.2.0 · Validação de viabilidade matemática</p>
            </div>
          </TabsContent>
        </Tabs>
      </main>

      <DialogTecnico
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initial={editando}
        onSave={(t) => {
          upsert(t);
          toast.success(editando ? "Técnico atualizado" : "Técnico adicionado");
        }}
      />

      <AlertDialog open={!!removendo} onOpenChange={(o) => !o && setRemovendo(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="font-medium">
              Remover técnico
            </AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja remover {removendo?.nome}? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (removendo) {
                  remove(removendo.id);
                  toast.success("Técnico removido");
                }
                setRemovendo(null);
              }}
            >
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showRegenDialog} onOpenChange={setShowRegenDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Configurações salvas</AlertDialogTitle>
            <AlertDialogDescription>
              As configurações mudaram. Deseja regenerar as escalas salvas para os meses futuros para aplicar as novas regras?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setShowRegenDialog(false)}>Agora não</AlertDialogCancel>
            <AlertDialogAction onClick={() => {
              setShowRegenDialog(false);
              toast.info("Funcionalidade de regeneração em massa será implementada em breve.");
            }}>
              Regenerar escalas
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

function RegraCampo({
  label,
  value,
  onChange,
  min,
  max,
  issue,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  issue?: ConfigValidationIssue;
}) {
  return (
    <div className="space-y-1.5">
      <Label className={cn(issue && "text-destructive")}>{label}</Label>
      <Input
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(parseInt(e.target.value || "0", 10))}
        className={cn("max-w-full", issue && "border-destructive focus-visible:ring-destructive")}
      />
      {issue && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-medium text-destructive leading-tight">
            {issue.mensagem}
          </p>
          <div className="rounded bg-amber-50 dark:bg-amber-950/30 p-2 border border-amber-200 dark:border-amber-900">
            <p className="text-[10px] text-amber-800 dark:text-amber-200 leading-tight">
              <span className="font-bold">Sugestão:</span> {issue.sugestao}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default Configuracoes;