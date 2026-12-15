import { supabase } from "./supabase";
import { CelulaEscala, EscalaMensal, MetaEscala, RegrasConfig, Tecnico, REGRAS_PADRAO } from "./types";

async function usuarioAtual() {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.user ?? null;
}

// ── Técnicos ────────────────────────────────────────────────────────────────

export async function getTecnicos(): Promise<Tecnico[]> {
  const user = await usuarioAtual();
  if (!user) return [];

  const { data, error } = await supabase
    .from("tecnicos")
    .select("*")
    .eq("user_id", user.id)
    .order("ordem", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) throw error;
  return (data ?? []).map((t) => ({
    id: t.id,
    nome: t.nome,
    horarioPadrao: t.horario_padrao,
    trabalhaFds: t.trabalha_fds ?? true,
    hubs: t.hubs ?? [],
    ativo: t.ativo,
    ordem: t.ordem ?? 0,
    lojasPorDia: t.lojas_por_dia ?? {},
  }));
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function saveTecnico(tecnico: Partial<Tecnico> & { id?: string }) {
  const user = await usuarioAtual();
  if (!user) throw new Error("Não autenticado");

  const payload: Record<string, unknown> = {
    user_id: user.id,
    nome: (tecnico.nome ?? "").trim().slice(0, 60),
    horario_padrao: (tecnico.horarioPadrao ?? "").slice(0, 30),
    trabalha_fds: tecnico.trabalhaFds ?? true,
    hubs: (tecnico.hubs ?? []).map((h) => h.trim().slice(0, 40)).filter(Boolean).slice(0, 50),
    ativo: tecnico.ativo ?? true,
    lojas_por_dia: tecnico.lojasPorDia ?? {},
    updated_at: new Date().toISOString(),
  };

  if (tecnico.id && UUID_RE.test(tecnico.id)) {
    const { error } = await supabase.from("tecnicos").update(payload).eq("id", tecnico.id);
    if (error) throw error;
  } else {
    // Novo técnico vai para o fim da lista
    const { data: ult } = await supabase
      .from("tecnicos")
      .select("ordem")
      .eq("user_id", user.id)
      .lt("ordem", 99)
      .order("ordem", { ascending: false })
      .limit(1)
      .maybeSingle();
    payload.ordem = (ult?.ordem ?? 0) + 1;
    const { error } = await supabase.from("tecnicos").insert([payload]);
    if (error) throw error;
  }
}

export async function reordenarTecnicos(ids: string[]) {
  await Promise.all(
    ids.map((id, i) => supabase.from("tecnicos").update({ ordem: i + 1 }).eq("id", id))
  );
}

export async function deleteTecnico(id: string) {
  const { error } = await supabase.from("tecnicos").delete().eq("id", id);
  if (error) throw error;
}

// ── Escalas ─────────────────────────────────────────────────────────────────

/** Separa as células reais das chaves internas ("__meta" etc.) */
function lerCelulas(raw: Record<string, unknown> | null): { celulas: Record<string, CelulaEscala>; meta: MetaEscala } {
  const celulas: Record<string, CelulaEscala> = {};
  let meta: MetaEscala = {};
  for (const [k, v] of Object.entries(raw ?? {})) {
    if (k === "__meta") meta = { ...meta, ...(v as MetaEscala) };
    else if (k === "__streakEntrada") meta.streakEntrada = meta.streakEntrada ?? (v as Record<string, number>);
    else if (k.startsWith("__")) continue;
    else celulas[k] = v as CelulaEscala;
  }
  return { celulas, meta };
}

export async function getEscala(ano: number, mes: number): Promise<EscalaMensal | null> {
  const user = await usuarioAtual();
  if (!user) return null;

  const { data, error } = await supabase
    .from("escalas_mensais")
    .select("*")
    .eq("user_id", user.id)
    .eq("ano", ano)
    .eq("mes", mes)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  const { celulas, meta } = lerCelulas(data.celulas);
  return { ano: data.ano, mes: data.mes, celulas, meta };
}

export async function getEscalaAnterior(ano: number, mes: number): Promise<EscalaMensal | null> {
  const mesAnterior = mes === 1 ? 12 : mes - 1;
  const anoAnterior = mes === 1 ? ano - 1 : ano;
  return getEscala(anoAnterior, mesAnterior);
}

export async function saveEscala(escala: EscalaMensal) {
  const user = await usuarioAtual();
  if (!user) throw new Error("Não autenticado");

  const celulas: Record<string, unknown> = { ...escala.celulas };
  if (escala.meta) celulas["__meta"] = escala.meta;

  const { error } = await supabase.from("escalas_mensais").upsert(
    {
      user_id: user.id,
      ano: escala.ano,
      mes: escala.mes,
      celulas,
      gerado_em: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,ano,mes" }
  );

  if (error) throw error;
}

export async function deleteEscala(ano: number, mes: number) {
  const user = await usuarioAtual();
  if (!user) throw new Error("Não autenticado");
  const { error } = await supabase
    .from("escalas_mensais")
    .delete()
    .eq("user_id", user.id)
    .eq("ano", ano)
    .eq("mes", mes);
  if (error) throw error;
}

// ── Regras ──────────────────────────────────────────────────────────────────

export async function getRegras(): Promise<RegrasConfig> {
  const user = await usuarioAtual();
  if (!user) return REGRAS_PADRAO;

  const { data, error } = await supabase
    .from("regras_config")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) throw error;
  if (!data) return REGRAS_PADRAO;

  return {
    dataInicio5x2: data.data_inicio_5x2 ?? REGRAS_PADRAO.dataInicio5x2,
    minTrabalhandoFimSemana: data.min_trabalhando_fim_semana ?? REGRAS_PADRAO.minTrabalhandoFimSemana,
    minTrabalhandoDiaUtil: data.min_trabalhando_dia_util ?? REGRAS_PADRAO.minTrabalhandoDiaUtil,
    minFdsCompletoFolga: data.min_fds_completo_folga ?? REGRAS_PADRAO.minFdsCompletoFolga,
    maxDiasConsecutivos: data.max_dias_consecutivos ?? REGRAS_PADRAO.maxDiasConsecutivos,
    turnoFdsA: data.turno_fds_a ?? REGRAS_PADRAO.turnoFdsA,
    turnoFdsB: data.turno_fds_b ?? REGRAS_PADRAO.turnoFdsB,
  };
}

export async function saveRegras(regras: RegrasConfig) {
  const user = await usuarioAtual();
  if (!user) throw new Error("Não autenticado");

  const { error } = await supabase.from("regras_config").upsert(
    {
      user_id: user.id,
      data_inicio_5x2: regras.dataInicio5x2,
      min_trabalhando_fim_semana: regras.minTrabalhandoFimSemana,
      min_trabalhando_dia_util: regras.minTrabalhandoDiaUtil,
      min_fds_completo_folga: regras.minFdsCompletoFolga,
      max_dias_consecutivos: regras.maxDiasConsecutivos,
      turno_fds_a: regras.turnoFdsA,
      turno_fds_b: regras.turnoFdsB,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" }
  );

  if (error) throw error;
}

// ── Lojas ───────────────────────────────────────────────────────────────────

export type Loja = { id: string; nome: string; ordem: number };

export async function getLojas(): Promise<Loja[]> {
  const user = await usuarioAtual();
  if (!user) return [];
  const { data, error } = await supabase
    .from("lojas")
    .select("id, nome, ordem")
    .eq("user_id", user.id)
    .order("nome", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function addLoja(nome: string) {
  const user = await usuarioAtual();
  if (!user) throw new Error("Não autenticado");
  const n = nome.trim().slice(0, 60);
  if (!n) return;
  const { error } = await supabase.from("lojas").insert([{ user_id: user.id, nome: n }]);
  if (error) {
    if (error.code === "23505") throw new Error("Essa loja já existe");
    throw error;
  }
}

/** Troca ou remove uma loja nos dias de todas as escalas salvas */
async function atualizarLojaNasEscalas(antigo: string, novo: string | null) {
  const user = await usuarioAtual();
  if (!user) return;
  const { data, error } = await supabase
    .from("escalas_mensais")
    .select("id, celulas")
    .eq("user_id", user.id);
  if (error) throw error;
  for (const e of data ?? []) {
    const celulas = { ...(e.celulas as Record<string, unknown>) };
    let mudou = false;
    for (const [k, v] of Object.entries(celulas)) {
      if (k.startsWith("__")) continue;
      const c = v as CelulaEscala;
      if (!c?.lojasOverride?.includes(antigo)) continue;
      const lista = novo
        ? Array.from(new Set(c.lojasOverride.map((l) => (l === antigo ? novo : l))))
        : c.lojasOverride.filter((l) => l !== antigo);
      celulas[k] = { ...c, lojasOverride: lista };
      mudou = true;
    }
    if (mudou) {
      const { error: err } = await supabase.from("escalas_mensais").update({ celulas }).eq("id", e.id);
      if (err) throw err;
    }
  }
}

/** Renomeia a loja e atualiza técnicos e escalas que usam o nome antigo */
export async function renomearLoja(id: string, antigo: string, novo: string, tecnicos: Tecnico[]) {
  const n = novo.trim().slice(0, 60);
  if (!n || n === antigo) return;
  const { error } = await supabase.from("lojas").update({ nome: n }).eq("id", id);
  if (error) {
    if (error.code === "23505") throw new Error("Já existe uma loja com esse nome");
    throw error;
  }
  const troca = (l: string) => (l === antigo ? n : l);
  for (const t of tecnicos) {
    const usa = t.hubs.includes(antigo) || Object.values(t.lojasPorDia).some((ls) => ls.includes(antigo));
    if (!usa) continue;
    const lojasPorDia: Record<number, string[]> = {};
    for (const [wd, ls] of Object.entries(t.lojasPorDia)) lojasPorDia[Number(wd)] = ls.map(troca);
    await saveTecnico({ ...t, hubs: t.hubs.map(troca), lojasPorDia });
  }
  await atualizarLojaNasEscalas(antigo, n);
}

/** Apaga a loja e tira ela de todos os técnicos e escalas */
export async function apagarLoja(id: string, nome: string, tecnicos: Tecnico[]) {
  const { error } = await supabase.from("lojas").delete().eq("id", id);
  if (error) throw error;
  for (const t of tecnicos) {
    const usa = t.hubs.includes(nome) || Object.values(t.lojasPorDia).some((ls) => ls.includes(nome));
    if (!usa) continue;
    const lojasPorDia: Record<number, string[]> = {};
    for (const [wd, ls] of Object.entries(t.lojasPorDia)) lojasPorDia[Number(wd)] = ls.filter((l) => l !== nome);
    await saveTecnico({ ...t, hubs: t.hubs.filter((h) => h !== nome), lojasPorDia });
  }
  await atualizarLojaNasEscalas(nome, null);
}
