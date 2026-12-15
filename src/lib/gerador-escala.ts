import { CelulaEscala, EscalaMensal, RegrasConfig, Tecnico, TurnoFds } from "./types";
import { addDias, diasNoMes, formatarDataCurta, primeiroDia5x2 } from "./datas";

/**
 * Gerador da escala 5x2.
 *
 * Cada técnico tem uma "fase" no mês: o dia da semana em que começa
 * sua folga de 2 dias (0 = seg+ter ... 5 = sáb+dom, 6 = dom+seg).
 * Assim ele trabalha 5 dias e folga 2, sempre nos mesmos dias do mês.
 *
 * Se o mês anterior existe, cada técnico continua o mesmo ciclo
 * (a escala não quebra na virada do mês). Ajustes e trocas manuais
 * feitos no mês anterior são respeitados.
 *
 * Para quem não tem mês anterior (início da escala ou técnico novo),
 * o gerador escolhe as fases para:
 * - garantir o mínimo no fim de semana (com turno A e B);
 * - espalhar as folgas pela semana, sem esvaziar nenhum dia.
 *
 * No início da escala pode ser preciso um dia de folga de ajuste
 * para ninguém passar do máximo de dias seguidos.
 */

type Status = "W" | "F" | "U"; // trabalho, folga, desconhecido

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

const FASES = [0, 1, 2, 3, 4, 5, 6];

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
  const inicio = new Date(ano, mes - 1, primeiro);
  const segundaInicio = addDias(inicio, -((inicio.getDay() + 6) % 7));
  const N = nd - primeiro + 1; // dias gerados
  const wdDe = (i: number) => (new Date(ano, mes - 1, primeiro + i).getDay() + 6) % 7;
  const wds = Array.from({ length: N }, (_, i) => wdDe(i));
  const max = regras.maxDiasConsecutivos;

  // Status de um dia antes do início da geração
  const statusAntes = (tecId: string, data: Date): Status => {
    const noMes = data.getMonth() === mes - 1 && data.getFullYear() === ano;
    const fonte = noMes
      ? escalaAtual
      : escalaAnterior && escalaAnterior.mes === data.getMonth() + 1 && escalaAnterior.ano === data.getFullYear()
        ? escalaAnterior
        : null;
    const c = fonte?.celulas[`${tecId}:${data.getDate()}`];
    if (c) return c.status === "folga" ? "F" : "W";
    // Dias da mesma semana antes do início (ex.: seg e ter antes de 16/12) contam como trabalho
    if (noMes && data >= segundaInicio) return "W";
    return "U";
  };

  // Dias seguidos trabalhados e folgas seguidas logo antes do início
  const streakAntes: number[] = [];
  const folgaAntes: number[] = [];
  tecs.forEach((t) => {
    let w = 0;
    for (let k = 1; k <= 14; k++) {
      if (statusAntes(t.id, addDias(inicio, -k)) !== "W") break;
      w++;
    }
    let f = 0;
    for (let k = 1; k <= 7; k++) {
      if (statusAntes(t.id, addDias(inicio, -k)) !== "F") break;
      f++;
    }
    streakAntes.push(w);
    folgaAntes.push(f);
  });

  // Continuidade: se o mês anterior existe, cada técnico segue o mesmo ciclo
  // (5 dias de trabalho e 2 de folga), sem quebrar na virada do mês.
  const faseContinua = (tecId: string): number | null => {
    if (!escalaAnterior) return null;
    const ndAnt = diasNoMes(escalaAnterior.ano, escalaAnterior.mes);
    const folgaAnt = (d: number) => escalaAnterior.celulas[`${tecId}:${d}`]?.status === "folga";
    const wdAnt = (d: number) => (new Date(escalaAnterior.ano, escalaAnterior.mes - 1, d).getDay() + 6) % 7;
    let d = ndAnt;
    while (d >= 1) {
      if (!folgaAnt(d)) { d--; continue; }
      let ini = d;
      while (ini - 1 >= 1 && folgaAnt(ini - 1)) ini--;
      const n = d - ini + 1;
      // par completo: a fase é o primeiro dia do par
      if (n >= 2) return wdAnt(d - 1);
      // 1 folga no último dia do mês: o par continua no dia 1
      if (d === ndAnt) return wdAnt(d);
      d = ini - 1; // folga isolada (ajuste): procura antes
    }
    const meta = escalaAnterior.meta?.fase?.[tecId];
    return meta ?? null;
  };

  // Simula o mês de um técnico com uma fase
  type Sim = { folga: boolean[]; ajuste: boolean[]; extras: number; longas: number };
  const simular = (ti: number, fase: number): Sim => {
    const folga = new Array<boolean>(N).fill(false);
    const ajuste = new Array<boolean>(N).fill(false);
    let seq = streakAntes[ti];
    let runF = folgaAntes[ti];
    let extras = 0;
    let longas = 0;
    for (let i = 0; i < N; i++) {
      const wd = wds[i];
      let f = wd === fase || wd === (fase + 1) % 7;
      if (!f && seq + 1 > max) {
        f = true;
        ajuste[i] = true;
        extras++;
      }
      if (f) {
        runF++;
        if (runF > 2) longas++;
        seq = 0;
      } else {
        runF = 0;
        seq++;
      }
      folga[i] = f;
    }
    return { folga, ajuste, extras, longas };
  };

  // Pré-calcula todas as simulações
  const opcoes: number[][] = tecs.map((t) => {
    if (!t.trabalhaFds) return [5];
    const f = faseContinua(t.id);
    return f === null ? FASES : [f];
  });
  const sims: Sim[][] = tecs.map((_, ti) => FASES.map((f) => simular(ti, f)));

  const T = tecs.length;
  const podeFds = tecs.map((t) => t.trabalhaFds);

  function custo(fases: number[]) {
    let duro = 0;
    let suave = 0;
    for (let i = 0; i < N; i++) {
      const wd = wds[i];
      let folgas = 0;
      let trab = 0;
      for (let ti = 0; ti < T; ti++) {
        if (sims[ti][fases[ti]].folga[i]) folgas++;
        else if (wd < 5 || podeFds[ti]) trab++;
      }
      if (wd >= 5) {
        if (trab < regras.minTrabalhandoFimSemana) duro += regras.minTrabalhandoFimSemana - trab;
      } else if (trab < regras.minTrabalhandoDiaUtil) {
        suave += 300 * (regras.minTrabalhandoDiaUtil - trab);
      }
      suave += folgas * folgas * 10; // espalha as folgas
    }
    for (let ti = 0; ti < T; ti++) {
      const s = sims[ti][fases[ti]];
      suave += s.extras * 25 + s.longas * 30;
    }
    return { total: duro * 1000 + suave, duro };
  }

  const rand = rng(seed * 7919 + ano * 13 + mes);
  const pick = <X,>(arr: X[]) => arr[Math.floor(rand() * arr.length)];
  const variaveis = tecs.map((_, ti) => ti).filter((ti) => opcoes[ti].length > 1);

  let melhor = opcoes.map((o) => pick(o));
  let melhorCusto = custo(melhor);
  const ITER = 4000;
  for (let r = 0; r < 6 && variaveis.length > 0; r++) {
    const sol = opcoes.map((o) => pick(o));
    let atual = custo(sol);
    for (let it = 0; it < ITER; it++) {
      const temp = 400 * Math.pow(0.001, it / ITER);
      const ti = pick(variaveis);
      const antigo = sol[ti];
      // às vezes troca a fase de dois técnicos
      const tj = rand() < 0.3 ? pick(variaveis) : -1;
      if (tj >= 0 && tj !== ti) {
        sol[ti] = sol[tj];
        sol[tj] = antigo;
      } else {
        sol[ti] = pick(opcoes[ti]);
      }
      const c = custo(sol);
      const delta = c.total - atual.total;
      if (delta <= 0 || rand() < Math.exp(-delta / temp)) {
        atual = c;
        if (c.total < melhorCusto.total) {
          melhorCusto = c;
          melhor = [...sol];
        }
      } else if (tj >= 0 && tj !== ti) {
        sol[tj] = sol[ti];
        sol[ti] = antigo;
      } else {
        sol[ti] = antigo;
      }
    }
  }

  // Monta as células
  const celulas: Record<string, CelulaEscala> = {};
  if (escalaAtual) {
    for (const [k, c] of Object.entries(escalaAtual.celulas)) {
      if (Number(k.split(":")[1]) < primeiro) celulas[k] = c;
    }
  }

  const contB: Record<string, number> = {};
  tecs.forEach((t) => (contB[t.id] = 0));

  for (let i = 0; i < N; i++) {
    const dia = primeiro + i;
    const wd = wds[i];
    const noFds: Tecnico[] = [];
    tecs.forEach((t, ti) => {
      const key = `${t.id}:${dia}`;
      const s = sims[ti][melhor[ti]];
      const anterior = escalaAtual?.celulas[key];
      const cel: CelulaEscala = { status: s.folga[i] ? "folga" : wd >= 5 ? "plantao" : "trabalho" };
      if (s.ajuste[i]) cel.observacao = "Folga de ajuste";
      else if (anterior?.observacao && anterior.observacao !== "Folga de ajuste") cel.observacao = anterior.observacao;
      if (anterior?.lojasOverride) cel.lojasOverride = anterior.lojasOverride;
      celulas[key] = cel;
      if (!s.folga[i] && wd >= 5) noFds.push(t);
    });

    // Turnos: metade (para baixo) no turno B; no domingo tenta manter o turno do sábado
    if (noFds.length > 0) {
      const ontem = wd === 6 && dia > 1 ? dia - 1 : null;
      const nB = Math.floor(noFds.length / 2);
      noFds
        .map((t) => {
          const prev = ontem ? celulas[`${t.id}:${ontem}`]?.turno : undefined;
          const pref = prev === "B" ? -100 : prev === "A" ? 100 : 0;
          return { t, k: pref + contB[t.id] + rand() * 0.5 };
        })
        .sort((a, b) => a.k - b.k)
        .forEach(({ t }, idx) => {
          const turno: TurnoFds = idx < nB ? "B" : "A";
          celulas[`${t.id}:${dia}`].turno = turno;
          if (turno === "B") contB[t.id]++;
        });
    }
  }

  const streakEntrada: Record<string, number> = {};
  const fase: Record<string, number> = {};
  tecs.forEach((t, ti) => {
    streakEntrada[t.id] = streakAntes[ti];
    fase[t.id] = melhor[ti];
  });

  return {
    escala: { ano, mes, celulas, meta: { streakEntrada, fase, seed, versao: 3 } },
    temViolacao: melhorCusto.duro > 0,
  };
}
