import * as XLSX from "xlsx";
import { EscalaMensal, Tecnico } from "./types";
import { diasNoMes, nomeDia, weekdayMon0 } from "./validador";

function statusLabel(s: string) {
  if (s === "folga") return "Folga";
  if (s === "plantao") return "Plantão";
  if (s === "exaustao") return "Exaustão";
  return "·";
}

export async function exportarExcel(
  escala: EscalaMensal,
  tecnicos: Tecnico[],
  nomeMes: string,
  ano: number
) {
  const nd = diasNoMes(escala.ano, escala.mes);
  const wb = XLSX.utils.book_new();

  const header = ["Técnico", ...Array.from({ length: nd }, (_, i) => {
    const d = i + 1;
    const wd = weekdayMon0(escala.ano, escala.mes, d);
    return `${d} ${nomeDia(wd)}`;
  })];
  
  const rows: (string | number)[][] = [header];
  for (const t of tecnicos) {
    const row: (string | number)[] = [t.nome];
    for (let d = 1; d <= nd; d++) {
      const c = escala.celulas[`${t.id}:${d}`];
      if (!c) row.push("·");
      else if (c.status === "folga") row.push("Folga");
      else if (c.status === "plantao") row.push(`Plantão${c.hub ? " — " + c.hub : ""}`);
      else if (c.status === "exaustao") row.push("Exaustão");
      else row.push(c.hub || "·");
    }
    rows.push(row);
  }
  
  const wsMes = XLSX.utils.aoa_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, wsMes, "Mês");

  for (const t of tecnicos) {
    const tRows: (string | number)[][] = [["Dia", "Semana", "Status", "Hub"]];
    for (let d = 1; d <= nd; d++) {
      const wd = weekdayMon0(escala.ano, escala.mes, d);
      const c = escala.celulas[`${t.id}:${d}`];
      tRows.push([d, nomeDia(wd), c ? statusLabel(c.status) : "·", c?.hub || ""]);
    }
    const ws = XLSX.utils.aoa_to_sheet(tRows);
    XLSX.utils.book_append_sheet(wb, ws, t.nome.slice(0, 31));
  }

  XLSX.writeFile(wb, `Escala_${nomeMes}_${ano}.xlsx`);
}