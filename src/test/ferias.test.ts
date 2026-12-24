import { describe, it, expect } from "vitest";
import { gerarEscala } from "@/lib/gerador-escala";
import { validarEscala, resumoDias } from "@/lib/validador";
import { REGRAS_PADRAO, Tecnico, EscalaMensal, CelulaEscala, Ferias } from "@/lib/types";

const N = ["11111111-1111-1111-1111-11111111111", "2", "3", "4", "5", "6", "7", "8", "9"].map((x, i) => `t${i}`);
const tecnicos: Tecnico[] = [
  ...N.map((n) => ({ id: n, nome: n, horarioPadrao: "08h00 - 17h24", trabalhaFds: true, hubs: [], ativo: true, lojasPorDia: {} })),
  { id: "and", nome: "and", horarioPadrao: "13h00 - 22h24", trabalhaFds: false, hubs: [], ativo: true, lojasPorDia: {} },
];
const regras = { ...REGRAS_PADRAO, maxDiasConsecutivos: 6, dataInicio5x2: "2026-12-14" };
const ferias: Ferias[] = [
  { id: "a", tecnicoId: "t2", inicio: "2027-01-04", fim: "2027-01-23" },
  { id: "b", tecnicoId: "t5", inicio: "2027-02-22", fim: "2027-03-13" },
  { id: "c", tecnicoId: "and", inicio: "2027-03-01", fim: "2027-03-10" },
];

describe("férias", () => {
  it("não conta o técnico e ele volta trabalhando", () => {
    const linhas: string[] = [];
    for (const seed of [1, 2, 3]) {
      let anterior: EscalaMensal | null = null;
      let base: Record<string, CelulaEscala> = {};
      for (const [ano, mes] of [[2026, 12], [2027, 1], [2027, 2], [2027, 3], [2027, 4]] as const) {
        const atual = Object.keys(base).length ? { ano, mes, celulas: base } : null;
        const r = gerarEscala({ ano, mes, tecnicos, regras, escalaAnterior: anterior, escalaAtual: atual, ferias, seed });
        const erros = validarEscala(r.escala, tecnicos, regras).filter((i) => i.severidade === "erro");
        // dias de férias marcados
        for (const f of ferias) {
          for (let d = 1; d <= new Date(ano, mes, 0).getDate(); d++) {
            const k = `${ano}-${String(mes).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
            if (k >= f.inicio && k <= f.fim && r.escala.celulas[`${f.tecnicoId}:${d}`]?.status !== "ferias") console.log("MISS", k, f.tecnicoId, r.escala.celulas[`${f.tecnicoId}:${d}`]?.status);
          }
        }
        const minFds = Math.min(...resumoDias(r.escala, tecnicos).filter((d) => d.wd >= 5 && r.escala.celulas[`t0:${d.dia}`]).map((d) => d.trabalhando));
        const volta = (tec: string, dia: number, m: number) =>
          m === mes ? `${r.escala.celulas[`${tec}:${dia}`]?.status}/${r.escala.celulas[`${tec}:${dia + 1}`]?.status}` : "";
        linhas.push(`F ${seed} ${ano}-${mes} erros:${erros.length} minFds:${minFds} ${volta("t2", 24, 1)} ${volta("t5", 14, 3)} ${volta("and", 11, 3)} ${erros.map((e) => e.mensagem).join(" | ")}`);
        expect(erros).toEqual([]);
        anterior = r.escala;
        base = r.celulasProximo;
      }
    }
  }, 120000);
});
