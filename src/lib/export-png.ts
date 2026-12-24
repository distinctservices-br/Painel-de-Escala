import { Tecnico, EscalaMensal, RegrasConfig, REGRAS_PADRAO } from "./types";
import { horarioDaCelula, entradaCurta, HORARIO_EXAUSTAO_PADRAO } from "./horarios";
import { getLojasParaDia } from "./lojas-utils";

// Monday-based weekday: 0=Mon ... 5=Sat, 6=Sun
function getWd(ano: number, mes: number, dia: number): number {
  const js = new Date(ano, mes - 1, dia).getDay();
  return js === 0 ? 6 : js - 1;
}

const NOMES_DIAS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];

// ── Color palette (dark theme matching the app) ─────────────────────────────
const ESCURO = {
  // Backgrounds
  pageBg:       "#09090b",   // zinc-950 — page background
  headerBg:     "#18181b",   // zinc-900 — top header strip
  cellBg:       "#18181b",   // zinc-900 — normal working day
  cellBgAlt:    "#1c1c1f",   // slightly different for alternating weeks
  weekendBg:    "#1a1a1e",   // weekend column base tint
  outOfMonthBg: "#111113",   // days from prev/next month

  // Status fills
  folgaBg:      "#2d0a0a",   // rose-950/80
  plantaoBg:    "#2d1a00",   // amber-950/80
  exaustBg:     "#0a1628",   // blue-950/80
  feriasBg:     "#062a22",

  // Status text
  folgaTxt:     "#f87171",   // rose-400
  plantaoTxt:   "#fbbf24",   // amber-400
  exaustTxt:    "#60a5fa",   // blue-400
  feriasTxt:    "#6ee7b7",

  // Status badge border
  folgaBorder:  "#7f1d1d",
  plantaoBorder:"#78350f",
  exaustBorder: "#1e40af",
  feriasBorder: "#065f46",

  // General text
  txtPrimary:   "#f4f4f5",   // zinc-100
  txtSecondary: "#a1a1aa",   // zinc-400
  txtFaint:     "#52525b",   // zinc-600

  // Grid
  gridLine:     "#27272a",   // zinc-800
  headerLine:   "#3f3f46",   // zinc-700
  colHeaderBg:  "#111113",   // column headers (day names)
  colHeaderTxt: "#a1a1aa",   // zinc-400

  // Weekend column header accent
  satHeaderBg:  "#1a1a14",
  sunHeaderBg:  "#1a1414",
  satHeaderTxt: "#ca8a04",   // yellow-600
  sunHeaderTxt: "#dc2626",   // red-600
};

// Tema claro com contraste alto (bom para imprimir)
const CLARO: typeof ESCURO = {
  pageBg:       "#ffffff",
  headerBg:     "#ffffff",
  cellBg:       "#ffffff",
  cellBgAlt:    "#ffffff",
  weekendBg:    "#f4f4f5",
  outOfMonthBg: "#e4e4e7",

  folgaBg:      "#fee2e2",
  plantaoBg:    "#fef3c7",
  exaustBg:     "#dbeafe",
  feriasBg:     "#d1fae5",

  folgaTxt:     "#991b1b",
  plantaoTxt:   "#92400e",
  exaustTxt:    "#1e40af",
  feriasTxt:    "#065f46",

  folgaBorder:  "#b91c1c",
  plantaoBorder:"#b45309",
  exaustBorder: "#1d4ed8",
  feriasBorder: "#047857",

  txtPrimary:   "#09090b",
  txtSecondary: "#27272a",
  txtFaint:     "#3f3f46",

  gridLine:     "#52525b",
  headerLine:   "#18181b",
  colHeaderBg:  "#e4e4e7",
  colHeaderTxt: "#18181b",

  satHeaderBg:  "#fde68a",
  sunHeaderBg:  "#fecaca",
  satHeaderTxt: "#78350f",
  sunHeaderTxt: "#7f1d1d",
};

let C = ESCURO;

/** Tema atual da tela (classe "dark" no <html>) */
export function temaAtual(): "claro" | "escuro" {
  return typeof document !== "undefined" && document.documentElement.classList.contains("dark") ? "escuro" : "claro";
}

// ── Layout constants ─────────────────────────────────────────────────────────
const SCALE    = 3;        // resolução alta para impressão

// Folha A4 deitada a 300 dpi, com margem de 10 mm em todos os lados
const A4_W = 3508;
const A4_H = 2480;
const MARGEM = 118;
const W        = 1240;     // canvas logical width
const COL_HDR  = 38;       // height of day-name header row
const TOP_HDR  = 64;       // height of title + logo header
const CELL_H   = 120;      // height of each week row
const DAY_COL  = W / 7;    // width of each day column (~177px)

export async function gerarPngTecnico(
  escala: EscalaMensal,
  tec: Tecnico,
  nomeMes: string,
  ano: number,
  logoDataUrl?: string,     // optional base64 logo image
  regras: RegrasConfig = REGRAS_PADRAO,
  tema: "claro" | "escuro" = temaAtual(),
  escalaProxima: EscalaMensal | null = null,
  baixar = true
): Promise<HTMLCanvasElement> {
  C = tema === "escuro" ? ESCURO : CLARO;
  const ndays  = new Date(ano, escala.mes, 0).getDate();
  const firstWd = getWd(ano, escala.mes, 1); // weekday of day 1 (0=Mon)

  // Build weeks array: each week = 7 slots (null = out-of-month filler)
  type Slot = { dia: number; inMonth: boolean; fonte: EscalaMensal; prox?: boolean } | null;
  const proxAno = escala.mes === 12 ? escala.ano + 1 : escala.ano;
  const proxMes = escala.mes === 12 ? 1 : escala.mes + 1;
  const fonteProx: EscalaMensal = escalaProxima ?? { ano: proxAno, mes: proxMes, celulas: {} };
  const weeks: Slot[][] = [];
  let week: Slot[] = Array(firstWd).fill(null);

  for (let d = 1; d <= ndays; d++) {
    week.push({ dia: d, inMonth: true, fonte: escala });
    if (week.length === 7) { weeks.push(week); week = []; }
  }
  // Fill last week
  // A última semana vai até domingo, com os dias do mês seguinte
  if (week.length > 0) {
    let d = 1;
    while (week.length < 7) week.push({ dia: d++, inMonth: true, fonte: fonteProx, prox: true });
    weeks.push(week);
  }

  const numWeeks = weeks.length;
  const H = TOP_HDR + COL_HDR + numWeeks * CELL_H + 34;

  // ── Create canvas ──────────────────────────────────────────────────────────
  const canvas = document.createElement("canvas");
  canvas.width  = W * SCALE;
  canvas.height = H * SCALE;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(SCALE, SCALE);

  // ── Page background ────────────────────────────────────────────────────────
  ctx.fillStyle = C.pageBg;
  ctx.fillRect(0, 0, W, H);

  // ── Top header ────────────────────────────────────────────────────────────
  ctx.fillStyle = C.headerBg;
  ctx.fillRect(0, 0, W, TOP_HDR);

  // Bottom border of header
  ctx.strokeStyle = C.headerLine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, TOP_HDR);
  ctx.lineTo(W, TOP_HDR);
  ctx.stroke();

  // Logo (top-left)
  if (logoDataUrl) {
    await drawLogo(ctx, logoDataUrl, 20, 8, 48);
  }

  // Title: "MAIO 2026 — Ygor" centered
  ctx.fillStyle = C.txtSecondary;
  ctx.font = `500 11px -apple-system, system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText(`ESCALA — ${nomeMes.toUpperCase()} ${ano}`, W / 2, TOP_HDR / 2 - 6);

  ctx.fillStyle = C.txtPrimary;
  ctx.font = `700 20px -apple-system, system-ui, sans-serif`;
  ctx.fillText(tec.nome.toUpperCase(), W / 2, TOP_HDR / 2 + 14);

  ctx.textAlign = "left"; // reset

  // Horário (top-right)
  ctx.fillStyle = C.txtFaint;
  ctx.font = `600 13px -apple-system, system-ui, sans-serif`;
  ctx.textAlign = "right";
  ctx.fillText(tec.horarioPadrao, W - 20, TOP_HDR / 2 + 6);
  ctx.textAlign = "left";

  // ── Column headers (day names) ─────────────────────────────────────────────
  const colHdrY = TOP_HDR;
  for (let wd = 0; wd < 7; wd++) {
    const x = wd * DAY_COL;
    const isSat = wd === 5;
    const isSun = wd === 6;

    ctx.fillStyle = isSat ? C.satHeaderBg : isSun ? C.sunHeaderBg : C.colHeaderBg;
    ctx.fillRect(x, colHdrY, DAY_COL, COL_HDR);

    // Right border
    if (wd < 6) {
      ctx.strokeStyle = C.gridLine;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(x + DAY_COL, colHdrY);
      ctx.lineTo(x + DAY_COL, colHdrY + COL_HDR);
      ctx.stroke();
    }

    ctx.fillStyle = isSat ? C.satHeaderTxt : isSun ? C.sunHeaderTxt : C.colHeaderTxt;
    ctx.font = `700 15px -apple-system, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(NOMES_DIAS[wd], x + DAY_COL / 2, colHdrY + COL_HDR / 2 + 5);
    ctx.textAlign = "left";
  }

  // Bottom border of col headers
  ctx.strokeStyle = C.headerLine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, colHdrY + COL_HDR);
  ctx.lineTo(W, colHdrY + COL_HDR);
  ctx.stroke();

  // ── Week rows ──────────────────────────────────────────────────────────────
  const gridStartY = TOP_HDR + COL_HDR;

  for (let wi = 0; wi < numWeeks; wi++) {
    const rowY = gridStartY + wi * CELL_H;
    const week = weeks[wi];

    for (let wd = 0; wd < 7; wd++) {
      const slot = week[wd];
      const cellX = wd * DAY_COL;

      const rotulo = slot ? (slot.prox ? `${String(slot.dia).padStart(2, "0")}/${String(slot.fonte.mes).padStart(2, "0")}` : String(slot.dia).padStart(2, "0")) : "";
      if (slot && slot.inMonth && !slot.fonte.celulas[`${tec.id}:${slot.dia}`]) {
        // Dia sem escala (antes do início da 5x2)
        ctx.fillStyle = C.outOfMonthBg;
        ctx.fillRect(cellX, rowY, DAY_COL, CELL_H);
        ctx.fillStyle = C.txtFaint;
        ctx.font = `700 16px -apple-system, system-ui, sans-serif`;
        ctx.fillText(rotulo, cellX + 10, rowY + 24);
      } else if (!slot || !slot.inMonth) {
        // Out-of-month filler
        ctx.fillStyle = C.outOfMonthBg;
        ctx.fillRect(cellX, rowY, DAY_COL, CELL_H);
      } else {
        const { dia } = slot;
        const isSat = wd === 5;
        const isSun = wd === 6;
        const celulaKey = `${tec.id}:${dia}`;
        const celula = slot.fonte.celulas[celulaKey];
        const status  = celula?.status ?? "trabalho";
        const lojas   = getLojasParaDia(tec, dia, slot.fonte.ano, slot.fonte.mes, celula);

        // Effective regular schedule (per-day override or technician default)
        const horarioEfetivo = horarioDaCelula(tec, celula, regras);

        // Effective exaustão schedule (per-day override or default "05h00 - 09h00")
        const horarioExaustao = celula?.horarioExaustaoOverride ?? HORARIO_EXAUSTAO_PADRAO;

        // Cell background
        let bg = isSat || isSun ? C.weekendBg : (wi % 2 === 0 ? C.cellBg : C.cellBgAlt);
        if (status === "folga")    bg = C.folgaBg;
        if (status === "plantao")  bg = C.plantaoBg;
        if (status === "exaustao") bg = C.exaustBg;
        if (status === "ferias")   bg = C.feriasBg;

        ctx.fillStyle = bg;
        ctx.fillRect(cellX, rowY, DAY_COL, CELL_H);

        // ── Cell content ───────────────────────────────────────────────────

        const PAD = 10;
        const cx  = cellX + PAD;
        const cy  = rowY  + PAD;

        // Day number (top-left)
        const dayColor = status === "folga"    ? C.folgaTxt
                       : status === "plantao"  ? C.plantaoTxt
                       : status === "exaustao" ? C.exaustTxt
                       : status === "ferias"   ? C.feriasTxt
                       : isSat || isSun        ? C.txtSecondary
                       : C.txtPrimary;

        ctx.fillStyle = dayColor;
        ctx.font = `700 21px -apple-system, system-ui, sans-serif`;
        ctx.fillText(rotulo, cx, cy + 17);

        if (status === "folga") {
          // FOLGA — centered badge + text
          drawStatusBadge(ctx, cellX, rowY, DAY_COL, CELL_H, "FOLGA", C.folgaTxt, C.folgaBorder);
        } else if (status === "ferias") {
          drawStatusBadge(ctx, cellX, rowY, DAY_COL, CELL_H, "FÉRIAS", C.feriasTxt, C.feriasBorder);
        } else {
          if (lojas.length > 0) {
            // Reserve exactly 20px at the bottom for the schedule time
            const SCHEDULE_RESERVED = 28;
            const lojasAvailableH = CELL_H - 34 - SCHEDULE_RESERVED;

            drawLojas(
              ctx,
              lojas,
              cellX,
              rowY + 34,           // start Y (below day number)
              DAY_COL,
              lojasAvailableH,
              status === "plantao"  ? C.plantaoTxt
              : status === "exaustao" ? C.exaustTxt
              : C.txtPrimary
            );
          }

          // Draw regular schedule time at bottom for ALL working statuses
          {
            const scheduleY = rowY + CELL_H - 9;
            ctx.fillStyle = status === "exaustao" ? C.exaustTxt : C.txtSecondary;
            ctx.font = `700 15px -apple-system, system-ui, sans-serif`;
            ctx.textAlign = "center";
            ctx.fillText(horarioEfetivo, cellX + DAY_COL / 2, scheduleY);
            ctx.textAlign = "left";
          }

          // Status badge (PLANTÃO or EXAUSTÃO)
          if (status === "plantao") {
            const label = `FDS ${entradaCurta(horarioEfetivo)}`;
            ctx.font = `700 11px -apple-system, system-ui, sans-serif`;
            const tw = ctx.measureText(label).width;
            const bw = tw + 10;
            const bh = 18;
            const bx = cellX + DAY_COL - bw - 8;
            const by = rowY + 8;

            ctx.strokeStyle = C.plantaoBorder;
            ctx.lineWidth = 0.8;
            roundRect(ctx, bx, by, bw, bh, 3);
            ctx.stroke();

            ctx.fillStyle = C.plantaoTxt;
            ctx.textAlign = "center";
            ctx.fillText(label, bx + bw / 2, by + 13);
            ctx.textAlign = "left";
          } else if (status === "exaustao") {
            // Draw exaustão schedule time + badge together on the top-right,
            // same line as the day number

            const badgeLabel = "EXAUSTÃO";
            ctx.font = `700 11px -apple-system, system-ui, sans-serif`;
            const badgeTw = ctx.measureText(badgeLabel).width;
            const badgeW  = badgeTw + 10;
            const badgeH  = 18;

            ctx.font = `600 11px -apple-system, system-ui, sans-serif`;
            const timeTw = ctx.measureText(horarioExaustao).width;

            const GAP       = horarioExaustao ? 5 : 0;  // space between time and badge
            const totalW    = timeTw + GAP + badgeW;
            const startX    = cellX + DAY_COL - totalW - 8;
            const topY      = rowY + 8;

            // Draw schedule time (left of badge)
            ctx.fillStyle = C.exaustTxt;
            ctx.font = `600 11px -apple-system, system-ui, sans-serif`;
            ctx.textAlign = "left";
            ctx.fillText(horarioExaustao, startX, topY + 13);

            // Draw badge (right of time)
            const bx = startX + timeTw + GAP;
            const by = topY;
            ctx.strokeStyle = C.exaustBorder;
            ctx.lineWidth = 0.8;
            roundRect(ctx, bx, by, badgeW, badgeH, 3);
            ctx.stroke();

            ctx.fillStyle = C.exaustTxt;
            ctx.font = `700 11px -apple-system, system-ui, sans-serif`;
            ctx.textAlign = "center";
            ctx.fillText(badgeLabel, bx + badgeW / 2, by + 13);
            ctx.textAlign = "left";
          }
        }
      }

      // Cell borders
      ctx.strokeStyle = C.gridLine;
      ctx.lineWidth = 0.9;
      // Right border
      if (wd < 6) {
        ctx.beginPath();
        ctx.moveTo(cellX + DAY_COL, rowY);
        ctx.lineTo(cellX + DAY_COL, rowY + CELL_H);
        ctx.stroke();
      }
      // Bottom border
      ctx.beginPath();
      ctx.moveTo(cellX, rowY + CELL_H);
      ctx.lineTo(cellX + DAY_COL, rowY + CELL_H);
      ctx.stroke();
    }
  }

  // ── Footer ─────────────────────────────────────────────────────────────────
  const footerY = gridStartY + numWeeks * CELL_H + 8;

  // Hubs list
  if (tec.hubs.length > 0) {
    ctx.fillStyle = C.txtFaint;
    ctx.font = `600 13px -apple-system, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(
      `LOJAS:  ${tec.hubs.join("  ·  ")}`,
      W / 2,
      footerY + 14
    );
    ctx.textAlign = "left";
  }

  // ── Download ───────────────────────────────────────────────────────────────
  const link = document.createElement("a");
  const folha = montarFolhaA4(canvas);

  if (baixar) {
    link.download = `Escala_${tec.nome}_${nomeMes}_${ano}.png`;
    link.href = folha.toDataURL("image/png");
    link.click();
  }
  return folha;
}

/** Coloca um desenho centralizado numa folha A4 deitada, com margem e contorno arredondado */
function montarFolhaA4(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const folha = document.createElement("canvas");
  folha.width = A4_W;
  folha.height = A4_H;
  const fctx = folha.getContext("2d")!;
  fctx.fillStyle = C.pageBg;
  fctx.fillRect(0, 0, A4_W, A4_H);
  const fator = Math.min((A4_W - 2 * MARGEM) / canvas.width, (A4_H - 2 * MARGEM) / canvas.height);
  const dw = canvas.width * fator;
  const dh = canvas.height * fator;
  fctx.imageSmoothingEnabled = true;
  fctx.imageSmoothingQuality = "high";
  const ix = (A4_W - dw) / 2;
  const iy = (A4_H - dh) / 2;
  const raio = 28;
  fctx.save();
  roundRect(fctx, ix, iy, dw, dh, raio);
  fctx.clip();
  fctx.drawImage(canvas, ix, iy, dw, dh);
  fctx.restore();
  roundRect(fctx, ix, iy, dw, dh, raio);
  fctx.strokeStyle = C.headerLine;
  fctx.lineWidth = 4;
  fctx.stroke();
  return folha;
}

// ── Escala geral do mês (todos os técnicos, igual à tabela da tela) ─────────

const NOMES_DIA_CURTO = ["SEG", "TER", "QUA", "QUI", "SEX", "SÁB", "DOM"];
const MES_CURTO = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];

export async function gerarPngGeral(
  escala: EscalaMensal,
  tecnicos: Tecnico[],
  nomeMes: string,
  ano: number,
  logoDataUrl: string | undefined,
  regras: RegrasConfig = REGRAS_PADRAO,
  tema: "claro" | "escuro" = temaAtual(),
  escalaProxima: EscalaMensal | null = null,
  baixar = true
): Promise<HTMLCanvasElement> {
  C = tema === "escuro" ? ESCURO : CLARO;
  const turnoB = tema === "escuro" ? { bg: "#1e1533", txt: "#c4b5fd" } : { bg: "#ddd6fe", txt: "#4c1d95" };
  const ativos = tecnicos.filter((t) => t.ativo);
  const nd = new Date(escala.ano, escala.mes, 0).getDate();
  const proxAno = escala.mes === 12 ? escala.ano + 1 : escala.ano;
  const proxMes = escala.mes === 12 ? 1 : escala.mes + 1;
  const fonteProx: EscalaMensal = escalaProxima ?? { ano: proxAno, mes: proxMes, celulas: {} };

  // Colunas: dias do mês que têm escala + dias do mês seguinte até domingo
  type Col = { dia: number; wd: number; fonte: EscalaMensal; prox: boolean };
  const cols: Col[] = [];
  for (let d = 1; d <= nd; d++) {
    if (ativos.some((t) => escala.celulas[`${t.id}:${d}`])) cols.push({ dia: d, wd: getWd(escala.ano, escala.mes, d), fonte: escala, prox: false });
  }
  const wdUlt = getWd(escala.ano, escala.mes, nd);
  for (let k = 1; k <= 6 - wdUlt; k++) cols.push({ dia: k, wd: wdUlt + k, fonte: fonteProx, prox: true });

  const GW = 1600;
  const NOME_W = 150;
  const TOPO = 64;
  const CAB = 44;
  const RODAPE = 40;
  const LEGENDA = 34;
  // Linhas mais altas quando há poucos técnicos, para ocupar bem a folha A4
  const alvoAltura = GW / (A4_W / A4_H);
  const LINHA = Math.max(44, Math.min(80, Math.floor((alvoAltura - TOPO - CAB - RODAPE - LEGENDA) / Math.max(ativos.length, 1))));
  const meio = LINHA / 2;
  const colW = (GW - NOME_W) / Math.max(cols.length, 1);
  const GH = TOPO + CAB + ativos.length * LINHA + RODAPE + LEGENDA;

  const canvas = document.createElement("canvas");
  canvas.width = GW * SCALE;
  canvas.height = GH * SCALE;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = C.pageBg;
  ctx.fillRect(0, 0, GW, GH);
  const fonte = (peso: number, px: number) => `${peso} ${px}px -apple-system, system-ui, sans-serif`;

  // Topo
  if (logoDataUrl) await drawLogo(ctx, logoDataUrl, 20, 10, 44);
  ctx.textAlign = "center";
  ctx.fillStyle = C.txtSecondary;
  ctx.font = fonte(500, 12);
  ctx.fillText("ESCALA GERAL", GW / 2, 26);
  ctx.fillStyle = C.txtPrimary;
  ctx.font = fonte(700, 22);
  ctx.fillText(`${nomeMes.toUpperCase()} ${ano}`, GW / 2, 50);
  ctx.textAlign = "right";
  ctx.fillStyle = C.txtSecondary;
  ctx.font = fonte(600, 12);
  ctx.fillText(`FDS: ${regras.turnoFdsA} / ${regras.turnoFdsB}`, GW - 20, 40);

  const y0 = TOPO;
  // Cabeçalho das colunas
  ctx.fillStyle = C.colHeaderBg;
  ctx.fillRect(0, y0, GW, CAB);
  ctx.textAlign = "left";
  ctx.fillStyle = C.colHeaderTxt;
  ctx.font = fonte(700, 13);
  ctx.fillText("Técnico", 12, y0 + CAB - 14);
  cols.forEach((c, i) => {
    const x = NOME_W + i * colW;
    if (c.wd === 5) { ctx.fillStyle = C.satHeaderBg; ctx.fillRect(x, y0, colW, CAB); }
    if (c.wd === 6) { ctx.fillStyle = C.sunHeaderBg; ctx.fillRect(x, y0, colW, CAB); }
    ctx.textAlign = "center";
    ctx.fillStyle = c.wd === 5 ? C.satHeaderTxt : c.wd === 6 ? C.sunHeaderTxt : C.colHeaderTxt;
    ctx.font = fonte(700, 10);
    ctx.fillText(c.prox ? `${NOMES_DIA_CURTO[c.wd]}·${MES_CURTO[c.fonte.mes - 1]}` : NOMES_DIA_CURTO[c.wd], x + colW / 2, y0 + 16);
    ctx.fillStyle = C.txtPrimary;
    ctx.font = fonte(700, 16);
    ctx.fillText(String(c.dia), x + colW / 2, y0 + 35);
  });

  // Linhas dos técnicos
  ativos.forEach((t, r) => {
    const y = y0 + CAB + r * LINHA;
    ctx.fillStyle = C.colHeaderBg;
    ctx.fillRect(0, y, NOME_W, LINHA);
    ctx.textAlign = "left";
    ctx.fillStyle = C.txtPrimary;
    ctx.font = fonte(700, 14);
    ctx.fillText(truncate(ctx, t.nome, NOME_W - 20), 12, y + meio - 3);
    ctx.fillStyle = C.txtSecondary;
    ctx.font = fonte(500, 10);
    ctx.fillText(t.horarioPadrao.replace(" - ", " às ") + (t.trabalhaFds ? "" : " · seg a sex"), 12, y + meio + 12);

    cols.forEach((c, i) => {
      const x = NOME_W + i * colW;
      const cel = c.fonte.celulas[`${t.id}:${c.dia}`];
      let bg = c.wd >= 5 ? C.weekendBg : C.cellBg;
      let txt = C.txtSecondary;
      let rotulo = "—";
      let peso = 500;
      if (cel) {
        const horario = horarioDaCelula(t, cel, regras);
        if (cel.status === "folga") { bg = C.folgaBg; txt = C.folgaTxt; rotulo = "Folga"; peso = 700; }
        else if (cel.status === "exaustao") { bg = C.exaustBg; txt = C.exaustTxt; rotulo = "Exaust."; peso = 700; }
        else if (cel.status === "ferias") { bg = C.feriasBg; txt = C.feriasTxt; rotulo = "Férias"; peso = 700; }
        else if (cel.status === "plantao") {
          const b = cel.turno === "B";
          bg = b ? turnoB.bg : C.plantaoBg; txt = b ? turnoB.txt : C.plantaoTxt;
          rotulo = entradaCurta(horario); peso = 800;
        } else { rotulo = entradaCurta(horario); txt = C.txtPrimary; }
      }
      ctx.fillStyle = bg;
      ctx.fillRect(x, y, colW, LINHA);
      ctx.textAlign = "center";
      ctx.fillStyle = txt;
      ctx.font = fonte(peso, rotulo === "Folga" ? 12 : 14);
      const lojas = cel && cel.status !== "folga" && cel.status !== "ferias" ? getLojasParaDia(t, c.dia, c.fonte.ano, c.fonte.mes, cel) : [];
      ctx.fillText(rotulo, x + colW / 2, y + (lojas.length ? meio - 2 : meio + 5));
      if (lojas.length) {
        ctx.fillStyle = C.txtSecondary;
        ctx.font = fonte(600, 9);
        // até 2 lojas, uma por linha
        lojas.slice(0, 2).forEach((l, k) => {
          const extra = k === 1 && lojas.length > 2 ? ` +${lojas.length - 2}` : "";
          ctx.fillText(truncate(ctx, l, colW - 4 - (extra ? 14 : 0)) + extra, x + colW / 2, y + meio + 11 + k * 11);
        });
      }
    });
  });

  // Rodapé: quantos trabalham por dia
  const yR = y0 + CAB + ativos.length * LINHA;
  ctx.fillStyle = C.colHeaderBg;
  ctx.fillRect(0, yR, GW, RODAPE);
  ctx.textAlign = "left";
  ctx.fillStyle = C.txtPrimary;
  ctx.font = fonte(700, 12);
  ctx.fillText("Trabalhando", 12, yR + 25);
  cols.forEach((c, i) => {
    const x = NOME_W + i * colW;
    let n = 0;
    let tem = false;
    for (const t of ativos) {
      const cel = c.fonte.celulas[`${t.id}:${c.dia}`];
      if (!cel) continue;
      tem = true;
      if (cel.status !== "folga") n++;
    }
    ctx.textAlign = "center";
    ctx.fillStyle = C.txtPrimary;
    ctx.font = fonte(700, 14);
    ctx.fillText(tem ? String(n) : "—", x + colW / 2, yR + 26);
  });

  // Grade
  const yFim = yR + RODAPE;
  ctx.strokeStyle = C.gridLine;
  ctx.lineWidth = 0.9;
  for (let r = 0; r <= ativos.length + 1; r++) {
    const y = y0 + CAB + r * LINHA;
    ctx.beginPath(); ctx.moveTo(0, Math.min(y, yR)); ctx.lineTo(GW, Math.min(y, yR)); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(0, y0 + CAB); ctx.lineTo(GW, y0 + CAB); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, yFim); ctx.lineTo(GW, yFim); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, y0); ctx.lineTo(GW, y0); ctx.stroke();
  cols.forEach((c, i) => {
    const x = NOME_W + i * colW;
    ctx.strokeStyle = c.wd === 0 ? C.headerLine : C.gridLine;
    ctx.lineWidth = c.wd === 0 ? 2.5 : 0.9;
    ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, yFim); ctx.stroke();
  });
  ctx.strokeStyle = C.headerLine;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(NOME_W, y0); ctx.lineTo(NOME_W, yFim); ctx.stroke();

  // Legenda
  const itens: [string, string][] = [
    [C.folgaBg, "Folga"],
    [C.plantaoBg, `FDS ${entradaCurta(regras.turnoFdsA)}`],
    [turnoB.bg, `FDS ${entradaCurta(regras.turnoFdsB)}`],
    [C.exaustBg, "Exaustão"],
  ];
  let lx = 12;
  const ly = yFim + 21;
  ctx.font = fonte(500, 12);
  ctx.textAlign = "left";
  for (const [cor, nome] of itens) {
    ctx.fillStyle = cor;
    roundRect(ctx, lx, ly - 10, 12, 12, 3);
    ctx.fill();
    ctx.strokeStyle = C.gridLine; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.fillStyle = C.txtSecondary;
    ctx.fillText(nome, lx + 18, ly);
    lx += 18 + ctx.measureText(nome).width + 22;
  }

  const folha = montarFolhaA4(canvas);
  if (baixar) {
    const a = document.createElement("a");
    a.download = `Escala_Geral_${nomeMes}_${ano}.png`;
    a.href = folha.toDataURL("image/png");
    a.click();
  }
  return folha;
}

// ── Helpers ────────────────────────────────────────────────────────────────

/**
 * Draws store names inside a cell, wrapping across lines.
 * Shrinks font size progressively until all names fit.
 * Returns the Y coordinate of the bottom of the last line drawn.
 */
function drawLojas(
  ctx: CanvasRenderingContext2D,
  lojas: string[],
  cellX: number,
  startY: number,
  cellW: number,
  availableH: number,
  color: string
): number {
  const PAD = 10;
  const maxW = cellW - PAD * 2;
  const centerX = cellX + cellW / 2;

  // Try font sizes from 12 down to 8
  for (let fontSize = 16; fontSize >= 9; fontSize--) {
    ctx.font = `600 ${fontSize}px -apple-system, system-ui, sans-serif`;
    const lineH = fontSize + 4;

    // Build lines by wrapping stores
    const lines: string[] = [];
    let currentLine = "";

    for (let i = 0; i < lojas.length; i++) {
      const separator = currentLine ? " · " : "";
      const candidate = currentLine + separator + lojas[i];
      if (ctx.measureText(candidate).width <= maxW) {
        currentLine = candidate;
      } else {
        if (currentLine) lines.push(currentLine);
        // If single store is still too wide, truncate it
        let single = lojas[i];
        while (ctx.measureText(single + "…").width > maxW && single.length > 1) {
          single = single.slice(0, -1);
        }
        currentLine = ctx.measureText(lojas[i]).width <= maxW ? lojas[i] : single + "…";
      }
    }
    if (currentLine) lines.push(currentLine);

    const totalH = lines.length * lineH;

    // Check if everything fits in the available height
    if (totalH <= availableH || fontSize === 9) {
      // Draw all lines centered
      ctx.fillStyle = color;
      ctx.textAlign = "center";
      let y = startY + fontSize; // first baseline
      for (const line of lines) {
        ctx.fillText(line, centerX, y);
        y += lineH;
      }
      ctx.textAlign = "left";
      return y; // bottom of last line
    }
  }

  return startY + availableH; // fallback
}

function drawStatusBadge(
  ctx: CanvasRenderingContext2D,
  cellX: number, cellY: number,
  cellW: number, cellH: number,
  label: string,
  textColor: string,
  borderColor: string,
  bottom = false
) {
  ctx.font = `700 15px -apple-system, system-ui, sans-serif`;
  const tw   = ctx.measureText(label).width;
  const bw   = tw + 24;
  const bh   = 26;
  const bx   = cellX + (cellW - bw) / 2;
  const by   = bottom
    ? cellY + cellH - bh - 10
    : cellY + (cellH - bh) / 2;

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1;
  roundRect(ctx, bx, by, bw, bh, 4);
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.textAlign = "center";
  ctx.fillText(label, cellX + cellW / 2, by + 18);
  ctx.textAlign = "left";
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number, r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function truncate(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxW: number
): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (ctx.measureText(t + "…").width > maxW && t.length > 0) t = t.slice(0, -1);
  return t + "…";
}

async function drawLogo(
  ctx: CanvasRenderingContext2D,
  dataUrl: string,
  x: number, y: number,
  maxH: number
): Promise<void> {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const ratio = img.width / img.height;
      const h = maxH;
      const w = h * ratio;
      ctx.drawImage(img, x, y, w, h);
      resolve();
    };
    img.onerror = () => resolve(); // silently skip if logo fails
    img.src = dataUrl;
  });
}