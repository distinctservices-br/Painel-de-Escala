import { CelulaEscala, EscalaMensal, MetaEscala, RegrasConfig, Tecnico, TurnoFds } from "./types";
import { addDias, diasNoMes, formatarDataCurta, primeiroDia5x2, toIso } from "./datas";

/**
 * Gerador da escala 5x2.
 *
 * Regras fixas:
 * - Cada técnico folga 2 dias SEGUIDOS por semana (segunda a domingo).
 * - Quem não trabalha no fim de semana folga sempre sábado e domingo.
 * - Nunca passar do máximo de dias seguidos trabalhados.
 * - Mínimo de técnicos em cada dia de fim de semana, com pelo menos
 *   um no turno A (8h) e um no turno B (11h).
 *
 * Objetivos (tenta cumprir, mas não trava a geração):
 * - Cada técnico ter pelo menos N fins de semana completos de folga no mês.
 * - Mínimo de técnicos em dia útil e folgas bem espalhadas na semana.
 * - Dividir os fins de semana trabalhados de forma justa.
 */

type Fixo = "folga" | "trabalho" | null;

export type EntradaGeracao = {
  ano: number;
  mes: number;
  tecnicos: Tecnico[];
  regras: RegrasConfig;
  escalaAnterior?: EscalaMensal | null;
  escalaAtual?: EscalaMensal | null;
  seed?: number;
};

export type ResultadoGeracao = {
  escala: EscalaMensal;
  /** true se alguma regra obrigatória não pôde ser cumprida */
  temViolacao: boolean;
};

function rng(seed: number) {
  let a = (seed >>> 0) + 0x9e3779b9;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PESO_DURO = 1000;

export function gerarEscala({
  ano,
  mes,
  tecnicos,
  regras,
  escalaAnterior,
  escalaAtual,
  seed = 1,
}: EntradaGeracao): ResultadoGeracao {
  const tecs = tecnicos.filter((t) => t.ativo);
  if (tecs.length === 0) throw new Error("Nenhum técnico ativo. Cadastre os técnicos em Configurações.");

  const primeiro = primeiroDia5x2(ano, mes, regras.dataInicio5x2);
  if (primeiro === null) {
    throw new Error(`A escala 5x2 começa em ${formatarDataCurta(regras.dataInicio5x2)}. Escolha um mês a partir dessa data.`);
  }

  const nd = diasNoMes(ano, mes);
  const inicioGeracao = new Date(ano, mes - 1, primeiro);
  const ultimoDia = new Date(ano, mes - 1, nd);
  const wdInicio = (inicioGeracao.getDay() + 6) % 7;
  const wdFim = (ultimoDia.getDay() + 6) % 7;
  const segunda0 = addDias(inicioGeracao, -wdInicio);
  const domingoFim = addDias(ultimoDia, 6 - wdFim);
  const totalDias = Math.round((domingoFim.getTime() - segunda0.getTime()) / 86400000) + 1;
  const numSemanas = totalDias / 7;

  type Dia = { data: Date; iso: string; wd: number; conta: boolean; diaMes: number | null };
  const dias: Dia[] = Array.from({ length: totalDias }, (_, i) => {
    const data = addDias(segunda0, i);
    const noMes = data.getMonth() === mes - 1 && data.getFullYear() === ano;
    return {
      data,
      iso: toIso(data),
      wd: i % 7,
      conta: data >= inicioGeracao,
      diaMes: noMes ? data.getDate() : null,
    };
  });

  // Status de um dia já definido antes do início da geração
  const statusExistente = (tecId: string, data: Date): Fixo => {
    const noMesAtual = data.getMonth() === mes - 1 && data.getFullYear() === ano;
    const fonte = noMesAtual
      ? escalaAtual
      : escalaAnterior && escalaAnterior.mes === data.getMonth() + 1 && escalaAnterior.ano === data.getFullYear()
        ? escalaAnterior
        : null;
    const c = fonte?.celulas[`${tecId}:${data.getDate()}`];
    if (!c) return null;
    return c.status === "folga" ? "folga" : "trabalho";
  };

  // Dias fixos (antes do início): folga ou trabalho
  const fixo: Fixo[][] = tecs.map((t) =>
    dias.map((d) => (d.conta ? null : statusExistente(t.id, d.data) ?? "trabalho"))
  );

  // Dias seguidos trabalhados antes da primeira segunda-feira
  const streakAntes: number[] = tecs.map((t) => {
    let n = 0;
    for (let k = 1; k <= 14; k++) {
      const s = statusExistente(t.id, addDias(segunda0, -k));
      if (s !== "trabalho") break;
      n++;
    }
    return n;
  });

  // Continuidade: plano da semana que veio do mês anterior
  const planoAnterior =
    escalaAnterior?.meta?.ultimaSemana?.segunda === toIso(segunda0)
      ? escalaAnterior.meta.ultimaSemana.inicioPar
      : undefined;

  // Opções de início do par de folgas (0 = seg/ter ... 5 = sáb/dom; -1 = sem par)
  const opcoes: number[][][] = tecs.map((t, ti) =>
    Array.from({ length: numSemanas }, (_, w) => {
      const base = w * 7;
      const valida = (s: number) => {
        for (let k = 0; k < 7; k++) {
          const f = fixo[ti][base + k];
          const noPar = k === s || k === s + 1;
          if (f === "folga" && !noPar) return false;
          if (f === "trabalho" && noPar) return false;
        }
        return true;
      };
      let ops = [0, 1, 2, 3, 4, 5].filter(valida);
      if (!t.trabalhaFds) {
        const soFds = ops.filter((s) => s === 5);
        if (soFds.length) ops = soFds;
      }
      if (ops.length === 0) {
        ops = [0, 1, 2, 3, 4, 5].filter((s) => fixo[ti][base + s] === null && fixo[ti][base + s + 1] === null);
      }
      if (ops.length === 0) ops = [-1];
      const pref = w === 0 ? planoAnterior?.[t.id] : undefined;
      if (pref !== undefined && ops.includes(pref)) ops = [pref];
      return ops;
    })
  );

  // Fins de semana do mês que contam para "FDS completo de folga"
  const fdsDoMes: number[] = [];
  for (let w = 0; w < numSemanas; w++) {
    const sab = dias[w * 7 + 5];
    const dom = dias[w * 7 + 6];
    if (sab.conta && sab.diaMes !== null && dom.diaMes !== null) fdsDoMes.push(w);
  }
  const alvoFdsCompleto = Math.min(regras.minFdsCompletoFolga, fdsDoMes.length);

  const T = tecs.length;
  const D = totalDias;
  const trabalhaFds = tecs.map((t) => t.trabalhaFds);

  const folgaDia = (ti: number, i: number, s: number) => {
    const f = fixo[ti][i];
    if (f !== null) return f === "folga";
    const k = i % 7;
    return s >= 0 && (k === s || k === s + 1);
  };

  // Matriz de folgas reaproveitada a cada avaliação
  const folga: boolean[][] = Array.from({ length: T }, () => new Array(D).fill(false));

  function custo(sol: number[][]): { total: number; duro: number } {
    for (let ti = 0; ti < T; ti++) {
      for (let i = 0; i < D; i++) folga[ti][i] = folgaDia(ti, i, sol[ti][Math.floor(i / 7)]);
    }
    let duro = 0;
    let suave = 0;

    // Dias seguidos
    for (let ti = 0; ti < T; ti++) {
      let seq = streakAntes[ti];
      for (let i = 0; i < D; i++) {
        if (folga[ti][i]) seq = 0;
        else if (++seq > regras.maxDiasConsecutivos) duro += 1;
      }
    }

    // Cobertura por dia
    for (let i = 0; i < D; i++) {
      if (!dias[i].conta) continue;
      const wd = dias[i].wd;
      let trab = 0;
      let folgas = 0;
      for (let ti = 0; ti < T; ti++) {
        if (folga[ti][i]) folgas++;
        else if (wd < 5 || trabalhaFds[ti]) trab++;
      }
      if (wd >= 5) {
        if (trab < regras.minTrabalhandoFimSemana) duro += regras.minTrabalhandoFimSemana - trab;
      } else {
        if (trab < regras.minTrabalhandoDiaUtil) suave += 300 * (regras.minTrabalhandoDiaUtil - trab);
        suave += folgas * folgas * 4; // espalha as folgas nos dias úteis
      }
    }

    // Justiça entre técnicos de fim de semana
    for (let ti = 0; ti < T; ti++) {
      if (!trabalhaFds[ti]) continue;
      let completos = 0;
      for (const w of fdsDoMes) {
        if (folga[ti][w * 7 + 5] && folga[ti][w * 7 + 6]) completos++;
      }
      if (completos < alvoFdsCompleto) suave += 150 * (alvoFdsCompleto - completos);
      suave += completos * completos * 6;

      let fdsTrab = 0;
      for (let i = 0; i < D; i++) if (dias[i].conta && dias[i].diaMes !== null && dias[i].wd >= 5 && !folga[ti][i]) fdsTrab++;
      suave += fdsTrab * fdsTrab * 30;
    }

    return { total: duro * PESO_DURO + suave, duro };
  }

  const rand = rng(seed * 7919 + ano * 13 + mes);
  const pick = <X,>(arr: X[]) => arr[Math.floor(rand() * arr.length)];

  // Posições que podem variar
  const variaveis: [number, number][] = [];
  for (let ti = 0; ti < T; ti++) for (let w = 0; w < numSemanas; w++) if (opcoes[ti][w].length > 1) variaveis.push([ti, w]);

  let melhor: number[][] = opcoes.map((ws) => ws.map((o) => o[0]));
  let melhorCusto = custo(melhor);

  const MIN_REINICIOS = 3;
  const MAX_REINICIOS = 12;
  const ITERACOES = 5000 + variaveis.length * 300;
  for (let r = 0; r < MAX_REINICIOS && variaveis.length > 0; r++) {
    if (r >= MIN_REINICIOS && melhorCusto.duro === 0) break;
    const sol = opcoes.map((ws) => ws.map((o) => pick(o)));
    let atual = custo(sol);
    for (let it = 0; it < ITERACOES; it++) {
      const temp = 300 * Math.pow(0.001, it / ITERACOES);
      const [ti, w] = pick(variaveis);
      // Às vezes muda duas semanas seguidas do mesmo técnico
      const w2 = rand() < 0.35 && w + 1 < numSemanas && opcoes[ti][w + 1].length > 1 ? w + 1 : -1;
      const ant1 = sol[ti][w];
      const ant2 = w2 >= 0 ? sol[ti][w2] : 0;
      sol[ti][w] = pick(opcoes[ti][w]);
      if (w2 >= 0) sol[ti][w2] = pick(opcoes[ti][w2]);
      if (sol[ti][w] === ant1 && (w2 < 0 || sol[ti][w2] === ant2)) continue;
      const c = custo(sol);
      const delta = c.total - atual.total;
      if (delta <= 0 || rand() < Math.exp(-delta / temp)) {
        atual = c;
        if (c.total < melhorCusto.total) {
          melhorCusto = c;
          melhor = sol.map((x) => [...x]);
        }
      } else {
        sol[ti][w] = ant1;
        if (w2 >= 0) sol[ti][w2] = ant2;
      }
    }
  }

  // Monta as células
  custo(melhor); // preenche a matriz "folga" com a melhor solução
  const celulas: Record<string, CelulaEscala> = {};

  // Mantém o que já existia antes do início da escala 5x2 no mês
  if (escalaAtual) {
    for (const [k, c] of Object.entries(escalaAtual.celulas)) {
      const dia = Number(k.split(":")[1]);
      if (dia < primeiro) celulas[k] = c;
    }
  }

  const contB: Record<string, number> = {};
  tecs.forEach((t) => (contB[t.id] = 0));

  for (let i = 0; i < D; i++) {
    const d = dias[i];
    if (!d.conta || d.diaMes === null) continue;
    const trabalhandoFds: Tecnico[] = [];
    tecs.forEach((t, ti) => {
      const key = `${t.id}:${d.diaMes}`;
      const anterior = escalaAtual?.celulas[key];
      const ehFolga = folga[ti][i];
      const cel: CelulaEscala = { status: ehFolga ? "folga" : d.wd >= 5 ? "plantao" : "trabalho" };
      if (anterior?.lojasOverride) cel.lojasOverride = anterior.lojasOverride;
      if (anterior?.observacao) cel.observacao = anterior.observacao;
      celulas[key] = cel;
      if (!ehFolga && d.wd >= 5) trabalhandoFds.push(t);
    });

    // Turnos do fim de semana: metade (arredondada para baixo) no turno B.
    // No domingo, quem trabalhou no sábado tenta manter o mesmo turno.
    if (trabalhandoFds.length > 0) {
      const ontem = d.wd === 6 && d.diaMes > 1 ? d.diaMes - 1 : null;
      const turnoOntem = (t: Tecnico) => (ontem ? celulas[`${t.id}:${ontem}`]?.turno : undefined);
      const nB = Math.floor(trabalhandoFds.length / 2);
      const ordem = trabalhandoFds
        .map((t) => {
          const prev = turnoOntem(t);
          // menor = mais indicado para o turno B
          const pref = prev === "B" ? -100 : prev === "A" ? 100 : 0;
          return { t, k: pref + contB[t.id] + rand() * 0.5 };
        })
        .sort((a, b) => a.k - b.k)
        .map((x) => x.t);
      ordem.forEach((t, idx) => {
        const turno: TurnoFds = idx < nB ? "B" : "A";
        celulas[`${t.id}:${d.diaMes}`].turno = turno;
        if (turno === "B") contB[t.id]++;
      });
    }
  }

  // Dias seguidos antes do primeiro dia gerado (usado pelo validador)
  const streakEntrada: Record<string, number> = {};
  const idxInicio = dias.findIndex((d) => d.conta);
  tecs.forEach((t, ti) => {
    let seq = streakAntes[ti];
    for (let i = 0; i < idxInicio; i++) seq = folga[ti][i] ? 0 : seq + 1;
    streakEntrada[t.id] = seq;
  });

  // Plano da última semana se ela continua no próximo mês
  let ultimaSemana: MetaEscala["ultimaSemana"];
  if (wdFim !== 6) {
    const w = numSemanas - 1;
    const inicioPar: Record<string, number> = {};
    tecs.forEach((t, ti) => (inicioPar[t.id] = melhor[ti][w]));
    ultimaSemana = { segunda: toIso(addDias(segunda0, w * 7)), inicioPar };
  }

  return {
    escala: {
      ano,
      mes,
      celulas,
      meta: { streakEntrada, ultimaSemana, seed, versao: 2 },
    },
    temViolacao: melhorCusto.duro > 0,
  };
}

/** Usado pela tela para saber a partir de que dia o mês segue a 5x2 */
export function inicioNoMes(ano: number, mes: number, regras: RegrasConfig) {
  return primeiroDia5x2(ano, mes, regras.dataInicio5x2);
}

