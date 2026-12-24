import { EscalaMensal, RegrasConfig, Tecnico } from "./types";
import { diasNoMes, nomeDia, primeiroDia5x2, weekdayMon0 } from "./datas";
import { alvoFolgasFds, IDEAL_TRABALHANDO_FDS } from "./regras-fds";

export { diasNoMes, nomeDia, weekdayMon0 };

export type TipoProblema =
  | "cobertura-fds"
  | "turno-fds"
  | "ideal-fds"
  | "cobertura-dia-util"
  | "folgas-semana"
  | "folgas-separadas"
  | "folgas-seguidas"
  | "trabalho-isolado"
  | "sequencia"
  | "fds-completo"
  | "so-dia-util"
  | "volta-ferias";

export type ValidationIssue = {
  tipo: TipoProblema;
  severidade: "erro" | "aviso";
  mensagem: string;
  diaRelacionado?: number;
  tecnicoRelacionado?: string;
};

export function statusDe(escala: EscalaMensal, tecId: string, dia: number) {
  return escala.celulas[`${tecId}:${dia}`]?.status;
}

export function ehFolga(escala: EscalaMensal, tecId: string, dia: number) {
  return statusDe(escala, tecId, dia) === "folga";
}

/** Sequência de dias trabalhados por técnico, a partir do início da 5x2 */
export function maiorSequencia(escala: EscalaMensal, tecId: string, primeiro = 1): number {
  const nd = diasNoMes(escala.ano, escala.mes);
  let inicio = primeiro;
  while (inicio <= nd && !escala.celulas[`${tecId}:${inicio}`]) inicio++;
  let seq = escala.meta?.streakEntrada?.[tecId] ?? 0;
  let max = seq;
  for (let d = inicio; d <= nd; d++) {
    // dia ainda não gerado: não conta
    if (!escala.celulas[`${tecId}:${d}`] || ehFolga(escala, tecId, d) || statusDe(escala, tecId, d) === "ferias") seq = 0;
    else if (++seq > max) max = seq;
  }
  return max;
}

export type ResumoDia = { dia: number; wd: number; trabalhando: number; turnoA: number; turnoB: number; folgas: number };

export function resumoDias(escala: EscalaMensal, tecnicos: Tecnico[]): ResumoDia[] {
  const ativos = tecnicos.filter((t) => t.ativo);
  const nd = diasNoMes(escala.ano, escala.mes);
  return Array.from({ length: nd }, (_, i) => {
    const dia = i + 1;
    const wd = weekdayMon0(escala.ano, escala.mes, dia);
    let trabalhando = 0, turnoA = 0, turnoB = 0, folgas = 0;
    for (const t of ativos) {
      const c = escala.celulas[`${t.id}:${dia}`];
      if (!c) continue;
      if (c.status === "ferias") continue;
      if (c.status === "folga") { folgas++; continue; }
      trabalhando++;
      if (wd >= 5) {
        if (c.turno === "B") turnoB++;
        else turnoA++;
      }
    }
    return { dia, wd, trabalhando, turnoA, turnoB, folgas };
  });
}

/** Quantos sábados e domingos de folga o técnico tem no mês */
export function folgasFds(escala: EscalaMensal, tecId: string, primeiro = 1) {
  const nd = diasNoMes(escala.ano, escala.mes);
  let sab = 0;
  let dom = 0;
  for (let d = Math.max(primeiro, 1); d <= nd; d++) {
    if (!ehFolga(escala, tecId, d)) continue;
    const wd = weekdayMon0(escala.ano, escala.mes, d);
    if (wd === 5) sab++;
    if (wd === 6) dom++;
  }
  return { sab, dom };
}

export function fdsCompletosDeFolga(escala: EscalaMensal, tecId: string, primeiro = 1): number {
  const nd = diasNoMes(escala.ano, escala.mes);
  let n = 0;
  for (let d = Math.max(primeiro, 1); d < nd; d++) {
    if (weekdayMon0(escala.ano, escala.mes, d) === 5 && ehFolga(escala, tecId, d) && ehFolga(escala, tecId, d + 1)) n++;
  }
  return n;
}

export function validarEscala(
  escala: EscalaMensal,
  tecnicos: Tecnico[],
  regras: RegrasConfig
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const ativos = tecnicos.filter((t) => t.ativo);
  const primeiro = primeiroDia5x2(escala.ano, escala.mes, regras.dataInicio5x2);
  if (primeiro === null || ativos.length === 0) return issues;

  const nd = diasNoMes(escala.ano, escala.mes);
  const resumo = resumoDias(escala, tecnicos);

  // Cobertura
  for (const r of resumo) {
    if (r.dia < primeiro) continue;
    const temCelulas = ativos.some((t) => escala.celulas[`${t.id}:${r.dia}`]);
    if (!temCelulas) continue;
    if (r.wd >= 5) {
      if (r.trabalhando < regras.minTrabalhandoFimSemana) {
        issues.push({
          tipo: "cobertura-fds",
          severidade: "erro",
          mensagem: `${nomeDia(r.wd)} ${r.dia}: só ${r.trabalhando} trabalhando (mínimo ${regras.minTrabalhandoFimSemana})`,
          diaRelacionado: r.dia,
        });
      } else if (regras.minTrabalhandoFimSemana >= 2 && (r.turnoA === 0 || r.turnoB === 0)) {
        const falta = r.turnoA === 0 ? `entrando ${entrada(regras.turnoFdsA)}` : `entrando ${entrada(regras.turnoFdsB)}`;
        issues.push({
          tipo: "turno-fds",
          severidade: "erro",
          mensagem: `${nomeDia(r.wd)} ${r.dia}: falta alguém ${falta}`,
          diaRelacionado: r.dia,
        });
      }
      const ideal = Math.max(regras.minTrabalhandoFimSemana, IDEAL_TRABALHANDO_FDS);
      if (r.trabalhando >= regras.minTrabalhandoFimSemana && r.turnoA > 0 && r.turnoB > 0 && r.trabalhando < ideal) {
        issues.push({
          tipo: "ideal-fds",
          severidade: "aviso",
          mensagem: `${nomeDia(r.wd)} ${r.dia}: ${r.trabalhando} trabalhando (ideal ${ideal}, quando der)`,
          diaRelacionado: r.dia,
        });
      }
    } else if (regras.minTrabalhandoDiaUtil > 0 && r.trabalhando < regras.minTrabalhandoDiaUtil) {
      issues.push({
        tipo: "cobertura-dia-util",
        severidade: "aviso",
        mensagem: `${nomeDia(r.wd)} ${r.dia}: ${r.trabalhando} trabalhando (mínimo ${regras.minTrabalhandoDiaUtil})`,
        diaRelacionado: r.dia,
      });
    }
  }

  for (const tec of ativos) {
    // Semana de segunda a domingo: exatamente 2 folgas (seguidas ou não)
    for (let seg = 1; seg <= nd; seg++) {
      if (weekdayMon0(escala.ano, escala.mes, seg) !== 0 && seg !== 1) continue;
      const ini = seg;
      let fim = seg;
      while (fim + 1 <= nd && weekdayMon0(escala.ano, escala.mes, fim + 1) !== 0) fim++;
      if (fim < primeiro) continue;
      const completa = weekdayMon0(escala.ano, escala.mes, ini) === 0 && weekdayMon0(escala.ano, escala.mes, fim) === 6 && ini >= primeiro;
      let n = 0;
      let faltando = false;
      let fer = 0;
      for (let d = ini; d <= fim; d++) {
        if (!escala.celulas[`${tec.id}:${d}`]) faltando = true;
        if (ehFolga(escala, tec.id, d)) n++;
        if (statusDe(escala, tec.id, d) === "ferias") fer++;
      }
      const certo = fer === 0 ? 2 : 7 - fer >= 6 ? 2 : 7 - fer >= 3 ? 1 : 0;
      if ((completa && !faltando && n !== certo) || n > 2) {
        issues.push({
          tipo: "folgas-semana",
          severidade: "erro",
          mensagem: `${tec.nome}: ${n} folga(s) na semana de ${ini} a ${fim} (o certo são ${certo})`,
          tecnicoRelacionado: tec.id,
          diaRelacionado: ini,
        });
      }
      seg = fim;
    }

    // Mínimo de 2 dias trabalhando entre folgas (nada de folga, trabalha, folga)
    for (let dd = primeiro + 1; dd < nd; dd++) {
      const c = escala.celulas[`${tec.id}:${dd}`];
      if (!c || c.status === "folga") continue;
      const antes = escala.celulas[`${tec.id}:${dd - 1}`];
      const depois = escala.celulas[`${tec.id}:${dd + 1}`];
      if (antes?.status === "folga" && depois?.status === "folga") {
        issues.push({
          tipo: "trabalho-isolado",
          severidade: "erro",
          mensagem: `${tec.nome}: trabalha só 1 dia entre folgas (dia ${dd}); o mínimo são 2 dias`,
          tecnicoRelacionado: tec.id,
          diaRelacionado: dd,
        });
      }
    }

    // Volta de férias: o 1º dia depois das férias precisa ser de trabalho
    for (let dd = Math.max(primeiro, 2); dd <= nd; dd++) {
      if (statusDe(escala, tec.id, dd - 1) === "ferias" && ehFolga(escala, tec.id, dd)) {
        issues.push({
          tipo: "volta-ferias",
          severidade: "erro",
          mensagem: `${tec.nome}: volta de férias no dia ${dd} com folga; precisa voltar trabalhando`,
          tecnicoRelacionado: tec.id,
          diaRelacionado: dd,
        });
      }
    }

    // Evitar 3 ou mais folgas seguidas (ex.: sáb + dom e já seg)
    let d = primeiro;
    while (d <= nd) {
      if (!ehFolga(escala, tec.id, d)) { d++; continue; }
      let fim = d;
      while (fim + 1 <= nd && ehFolga(escala, tec.id, fim + 1)) fim++;
      if (fim - d + 1 >= 3) {
        issues.push({
          tipo: "folgas-seguidas",
          severidade: "aviso",
          mensagem: `${tec.nome}: ${fim - d + 1} folgas seguidas (dias ${d} a ${fim})`,
          tecnicoRelacionado: tec.id,
          diaRelacionado: d,
        });
      }
      d = fim + 1;
    }

    // Quem não trabalha no FDS
    if (!tec.trabalhaFds) {
      for (let d = primeiro; d <= nd; d++) {
        const wd = weekdayMon0(escala.ano, escala.mes, d);
        const c = escala.celulas[`${tec.id}:${d}`];
        if (wd >= 5 && c && c.status !== "folga") {
          issues.push({
            tipo: "so-dia-util",
            severidade: "aviso",
            mensagem: `${tec.nome} não trabalha no fim de semana, mas está escalado no dia ${d}`,
            tecnicoRelacionado: tec.id,
            diaRelacionado: d,
          });
        }
      }
    }

    // Sequência
    const seq = maiorSequencia(escala, tec.id, primeiro);
    if (seq > regras.maxDiasConsecutivos) {
      issues.push({
        tipo: "sequencia",
        severidade: "erro",
        mensagem: `${tec.nome}: ${seq} dias seguidos trabalhando (a lei permite até ${regras.maxDiasConsecutivos}; precisa folgar antes)`,
        tecnicoRelacionado: tec.id,
      });
    }
  }

  // 2 fins de semana completos (sábado e domingo) de folga no mês
  const fdsTecs = ativos.filter((t) => t.trabalhaFds);
  let fdsNoMes = 0;
  for (let d = primeiro; d < nd; d++) if (weekdayMon0(escala.ano, escala.mes, d) === 5) fdsNoMes++;
  const alvo = alvoFolgasFds(fdsNoMes, fdsTecs.length, regras.minTrabalhandoFimSemana);
  for (const tec of fdsTecs) {
    const temDados = Object.keys(escala.celulas).some((k) => k.startsWith(`${tec.id}:`));
    if (!temDados) continue;
    const n = fdsCompletosDeFolga(escala, tec.id, primeiro);
    let livres = 0;
    for (let d = primeiro; d < nd; d++) {
      if (weekdayMon0(escala.ano, escala.mes, d) !== 5) continue;
      if (statusDe(escala, tec.id, d) !== "ferias" && statusDe(escala, tec.id, d + 1) !== "ferias") livres++;
    }
    const alvoTec = livres === fdsNoMes ? alvo : Math.min(livres, Math.round((alvo * livres) / Math.max(1, fdsNoMes)));
    if (n < alvoTec) {
      issues.push({
        tipo: "fds-completo",
        severidade: "erro",
        mensagem: `${tec.nome}: folgou ${n} de ${alvoTec} fins de semana completos (sábado e domingo)`,
        tecnicoRelacionado: tec.id,
      });
    }
  }

  return issues;
}

function entrada(h: string) {
  const m = h.match(/(\d{1,2})h(\d{2})/);
  if (!m) return h;
  return m[2] === "00" ? `${Number(m[1])}h` : `${Number(m[1])}h${m[2]}`;
}
