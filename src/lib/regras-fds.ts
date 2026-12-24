/**
 * Quantos sábados (ou domingos) de folga cada técnico deve ter no mês.
 * A regra é 2 sábados e 2 domingos. Quando o mês tem poucos fins de semana
 * (ex.: dezembro, que começa no dia 14), o alvo cai para o máximo possível
 * sem deixar o fim de semana com menos gente que o mínimo.
 */
export const FOLGAS_FDS_POR_MES = 2;

export function alvoFolgasFds(diasNoMes: number, tecnicosFds: number, minTrabalhando: number) {
  if (tecnicosFds <= 0 || diasNoMes <= 0) return 0;
  const capacidade = diasNoMes * Math.max(0, tecnicosFds - minTrabalhando);
  return Math.min(FOLGAS_FDS_POR_MES, diasNoMes, Math.floor(capacidade / tecnicosFds));
}
