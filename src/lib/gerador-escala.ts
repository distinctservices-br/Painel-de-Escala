import { Tecnico, EscalaMensal, CelulaEscala, StatusDia, RegrasConfig } from "./types";

// Monday-based weekday: 0=Mon, 1=Tue, 2=Wed, 3=Thu, 4=Fri, 5=Sat, 6=Sun
function getWd(ano: number, mes: number, dia: number): number {
  const js = new Date(ano, mes - 1, dia).getDay();
  return js === 0 ? 6 : js - 1;
}

// Deterministic shuffle with seed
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

  // Build weekend pairs: [{sabado, domingo}]
  type FdsPar = { sabado: number; domingo: number };
  const fdsPares: FdsPar[] = [];
  for (let i = 0; i < Math.max(sabados.length, domingos.length); i++) {
    const s = sabados[i];
    const d = domingos[i];
    if (s !== undefined && d !== undefined) fdsPares.push({ sabado: s, domingo: d });
  }
  const numFds = fdsPares.length;
  const fdsCompletos = regras.folgasSabadoPorTecnico; // = 2

  // Carry streak from previous month
  const streakEntrada: Record<string, number> = {};
  if (escalaMesAnterior) {
    const prevNdays = new Date(
      escalaMesAnterior.ano,
      escalaMesAnterior.mes,
      0
    ).getDate();
    for (const tec of tecsAtivos) {
      let consec = 0;
      for (let d = prevNdays; d >= 1; d--) {
        const st = escalaMesAnterior.celulas[`${tec.id}:${d}`]?.status ?? "trabalho";
        if (st === "folga") break;
        consec++;
      }
      streakEntrada[tec.id] = consec;
    }
  } else {
    for (const tec of tecsAtivos) streakEntrada[tec.id] = 0;
  }

  // Main generation loop
  for (let seed = 0; seed < 50000; seed++) {
    const folgaSab: Record<number, Set<string>> = {};
    const folgaDom: Record<number, Set<string>> = {};
    for (const { sabado, domingo } of fdsPares) {
      folgaSab[sabado] = new Set();
      folgaDom[domingo] = new Set();
    }

    const atrib: Record<string, {
      completos: number[];
      parciais: Record<number, 'sab' | 'dom'>;
      folgaDias: Set<number>;
    }> = {};

    let allOk = true;
    const tecsShuffled = shuffle(tecsAtivos.map((_, i) => i), seed);

    for (const ti of tecsShuffled) {
      const tec = tecsAtivos[ti];

      // Pick 2 FDS for complete rest — prefer less-used ones
      const order = Array.from({ length: numFds }, (_, i) => i).sort((a, b) => {
        const useA = folgaSab[fdsPares[a].sabado].size + folgaDom[fdsPares[a].domingo].size;
        const useB = folgaSab[fdsPares[b].sabado].size + folgaDom[fdsPares[b].domingo].size;
        if (useA !== useB) return useA - useB;
        // Deterministic tiebreak
        let s = seed * 31 + ti * 7 + a * 3;
        s = (s * 9301 + 49297) % 233280;
        return s % 2 === 0 ? -1 : 1;
      });

      const completos = order.slice(0, fdsCompletos);
      const parciaisIdx = order.slice(fdsCompletos);

      // For each non-complete weekend: rest on the less-used day
      const parciais: Record<number, 'sab' | 'dom'> = {};
      for (const i of parciaisIdx) {
        const { sabado, domingo } = fdsPares[i];
        const nSab = folgaSab[sabado].size;
        const nDom = folgaDom[domingo].size;
        parciais[i] = nSab <= nDom ? 'sab' : 'dom';
      }

      // Build this technician's rest days
      const folgaDias = new Set<number>();
      for (const i of completos) {
        folgaDias.add(fdsPares[i].sabado);
        folgaDias.add(fdsPares[i].domingo);
      }
      for (const [iStr, tipo] of Object.entries(parciais)) {
        const i = Number(iStr);
        folgaDias.add(tipo === 'sab' ? fdsPares[i].sabado : fdsPares[i].domingo);
      }

      // Check streak (including carry from previous month)
      let consec = streakEntrada[tec.id] ?? 0;
      let maxStreak = consec;
      for (const { dia } of dias) {
        if (folgaDias.has(dia)) { consec = 0; }
        else { consec++; if (consec > maxStreak) maxStreak = consec; }
      }

      if (maxStreak > regras.maxDiasConsecutivos) {
        allOk = false;
        break;
      }

      atrib[tec.id] = { completos, parciais, folgaDias };

      // Register rest days
      for (const i of completos) {
        folgaSab[fdsPares[i].sabado].add(tec.id);
        folgaDom[fdsPares[i].domingo].add(tec.id);
      }
      for (const [iStr, tipo] of Object.entries(parciais)) {
        const i = Number(iStr);
        if (tipo === 'sab') folgaSab[fdsPares[i].sabado].add(tec.id);
        else folgaDom[fdsPares[i].domingo].add(tec.id);
      }
    }

    if (!allOk) continue;

    // Build celulas
    const celulas: Record<string, CelulaEscala> = {};
    const savedStreak = { ...streakEntrada };

    for (const tec of tecsAtivos) {
      const folgaDias = atrib[tec.id].folgaDias;
      let workIndex = 0;
      for (const { dia, wd } of dias) {
        const isFolga = folgaDias.has(dia);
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

    // Store streakEntrada inside celulas for validation
    celulas["__streakEntrada"] = savedStreak as any;

    return { ano, mes, celulas, streakEntrada: savedStreak };
  }

  throw new Error(
    `Não foi possível gerar uma escala válida para ${ano}/${mes}. ` +
    `Verifique as configurações de regras.`
  );
}