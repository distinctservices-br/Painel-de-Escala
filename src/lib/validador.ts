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
  const streakEntrada = escala.streakEntrada ?? {};
  const ndays = diasNoMes(escala.ano, escala.mes);

  const dias = Array.from({ length: ndays }, (_, i) => {
    const d = i + 1;
    const wd = weekdayMon0(escala.ano, escala.mes, d);
    return { dia: d, wd };
  });

  const sabados  = dias.filter(x => x.wd === 5).map(x => x.dia);
  const domingos = dias.filter(x => x.wd === 6).map(x => x.dia);

  for (const tec of tecnicos.filter(t => t.ativo)) {
    const sabFolgas = sabados.filter(d => escala.celulas[`${tec.id}:${d}`]?.status === "folga").length;
    if (sabFolgas !== regras.folgasSabadoPorTecnico) {
      issues.push({
        tipo: "folgas-sabado",
        severidade: "aviso",
        mensagem: `${tec.nome}: ${sabFolgas} sábados de folga (esperado ${regras.folgasSabadoPorTecnico})`,
        tecnicoRelacionado: tec.id,
      });
    }

    const domFolgas = domingos.filter(d => escala.celulas[`${tec.id}:${d}`]?.status === "folga").length;
    if (domFolgas !== regras.folgasDomingoPorTecnico) {
      issues.push({
        tipo: "folgas-domingo",
        severidade: "aviso",
        mensagem: `${tec.nome}: ${domFolgas} domingos de folga (esperado ${regras.folgasDomingoPorTecnico})`,
        tecnicoRelacionado: tec.id,
      });
    }

    let consec = streakEntrada[tec.id] ?? 0;
    let maxStreak = consec;
    for (const { dia } of dias) {
      const status = escala.celulas[`${tec.id}:${dia}`]?.status ?? "trabalho";
      if (status === "folga") {
        consec = 0;
      } else {
        consec++;
        if (consec > maxStreak) maxStreak = consec;
      }
    }
    if (maxStreak > regras.maxDiasConsecutivos) {
      issues.push({
        tipo: "sequencia",
        severidade: "erro",
        mensagem: `${tec.nome}: trabalha ${maxStreak} dias seguidos (máximo ${regras.maxDiasConsecutivos})`,
        tecnicoRelacionado: tec.id,
      });
    }

    for (const { dia, wd } of dias) {
      if (wd < 5 && escala.celulas[`${tec.id}:${dia}`]?.status === "folga") {
        issues.push({
          tipo: "folga-dia-util",
          severidade: "erro",
          mensagem: `${tec.nome}: folga em dia útil (dia ${dia}/${escala.mes}) — não permitido`,
          diaRelacionado: dia,
          tecnicoRelacionado: tec.id,
        });
      }
    }
  }

  for (const { dia, wd } of dias) {
    if (wd < 5) continue;
    const trabalhando = tecnicos.filter(t =>
      t.ativo && escala.celulas[`${t.id}:${dia}`]?.status !== "folga"
    ).length;
    if (trabalhando < regras.minTrabalhandoFimSemana) {
      issues.push({
        tipo: "cobertura",
        severidade: "erro",
        mensagem: `Dia ${dia}/${escala.mes}: apenas ${trabalhando} trabalhando (mínimo ${regras.minTrabalhandoFimSemana})`,
        diaRelacionado: dia,
      });
    }
  }

  return issues;
}

export function maiorSequencia(
  escala: EscalaMensal,
  tecId: string
): number {
  const streakEntrada = escala.streakEntrada?.[tecId] ?? 0;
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