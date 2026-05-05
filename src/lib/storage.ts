import { supabase } from "./supabase";
import { EscalaMensal, RegrasConfig, Tecnico, REGRAS_PADRAO } from "./types";

export async function getTecnicos(): Promise<Tecnico[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from('tecnicos')
    .select('*')
    .eq('user_id', user.id)
    .order('ordem', { ascending: true });

  if (error) throw error;
  return data.map(t => ({
    id: t.id,
    nome: t.nome,
    horarioPadrao: t.horario_padrao,
    hubs: t.hubs,
    ativo: t.ativo,
    lojasPorDia: t.lojas_por_dia ?? {}
  }));
}

export async function saveTecnico(tecnico: Partial<Tecnico> & { id?: string }) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Não autenticado");

  const payload = {
    user_id: user.id,
    nome: tecnico.nome,
    horario_padrao: tecnico.horarioPadrao,
    hubs: tecnico.hubs,
    ativo: tecnico.ativo,
    lojas_por_dia: tecnico.lojasPorDia,
  };

  if (tecnico.id && tecnico.id.length > 20) { // UUID check
    const { error } = await supabase
      .from('tecnicos')
      .update(payload)
      .eq('id', tecnico.id);
    if (error) throw error;
  } else {
    const { error } = await supabase
      .from('tecnicos')
      .insert([payload]);
    if (error) throw error;
  }
}

export async function deleteTecnico(id: string) {
  const { error } = await supabase.from('tecnicos').delete().eq('id', id);
  if (error) throw error;
}

export async function getEscala(ano: number, mes: number): Promise<EscalaMensal | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from('escalas_mensais')
    .select('*')
    .eq('user_id', user.id)
    .eq('ano', ano)
    .eq('mes', mes)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  const celulas = data.celulas || {};
  const streakEntrada = celulas["__streakEntrada"] as Record<string, number> | undefined;
  const celulasLimpas = { ...celulas };
  delete celulasLimpas["__streakEntrada"];
  delete celulasLimpas["__lastFdsRestado"];

  return {
    ano: data.ano,
    mes: data.mes,
    celulas: celulasLimpas,
    streakEntrada
  };
}

export async function getEscalaAnterior(
  ano: number,
  mes: number
): Promise<EscalaMensal | null> {
  const mesAnterior = mes === 1 ? 12 : mes - 1;
  const anoAnterior = mes === 1 ? ano - 1 : ano;
  return getEscala(anoAnterior, mesAnterior);
}

export async function saveEscala(escala: EscalaMensal) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Não autenticado");

  const celulasCopy = { ...escala.celulas };
  if (escala.streakEntrada) {
    celulasCopy["__streakEntrada"] = escala.streakEntrada as any;
  }

  const { error } = await supabase
    .from('escalas_mensais')
    .upsert({
      user_id: user.id,
      ano: escala.ano,
      mes: escala.mes,
      celulas: celulasCopy,
      gerado_em: new Date().toISOString()
    }, { 
      onConflict: 'user_id,ano,mes' 
    });

  if (error) throw error;
}

export async function getRegras(): Promise<RegrasConfig> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return REGRAS_PADRAO;

  const { data, error } = await supabase
    .from('regras_config')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();

  if (error) throw error;
  if (!data) return REGRAS_PADRAO;

  return {
    folgasSabadoPorTecnico: data.folgas_sabado_por_tecnico,
    folgasDomingoPorTecnico: data.folgas_domingo_por_tecnico,
    minTrabalhandoFimSemana: data.min_trabalhando_fim_semana,
    maxDiasConsecutivos: data.max_dias_consecutivos,
    folgaApenasFds: data.folga_apenas_fds ?? true
  };
}

export async function saveRegras(regras: RegrasConfig) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Não autenticado");

  const { error } = await supabase
    .from('regras_config')
    .upsert({
      user_id: user.id,
      folgas_sabado_por_tecnico: regras.folgasSabadoPorTecnico,
      folgas_domingo_por_tecnico: regras.folgasDomingoPorTecnico,
      min_trabalhando_fim_semana: regras.minTrabalhandoFimSemana,
      max_dias_consecutivos: regras.maxDiasConsecutivos,
      folga_apenas_fds: regras.folgaApenasFds
    }, { onConflict: 'user_id' });

  if (error) throw error;
}