import {
  CelulaEscala,
  EscalaMensal,
  RegrasConfig,
  StatusDia,
  Tecnico,
} from "./types";

export function gerarEscala(
  ano: number,
  mes: number,
  tecnicos: Tecnico[],
  regras: RegrasConfig
): EscalaMensal {
  const tecsAtivos = tecnicos.filter(t => t.ativo);
  if (tecsAtivos.length === 0) {
    return { ano, mes, celulas: {} };
  }
  const ndays = new Date(ano, mes, 0).getDate();

  type DiaInfo = { dia: number; wd: number };
  const dias: DiaInfo[] = [];
  for (let d = 1; d <= ndays; d++) {
    const wd = (new Date(ano, mes - 1, d).getDay() + 6) % 7; // 0=Seg, 5=Sáb, 6=Dom
    dias.push({ dia: d, wd });
  }

  const sabados = dias.filter(x => x.wd === 5).map(x => x.dia);
  const domingos = dias.filter(x => x.wd === 6).map(x => x.dia);

  const folgaPorDia: Record<number, Set<string>> = {};
  for (const { dia } of dias) folgaPorDia[dia] = new Set();

  function shuffle<T>(arr: T[], seed: number): void {
    let s = seed;
    for (let i = arr.length - 1; i > 0; i--) {
      s = (s * 9301 + 49297) % 233280;
      const j = Math.floor((s / 233280) * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  }

  function distribuirFolgas(
    diasAlvo: number[],
    folgasPorTec: number
  ): Map<number, Set<string>> | null {
    const numDias = diasAlvo.length;
    if (numDias === 0) return new Map();
    const total = tecsAtivos.length * folgasPorTec;
    const base = Math.floor(total / numDias);
    const extra = total - base * numDias;
    const targets = Array.from({ length: numDias }, (_, i) =>
      base + (i < extra ? 1 : 0)
    );
    const maxPerDay = tecsAtivos.length - regras.minTrabalhandoFimSemana;
    if (targets.some(t => t > maxPerDay)) return null;

    for (let seed = 0; seed < 5000; seed++) {
      const atribuicao = new Map<number, Set<string>>();
      const contagem = new Map(tecsAtivos.map(t => [t.id, 0]));
      let ok = true;

      const indices = Array.from({ length: numDias }, (_, i) => i);
      shuffle(indices, seed);
      indices.sort((a, b) => targets[b] - targets[a]);

      for (const i of indices) {
        const disponiveis = tecsAtivos.filter(t => contagem.get(t.id)! < folgasPorTec);
        if (disponiveis.length < targets[i]) { ok = false; break; }
        shuffle(disponiveis, seed + i * 7);
        disponiveis.sort((a, b) => contagem.get(a.id)! - contagem.get(b.id)!);
        const escolhidos = disponiveis.slice(0, targets[i]);
        atribuicao.set(diasAlvo[i], new Set(escolhidos.map(t => t.id)));
        escolhidos.forEach(t => contagem.set(t.id, contagem.get(t.id)! + 1));
      }

      if (ok && [...contagem.values()].every(c => c === folgasPorTec)) {
        return atribuicao;
      }
    }
    return null;
  }

  const folgasSab = distribuirFolgas(sabados, regras.folgasSabadoPorTecnico);
  const folgasDom = distribuirFolgas(domingos, regras.folgasDomingoPorTecnico);
  
  if (!folgasSab || !folgasDom) {
    throw new Error(
      'Não foi possível gerar uma escala balanceada com as regras atuais. ' +
      'Tente ajustar o número de folgas ou a cobertura mínima de fim de semana.'
    );
  }

  folgasSab.forEach((set, dia) => { folgaPorDia[dia] = set; });
  folgasDom.forEach((set, dia) => { folgaPorDia[dia] = set; });

  function canOverrideToFolga(tecId: string, dia: number): boolean {
    const wd = dias.find(x => x.dia === dia)!.wd;
    if (wd < 5) return false; 
    const currentWorking = tecsAtivos.filter(t => !folgaPorDia[dia].has(t.id)).length;
    return currentWorking - 1 >= regras.minTrabalhandoFimSemana;
  }

  for (const tec of tecsAtivos) {
    for (let iteration = 0; iteration < 20; iteration++) {
      let consec = 0;
      let problema: number | null = null;

      for (const { dia } of dias) {
        if (folgaPorDia[dia].has(tec.id)) {
          consec = 0;
        } else {
          consec++;
          if (consec > regras.maxDiasConsecutivos) {
            problema = dia;
            break;
          }
        }
      }

      if (problema === null) break;

      let inserted = false;
      for (let offset = 1; offset <= regras.maxDiasConsecutivos; offset++) {
        const cand = problema - offset;
        if (cand < 1) break;
        const wd = dias.find(x => x.dia === cand)!.wd;
        if (wd >= 5 && canOverrideToFolga(tec.id, cand)) {
          folgaPorDia[cand].add(tec.id);
          inserted = true;
          break;
        }
      }

      if (!inserted) {
        const wd = dias.find(x => x.dia === problema)!.wd;
        if (wd >= 5 && canOverrideToFolga(tec.id, problema)) {
          folgaPorDia[problema].add(tec.id);
        }
        break;
      }
    }
  }

  const celulas: Record<string, CelulaEscala> = {};

  for (const tec of tecsAtivos) {
    let indiceTrabalho = 0;
    for (const { dia, wd } of dias) {
      const isFolga = folgaPorDia[dia].has(tec.id);
      const isWeekend = wd >= 5;

      let status: StatusDia;
      if (isFolga) {
        status = 'folga';
      } else if (isWeekend) {
        status = 'plantao';
      } else {
        status = 'trabalho';
      }

      const hub = isFolga
        ? undefined
        : tec.hubs.length > 0 
        ? tec.hubs[indiceTrabalho % tec.hubs.length]
        : undefined;

      if (!isFolga) indiceTrabalho++;

      celulas[`${tec.id}:${dia}`] = { status, hub };
    }
  }

  return { ano, mes, celulas };
}