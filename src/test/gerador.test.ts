import { describe, expect, it } from "vitest";
import { gerarEscala } from "@/lib/gerador-escala";
import { validarEscala, maiorSequencia, folgasFds } from "@/lib/validador";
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
  it.each([1, 2, 3, 4, 5])("seed %i: gera dezembro (desde 14/12) até março sem erros", (seed) => {
    let anterior: EscalaMensal | null = null;
    let base: Record<string, import("@/lib/types").CelulaEscala> = {};
    for (const [ano, mes] of [[2026, 12], [2027, 1], [2027, 2], [2027, 3]] as const) {
      const t0 = Date.now();
      const atual: EscalaMensal | null = Object.keys(base).length ? { ano, mes, celulas: base } : null;
      const { escala, temViolacao, celulasProximo } = gerarEscala({ ano, mes, tecnicos, regras: REGRAS_PADRAO, escalaAnterior: anterior, escalaAtual: atual, seed });
      // dias que vieram da semana do mês anterior continuam iguais
      for (const [k, c] of Object.entries(base)) expect(escala.celulas[k]?.status, k).toBe(c.status);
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
      for (const t of tecnicos) expect(maiorSequencia(escala, t.id)).toBeLessThanOrEqual(6);
      if (mes === 12) expect(escala.celulas["ygor:13"]).toBeUndefined();
      // 2 folgas em cada semana completa e nunca 3 seguidas
      expect(issues.filter((i) => i.tipo === "folgas-seguidas")).toEqual([]);
      expect(issues.filter((i) => i.tipo === "fds-completo")).toEqual([]);
      if (mes !== 12) {
        for (const t of tecnicos.filter((x) => x.trabalhaFds)) {
          const f = folgasFds(escala, t.id);
          expect(f.sab, `${t.nome} sábados`).toBeGreaterThanOrEqual(2);
          expect(f.dom, `${t.nome} domingos`).toBeGreaterThanOrEqual(2);
        }
      }
      // continuidade: a semana que cruza a virada do mês tem 2 folgas no total
      if (anterior && weekdayMon0(ano, mes, 1) !== 0) {
        const ndAnt = diasNoMes(anterior.ano, anterior.mes);
        const diasAnt = weekdayMon0(ano, mes, 1); // dias da semana no mês anterior
        const diasAtual = 7 - diasAnt;
        for (const t of tecnicos) {
          let n = 0;
          for (let k = 0; k < diasAnt; k++) if (anterior.celulas[`${t.id}:${ndAnt - k}`]?.status === "folga") n++;
          for (let d = 1; d <= diasAtual; d++) if (escala.celulas[`${t.id}:${d}`]?.status === "folga") n++;
          expect(n, `${t.nome} semana da virada`).toBe(2);
        }
      }
      anterior = escala;
      base = celulasProximo;
    }
  });
});
