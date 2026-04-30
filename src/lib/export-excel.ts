import * as XLSX from "xlsx";
import { EscalaMensal, Tecnico } from "./types";
import { diasNoMes, nomeDia, weekdayMon0, validarEscala } from "./validador";
import { RegrasConfig } from "./types";

const NOMES_MES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

function statusLabel(s: string) {
  if (s === "folga") return "Folga";
  if (s === "plantao") return "Plantão";
  if (s === "exaustao") return "Exaustão";
  return "·";
}

export function exportarEscalaExcel(
  escala: EscalaMensal,
  tecnicos: Tecnico[],
  regras: RegrasConfig
) {
  const ativos = tecnicos.filter((t) => t.ativo);
  const nd = diasNoMes(escala.ano, escala.mes);
  const wb = XLSX.utils.book_new();

  // Aba mês: matriz técnicos × dias
  const header = ["Técnico", ...Array.from({ length: nd }, (_, i) => {
    const d = i + 1;
    const wd = weekdayMon0(escala.ano, escala.mes, d);
    return `${d} ${nomeDia(wd)}`;
  })];
  const rows: (string | number)[][] = [header];
  for (const t of ativos) {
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
  wsMes["!cols"] = [{ wch: 14 }, ...Array.from({ length: nd }, () => ({ wch: 14 }))];
  XLSX.utils.book_append_sheet(wb, wsMes, "Mês");

  // Aba por técnico
  for (const t of ativos) {
    const tRows: (string | number)[][] = [["Dia", "Semana", "Status", "Hub"]];
    for (let d = 1; d <= nd; d++) {
      const wd = weekdayMon0(escala.ano, escala.mes, d);
      const c = escala.celulas[`${t.id}:${d}`];
      tRows.push([
        d,
        nomeDia(wd),
        c ? statusLabel(c.status) : "·",
        c?.hub || "",
      ]);
    }
    const ws = XLSX.utils.aoa_to_sheet(tRows);
    ws["!cols"] = [{ wch: 6 }, { wch: 8 }, { wch: 12 }, { wch: 24 }];
    XLSX.utils.book_append_sheet(wb, ws, t.nome.slice(0, 28));
  }

  // Aba resumo
  const issues = validarEscala(escala, tecnicos, regras);
  const resumo: (string | number)[][] = [
    ["Resumo da escala"],
    ["Mês", `${NOMES_MES[escala.mes - 1]} ${escala.ano}`],
    [],
    ["Técnico", "Folgas sáb", "Folgas dom", "Total folgas"],
  ];
  for (const t of ativos) {
    let fSab = 0, fDom = 0, total = 0;
    for (let d = 1; d <= nd; d++) {
      const c = escala.celulas[`${t.id}:${d}`];
      if (c?.status === "folga") {
        total++;
        const wd = weekdayMon0(escala.ano, escala.mes, d);
        if (wd === 5) fSab++;
        if (wd === 6) fDom++;
      }
    }
    resumo.push([t.nome, fSab, fDom, total]);
  }
  resumo.push([]);
  resumo.push(["Validações"]);
  if (issues.length === 0) resumo.push(["Tudo ok ✓"]);
  else for (const i of issues) resumo.push([i.severidade.toUpperCase(), i.mensagem]);
  const wsR = XLSX.utils.aoa_to_sheet(resumo);
  wsR["!cols"] = [{ wch: 14 }, { wch: 40 }, { wch: 14 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, wsR, "Resumo");

  const fileName = `Escala_${NOMES_MES[escala.mes - 1]}_${escala.ano}.xlsx`;
  XLSX.writeFile(wb, fileName);
}
