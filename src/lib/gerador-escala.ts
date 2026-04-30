import {
  CelulaEscala,
  EscalaMensal,
  RegrasConfig,
  StatusDia,
  Tecnico,
} from "./types";

function shuffle<T>(arr: T[], seed: number) {
  let s = seed || 1;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

export function gerarEscala(
  ano: number,
  mes: number,
  tecnicos: Tecnico[],
  regras: RegrasConfig
): EscalaMensal {
  const tecsAtivos = tecnicos.filter((t) => t.ativo);
  if (tecsAtivos.length === 0) {
    return { ano, mes, celulas: {} };
  }
  const ndays = new Date(ano, mes, 0).getDate();

  type DiaInfo = { dia: number; wd: number };
  const dias: DiaInfo[] = [];
  for (let d = 1; d <= ndays; d++) {
    const wd = (new Date(ano, mes - 1, d).getDay() + 6) % 7; // 0=Seg .. 6=Dom
    dias.push({ dia: d, wd });
  }
  const sabados = dias.filter((x) => x.wd === 5).map((x) => x.dia);
  const domingos = dias.filter((x) => x.wd === 6).map((x) => x.dia);

  const folgaPorDia: Record<number, Set<string>> = {};
  for (const { dia } of dias) folgaPorDia[dia] = new Set();

  function distribuirFolgasBalanceadas(
    diasAlvo: number[],
    folgasPorTec: number
  ): Map<number, Set<string>> | null {
    const numDias = diasAlvo.length;
    if (numDias === 0) return new Map();
    const totalFolgas = tecsAtivos.length * folgasPorTec;
    const base = Math.floor(totalFolgas / numDias);
    const extra = totalFolgas - base * numDias;
    const folgasPorDiaAlvo = Array.from(
      { length: numDias },
      (_, i) => base + (i < extra ? 1 : 0)
    );
    const maxFolgasDia = tecsAtivos.length - regras.minTrabalhandoFimSemana;
    if (folgasPorDiaAlvo.some((x) => x > maxFolgasDia)) return null;

    for (let tentativa = 0; tentativa < 5000; tentativa++) {
      const atribuicao = new Map<number, Set<string>>();
      const contagem = new Map<string, number>();
      tecsAtivos.forEach((t) => contagem.set(t.id, 0));
      let sucesso = true;

      const indices = Array.from({ length: numDias }, (_, i) => i);
      shuffle(indices, tentativa + 1);
      indices.sort((a, b) => folgasPorDiaAlvo[b] - folgasPorDiaAlvo[a]);

      for (const i of indices) {
        const disponiveis = tecsAtivos.filter(
          (t) => contagem.get(t.id)! < folgasPorTec
        );
        if (disponiveis.length < folgasPorDiaAlvo[i]) {
          sucesso = false;
          break;
        }
        shuffle(disponiveis, tentativa + i + 7);
        disponiveis.sort(
          (a, b) => contagem.get(a.id)! - contagem.get(b.id)!
        );
        const escolhidos = disponiveis.slice(0, folgasPorDiaAlvo[i]);
        atribuicao.set(diasAlvo[i], new Set(escolhidos.map((t) => t.id)));
        escolhidos.forEach((t) =>
          contagem.set(t.id, contagem.get(t.id)! + 1)
        );
      }

      if (
        sucesso &&
        Array.from(contagem.values()).every((c) => c === folgasPorTec)
      ) {
        return atribuicao;
      }
    }
    return null;
  }

  const folgasSab = distribuirFolgasBalanceadas(
    sabados,
    regras.folgasSabadoPorTecnico
  );
  const folgasDom = distribuirFolgasBalanceadas(
    domingos,
    regras.folgasDomingoPorTecnico
  );
  if (!folgasSab || !folgasDom) {
    throw new Error(
      "Não foi possível gerar escala balanceada com as regras atuais"
    );
  }

  folgasSab.forEach((set, dia) => (folgaPorDia[dia] = set));
  folgasDom.forEach((set, dia) => (folgaPorDia[dia] = set));

  function podeFolgar(tecId: string, dia: number): boolean {
    if (folgaPorDia[dia].has(tecId)) return false;
    const wd = dias.find((x) => x.dia === dia)!.wd;
    if (wd === 5 || wd === 6) {
      const trabAtual = tecsAtivos.filter(
        (t) => !folgaPorDia[dia].has(t.id)
      ).length;
      if (trabAtual - 1 < regras.minTrabalhandoFimSemana) return false;
      const lista = wd === 5 ? sabados : domingos;
      const limite =
        wd === 5
          ? regras.folgasSabadoPorTecnico
          : regras.folgasDomingoPorTecnico;
      const n = lista.filter((d) => folgaPorDia[d].has(tecId)).length;
      if (n >= limite) return false;
    }
    return true;
  }

  for (const tec of tecsAtivos) {
    for (let it = 0; it < 50; it++) {
      let consec = 0;
      let problema: number | null = null;
      for (const { dia } of dias) {
        if (folgaPorDia[dia].has(tec.id)) consec = 0;
        else {
          consec++;
          if (consec === regras.maxDiasConsecutivos + 1) {
            problema = dia;
            break;
          }
        }
      }
      if (problema === null) break;
      let inserido = false;
      for (let offset = 1; offset < 7; offset++) {
        const cand = problema - offset;
        if (cand < 1) break;
        if (podeFolgar(tec.id, cand)) {
          folgaPorDia[cand].add(tec.id);
          inserido = true;
          break;
        }
      }
      if (!inserido) {
        if (podeFolgar(tec.id, problema)) folgaPorDia[problema].add(tec.id);
        else break;
      }
    }
  }

  const celulas: Record<string, CelulaEscala> = {};
  for (const tec of tecsAtivos) {
    let indiceTrabalho = 0;
    for (const { dia, wd } of dias) {
      const isFolga = folgaPorDia[dia].has(tec.id);
      const isFds = wd >= 5;
      let status: StatusDia;
      if (isFolga) status = "folga";
      else if (isFds) status = "plantao";
      else status = "trabalho";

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
