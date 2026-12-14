import { EscalaMensal, RegrasConfig, Tecnico } from "./types";
import { diasNoMes, nomeDia, primeiroDia5x2, weekdayMon0 } from "./datas";

export { diasNoMes, nomeDia, weekdayMon0 };

export type TipoProblema =
  | "cobertura-fds"
  | "turno-fds"
  | "cobertura-dia-util"
  | "folgas-semana"
  | "folgas-separadas"
  | "sequencia"
  | "fds-completo"
  | "so-dia-util";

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
    if (ehFolga(escala, tecId, d)) seq = 0;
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
    } else if (regras.minTrabalhandoDiaUtil > 0 && r.trabalhando < regras.minTrabalhandoDiaUtil) {
      issues.push({
        tipo: "cobertura-dia-util",
        severidade: "aviso",
        mensagem: `${nomeDia(r.wd)} ${r.dia}: ${r.trabalhando} trabalhando (mínimo ${regras.minTrabalhandoDiaUtil})`,
        diaRelacionado: r.dia,
      });
    }
  }

  // Semanas completas dentro do mês
  const semanas: number[] = [];
  for (let d = primeiro; d + 6 <= nd; d++) {
    if (weekdayMon0(escala.ano, escala.mes, d) === 0) semanas.push(d);
  }

  for (const tec of ativos) {
    for (const seg of semanas) {
      const folgas: number[] = [];
      for (let d = seg; d < seg + 7; d++) if (ehFolga(escala, tec.id, d)) folgas.push(d);
      if (folgas.length !== 2) {
        issues.push({
          tipo: "folgas-semana",
          severidade: "erro",
          mensagem: `${tec.nome}: ${folgas.length} folga(s) na semana de ${seg} a ${seg + 6} (o certo são 2)`,
          tecnicoRelacionado: tec.id,
          diaRelacionado: seg,
        });
      } else if (folgas[1] - folgas[0] !== 1) {
        issues.push({
          tipo: "folgas-separadas",
          severidade: "aviso",
          mensagem: `${tec.nome}: folgas separadas na semana de ${seg} a ${seg + 6} (dias ${folgas[0]} e ${folgas[1]})`,
          tecnicoRelacionado: tec.id,
          diaRelacionado: seg,
        });
      }
    }

    // Semanas parciais: nunca mais de 2 folgas
    const parciais: [number, number][] = [];
    const primeiraSeg = semanas[0] ?? nd + 1;
    if (primeiraSeg > primeiro) parciais.push([primeiro, Math.min(primeiraSeg - 1, nd)]);
    const ultimaSeg = semanas[semanas.length - 1];
    if (ultimaSeg !== undefined && ultimaSeg + 7 <= nd) parciais.push([ultimaSeg + 7, nd]);
    for (const [a, b] of parciais) {
      let n = 0;
      for (let d = a; d <= b; d++) if (ehFolga(escala, tec.id, d)) n++;
      if (n > 2) {
        issues.push({
          tipo: "folgas-semana",
          severidade: "erro",
          mensagem: `${tec.nome}: ${n} folgas entre os dias ${a} e ${b} (máximo 2 por semana)`,
          tecnicoRelacionado: tec.id,
          diaRelacionado: a,
        });
      }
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
        mensagem: `${tec.nome}: ${seq} dias seguidos trabalhando (máximo ${regras.maxDiasConsecutivos})`,
        tecnicoRelacionado: tec.id,
      });
    }
  }

  // FDS completo de folga (objetivo)
  let fdsNoMes = 0;
  for (let d = primeiro; d < nd; d++) if (weekdayMon0(escala.ano, escala.mes, d) === 5) fdsNoMes++;
  const alvo = Math.min(regras.minFdsCompletoFolga, fdsNoMes);
  if (alvo > 0) {
    for (const tec of ativos.filter((t) => t.trabalhaFds)) {
      const n = fdsCompletosDeFolga(escala, tec.id, primeiro);
      if (n < alvo) {
        issues.push({
          tipo: "fds-completo",
          severidade: "aviso",
          mensagem: `${tec.nome}: sem fim de semana completo de folga no mês`,
          tecnicoRelacionado: tec.id,
        });
      }
    }
  }

  return issues;
}

function entrada(h: string) {
  const m = h.match(/(\d{1,2})h(\d{2})/);
  if (!m) return h;
  return m[2] === "00" ? `${Number(m[1])}h` : `${Number(m[1])}h${m[2]}`;
}
