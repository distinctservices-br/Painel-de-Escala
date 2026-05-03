import { EscalaMensal, RegrasConfig, Tecnico } from "./types";

export type ValidationIssue = {
  tipo: "cobertura" | "folgas-sabado" | "folgas-domingo" | "sequencia" | "folga-dia-util";
  severidade: "erro" | "aviso";
  mensagem: string;
  diaRelacionado?: number;
  tecnicoRelacionado?: string;
};

export function diasNoMes(ano: number, mes: number) {
  return new Date(ano, mes, 0).getDate();
}

export function weekdayMon0(ano: number, mes: number, dia: number) {
  return (new Date(ano, mes - 1, dia).getDay() + 6) % 7;
}

const NOMES_DIA = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

export function nomeDia(wd: number) {
  return NOMES_DIA[wd];
}

export function validarEscala(
  escala: EscalaMensal,
  tecnicos: Tecnico[],
  regras: RegrasConfig
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  const streakEntrada: Record<string, number> =
    (escala.celulas["__streakEntrada"] as any) ?? {};

  const ndays = new Date(escala.ano, escala.mes, 0).getDate();
  const dias = Array.from({ length: ndays }, (_, i) => {
    const d = i + 1;
    const js = new Date(escala.ano, escala.mes - 1, d).getDay();
    return { dia: d, wd: js === 0 ? 6 : js - 1 };
  });

  const sabados = dias.filter(x => x.wd === 5).map(x => x.dia);
  const domingos = dias.filter(x => x.wd === 6).map(x => x.dia);

  // Build weekend pairs
  const fdsPares: { sabado: number; domingo: number }[] = [];
  for (let i = 0; i < Math.max(sabados.length, domingos.length); i++) {
    if (sabados[i] !== undefined && domingos[i] !== undefined) {
      fdsPares.push({ sabado: sabados[i], domingo: domingos[i] });
    }
  }

  const fdsCompletos = regras.folgasSabadoPorTecnico; // 2

  for (const tec of tecnicos.filter(t => t.ativo)) {
    // Count complete weekends off
    const completosCount = fdsPares.filter(p =>
      escala.celulas[`${tec.id}:${p.sabado}`]?.status === "folga" &&
      escala.celulas[`${tec.id}:${p.domingo}`]?.status === "folga"
    ).length;

    if (completosCount !== fdsCompletos) {
      issues.push({
        tipo: "folgas-sabado",
        severidade: "erro",
        mensagem: `${tec.nome}: ${completosCount} fim(ns) de semana completo(s) de folga (esperado ${fdsCompletos})`,
        tecnicoRelacionado: tec.id,
      });
    }

    // Check no rest on weekdays
    for (const { dia, wd } of dias) {
      if (wd < 5 && escala.celulas[`${tec.id}:${dia}`]?.status === "folga") {
        issues.push({
          tipo: "folga-dia-util",
          severidade: "erro",
          mensagem: `${tec.nome}: folga em dia útil no dia ${dia}/${escala.mes} — não permitido`,
          diaRelacionado: dia,
          tecnicoRelacionado: tec.id,
        });
      }
    }

    // Check streak including carry from previous month
    let consec = streakEntrada[tec.id] ?? 0;
    let maxStreak = consec;
    for (const { dia } of dias) {
      const st = escala.celulas[`${tec.id}:${dia}`]?.status ?? "trabalho";
      if (st === "folga") { consec = 0; }
      else { consec++; if (consec > maxStreak) maxStreak = consec; }
    }
    if (maxStreak > regras.maxDiasConsecutivos) {
      issues.push({
        tipo: "sequencia",
        severidade: "erro",
        mensagem: `${tec.nome}: trabalha ${maxStreak} dias seguidos (máximo ${regras.maxDiasConsecutivos})`,
        tecnicoRelacionado: tec.id,
      });
    }
  }

  return issues;
}

export function maiorSequencia(
  escala: EscalaMensal,
  tecId: string
): number {
  const streakEntrada = (escala.celulas["__streakEntrada"] as any)?.[tecId] ?? 0;
  const nd = diasNoMes(escala.ano, escala.mes);
  let consec = streakEntrada;
  let max = streakEntrada;
  for (let d = 1; d <= nd; d++) {
    const c = escala.celulas[`${tecId}:${d}`];
    if (c && c.status === "folga") consec = 0;
    else {
      consec++;
      if (consec > max) max = consec;
    }
  }
  return max;
}