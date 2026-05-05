import { Tecnico, CelulaEscala } from "./types";

const WEEKDAY_NAMES = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

/**
 * Retorna as lojas a serem exibidas para um técnico em um determinado dia.
 * Prioridade: override da célula > template semanal > vazio
 */
export function getLojasParaDia(
  tec: Tecnico,
  dia: number,
  ano: number,
  mes: number,
  celula?: CelulaEscala
): string[] {
  // Se houver um override específico para o dia, use-o
  if (celula?.lojasOverride !== undefined && celula.lojasOverride !== null) {
    return celula.lojasOverride;
  }
  // Caso contrário, use o template semanal
  const jsDay = new Date(ano, mes - 1, dia).getDay(); // 0=Sun
  const wd = jsDay === 0 ? 6 : jsDay - 1;             // 0=Mon ... 6=Sun
  return tec.lojasPorDia[wd] ?? [];
}

export function getWeekdayName(wd: number): string {
  return WEEKDAY_NAMES[wd] ?? "";
}