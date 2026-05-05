import { Tecnico, EscalaMensal, CelulaEscala, StatusDia, RegrasConfig } from "./types";

function getWd(ano: number, mes: number, dia: number): number {
  const js = new Date(ano, mes - 1, dia).getDay();
  return js === 0 ? 6 : js - 1; // 0=Mon ... 5=Sat, 6=Sun
}

function shuffle<T>(arr: T[], seed: number): T[] {
  const a = [...arr];
  let s = Math.abs(seed) + 1;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function gerarEscala(
  ano: number,
  mes: number,
  tecnicos: Tecnico[],
  regras: RegrasConfig,
  escalaMesAnterior?: EscalaMensal | null
): EscalaMensal {
  const tecsAtivos = tecnicos.filter(t => t.ativo);
  if (tecsAtivos.length === 0) throw new Error("Nenhum técnico ativo.");

  const ndays = new Date(ano, mes, 0).getDate();
  const dias = Array.from({ length: ndays }, (_, i) => ({
    dia: i + 1,
    wd: getWd(ano, mes, i + 1),
  }));

  const sabados = dias.filter(x => x.wd === 5).map(x => x.dia);
  const domingos = dias.filter(x => x.wd === 6).map(x => x.dia);
  const fdsPares = sabados.map((s, i) => ({ sabado: s, domingo: domingos[i] }))
    .filter(p => p.sabado !== undefined && p.domingo !== undefined);
  const numFds = fdsPares.length;
  const fdsCompletos = regras.folgasSabadoPorTecnico; // = 2

  const MIN_PLANTAO_SAB = 2;
  const MIN_PLANTAO_DOM = 1;
  const N = tecsAtivos.length;

  // Carry streak from previous month
  const streakEntrada: Record<string, number> = {};
  const lastFdsRestado: Record<string, number> = {};

  if (escalaMesAnterior) {
    const prevNdays = new Date(escalaMesAnterior.ano, escalaMesAnterior.mes, 0).getDate();
    
    // Extract streakEntrada
    for (const tec of tecsAtivos) {
      let consec = 0;
      for (let d = prevNdays; d >= 1; d--) {
        const st = escalaMesAnterior.celulas[`${tec.id}:${d}`]?.status ?? "trabalho";
        if (st === "folga") break;
        consec++;
      }
      streakEntrada[tec.id] = consec;
    }

    // Extract or compute lastFdsRestado
    const savedLastFds = (escalaMesAnterior.celulas as any)["__lastFdsRestado"];
    if (savedLastFds) {
      Object.assign(lastFdsRestado, savedLastFds);
    } else {
      const prevDias = Array.from({ length: prevNdays }, (_, i) => {
        const d = i + 1;
        const js = new Date(escalaMesAnterior.ano, escalaMesAnterior.mes - 1, d).getDay();
        return { dia: d, wd: js === 0 ? 6 : js - 1 };
      });
      const prevSabs = prevDias.filter(x => x.wd === 5).map(x => x.dia);
      const prevDoms = prevDias.filter(x => x.wd === 6).map(x => x.dia);
      const prevFdsPares = prevSabs.map((s, i) => ({ sabado: s, domingo: prevDoms[i] }))
        .filter(p => p.sabado !== undefined && p.domingo !== undefined);

      for (const tec of tecsAtivos) {
        let lastIdx = -prevFdsPares.length - 1;
        for (let i = prevFdsPares.length - 1; i >= 0; i--) {
          const { sabado, domingo } = prevFdsPares[i];
          const sabStatus = escalaMesAnterior.celulas[`${tec.id}:${sabado}`]?.status;
          const domStatus = escalaMesAnterior.celulas[`${tec.id}:${domingo}`]?.status;
          if (sabStatus === "folga" || domStatus === "folga") {
            lastIdx = i - prevFdsPares.length;
            break;
          }
        }
        lastFdsRestado[tec.id] = lastIdx;
      }
    }
  } else {
    for (const tec of tecsAtivos) {
      streakEntrada[tec.id] = 0;
      lastFdsRestado[tec.id] = -1;
    }
  }

  // Pre-compute all valid options per technician
  type Option = {
    completos: number[];
    parciais: Record<number, 'sab' | 'dom'>;
    folgaDias: Set<number>;
    folgaSabs: Set<number>;
    folgaDoms: Set<number>;
  };

  function buildOptions(tecId: string, lastFdsRestadoMap: Record<string, number>): Option[] {
    const options: Option[] = [];
    const entradaStreak = streakEntrada[tecId] ?? 0;
    const lastPrev = lastFdsRestadoMap[tecId] ?? -1;

    const fdsIndices = Array.from({ length: numFds }, (_, i) => i);
    const completosCombos = getCombinations(fdsIndices, fdsCompletos);

    for (const completos of completosCombos) {
      const parciaisIdx = fdsIndices.filter(i => !completos.includes(i));
      const numParciais = parciaisIdx.length;

      for (let bits = 0; bits < (1 << numParciais); bits++) {
        const parciais: Record<number, 'sab' | 'dom'> = {};
        for (let j = 0; j < numParciais; j++) {
          parciais[parciaisIdx[j]] = (bits >> j) & 1 ? 'sab' : 'dom';
        }

        const folgaDias = new Set<number>();
        const folgaSabs = new Set<number>();
        const folgaDoms = new Set<number>();

        for (const i of completos) {
          folgaDias.add(fdsPares[i].sabado);
          folgaDias.add(fdsPares[i].domingo);
          folgaSabs.add(fdsPares[i].sabado);
          folgaDoms.add(fdsPares[i].domingo);
        }
        for (const [iStr, tipo] of Object.entries(parciais)) {
          const i = Number(iStr);
          if (tipo === 'sab') {
            folgaDias.add(fdsPares[i].sabado);
            folgaSabs.add(fdsPares[i].sabado);
          } else {
            folgaDias.add(fdsPares[i].domingo);
            folgaDoms.add(fdsPares[i].domingo);
          }
        }

        // Check streak including carry from previous month
        let consec = entradaStreak;
        let maxStreak = consec;
        for (const { dia } of dias) {
          if (folgaDias.has(dia)) { consec = 0; }
          else { consec++; if (consec > maxStreak) maxStreak = consec; }
        }

        if (maxStreak > regras.maxDiasConsecutivos) continue;

        // Check gap between last rest of prev month and first rest of this month
        const allRestFdsIndices = [
          ...completos,
          ...Object.keys(parciais).map(Number)
        ];
        const firstRestThisMonth = Math.min(...allRestFdsIndices);
        const gapFds = firstRestThisMonth - lastPrev;

        if (gapFds > 2) continue;

        options.push({ completos, parciais, folgaDias, folgaSabs, folgaDoms });
      }
    }
    return options;
  }

  function getCombinations<T>(arr: T[], k: number): T[][] {
    if (k === 0) return [[]];
    if (arr.length < k) return [];
    const [first, ...rest] = arr;
    const withFirst = getCombinations(rest, k - 1).map(c => [first, ...c]);
    const withoutFirst = getCombinations(rest, k);
    return [...withFirst, ...withoutFirst];
  }

  function solve(seed: number): { tec: Tecnico; opt: Option }[] | null {
    const allOptions = tecsAtivos.map(tec => ({
      tec,
      opts: shuffle(buildOptions(tec.id, lastFdsRestado), seed + tecsAtivos.indexOf(tec) * 7),
    }));

    allOptions.sort((a, b) => a.opts.length - b.opts.length);

    const cntSab: Record<number, number> = {};
    const cntDom: Record<number, number> = {};
    for (const s of sabados) cntSab[s] = 0;
    for (const d of domingos) cntDom[d] = 0;

    const assigned: { tec: Tecnico; opt: Option }[] = [];

    function backtrack(idx: number): boolean {
      if (idx === allOptions.length) {
        const sabOk = sabados.every(s => N - cntSab[s] >= MIN_PLANTAO_SAB);
        const domOk = domingos.every(d => N - cntDom[d] >= MIN_PLANTAO_DOM);
        return sabOk && domOk;
      }

      const { tec, opts } = allOptions[idx];

      for (const opt of opts) {
        let feasible = true;

        for (const s of opt.folgaSabs) {
          if (cntSab[s] + 1 > N - MIN_PLANTAO_SAB) { feasible = false; break; }
        }
        if (!feasible) continue;

        for (const d of opt.folgaDoms) {
          if (cntDom[d] + 1 > N - MIN_PLANTAO_DOM) { feasible = false; break; }
        }
        if (!feasible) continue;

        for (const s of opt.folgaSabs) cntSab[s]++;
        for (const d of opt.folgaDoms) cntDom[d]++;
        assigned.push({ tec, opt });

        if (backtrack(idx + 1)) return true;

        assigned.pop();
        for (const s of opt.folgaSabs) cntSab[s]--;
        for (const d of opt.folgaDoms) cntDom[d]++;
      }

      return false;
    }

    return backtrack(0) ? assigned : null;
  }

  let result: { tec: Tecnico; opt: Option }[] | null = null;
  for (let seed = 0; seed < 500; seed++) {
    result = solve(seed);
    if (result) break;
  }

  if (!result) {
    throw new Error(
      `Não foi possível gerar uma escala válida para ${ano}/${mes}. ` +
      `Com ${N} técnicos, ${fdsCompletos} fins de semana completos de folga cada, ` +
      `mínimo ${MIN_PLANTAO_SAB} no sábado e ${MIN_PLANTAO_DOM} no domingo — ` +
      `as restrições não podem ser satisfeitas simultaneamente.`
    );
  }

  const celulas: Record<string, CelulaEscala> = {};
  const savedStreak = { ...streakEntrada };
  const lastFdsRestadoFinal: Record<string, number> = {};

  for (const { tec, opt } of result) {
    let workIndex = 0;
    for (const { dia, wd } of dias) {
      const isFolga = opt.folgaDias.has(dia);
      const isWeekend = wd >= 5;
      let status: StatusDia;
      if (isFolga) status = "folga";
      else if (isWeekend) status = "plantao";
      else status = "trabalho";
      const hub = isFolga ? undefined : tec.hubs[workIndex % tec.hubs.length];
      if (!isFolga) workIndex++;
      celulas[`${tec.id}:${dia}`] = { status, hub };
    }

    // Calculate last rest weekend of THIS month for the next month's carry-over
    const allRestFdsIndices = [
      ...opt.completos,
      ...Object.keys(opt.parciais).map(Number)
    ];
    const lastRestThisMonth = Math.max(...allRestFdsIndices);
    lastFdsRestadoFinal[tec.id] = lastRestThisMonth - numFds;
  }

  celulas["__streakEntrada"] = savedStreak as any;
  celulas["__lastFdsRestado"] = lastFdsRestadoFinal as any;
  
  return { ano, mes, celulas, streakEntrada: savedStreak };
}