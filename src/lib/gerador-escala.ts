import { CelulaEscala, EscalaMensal, Ferias, RegrasConfig, Tecnico, TurnoFds } from "./types";
import { addDias, diasNoMes, formatarDataCurta, primeiroDia5x2 } from "./datas";
import { alvoFolgasFds, IDEAL_TRABALHANDO_FDS } from "./regras-fds";

/**
 * Gerador da escala 5x2.
 *
 * Regras obrigatórias:
 * - Cada semana (segunda a domingo) tem exatamente 2 folgas por técnico.
 *   As folgas podem ser seguidas ou separadas.
 * - Quem não trabalha no fim de semana folga sábado e domingo.
 * - Ninguém passa do máximo de dias seguidos trabalhando.
 * - Entre duas folgas há pelo menos 2 dias de trabalho (nada de folga, trabalha, folga).
 * - Mínimo de técnicos em cada dia de fim de semana, com turno A e B.
 * - Cada técnico tem 2 fins de semana completos (sábado e domingo) de folga no mês
 *   (ou o máximo possível em meses com poucos fins de semana, sem tirar o mínimo).
 *
 * - Férias: o técnico não conta nesses dias e volta trabalhando
 *   (1º dia obrigatório, 2º dia quando der).
 *
 * Objetivos (tenta cumprir):
 * - Evitar 3 ou mais folgas seguidas (ex.: sáb + dom e já seg).
 * - Mínimo em dia útil e folgas espalhadas pela semana.
 * - Dividir os fins de semana trabalhados de forma justa.
  *
 * Semanas que começam no mês anterior usam os dias já salvos dele,
 * então a escala continua certinha na virada do mês.
 */

type Fixo = "F" | "W" | "V" | null; // V = férias

export type EntradaGeracao = {
  ano: number;
  mes: number;
  tecnicos: Tecnico[];
  regras: RegrasConfig;
  escalaAnterior?: EscalaMensal | null;
  escalaAtual?: EscalaMensal | null;
  /** Escala do mês seguinte (dias da última semana que caem nele) */
  escalaProxima?: EscalaMensal | null;
  /** Férias lançadas: nesses dias o técnico não conta na escala */
  ferias?: Ferias[];
  seed?: number;
};

export type ResultadoGeracao = {
  escala: EscalaMensal;
  /** true se alguma regra obrigatória não pôde ser cumprida */
  temViolacao: boolean;
  /** Dias da última semana que caem no mês seguinte e ainda não existiam lá */
  celulasProximo: Record<string, CelulaEscala>;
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

/** Todas as combinações de 2 dias da semana, como máscara de bits (bit 0 = segunda) */
const PARES: number[] = [];
for (let a = 0; a < 7; a++) for (let b = a + 1; b < 7; b++) PARES.push((1 << a) | (1 << b));
const FDS = (1 << 5) | (1 << 6);
const MASCARAS = Array.from({ length: 128 }, (_, m) => m);
const bits = (m: number) => { let n = 0; while (m) { n += m & 1; m >>= 1; } return n; };

export function gerarEscala({
  ano,
  mes,
  tecnicos,
  regras,
  escalaAnterior,
  escalaAtual,
  escalaProxima,
  ferias = [],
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
  const ultimo = new Date(ano, mes - 1, nd);
  const wdIni = (inicio.getDay() + 6) % 7;
  const wdFim = (ultimo.getDay() + 6) % 7;
  const segunda0 = addDias(inicio, -wdIni);
  const D = Math.round((addDias(ultimo, 6 - wdFim).getTime() - segunda0.getTime()) / 86400000) + 1;
  const W = D / 7;
  const T = tecs.length;
  const max = regras.maxDiasConsecutivos;

  type Dia = { wd: number; conta: boolean; diaMes: number | null };
  const dias: Dia[] = Array.from({ length: D }, (_, i) => {
    const d = addDias(segunda0, i);
    const noMes = d.getMonth() === mes - 1 && d.getFullYear() === ano;
    return { wd: i % 7, conta: d >= inicio, diaMes: noMes ? d.getDate() : null };
  });

  // Dia já definido (mês anterior ou antes do início neste mês)
  const statusSalvo = (tecId: string, data: Date): Fixo => {
    const noMes = data.getMonth() === mes - 1 && data.getFullYear() === ano;
    const mesmo = (e?: EscalaMensal | null) => !!e && e.mes === data.getMonth() + 1 && e.ano === data.getFullYear();
    const fonte = noMes ? escalaAtual : mesmo(escalaAnterior) ? escalaAnterior : mesmo(escalaProxima) ? escalaProxima : null;
    const c = fonte?.celulas[`${tecId}:${data.getDate()}`];
    if (!c) return null;
    return c.status === "folga" ? "F" : c.status === "ferias" ? "V" : "W";
  };

  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const emFerias = (tecId: string, data: Date) => {
    const k = iso(data);
    return ferias.some((f) => f.tecnicoId === tecId && f.inicio <= k && k <= f.fim);
  };

  // Dias que já existem e devem ser mantidos:
  // - primeira semana do mês quando ela começou no mês anterior (já calculada lá)
  // - dias do mês seguinte na última semana, se já existirem
  const mantido = (tecId: string, i: number): boolean => {
    const d = addDias(segunda0, i);
    const noMes = d.getMonth() === mes - 1 && d.getFullYear() === ano;
    if (noMes) return i < 7 && wdIni > 0 && primeiro === 1 && !!escalaAtual?.celulas[`${tecId}:${d.getDate()}`];
    return d > ultimo && statusSalvo(tecId, d) !== null;
  };

  // Dias da primeira semana que caem antes do início ficam como estão
  const fixo: Fixo[][] = tecs.map((t) =>
    dias.map((d, i) => {
      if (d.conta && !mantido(t.id, i) && emFerias(t.id, addDias(segunda0, i))) return "V";
      if (!d.conta) return statusSalvo(t.id, addDias(segunda0, i)) ?? "W";
      if (mantido(t.id, i)) return statusSalvo(t.id, addDias(segunda0, i));
      return null;
    })
  );

  // Sequências logo antes da primeira segunda-feira
  const antesW: number[] = [];
  const antesF: number[] = [];
  tecs.forEach((t) => {
    let w = 0;
    for (let k = 1; k <= 14 && statusSalvo(t.id, addDias(segunda0, -k)) === "W"; k++) w++;
    let f = 0;
    for (let k = 1; k <= 7 && statusSalvo(t.id, addDias(segunda0, -k)) === "F"; k++) f++;
    antesW.push(w);
    antesF.push(f);
  });

  // Antes do bloco de trabalho que vem do mês anterior havia uma folga?
  const antesFolgaAntesDoBloco: boolean[] = tecs.map(
    (t, ti) => antesW[ti] > 0 && statusSalvo(t.id, addDias(segunda0, -(antesW[ti] + 1))) === "F"
  );

  const ferDia: boolean[][] = fixo.map((linha) => linha.map((f) => f === "V"));
  // Volta de férias: dias logo depois do último dia de férias
  const voltaDia: number[][] = tecs.map((t, ti) => {
    const v = new Array(D).fill(0);
    for (let i = 0; i < D; i++) {
      const antes = i === 0 ? statusSalvo(t.id, addDias(segunda0, -1)) === "V" : ferDia[ti][i - 1];
      const antes2 = i <= 1 ? statusSalvo(t.id, addDias(segunda0, i - 2)) === "V" : ferDia[ti][i - 2];
      if (ferDia[ti][i]) continue;
      if (antes) v[i] = 1;
      else if (antes2 && i > 0 && !ferDia[ti][i - 1]) v[i] = 2;
    }
    return v;
  });

  // Opções de folga por técnico e semana (máscaras de 7 bits)
  const opcoes: number[][][] = tecs.map((t, ti) =>
    Array.from({ length: W }, (_, w) => {
      let folgaFixa = 0;
      let trabFixo = 0;
      let nFer = 0;
      for (let k = 0; k < 7; k++) {
        const f = fixo[ti][w * 7 + k];
        if (f === "F") folgaFixa |= 1 << k;
        if (f === "W" || f === "V") trabFixo |= 1 << k;
        if (f === "V") nFer++;
      }
      // Semana com férias: folgas proporcionais aos dias que sobram
      const resto = 7 - nFer;
      const qtd = nFer === 0 ? 2 : resto >= 6 ? 2 : resto >= 3 ? 1 : 0;
      const base = qtd === 2 ? PARES : MASCARAS.filter((m) => bits(m) === qtd);
      let ops = base.filter((m) => (m & folgaFixa) === folgaFixa && (m & trabFixo) === 0);
      if (!t.trabalhaFds) {
        const soFds = ops.filter((m) => (m & FDS) === (FDS & ~trabFixo) && bits(m) === qtd);
        if (soFds.length) ops = soFds;
      }
      if (ops.length === 0) ops = [folgaFixa]; // semana já resolvida antes
      return ops;
    })
  );

  // Regra obrigatória: 2 fins de semana completos (sábado E domingo) de folga no mês
  const nFds = tecs.filter((t) => t.trabalhaFds).length;
  const fdsDoMes: number[] = [];
  for (let w = 0; w < W; w++) {
    const sab = dias[w * 7 + 5];
    const dom = dias[w * 7 + 6];
    if (sab.conta && sab.diaMes !== null && dom.diaMes !== null) fdsDoMes.push(w);
  }
  // Fim de semana que já cai no mês seguinte: dar o máximo de folgas completas
  // ali ajuda o próximo mês a fechar os 2 fins de semana de cada técnico.
  const fdsProximo: number[] = [];
  for (let w = 0; w < W; w++) {
    const sab = dias[w * 7 + 5];
    const dom = dias[w * 7 + 6];
    if (sab.conta && sab.diaMes === null && dom.diaMes === null) fdsProximo.push(w);
  }
  const capFds = Math.max(0, nFds - regras.minTrabalhandoFimSemana);
  const alvoFds = alvoFolgasFds(fdsDoMes.length, nFds, regras.minTrabalhandoFimSemana);
  const podeFds = tecs.map((t) => t.trabalhaFds);

  const folga: boolean[][] = Array.from({ length: T }, () => new Array(D).fill(false));

  function custo(sol: number[][]) {
    for (let ti = 0; ti < T; ti++) {
      for (let i = 0; i < D; i++) folga[ti][i] = (sol[ti][Math.floor(i / 7)] & (1 << (i % 7))) !== 0;
    }
    let duro = 0;
    let suave = 0;

    for (let ti = 0; ti < T; ti++) {
      let seq = antesW[ti];
      let runF = antesF[ti];
      // o bloco de trabalho atual começou logo depois de uma folga?
      let depoisDeFolga = antesW[ti] === 0 ? antesF[ti] > 0 : antesFolgaAntesDoBloco[ti];
      for (const w of fdsProximo) {
      let n = 0;
      for (let ti = 0; ti < T; ti++) if (tecs[ti].trabalhaFds && folga[ti][w*7+5] && folga[ti][w*7+6]) n++;
      suave += 150 * Math.max(0, capFds - n);
    }

    for (let i = 0; i < D; i++) {
        if (ferDia[ti][i]) { seq = 0; runF = 0; depoisDeFolga = false; continue; }
        // volta de férias: 1º dia trabalhando (obrigatório), 2º quando der
        if (voltaDia[ti][i] === 1 && folga[ti][i]) duro += 1;
        if (voltaDia[ti][i] === 2 && folga[ti][i]) suave += 600;
        if (folga[ti][i]) {
          // Proibido folga, 1 dia de trabalho, folga (mínimo 2 dias trabalhando entre folgas)
          if (seq === 1 && depoisDeFolga) duro += 1;
          seq = 0;
          if (++runF >= 3) suave += 400; // evita sáb + dom e já seg
        } else {
          if (seq === 0) depoisDeFolga = runF > 0;
          runF = 0;
          if (++seq > max) duro += 1;
        }
      }
    }

    for (let i = 0; i < D; i++) {
      if (!dias[i].conta) continue;
      const wd = dias[i].wd;
      let folgas = 0;
      let trab = 0;
      for (let ti = 0; ti < T; ti++) {
        if (ferDia[ti][i]) continue;
        if (folga[ti][i]) folgas++;
        else if (wd < 5 || podeFds[ti]) trab++;
      }
      if (wd >= 5) {
        if (trab < regras.minTrabalhandoFimSemana) duro += regras.minTrabalhandoFimSemana - trab;
        // ideal (quando der): 4 trabalhando
        const ideal = Math.max(regras.minTrabalhandoFimSemana, IDEAL_TRABALHANDO_FDS);
        if (trab < ideal) suave += 200 * (ideal - trab) * (ideal - trab);
      } else if (trab < regras.minTrabalhandoDiaUtil) {
        suave += 300 * (regras.minTrabalhandoDiaUtil - trab);
      }
      suave += folgas * folgas * 10;
    }

    // Fins de semana: folgas completas obrigatórias e divisão justa
    const trabFds: number[] = [];
    for (let ti = 0; ti < T; ti++) {
      if (!podeFds[ti]) continue;
      let completos = 0;
      let livres = 0;
      for (const w of fdsDoMes) {
        if (ferDia[ti][w * 7 + 5] || ferDia[ti][w * 7 + 6]) continue;
        livres++;
        if (folga[ti][w * 7 + 5] && folga[ti][w * 7 + 6]) completos++;
      }
      // com férias no mês, o alvo cai na proporção dos fins de semana livres
      const alvoTi = livres === fdsDoMes.length ? alvoFds : Math.min(livres, Math.round((alvoFds * livres) / Math.max(1, fdsDoMes.length)));
      if (completos < alvoTi) duro += alvoTi - completos;
      let n = 0;
      for (let i = 0; i < D; i++) if (dias[i].conta && dias[i].diaMes !== null && dias[i].wd >= 5 && !folga[ti][i] && !ferDia[ti][i]) n++;
      trabFds.push(n);
    }
    if (trabFds.length) {
      const media = trabFds.reduce((a, b) => a + b, 0) / trabFds.length;
      for (const n of trabFds) suave += (n - media) * (n - media) * 25;
    }

    return { total: duro * 1000 + suave, duro };
  }

  const rand = rng(seed * 7919 + ano * 13 + mes);
  const pick = <X,>(arr: X[]) => arr[Math.floor(rand() * arr.length)];
  const variaveis: [number, number][] = [];
  for (let ti = 0; ti < T; ti++) for (let w = 0; w < W; w++) if (opcoes[ti][w].length > 1) variaveis.push([ti, w]);

  let melhor = opcoes.map((ws) => ws.map((o) => pick(o)));
  let melhorCusto = custo(melhor);
  const ITER = 6000 + variaveis.length * 350;
  for (let r = 0; r < 12 && variaveis.length > 0; r++) {
    if (r >= 3 && melhorCusto.duro === 0) break;
    const sol = opcoes.map((ws) => ws.map((o) => pick(o)));
    let atual = custo(sol);
    for (let it = 0; it < ITER; it++) {
      const temp = 300 * Math.pow(0.001, it / ITER);
      // troca: dois técnicos trocam a semana entre si (mantém a cobertura)
      if (rand() < 0.35) {
        const [ti, w] = pick(variaveis);
        const [tj, wj] = pick(variaveis);
        if (wj === w && tj !== ti && sol[ti][w] !== sol[tj][w] &&
            opcoes[ti][w].includes(sol[tj][w]) && opcoes[tj][w].includes(sol[ti][w])) {
          const a = sol[ti][w], b = sol[tj][w];
          sol[ti][w] = b; sol[tj][w] = a;
          const c = custo(sol);
          const delta = c.total - atual.total;
          if (delta <= 0 || rand() < Math.exp(-delta / temp)) {
            atual = c;
            if (c.total < melhorCusto.total) { melhorCusto = c; melhor = sol.map((x) => [...x]); }
          } else { sol[ti][w] = a; sol[tj][w] = b; }
        }
        continue;
      }
      const [ti, w] = pick(variaveis);
      // às vezes muda duas semanas seguidas do mesmo técnico
      const w2 = rand() < 0.3 && w + 1 < W && opcoes[ti][w + 1].length > 1 ? w + 1 : -1;
      const a1 = sol[ti][w];
      const a2 = w2 >= 0 ? sol[ti][w2] : 0;
      sol[ti][w] = pick(opcoes[ti][w]);
      if (w2 >= 0) sol[ti][w2] = pick(opcoes[ti][w2]);
      if (sol[ti][w] === a1 && (w2 < 0 || sol[ti][w2] === a2)) continue;
      const c = custo(sol);
      const delta = c.total - atual.total;
      if (delta <= 0 || rand() < Math.exp(-delta / temp)) {
        atual = c;
        if (c.total < melhorCusto.total) {
          melhorCusto = c;
          melhor = sol.map((x) => [...x]);
        }
      } else {
        sol[ti][w] = a1;
        if (w2 >= 0) sol[ti][w2] = a2;
      }
    }
  }

  // Monta as células
  custo(melhor);
  const celulas: Record<string, CelulaEscala> = {};
  if (escalaAtual) {
    for (const [k, c] of Object.entries(escalaAtual.celulas)) {
      if (Number(k.split(":")[1]) < primeiro) celulas[k] = c;
    }
  }
  const contB: Record<string, number> = {};
  tecs.forEach((t) => (contB[t.id] = 0));

  const celulasProximo: Record<string, CelulaEscala> = {};

  for (let i = 0; i < D; i++) {
    const d = dias[i];
    if (!d.conta) continue;
    const proximoMes = d.diaMes === null;
    const dia = proximoMes ? addDias(segunda0, i).getDate() : d.diaMes!;
    const destino = proximoMes ? celulasProximo : celulas;
    const noFds: Tecnico[] = [];
    tecs.forEach((t, ti) => {
      const key = `${t.id}:${dia}`;
      if (mantido(t.id, i)) {
        // já existia: mantém como está
        if (!proximoMes && escalaAtual?.celulas[key]) celulas[key] = escalaAtual.celulas[key];
        return;
      }
      const anterior = proximoMes ? escalaProxima?.celulas[key] : escalaAtual?.celulas[key];
      const cel: CelulaEscala = {
        status: ferDia[ti][i] ? "ferias" : folga[ti][i] ? "folga" : d.wd >= 5 ? "plantao" : "trabalho",
      };
      if (anterior?.lojasOverride) cel.lojasOverride = anterior.lojasOverride;
      if (anterior?.observacao && anterior.observacao !== "Folga de ajuste") cel.observacao = anterior.observacao;
      destino[key] = cel;
      if (!folga[ti][i] && !ferDia[ti][i] && d.wd >= 5) noFds.push(t);
    });

    // Turnos: metade (para baixo) no turno B; no domingo tenta manter o do sábado
    if (noFds.length > 0) {
      const ontem = d.wd === 6 && dia > 1 ? dia - 1 : null;
      const celulasOntem = destino;
      const nB = Math.floor(noFds.length / 2);
      noFds
        .map((t) => {
          const prev = ontem ? celulasOntem[`${t.id}:${ontem}`]?.turno : undefined;
          const pref = prev === "B" ? -100 : prev === "A" ? 100 : 0;
          return { t, k: pref + contB[t.id] + rand() * 0.5 };
        })
        .sort((a, b) => a.k - b.k)
        .forEach(({ t }, idx) => {
          const turno: TurnoFds = idx < nB ? "B" : "A";
          destino[`${t.id}:${dia}`].turno = turno;
          if (turno === "B") contB[t.id]++;
        });
    }
  }

  // Dias seguidos trabalhados antes do primeiro dia gerado (usado pelo validador)
  const streakEntrada: Record<string, number> = {};
  const idxIni = dias.findIndex((d) => d.conta);
  tecs.forEach((t, ti) => {
    let seq = antesW[ti];
    for (let i = 0; i < idxIni; i++) seq = folga[ti][i] || ferDia[ti][i] ? 0 : seq + 1;
    streakEntrada[t.id] = seq;
  });

  return {
    escala: { ano, mes, celulas, meta: { streakEntrada, seed, versao: 4 } },
    temViolacao: melhorCusto.duro > 0,
    celulasProximo,
  };
}
