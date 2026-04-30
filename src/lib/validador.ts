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
  const ativos = tecnicos.filter((t) => t.ativo);
  const nd = diasNoMes(escala.ano, escala.mes);

  const sabados: number[] = [];
  const domingos: number[] = [];
  const diasComWd: { dia: number; wd: number }[] = [];
  
  for (let d = 1; d <= nd; d++) {
    const wd = weekdayMon0(escala.ano, escala.mes, d);
    diasComWd.push({ dia: d, wd });
    if (wd === 5) sabados.push(d);
    if (wd === 6) domingos.push(d);
  }

  // 1. Cobertura sáb/dom
  for (const d of [...sabados, ...domingos]) {
    const trabalhando = ativos.filter((t) => {
      const c = escala.celulas[`${t.id}:${d}`];
      return c && c.status !== "folga";
    }).length;
    if (trabalhando < regras.minTrabalhandoFimSemana) {
      const wd = weekdayMon0(escala.ano, escala.mes, d);
      issues.push({
        tipo: "cobertura",
        severidade: "erro",
        diaRelacionado: d,
        mensagem: `${nomeDia(wd)} dia ${d}: apenas ${trabalhando} trabalhando (mínimo ${regras.minTrabalhandoFimSemana})`,
      });
    }
  }

  // 2. Folgas por técnico e Folga em dia útil
  for (const tec of ativos) {
    const fSab = sabados.filter(
      (d) => escala.celulas[`${tec.id}:${d}`]?.status === "folga"
    ).length;
    const fDom = domingos.filter(
      (d) => escala.celulas[`${tec.id}:${d}`]?.status === "folga"
    ).length;
    
    if (sabados.length > 0 && fSab !== regras.folgasSabadoPorTecnico) {
      issues.push({
        tipo: "folgas-sabado",
        severidade: "aviso",
        tecnicoRelacionado: tec.id,
        mensagem: `${tec.nome}: ${fSab} folgas em sábados (esperado ${regras.folgasSabadoPorTecnico})`,
      });
    }
    if (domingos.length > 0 && fDom !== regras.folgasDomingoPorTecnico) {
      issues.push({
        tipo: "folgas-domingo",
        severidade: "aviso",
        tecnicoRelacionado: tec.id,
        mensagem: `${tec.nome}: ${fDom} folgas em domingos (esperado ${regras.folgasDomingoPorTecnico})`,
      });
    }

    // Regra: sem folgas em dias úteis se a regra estiver ativa
    if (regras.folgaApenasFds) {
      for (const { dia, wd } of diasComWd) {
        if (wd < 5) {
          const celula = escala.celulas[`${tec.id}:${dia}`];
          if (celula?.status === 'folga') {
            issues.push({
              tipo: 'folga-dia-util',
              severidade: 'erro',
              mensagem: `${tec.nome}: folga em dia útil (${dia}/${escala.mes}) — dias úteis devem ser trabalhados`,
              diaRelacionado: dia,
              tecnicoRelacionado: tec.id,
            });
          }
        }
      }
    }

    // 3. Sequência
    let consec = 0;
    let maxConsec = 0;
    let inicioPior = 1;
    let inicioCorrente = 1;
    for (let d = 1; d <= nd; d++) {
      const c = escala.celulas[`${tec.id}:${d}`];
      if (c && c.status === "folga") {
        consec = 0;
        inicioCorrente = d + 1;
      } else {
        consec++;
        if (consec > maxConsec) {
          maxConsec = consec;
          inicioPior = inicioCorrente;
        }
      }
    }
    if (maxConsec > regras.maxDiasConsecutivos) {
      issues.push({
        tipo: "sequencia",
        severidade: "erro",
        tecnicoRelacionado: tec.id,
        diaRelacionado: inicioPior,
        mensagem: `${tec.nome}: trabalha ${maxConsec} dias seguidos (máximo ${regras.maxDiasConsecutivos})`,
      });
    }
  }

  return issues;
}

export function maiorSequencia(
  escala: EscalaMensal,
  tecId: string
): number {
  const nd = diasNoMes(escala.ano, escala.mes);
  let consec = 0;
  let max = 0;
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