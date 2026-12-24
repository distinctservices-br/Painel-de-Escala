/**
 * Teste pesado de cenários (roda só com CENARIOS=1):
 * gera de dez/2026 até dez/2027, mês a mês, com equipes de 6 a 14 técnicos.
 */
import { describe, it } from "vitest";
import { writeFileSync } from "fs";
import { gerarEscala } from "@/lib/gerador-escala";
import { validarEscala, fdsCompletosDeFolga, maiorSequencia, resumoDias } from "@/lib/validador";
import { REGRAS_PADRAO, Tecnico, EscalaMensal, CelulaEscala } from "@/lib/types";
import { diasNoMes, primeiroDia5x2 } from "@/lib/datas";

const NOMES = ["Francisco", "Junior", "Ygor", "Jeferson", "Cesar", "Flávio", "José", "Regivaldo", "Dirceu", "Novo1", "Novo2", "Novo3", "Novo4"];

function equipe(qtdFds: number): Tecnico[] {
  const t: Tecnico[] = NOMES.slice(0, qtdFds).map((n) => ({
    id: n.toLowerCase(), nome: n, horarioPadrao: "08h00 - 17h24", trabalhaFds: true, hubs: [], ativo: true, lojasPorDia: {},
  }));
  t.push({ id: "anderson", nome: "Anderson", horarioPadrao: "13h00 - 22h24", trabalhaFds: false, hubs: [], ativo: true, lojasPorDia: {} });
  return t;
}

const MESES: [number, number][] = [[2026, 12], ...Array.from({ length: 12 }, (_, i) => [2027, i + 1] as [number, number])];

describe.skipIf(!process.env.CENARIOS)("cenários", () => {
  it("dez/2026 a dez/2027", () => {
    const regras = { ...REGRAS_PADRAO, maxDiasConsecutivos: 6, dataInicio5x2: "2026-12-14" };
    const linhas: string[] = [];
    for (const qtdFds of [5, 6, 7, 8, 9, 10, 11, 12, 13]) {
      const total = qtdFds + 1;
      for (const seed of [1, 2, 3]) {
        const tecnicos = equipe(qtdFds);
        let anterior: EscalaMensal | null = null;
        let base: Record<string, CelulaEscala> = {};
        let violacoes = 0, erros = 0, isolados = 0, minUtil = 99, minFds = 99, maxSeq = 0, msTot = 0, fdsMin = 99;
        const tiposErro = new Set<string>();
        for (const [ano, mes] of MESES) {
          const atual = Object.keys(base).length ? { ano, mes, celulas: base } : null;
          const t0 = Date.now();
          const r = gerarEscala({ ano, mes, tecnicos, regras, escalaAnterior: anterior, escalaAtual: atual, seed });
          msTot += Date.now() - t0;
          if (r.temViolacao) violacoes++;
          const issues = validarEscala(r.escala, tecnicos, regras).filter((i) => i.severidade === "erro");
          erros += issues.length;
          issues.forEach((i) => tiposErro.add(i.tipo));
          const prim = primeiroDia5x2(ano, mes, regras.dataInicio5x2)!;
          for (const res of resumoDias(r.escala, tecnicos)) {
            if (res.dia < prim) continue;
            if (res.wd < 5) minUtil = Math.min(minUtil, res.trabalhando);
            else minFds = Math.min(minFds, res.trabalhando);
          }
          for (const t of tecnicos) {
            maxSeq = Math.max(maxSeq, maiorSequencia(r.escala, t.id, prim));
            if (t.trabalhaFds && mes !== 12 || (t.trabalhaFds && ano === 2027)) fdsMin = Math.min(fdsMin, fdsCompletosDeFolga(r.escala, t.id, prim));
            // folga, 1 dia, folga (inclui a virada do mês)
            const nd = diasNoMes(ano, mes);
            const st = (d: number) => r.escala.celulas[`${t.id}:${d}`]?.status;
            for (let d = prim + 1; d < nd; d++) if (st(d) !== "folga" && st(d - 1) === "folga" && st(d + 1) === "folga") isolados++;
          }
          anterior = r.escala;
          base = r.celulasProximo;
        }
        linhas.push(
          [total, seed, violacoes, erros, isolados, minUtil, minFds, maxSeq, fdsMin, Math.round(msTot / MESES.length), [...tiposErro].join("+") || "-"].join("\t")
        );
      }
    }
    const cab = "tecnicos\tseed\tmeses_violacao\terros\ttrab_isolado\tmin_dia_util\tmin_fds\tmaior_seq\tmin_fds_completos\tms_mes\ttipos";
    writeFileSync("/tmp/cenarios.tsv", [cab, ...linhas].join("\n"));
    console.log([cab, ...linhas].join("\n"));
  }, 600_000);
});
