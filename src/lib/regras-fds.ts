/**
 * Quantos fins de semana completos (sábado e domingo) de folga cada técnico
 * deve ter no mês. A regra é 2. Quando o mês tem poucos fins de semana
 * (ex.: dezembro, que começa no dia 14), o alvo cai para o máximo possível
 * sem deixar o fim de semana com menos gente que o mínimo.
 */
export const FOLGAS_FDS_POR_MES = 2;

export function alvoFolgasFds(fdsNoMes: number, tecnicosFds: number, minTrabalhando: number) {
  if (tecnicosFds <= 0 || fdsNoMes <= 0) return 0;
  const capacidade = fdsNoMes * Math.max(0, tecnicosFds - minTrabalhando);
  return Math.min(FOLGAS_FDS_POR_MES, fdsNoMes, Math.floor(capacidade / tecnicosFds));
}

/**
 * Ideal de pessoas trabalhando em cada sábado e domingo (2 entrando 8h e 2 às 11h).
 * Não é obrigatório: vale quando der. A prioridade são os 2 fins de semana
 * completos de folga de cada técnico e o mínimo obrigatório (regras).
 */
export const IDEAL_TRABALHANDO_FDS = 4;
