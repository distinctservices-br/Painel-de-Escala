export type Tecnico = {
  id: string;
  nome: string;
  /** Horário de segunda a sexta, ex: "08h00 - 17h24" */
  horarioPadrao: string;
  /** Se falso, trabalha só de segunda a sexta (folga fixa sábado e domingo) */
  trabalhaFds: boolean;
  hubs: string[];
  ativo: boolean;
  ordem?: number;
  lojasPorDia: Record<number, string[]>;
};

/**
 * trabalho = dia útil trabalhado
 * plantao  = fim de semana trabalhado
 * folga    = folga
 * exaustao = turno especial de exaustão
 */
export type StatusDia = "trabalho" | "folga" | "plantao" | "exaustao";

/** Turno de fim de semana: A = abertura (ex: 8h), B = intermediário (ex: 11h) */
export type TurnoFds = "A" | "B";

export type CelulaEscala = {
  status: StatusDia;
  turno?: TurnoFds;
  hub?: string;
  observacao?: string;
  lojasOverride?: string[] | null;
  horarioOverride?: string | null;
  horarioExaustaoOverride?: string | null;
};

export type MetaEscala = {
  /** Dias seguidos trabalhados antes da primeira semana gerada */
  streakEntrada?: Record<string, number>;
  /** Plano da última semana (que continua no mês seguinte) */
  ultimaSemana?: { segunda: string; inicioPar: Record<string, number> };
  seed?: number;
  versao?: number;
};

export type EscalaMensal = {
  ano: number;
  mes: number;
  celulas: Record<string, CelulaEscala>;
  meta?: MetaEscala;
};

export type RegrasConfig = {
  /** Data (YYYY-MM-DD) em que começa a escala 5x2 */
  dataInicio5x2: string;
  /** Mínimo de técnicos trabalhando em cada dia de fim de semana */
  minTrabalhandoFimSemana: number;
  /** Mínimo de técnicos trabalhando em dia útil (0 = sem mínimo) */
  minTrabalhandoDiaUtil: number;
  /** Fins de semana completos (sáb + dom) de folga desejados por técnico no mês */
  minFdsCompletoFolga: number;
  maxDiasConsecutivos: number;
  turnoFdsA: string;
  turnoFdsB: string;
};

export const REGRAS_PADRAO: RegrasConfig = {
  dataInicio5x2: "2026-12-16",
  minTrabalhandoFimSemana: 2,
  minTrabalhandoDiaUtil: 6,
  minFdsCompletoFolga: 1,
  maxDiasConsecutivos: 5,
  turnoFdsA: "08h00 - 17h24",
  turnoFdsB: "11h00 - 20h24",
};
