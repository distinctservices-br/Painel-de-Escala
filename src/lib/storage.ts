// Camada de persistência isolada — trocar por Supabase futuramente
// significa reimplementar SOMENTE este arquivo.
import {
  EscalaMensal,
  RegrasConfig,
  REGRAS_PADRAO,
  Tecnico,
  TECNICOS_INICIAIS,
} from "./types";

const K_TECNICOS = "escala6x1:tecnicos";
const K_REGRAS = "escala6x1:regras";
const K_ESCALA = (ano: number, mes: number) => `escala6x1:escala:${ano}-${mes}`;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* quota / privacy mode */
  }
}

export function getTecnicos(): Tecnico[] {
  const stored = read<Tecnico[] | null>(K_TECNICOS, null);
  if (!stored || !Array.isArray(stored) || stored.length === 0) {
    write(K_TECNICOS, TECNICOS_INICIAIS);
    return TECNICOS_INICIAIS;
  }
  return stored;
}

export function saveTecnicos(tecnicos: Tecnico[]) {
  write(K_TECNICOS, tecnicos);
}

export function getRegras(): RegrasConfig {
  return read<RegrasConfig>(K_REGRAS, REGRAS_PADRAO);
}

export function saveRegras(regras: RegrasConfig) {
  write(K_REGRAS, regras);
}

export function getEscala(ano: number, mes: number): EscalaMensal | null {
  return read<EscalaMensal | null>(K_ESCALA(ano, mes), null);
}

export function saveEscala(escala: EscalaMensal) {
  write(K_ESCALA(escala.ano, escala.mes), escala);
}

export function deleteEscala(ano: number, mes: number) {
  try {
    localStorage.removeItem(K_ESCALA(ano, mes));
  } catch {
    /* noop */
  }
}
