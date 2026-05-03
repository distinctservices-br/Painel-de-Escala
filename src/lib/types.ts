export type Tecnico = {
  id: string;
  nome: string;
  horarioPadrao: string;
  hubs: string[];
  ativo: boolean;
};

export type StatusDia = "trabalho" | "folga" | "plantao" | "exaustao";

export type CelulaEscala = {
  status: StatusDia;
  hub?: string;
  horario?: string;
  observacao?: string;
};

export type EscalaMensal = {
  ano: number;
  mes: number;
  celulas: Record<string, CelulaEscala>;
  // streak que cada técnico traz para este mês (dias trabalhados no final do mês anterior)
  streakEntrada?: Record<string, number>;
};

export type RegrasConfig = {
  // Número de fins de semana COMPLETOS de folga (Sáb+Dom juntos) por técnico por mês
  folgasSabadoPorTecnico: number;    
  folgasDomingoPorTecnico: number;   
  minTrabalhandoFimSemana: number;   
  maxDiasConsecutivos: number;       
  folgaApenasFds: boolean;           
};

export const REGRAS_PADRAO: RegrasConfig = {
  folgasSabadoPorTecnico: 2,
  folgasDomingoPorTecnico: 2,
  minTrabalhandoFimSemana: 2,
  maxDiasConsecutivos: 6,
  folgaApenasFds: true,
};

export const TECNICOS_INICIAIS: Tecnico[] = [
  { id: "ygor", nome: "Ygor", horarioPadrao: "08h00 - 16h20", hubs: ["Vila Mariana", "Rebouças", "Patties Pinheiros"], ativo: true },
  { id: "cesar", nome: "Cesar", horarioPadrao: "08h00 - 16h20", hubs: ["Tatuape", "Patties Gru", "Santana", "Patties Brooklin", "Barra funda"], ativo: true },
  { id: "junior", nome: "Júnior", horarioPadrao: "14h00 - 22h20", hubs: ["Vila Mariana", "Sto. André", "Melo Alves", "Bandeirantes", "Rebouças"], ativo: true },
  { id: "jefferson", nome: "Jefferson", horarioPadrao: "08h00 - 16h20", hubs: ["Bandeirantes", "Sto. André", "Kansas", "Campinas", "Brooklin"], ativo: true },
  { id: "willians", nome: "Willians", horarioPadrao: "08h00 - 16h20", hubs: ["Bandeirantes", "Patties Gru", "Tatuape"], ativo: true },
  { id: "francisco", nome: "Francisco", horarioPadrao: "08h00 - 16h20", hubs: ["Melo Alves", "Patties Tambore", "Patties Taboão", "Patties Brooklin"], ativo: true },
];