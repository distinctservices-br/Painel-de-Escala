import { CelulaEscala, RegrasConfig, Tecnico } from "./types";

export type Horario = { entrada: string; saida: string }; // "HH:MM"

/** Exaustão não tem horário padrão: fica em branco até alguém preencher */
export const HORARIO_EXAUSTAO_PADRAO = "";

/** "08h00 - 17h24" -> { entrada: "08:00", saida: "17:24" } */
export function parseHorario(h: string | null | undefined): Horario | null {
  if (!h) return null;
  const m = h.match(/(\d{1,2})\s*[h:]\s*(\d{2})?\s*(?:-|às|a)\s*(\d{1,2})\s*[h:]\s*(\d{2})?/i);
  if (!m) return null;
  const pad = (s?: string) => String(Number(s ?? 0)).padStart(2, "0");
  return { entrada: `${pad(m[1])}:${pad(m[2])}`, saida: `${pad(m[3])}:${pad(m[4])}` };
}

/** { entrada: "08:00", saida: "17:24" } -> "08h00 - 17h24" */
export function formatarHorario(h: Horario): string {
  const f = (s: string) => {
    const [hh, mm] = s.split(":");
    return `${String(Number(hh || 0)).padStart(2, "0")}h${String(Number(mm || 0)).padStart(2, "0")}`;
  };
  return `${f(h.entrada)} - ${f(h.saida)}`;
}

/** Hora de entrada curta, ex: "8h" ou "11h30" */
export function entradaCurta(h: string | null | undefined): string {
  const p = parseHorario(h);
  if (!p) return "";
  const [hh, mm] = p.entrada.split(":");
  return mm === "00" ? `${Number(hh)}h` : `${Number(hh)}h${mm}`;
}

export function horarioDoTurno(turno: "A" | "B" | undefined, regras: RegrasConfig) {
  return turno === "B" ? regras.turnoFdsB : regras.turnoFdsA;
}

/** Horário que vale para a célula (personalizado > turno do FDS > padrão do técnico) */
export function horarioDaCelula(
  tec: Tecnico,
  celula: CelulaEscala | undefined,
  regras: RegrasConfig
): string {
  if (celula?.horarioOverride) return celula.horarioOverride;
  if (celula?.status === "plantao") return horarioDoTurno(celula.turno, regras);
  return tec.horarioPadrao;
}
