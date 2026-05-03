import { Tecnico, EscalaMensal, CelulaEscala, StatusDia, RegrasConfig } from "./types";
import { calcularStreakSaida } from "./streak-utils";

// Embaralhamento pseudo-aleatório determinístico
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

// Converte getDay() do JS (0=Dom) para dia da semana baseado em Segunda (0=Seg, 5=Sáb, 6=Dom)
function getWeekday(ano: number, mes: number, dia: number): number {
  const jsDay = new Date(ano, mes - 1, dia).getDay();
  return jsDay === 0 ? 6 : jsDay - 1;
}

/**
 * Distribuição principal: atribui exatamente folgasPorTec dias de descanso para cada técnico
 * nos dias fornecidos, com no máximo (n - minTrabalhando) descansando por dia.
 */
function distribuirFolgasComRestricaoDeSlot(
  diasAlvo: number[],
  tecnicos: Tecnico[],
  folgasPorTec: number,
  minTrabalhando: number,
  streakEntrada: Record<string, number>,
  maxConsecutivos: number
): Map<number, Set<string>> | null {
  const n = tecnicos.length;
  const numDias = diasAlvo.length;
  const totalFolgas = n * folgasPorTec;
  const base = Math.floor(totalFolgas / numDias);
  const extra = totalFolgas - base * numDias;
  const maxPerDay = n - minTrabalhando;

  if (base > maxPerDay) return null;

  for (let seed = 0; seed < 10000; seed++) {
    const shuffledIndices = shuffle(Array.from({ length: numDias }, (_, i) => i), seed);
    const targets = new Array(numDias).fill(base);
    for (let i = 0; i < extra; i++) targets[shuffledIndices[i]]++;

    const processingOrder = Array.from({ length: numDias }, (_, i) => i)
      .sort((a, b) => targets[b] - targets[a]);

    const atribuicao = new Map<number, Set<string>>();
    const contagem = new Map(tecnicos.map(t => [t.id, 0]));
    let ok = true;

    for (const i of processingOrder) {
      const dia = diasAlvo[i];
      const target = targets[i];

      let disponiveis = tecnicos.filter(t => contagem.get(t.id)! < folgasPorTec);

      if (disponiveis.length < target) { ok = false; break; }

      // Prioriza técnicos que precisam de descanso com mais urgência:
      disponiveis = shuffle(disponiveis, seed * 37 + i);
      disponiveis.sort((a, b) => {
        const urgA = (streakEntrada[a.id] ?? 0) + (diasAlvo[i] - (i > 0 ? diasAlvo[i-1] : 0));
        const urgB = (streakEntrada[b.id] ?? 0) + (diasAlvo[i] - (i > 0 ? diasAlvo[i-1] : 0));
        if (urgB !== urgA) return urgB - urgA;
        return contagem.get(a.id)! - contagem.get(b.id)!;
      });

      const escolhidos = disponiveis.slice(0, target);
      atribuicao.set(dia, new Set(escolhidos.map(t => t.id)));
      escolhidos.forEach(t => contagem.set(t.id, contagem.get(t.id)! + 1));
    }

    if (ok && [...contagem.values()].every(c => c === folgasPorTec)) {
      return atribuicao;
    }
  }
  return null;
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

  type DiaInfo = { dia: number; wd: number };
  const dias: DiaInfo[] = [];
  for (let d = 1; d <= ndays; d++) {
    dias.push({ dia: d, wd: getWeekday(ano, mes, d) });
  }

  const sabados  = dias.filter(x => x.wd === 5).map(x => x.dia);
  const domingos = dias.filter(x => x.wd === 6).map(x => x.dia);

  const streakEntrada: Record<string, number> = {};
  if (escalaMesAnterior) {
    const streakSaida = calcularStreakSaida(escalaMesAnterior, tecnicos);
    for (const tec of tecsAtivos) {
      streakEntrada[tec.id] = streakSaida[tec.id] ?? 0;
    }
  } else {
    for (const tec of tecsAtivos) streakEntrada[tec.id] = 0;
  }

  const streakEntradaFinal = { ...streakEntrada };

  const folgasSab = distribuirFolgasComRestricaoDeSlot(
    sabados, tecsAtivos,
    regras.folgasSabadoPorTecnico,
    regras.minTrabalhandoFimSemana,
    streakEntrada,
    regras.maxDiasConsecutivos
  );
  if (!folgasSab) throw new Error("Não foi possível distribuir as folgas de sábado.");

  const folgasDom = distribuirFolgasComRestricaoDeSlot(
    domingos, tecsAtivos,
    regras.folgasDomingoPorTecnico,
    regras.minTrabalhandoFimSemana,
    streakEntrada,
    regras.maxDiasConsecutivos
  );
  if (!folgasDom) throw new Error("Não foi possível distribuir as folgas de domingo.");

  const folgaPorDia = new Map<number, Set<string>>();
  for (const { dia } of dias) folgaPorDia.set(dia, new Set());
  folgasSab.forEach((set, dia) => folgaPorDia.set(dia, new Set(set)));
  folgasDom.forEach((set, dia) => folgaPorDia.set(dia, new Set(set)));

  const wdMap = new Map(dias.map(x => [x.dia, x.wd]));

  function workingCount(dia: number): number {
    return tecsAtivos.filter(t => !folgaPorDia.get(dia)!.has(t.id)).length;
  }

  function canAddFolga(tecId: string, dia: number): boolean {
    if (wdMap.get(dia)! < 5) return false;
    if (folgaPorDia.get(dia)!.has(tecId)) return false;
    return workingCount(dia) - 1 >= regras.minTrabalhandoFimSemana;
  }

  for (const tec of tecsAtivos) {
    for (let pass = 0; pass < 40; pass++) {
      let consec = streakEntrada[tec.id] ?? 0;
      let violation: number | null = null;

      for (const { dia } of dias) {
        if (folgaPorDia.get(dia)!.has(tec.id)) {
          consec = 0;
        } else {
          consec++;
          if (consec > regras.maxDiasConsecutivos) {
            violation = dia;
            break;
          }
        }
      }

      if (violation === null) break;

      let resolved = false;
      for (let offset = 1; offset <= regras.maxDiasConsecutivos + 3; offset++) {
        const cand = violation - offset;
        if (cand < 1) break;
        if (canAddFolga(tec.id, cand)) {
          folgaPorDia.get(cand)!.add(tec.id);
          resolved = true;
          break;
        }
      }

      if (!resolved && canAddFolga(tec.id, violation)) {
        folgaPorDia.get(violation)!.add(tec.id);
        resolved = true;
      }

      if (!resolved) {
        for (let offset = 1; offset <= 7; offset++) {
          const cand = violation + offset;
          if (cand > ndays) break;
          if (canAddFolga(tec.id, cand)) {
            folgaPorDia.get(cand)!.add(tec.id);
            resolved = true;
            break;
          }
        }
      }

      if (!resolved) break;
    }
  }

  const celulas: Record<string, CelulaEscala> = {};
  for (const tec of tecsAtivos) {
    let workIndex = 0;
    for (const { dia, wd } of dias) {
      const isFolga = folgaPorDia.get(dia)!.has(tec.id);
      const isWeekend = wd >= 5;
      let status: StatusDia;
      if (isFolga) status = "folga";
      else if (isWeekend) status = "plantao";
      else status = "trabalho";
      const hub = isFolga ? undefined : tec.hubs[workIndex % tec.hubs.length];
      if (!isFolga) workIndex++;
      celulas[`${tec.id}:${dia}`] = { status, hub };
    }
  }

  return { ano, mes, celulas, streakEntrada: streakEntradaFinal };
}