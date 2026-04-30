import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Pencil, Plus, Trash2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

const Configuracoes = () => {
  const { tecnicos, upsert, remove, isLoading: loadingTecs } = useTecnicos();
  const { regras: regrasDb, salvarRegras, isLoading: loadingRegras } = useRegras();
  
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editando, setEditando] = useState<Tecnico | null>(null);
  const [removendo, setRemovendo] = useState<Tecnico | null>(null);
  const [regrasLocal, setRegrasLocal] = useState<RegrasConfig | null>(null);

  useEffect(() => {
    if (regrasDb) setRegrasLocal(regrasDb);
  }, [regrasDb]);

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
                {tecnicos.length} {tecnicos.length === 1 ? "técnico" : "técnicos"} cadastrados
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

          <TabsContent value="regras" className="mt-6 max-w-md space-y-6">
            <div className="space-y-4">
              <RegraInput
                label="Folgas obrigatórias por sábado por técnico"
                value={regrasLocal.folgasSabadoPorTecnico}
                onChange={(v) => setRegrasLocal({ ...regrasLocal, folgasSabadoPorTecnico: v })}
              />
              <RegraInput
                label="Folgas obrigatórias por domingo por técnico"
                value={regrasLocal.folgasDomingoPorTecnico}
                onChange={(v) => setRegrasLocal({ ...regrasLocal, folgasDomingoPorTecnico: v })}
              />
              <RegraInput
                label="Mínimo de técnicos trabalhando em fim de semana"
                value={regrasLocal.minTrabalhandoFimSemana}
                onChange={(v) => setRegrasLocal({ ...regrasLocal, minTrabalhandoFimSemana: v })}
              />
              <RegraInput
                label="Máximo de dias consecutivos trabalhados"
                value={regrasLocal.maxDiasConsecutivos}
                onChange={(v) => setRegrasLocal({ ...regrasLocal, maxDiasConsecutivos: v })}
              />
              
              <div className="flex items-center justify-between pt-2">
                <div className="space-y-0.5">
                  <Label className="text-sm font-medium">Folgas apenas nos fins de semana</Label>
                  <p className="text-xs text-muted-foreground">
                    Técnicos trabalham sempre de segunda a sexta. Folgas apenas aos sábados e domingos.
                  </p>
                </div>
                <Switch
                  checked={regrasLocal.folgaApenasFds}
                  onCheckedChange={(v) => setRegrasLocal({ ...regrasLocal, folgaApenasFds: v })}
                />
              </div>
            </div>
            
            <Button onClick={() => salvarRegras(regrasLocal)} className="w-full">Salvar regras</Button>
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
              <p className="mt-1 text-muted-foreground">2.1.0 · Restrição de folgas em dias úteis</p>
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
    </div>
  );
};

function RegraInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input
        type="number"
        min={0}
        value={value}
        onChange={(e) => onChange(parseInt(e.target.value || "0", 10))}
        className="max-w-[120px]"
      />
    </div>
  );
}

export default Configuracoes;