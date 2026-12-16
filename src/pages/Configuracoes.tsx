import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowLeft, ArrowUp, Check, Loader2, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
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
import { ThemeToggle } from "@/components/theme-toggle";
import { DialogTecnico } from "@/components/dialog-tecnico";
import { HorarioInput } from "@/components/horario-input";
import { useTecnicos } from "@/hooks/use-tecnicos";
import { useRegras } from "@/hooks/use-regras";
import { useLojas } from "@/hooks/use-lojas";
import { RegrasConfig, Tecnico, REGRAS_PADRAO } from "@/lib/types";

function avisosRegras(r: RegrasConfig, tecnicos: Tecnico[]): string[] {
  const ativos = tecnicos.filter((t) => t.ativo);
  const fds = ativos.filter((t) => t.trabalhaFds).length;
  const avisos: string[] = [];
  if (fds < r.minTrabalhandoFimSemana)
    avisos.push(`Só ${fds} técnico(s) trabalham no fim de semana, mas o mínimo pedido é ${r.minTrabalhandoFimSemana}.`);
  if (r.minTrabalhandoDiaUtil > ativos.length)
    avisos.push(`O mínimo em dia útil (${r.minTrabalhandoDiaUtil}) é maior que o total de técnicos ativos (${ativos.length}).`);
  if (r.maxDiasConsecutivos < 5) avisos.push("Com máximo menor que 5 dias seguidos não dá para fazer 5x2.");
  return avisos;
}

const Configuracoes = () => {
  const { tecnicos, upsert, remove, reordenar, isLoading: loadingTecs } = useTecnicos();
  const { regras: regrasDb, salvarRegras, salvando, isLoading: loadingRegras } = useRegras();
  const { nomes: nomesLojas } = useLojas();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editando, setEditando] = useState<Tecnico | null>(null);
  const [removendo, setRemovendo] = useState<Tecnico | null>(null);
  const [regras, setRegras] = useState<RegrasConfig>(regrasDb);

  useEffect(() => setRegras(regrasDb), [regrasDb]);

  const mudou = JSON.stringify(regras) !== JSON.stringify(regrasDb);
  const avisos = useMemo(() => avisosRegras(regras, tecnicos), [regras, tecnicos]);
  const ativos = tecnicos.filter((t) => t.ativo).length;

  const mover = (idx: number, delta: number) => {
    const ids = tecnicos.map((t) => t.id);
    const j = idx + delta;
    if (j < 0 || j >= ids.length) return;
    [ids[idx], ids[j]] = [ids[j], ids[idx]];
    reordenar(ids);
  };

  if (loadingTecs || loadingRegras) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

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
            <h1 className="text-sm font-semibold">Configurações</h1>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">
        <Tabs defaultValue="tecnicos">
          <TabsList>
            <TabsTrigger value="tecnicos">Técnicos</TabsTrigger>
            <TabsTrigger value="lojas">Lojas</TabsTrigger>
            <TabsTrigger value="regras">Regras da escala</TabsTrigger>
          </TabsList>

          <TabsContent value="lojas" className="mt-6">
            <ListaLojas tecnicos={tecnicos} />
          </TabsContent>

          {/* ── Técnicos ── */}
          <TabsContent value="tecnicos" className="mt-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-muted-foreground">
                {ativos} ativos de {tecnicos.length}. A ordem aqui é a ordem da escala.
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

            <div className="divide-y divide-border overflow-hidden rounded-xl border bg-card">
              {tecnicos.map((t, idx) => (
                <div key={t.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="flex flex-col">
                    <button
                      type="button"
                      className="text-muted-foreground hover:text-foreground disabled:opacity-30"
                      onClick={() => mover(idx, -1)}
                      disabled={idx === 0}
                      aria-label="Subir"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      className="text-muted-foreground hover:text-foreground disabled:opacity-30"
                      onClick={() => mover(idx, 1)}
                      disabled={idx === tecnicos.length - 1}
                      aria-label="Descer"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="min-w-[160px] flex-1">
                    <div className={t.ativo ? "font-medium" : "font-medium text-muted-foreground line-through"}>{t.nome}</div>
                    <div className="text-xs text-muted-foreground">{t.horarioPadrao.replace(" - ", " às ")}</div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {t.trabalhaFds ? (
                      <Badge variant="secondary" className="font-normal">
                        Trabalha no FDS
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="font-normal">
                        Só seg a sex
                      </Badge>
                    )}
                    {t.hubs.length > 0 && (
                      <Badge variant="outline" className="font-normal">
                        {t.hubs.length} loja(s)
                      </Badge>
                    )}
                  </div>
                  <div className="ml-auto flex items-center gap-1">
                    <Switch
                      checked={t.ativo}
                      onCheckedChange={(v) => upsert({ ...t, ativo: v })}
                      aria-label={`Ativo: ${t.nome}`}
                      title={t.ativo ? "Ativo" : "Inativo"}
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => {
                        setEditando(t);
                        setDialogOpen(true);
                      }}
                      aria-label={`Editar ${t.nome}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      onClick={() => setRemovendo(t)}
                      aria-label={`Remover ${t.nome}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
              {tecnicos.length === 0 && <p className="px-4 py-8 text-center text-sm text-muted-foreground">Nenhum técnico cadastrado.</p>}
            </div>
          </TabsContent>

          {/* ── Regras ── */}
          <TabsContent value="regras" className="mt-6 space-y-6">
            <Secao titulo="Início" texto="Dia em que começa a escala 5x2. Dias antes disso não são gerados.">
              <Input
                type="date"
                value={regras.dataInicio5x2}
                onChange={(e) => e.target.value && setRegras({ ...regras, dataInicio5x2: e.target.value })}
                className="h-9 w-44"
              />
            </Secao>

            <Secao
              titulo="Fim de semana"
              texto="Mínimo de técnicos em cada sábado e domingo. Com 2 ou mais, sempre há um em cada turno."
            >
              <div className="space-y-4">
                <Numero
                  label="Mínimo trabalhando"
                  value={regras.minTrabalhandoFimSemana}
                  min={1}
                  max={10}
                  onChange={(v) => setRegras({ ...regras, minTrabalhandoFimSemana: v })}
                />
                <div className="space-y-1.5">
                  <Label>Turno 1</Label>
                  <HorarioInput value={regras.turnoFdsA} onChange={(v) => setRegras({ ...regras, turnoFdsA: v })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Turno 2</Label>
                  <HorarioInput value={regras.turnoFdsB} onChange={(v) => setRegras({ ...regras, turnoFdsB: v })} />
                </div>
              </div>
            </Secao>

            <Secao titulo="Folgas" texto="Todos são 5x2: 2 folgas por semana, de segunda a domingo, seguidas ou separadas. O sistema evita 3 folgas seguidas (ex.: sábado, domingo e segunda).">
              <div className="space-y-4">
                <Numero
                  label="Máximo de dias seguidos trabalhando"
                  ajuda="Pela lei (OJ 410 do TST), a folga deve vir no máximo depois de 6 dias seguidos, mesmo atravessando semanas."
                  value={regras.maxDiasConsecutivos}
                  min={5}
                  max={6}
                  onChange={(v) => setRegras({ ...regras, maxDiasConsecutivos: v })}
                />
                <Numero
                  label="Mínimo trabalhando em dia útil"
                  ajuda="0 para não ter mínimo."
                  value={regras.minTrabalhandoDiaUtil}
                  min={0}
                  max={20}
                  onChange={(v) => setRegras({ ...regras, minTrabalhandoDiaUtil: v })}
                />
              </div>
            </Secao>

            {avisos.length > 0 && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm text-amber-800 dark:text-amber-200">
                {avisos.map((a) => (
                  <p key={a}>{a}</p>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <Button onClick={() => salvarRegras(regras)} disabled={!mudou || salvando}>
                {salvando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Salvar regras
              </Button>
              {mudou && (
                <Button variant="ghost" onClick={() => setRegras(regrasDb)}>
                  Descartar
                </Button>
              )}
              <Button variant="ghost" className="ml-auto text-muted-foreground" onClick={() => setRegras(REGRAS_PADRAO)}>
                Voltar ao padrão
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              As regras valem para as próximas gerações. Escalas já salvas não mudam até você clicar em "Gerar de novo".
            </p>
          </TabsContent>
        </Tabs>
      </main>

      <DialogTecnico
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initial={editando}
        lojasConhecidas={nomesLojas}
        onSave={(t) => {
          upsert(t);
          toast.success(editando ? "Técnico atualizado" : "Técnico adicionado");
        }}
      />

      <AlertDialog open={!!removendo} onOpenChange={(o) => !o && setRemovendo(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover {removendo?.nome}?</AlertDialogTitle>
            <AlertDialogDescription>
              Ele sai da lista de técnicos e das escalas futuras. Se for só por um tempo, prefira desligar o botão "ativo".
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

function ListaLojas({ tecnicos }: { tecnicos: Tecnico[] }) {
  const { lojas, adicionar, renomear, apagar, isLoading } = useLojas();
  const [nova, setNova] = useState("");
  const [busca, setBusca] = useState("");
  const [editando, setEditando] = useState<{ id: string; nome: string } | null>(null);
  const [apagando, setApagando] = useState<{ id: string; nome: string } | null>(null);

  const usoPorLoja = (nome: string) => tecnicos.filter((t) => t.hubs.includes(nome)).length;
  const b = busca.trim().toLowerCase();
  const lista = b ? lojas.filter((l) => l.nome.toLowerCase().includes(b)) : lojas;

  const salvarNova = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nova.trim()) return;
    try {
      await adicionar(nova);
      toast.success("Loja adicionada");
      setNova("");
    } catch {
      /* erro já mostrado */
    }
  };

  if (isLoading) return <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <form onSubmit={salvarNova} className="flex flex-1 gap-2">
          <Input value={nova} onChange={(e) => setNova(e.target.value)} placeholder="Nome da nova loja" maxLength={60} className="h-9 max-w-xs" />
          <Button type="submit" className="gap-2" disabled={!nova.trim()}>
            <Plus className="h-4 w-4" /> Adicionar
          </Button>
        </form>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Pesquisar" className="h-9 w-48 pl-8" />
        </div>
      </div>
      <p className="text-sm text-muted-foreground">{lojas.length} lojas. Elas aparecem para escolher no cadastro do técnico e ao clicar num dia da escala.</p>

      <div className="divide-y divide-border overflow-hidden rounded-xl border bg-card">
        {lista.map((l) => {
          const uso = usoPorLoja(l.nome);
          const emEdicao = editando?.id === l.id;
          return (
            <div key={l.id} className="flex items-center gap-3 px-4 py-2.5">
              {emEdicao ? (
                <form
                  className="flex flex-1 items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    renomear({ id: l.id, antigo: l.nome, novo: editando.nome, tecnicos });
                    setEditando(null);
                  }}
                >
                  <Input autoFocus value={editando.nome} maxLength={60} onChange={(e) => setEditando({ id: l.id, nome: e.target.value })} className="h-8" />
                  <Button type="submit" size="icon" variant="ghost" className="h-8 w-8" aria-label="Salvar">
                    <Check className="h-4 w-4" />
                  </Button>
                  <Button type="button" size="icon" variant="ghost" className="h-8 w-8" aria-label="Cancelar" onClick={() => setEditando(null)}>
                    <X className="h-4 w-4" />
                  </Button>
                </form>
              ) : (
                <>
                  <span className="flex-1 text-sm">{l.nome}</span>
                  {uso > 0 && <span className="text-xs text-muted-foreground">{uso} técnico(s)</span>}
                  <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Editar ${l.nome}`} onClick={() => setEditando({ id: l.id, nome: l.nome })}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive hover:text-destructive"
                    aria-label={`Apagar ${l.nome}`}
                    onClick={() => setApagando({ id: l.id, nome: l.nome })}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </>
              )}
            </div>
          );
        })}
        {lista.length === 0 && <p className="px-4 py-8 text-center text-sm text-muted-foreground">Nenhuma loja.</p>}
      </div>

      <AlertDialog open={!!apagando} onOpenChange={(o) => !o && setApagando(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Apagar {apagando?.nome}?</AlertDialogTitle>
            <AlertDialogDescription>Ela também sai dos técnicos que atendem essa loja.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Não</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (apagando) apagar({ ...apagando, tecnicos });
                setApagando(null);
              }}
            >
              Sim, apagar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Secao({ titulo, texto, children }: { titulo: string; texto: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-4 rounded-xl border bg-card p-5 md:grid-cols-[240px_1fr]">
      <div>
        <h2 className="text-sm font-semibold">{titulo}</h2>
        <p className="mt-1 text-xs text-muted-foreground">{texto}</p>
      </div>
      <div>{children}</div>
    </section>
  );
}

function Numero({
  label,
  ajuda,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  ajuda?: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => {
          const n = parseInt(e.target.value || "0", 10);
          if (!Number.isNaN(n)) onChange(Math.min(max, Math.max(min, n)));
        }}
        className="h-9 w-24"
      />
      {ajuda && <p className="text-[11px] text-muted-foreground">{ajuda}</p>}
    </div>
  );
}

export default Configuracoes;
