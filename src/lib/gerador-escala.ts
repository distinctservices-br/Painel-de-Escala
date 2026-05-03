import { Tecnico, EscalaMensal, CelulaEscala, StatusDia, RegrasConfig } from "./types";

// Monday-based weekday: 0=Mon, 1=Tue, 2=Wed, 3=Thu, 4=Fri, 5=Sat, 6=Sun
function getWd(ano: number, mes: number, dia: number): number {
  const js = new Date(ano, mes - 1, dia).getDay(); // 0=Sun
  return js === 0 ? 6 : js - 1;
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

  // Build day list
  type DiaInfo = { dia: number; wd: number };
  const dias: DiaInfo[] = Array.from({ length: ndays }, (_, i) => ({
    dia: i + 1,
    wd: getWd(ano, mes, i + 1),
  }));

  // Group days into weekend PAIRS: { index, sabado, domingo }
  const sabados = dias.filter(x => x.wd === 5);
  const domingos = dias.filter(x => x.wd === 6);

  type FdsPar = { idx: number; sabado: number; domingo: number };
  const fdsPares: FdsPar[] = [];
  for (let i = 0; i < Math.max(sabados.length, domingos.length); i++) {
    const sab = sabados[i]?.dia ?? null;
    const dom = domingos[i]?.dia ?? null;
    if (sab !== null && dom !== null) {
      fdsPares.push({ idx: i, sabado: sab, domingo: dom });
    }
  }

  const numFds = fdsPares.length;
  const folgas_por_tec = regras.folgasSabadoPorTecnico; 

  // --- Calculate streak carried from previous month ---
  const streakEntrada: Record<string, number> = {};
  const lastFdsIndexPrevMonth: Record<string, number> = {};

  if (escalaMesAnterior) {
    const prevNdays = new Date(escalaMesAnterior.ano, escalaMesAnterior.mes, 0).getDate();
    for (const tec of tecsAtivos) {
      let consec = 0;
      for (let d = prevNdays; d >= 1; d--) {
        const status = escalaMesAnterior.celulas[`${tec.id}:${d}`]?.status ?? "trabalho";
        if (status === "folga") break;
        consec++;
      }
      streakEntrada[tec.id] = consec;

      const prevDias = Array.from({ length: prevNdays }, (_, i) => ({
        dia: i + 1,
        wd: getWd(escalaMesAnterior.ano, escalaMesAnterior.mes, i + 1),
      }));
      const prevSabs = prevDias.filter(x => x.wd === 5);
      const prevDoms = prevDias.filter(x => x.wd === 6);
      const prevPares: FdsPar[] = [];
      for (let i = 0; i < Math.max(prevSabs.length, prevDoms.length); i++) {
        const s = prevSabs[i]?.dia ?? null;
        const dm = prevDoms[i]?.dia ?? null;
        if (s && dm) prevPares.push({ idx: i, sabado: s, domingo: dm });
      }
      
      let lastRested = -1;
      for (let i = prevPares.length - 1; i >= 0; i--) {
        const p = prevPares[i];
        const sSt = escalaMesAnterior.celulas[`${tec.id}:${p.sabado}`]?.status;
        const dSt = escalaMesAnterior.celulas[`${tec.id}:${p.domingo}`]?.status;
        if (sSt === "folga" || dSt === "folga") {
          lastRested = i - prevPares.length; 
          break;
        }
      }
      lastFdsIndexPrevMonth[tec.id] = lastRested;
    }
  } else {
    for (const tec of tecsAtivos) {
      streakEntrada[tec.id] = 0;
      lastFdsIndexPrevMonth[tec.id] = -1; 
    }
  }

  const maxFolgandoPorFds = tecsAtivos.length - regras.minTrabalhandoFimSemana;
  const folgaPorPar = new Map<number, Set<string>>();
  for (let i = 0; i < numFds; i++) folgaPorPar.set(i, new Set());

  function tentarAtribuicao(seed: number): boolean {
    for (let i = 0; i < numFds; i++) folgaPorPar.set(i, new Set());
    const tecRestCount = new Map(tecsAtivos.map(t => [t.id, 0]));
    const tecLastRest = new Map(tecsAtivos.map(t => [t.id, lastFdsIndexPrevMonth[t.id] ?? -1]));

    for (let parIdx = 0; parIdx < numFds; parIdx++) {
      const mustRest = tecsAtivos.filter(tec => {
        const last = tecLastRest.get(tec.id)!;
        return parIdx - last >= 2 && tecRestCount.get(tec.id)! < folgas_por_tec;
      });

      const canRest = shuffle(
        tecsAtivos.filter(tec => tecRestCount.get(tec.id)! < folgas_por_tec),
        seed * 13 + parIdx
      );

      const remainingPairs = numFds - parIdx;
      const totalRemaining = tecsAtivos.reduce((sum, t) =>
        sum + (folgas_por_tec - tecRestCount.get(t.id)!), 0);
      const targetThisPar = Math.round(totalRemaining / remainingPairs);
      const actualTarget = Math.max(mustRest.length, Math.min(targetThisPar, maxFolgandoPorFds));

      if (mustRest.length > maxFolgandoPorFds) return false; 

      const resting = new Set(mustRest.map(t => t.id));
      for (const tec of canRest) {
        if (resting.size >= actualTarget) break;
        if (!resting.has(tec.id)) resting.add(tec.id);
      }

      folgaPorPar.set(parIdx, resting);
      for (const tecId of resting) {
        tecRestCount.set(tecId, tecRestCount.get(tecId)! + 1);
        tecLastRest.set(tecId, parIdx);
      }
    }

    return tecsAtivos.every(t => tecRestCount.get(t.id) === folgas_por_tec);
  }

  let found = false;
  for (let seed = 0; seed < 5000; seed++) {
    if (tentarAtribuicao(seed)) { found = true; break; }
  }

  if (!found) {
    throw new Error(
      `Não foi possível gerar uma escala válida para ${ano}/${mes}. ` +
      `Com ${tecsAtivos.length} técnicos, ${folgas_por_tec} fins de semana de folga cada, ` +
      `e mínimo ${regras.minTrabalhandoFimSemana} trabalhando por dia, ` +
      `as restrições não podem ser satisfeitas simultaneamente.`
    );
  }

  const folgaPorDia = new Map<number, Set<string>>();
  for (const { dia } of dias) folgaPorDia.set(dia, new Set());

  for (let parIdx = 0; parIdx < numFds; parIdx++) {
    const par = fdsPares[parIdx];
    const resting = folgaPorPar.get(parIdx)!;
    folgaPorDia.set(par.sabado,  new Set(resting));
    folgaPorDia.set(par.domingo, new Set(resting));
  }

  const celulas: Record<string, CelulaEscala> = {};
  const savedStreakEntrada = { ...streakEntrada };

  for (const tec of tecsAtivos) {
    let workIndex = 0;
    for (const { dia, wd } of dias) {
      const isFolga   = folgaPorDia.get(dia)!.has(tec.id);
      const isWeekend = wd >= 5;
      let status: StatusDia;
      if (isFolga)        status = "folga";
      else if (isWeekend) status = "plantao";
      else                status = "trabalho";
      const hub = isFolga ? undefined : tec.hubs[workIndex % tec.hubs.length];
      if (!isFolga) workIndex++;
      celulas[`${tec.id}:${dia}`] = { status, hub };
    }
  }

  celulas["__streakEntrada"] = savedStreakEntrada as any;

  return { ano, mes, celulas, streakEntrada: savedStreakEntrada };
}