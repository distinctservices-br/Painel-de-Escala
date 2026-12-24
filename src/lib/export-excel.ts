import * as XLSX from "xlsx";
import { EscalaMensal, RegrasConfig, Tecnico, REGRAS_PADRAO } from "./types";
import { diasNoMes, nomeDia, weekdayMon0 } from "./datas";
import { horarioDaCelula, HORARIO_EXAUSTAO_PADRAO } from "./horarios";
import { getLojasParaDia } from "./lojas-utils";

function textoCelula(escala: EscalaMensal, t: Tecnico, dia: number, regras: RegrasConfig) {
  const c = escala.celulas[`${t.id}:${dia}`];
  if (!c) return "";
  if (c.status === "folga") return "Folga";
  if (c.status === "ferias") return "Férias";
  const horario = horarioDaCelula(t, c, regras);
  if (c.status === "exaustao") return `Exaustão ${c.horarioExaustaoOverride ?? HORARIO_EXAUSTAO_PADRAO}`.trim();
  return horario;
}

export async function exportarExcel(
  escala: EscalaMensal,
  tecnicos: Tecnico[],
  nomeMes: string,
  ano: number,
  regras: RegrasConfig = REGRAS_PADRAO
) {
  const nd = diasNoMes(escala.ano, escala.mes);
  const wb = XLSX.utils.book_new();

  const header = [
    "Técnico",
    ...Array.from({ length: nd }, (_, i) => `${i + 1} ${nomeDia(weekdayMon0(escala.ano, escala.mes, i + 1))}`),
  ];
  const rows: (string | number)[][] = [header];
  for (const t of tecnicos) {
    rows.push([t.nome, ...Array.from({ length: nd }, (_, i) => textoCelula(escala, t, i + 1, regras))]);
  }
  const wsMes = XLSX.utils.aoa_to_sheet(rows);
  wsMes["!cols"] = [{ wch: 14 }, ...Array.from({ length: nd }, () => ({ wch: 14 }))];
  XLSX.utils.book_append_sheet(wb, wsMes, "Mês");

  for (const t of tecnicos) {
    const tRows: (string | number)[][] = [["Dia", "Semana", "Situação", "Horário", "Lojas"]];
    for (let d = 1; d <= nd; d++) {
      const c = escala.celulas[`${t.id}:${d}`];
      const wd = weekdayMon0(escala.ano, escala.mes, d);
      const situacao = !c
        ? ""
        : c.status === "folga"
          ? "Folga"
          : c.status === "ferias"
          ? "Férias"
          : c.status === "exaustao"
            ? "Exaustão"
            : wd >= 5
              ? "Fim de semana"
              : "Trabalho";
      const horario = c && c.status !== "folga" && c.status !== "ferias" ? textoCelula(escala, t, d, regras) : "";
      const lojas = c && c.status !== "folga" ? getLojasParaDia(t, d, escala.ano, escala.mes, c).join(", ") : "";
      tRows.push([d, nomeDia(wd), situacao, horario, lojas]);
    }
    const ws = XLSX.utils.aoa_to_sheet(tRows);
    ws["!cols"] = [{ wch: 5 }, { wch: 8 }, { wch: 14 }, { wch: 22 }, { wch: 30 }];
    XLSX.utils.book_append_sheet(wb, ws, t.nome.slice(0, 31));
  }

  XLSX.writeFile(wb, `Escala_${nomeMes}_${ano}.xlsx`);
}
