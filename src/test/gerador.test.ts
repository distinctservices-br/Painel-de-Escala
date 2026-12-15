import { describe, expect, it } from "vitest";
import { gerarEscala } from "@/lib/gerador-escala";
import { validarEscala, maiorSequencia } from "@/lib/validador";
import { REGRAS_PADRAO, Tecnico, EscalaMensal } from "@/lib/types";
import { diasNoMes, weekdayMon0 } from "@/lib/datas";

const nomes = ["Francisco", "Junior", "Ygor", "Jeferson", "Cesar", "Flávio", "José", "Regivaldo", "Dirceu"];
const tecnicos: Tecnico[] = [
  ...nomes.map((n) => ({
    id: n.toLowerCase(),
    nome: n,
    horarioPadrao: "08h00 - 17h24",
    trabalhaFds: true,
    hubs: [],
    ativo: true,
    lojasPorDia: {},
  })),
  { id: "anderson", nome: "Anderson", horarioPadrao: "13h00 - 22h24", trabalhaFds: false, hubs: [], ativo: true, lojasPorDia: {} },
];

function imprimir(e: EscalaMensal) {
  const nd = diasNoMes(e.ano, e.mes);
  const linhas = [
    "            " + Array.from({ length: nd }, (_, i) => "STQQSSD"[weekdayMon0(e.ano, e.mes, i + 1)]).join(""),
  ];
  for (const t of tecnicos) {
    let l = t.nome.padEnd(12);
    for (let d = 1; d <= nd; d++) {
      const c = e.celulas[`${t.id}:${d}`];
      l += !c ? " " : c.status === "folga" ? "F" : c.status === "plantao" ? (c.turno === "B" ? "b" : "a") : "·";
    }
    linhas.push(l);
  }
  return linhas.join("\n");
}

describe("gerador 5x2", () => {
  it.each([1, 2, 3, 4, 5])("seed %i: gera dezembro (a partir do dia 16), janeiro e fevereiro sem erros", (seed) => {
    let anterior: EscalaMensal | null = null;
    for (const [ano, mes] of [[2026, 12], [2027, 1], [2027, 2], [2027, 3]] as const) {
      const t0 = Date.now();
      const { escala, temViolacao } = gerarEscala({ ano, mes, tecnicos, regras: REGRAS_PADRAO, escalaAnterior: anterior, seed });
      const ms = Date.now() - t0;
      const issues = validarEscala(escala, tecnicos, REGRAS_PADRAO);
      if (seed === 1) console.log(`\n${mes}/${ano} (${ms}ms)\n` + imprimir(escala));
      if (seed === 1) console.log(issues.map((i) => `${i.severidade}: ${i.mensagem}`).join("\n") || "sem problemas");
      expect(temViolacao).toBe(false);
      expect(issues.filter((i) => i.severidade === "erro")).toEqual([]);
      // folgas espalhadas: nenhum dia útil com menos de 6 trabalhando
      for (let d = mes === 12 ? 16 : 1; d <= diasNoMes(ano, mes); d++) {
        const wd = weekdayMon0(ano, mes, d);
        const trab = tecnicos.filter((t) => escala.celulas[`${t.id}:${d}`]?.status !== "folga").length;
        if (wd < 5) expect(trab).toBeGreaterThanOrEqual(6);
      }
      for (const t of tecnicos) expect(maiorSequencia(escala, t.id)).toBeLessThanOrEqual(5);
      if (mes === 12) expect(escala.celulas["ygor:15"]).toBeUndefined();
      // continuidade: blocos de folga não quebram na virada do mês
      if (anterior) {
        const ndAnt = diasNoMes(anterior.ano, anterior.mes);
        for (const t of tecnicos) {
          const ult = anterior.celulas[`${t.id}:${ndAnt}`]?.status === "folga";
          const penult = anterior.celulas[`${t.id}:${ndAnt - 1}`]?.status === "folga";
          const dia1 = escala.celulas[`${t.id}:1`]?.status === "folga";
          if (ult && !penult) expect(dia1, `${t.nome} dia 1`).toBe(true);
          if (ult && penult) expect(dia1, `${t.nome} dia 1`).toBe(false);
        }
      }
      anterior = escala;
    }
  });
});
