import { EscalaMensal, Tecnico } from "./types";

/**
 * Calcula quantos dias consecutivos de trabalho cada técnico
 * teve no FINAL da escala do mês fornecido.
 * Retorna um mapa: tecnicoId -> contagem de streak
 */
export function calcularStreakSaida(
  escala: EscalaMensal,
  tecnicos: Tecnico[]
): Record<string, number> {
  const result: Record<string, number> = {};
  const ndays = new Date(escala.ano, escala.mes, 0).getDate();

  for (const tec of tecnicos.filter(t => t.ativo)) {
    let streak = 0;
    // Percorre de trás para frente a partir do último dia
    for (let d = ndays; d >= 1; d--) {
      const celula = escala.celulas[`${tec.id}:${d}`];
      const status = celula?.status ?? "trabalho";
      if (status === "folga") break;
      streak++;
    }
    result[tec.id] = streak;
  }
  return result;
}