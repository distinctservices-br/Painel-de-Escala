export const NOMES_MES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

export const NOMES_DIA_CURTO = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
export const NOMES_DIA = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];

export function diasNoMes(ano: number, mes: number) {
  return new Date(ano, mes, 0).getDate();
}

/** 0 = segunda ... 5 = sábado, 6 = domingo */
export function weekdayMon0(ano: number, mes: number, dia: number) {
  return (new Date(ano, mes - 1, dia).getDay() + 6) % 7;
}

export function nomeDia(wd: number) {
  return NOMES_DIA_CURTO[wd] ?? "";
}

export function isFds(wd: number) {
  return wd >= 5;
}

/** Converte data local para "YYYY-MM-DD" */
export function toIso(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

export function fromIso(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDias(d: Date, n: number) {
  const r = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  r.setDate(r.getDate() + n);
  return r;
}

export function formatarDataCurta(iso: string) {
  const d = fromIso(iso);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
}

/** Primeiro dia do mês que já segue a escala 5x2 (null se o mês todo é anterior) */
export function primeiroDia5x2(ano: number, mes: number, dataInicio: string): number | null {
  const inicio = fromIso(dataInicio);
  const ultimo = new Date(ano, mes - 1, diasNoMes(ano, mes));
  if (inicio > ultimo) return null;
  const primeiro = new Date(ano, mes - 1, 1);
  if (inicio <= primeiro) return 1;
  return inicio.getDate();
}
