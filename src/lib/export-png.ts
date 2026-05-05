import { Tecnico, EscalaMensal } from "./types";
import { getLojasParaDia } from "./lojas-utils";

const NOMES_DIAS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

function getWd(ano: number, mes: number, dia: number): number {
  const js = new Date(ano, mes - 1, dia).getDay();
  return js === 0 ? 6 : js - 1;
}

const COLORS = {
  bg: "#09090b",
  surface: "#18181b",
  surfaceAlt: "#27272a",
  border: "#3f3f46",
  borderLight: "#27272a",
  text: "#f4f4f5",
  textMuted: "#a1a1aa",
  textFaint: "#71717a",
  folga: "#450a0a",
  folgaText: "#fca5a5",
  folgaBorder: "#7f1d1d",
  plantao: "#431407",
  plantaoText: "#fcd34d",
  plantaoBorder: "#78350f",
  exaustao: "#0c1a3d",
  exaustaoText: "#93c5fd",
  exaustaoBorder: "#1e3a8a",
};

export async function gerarPngTecnico(
  escala: EscalaMensal,
  tec: Tecnico,
  nomeMes: string,
  ano: number
): Promise<void> {
  const ndays = new Date(ano, escala.mes, 0).getDate();

  const WIDTH = 480;
  const HEADER_H = 100;
  const ROW_H = 56;
  const PADDING = 20;
  const DAY_COL_W = 72;
  const INFO_COL_W = WIDTH - DAY_COL_W - PADDING * 2;

  const TOTAL_H = HEADER_H + ndays * ROW_H + PADDING;

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH * 2;
  canvas.height = TOTAL_H * 2;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(2, 2);

  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, WIDTH, TOTAL_H);

  ctx.fillStyle = COLORS.surface;
  roundRect(ctx, PADDING, PADDING, WIDTH - PADDING * 2, HEADER_H - PADDING, 12);
  ctx.fill();

  ctx.fillStyle = COLORS.textMuted;
  ctx.font = "500 11px sans-serif";
  ctx.fillText(`ESCALA — ${nomeMes.toUpperCase()} ${ano}`, PADDING + 16, PADDING + 22);

  ctx.fillStyle = COLORS.text;
  ctx.font = "600 22px sans-serif";
  ctx.fillText(tec.nome, PADDING + 16, PADDING + 50);

  ctx.fillStyle = COLORS.textFaint;
  ctx.font = "400 12px sans-serif";
  ctx.fillText(tec.horarioPadrao, PADDING + 16, PADDING + 70);

  for (let d = 1; d <= ndays; d++) {
    const wd = getWd(ano, escala.mes, d);
    const y = HEADER_H + (d - 1) * ROW_H;
    const isWeekend = wd >= 5;

    const celulaKey = `${tec.id}:${d}`;
    const celula = escala.celulas[celulaKey];
    const status = celula?.status ?? "trabalho";
    const lojas = getLojasParaDia(tec, d, ano, escala.mes, celula);

    let rowBg = d % 2 === 0 ? COLORS.surfaceAlt : COLORS.surface;
    if (status === "folga") rowBg = COLORS.folga;
    if (status === "plantao") rowBg = COLORS.plantao;
    if (status === "exaustao") rowBg = COLORS.exaustao;

    ctx.fillStyle = rowBg;
    ctx.fillRect(PADDING, y, WIDTH - PADDING * 2, ROW_H);

    ctx.strokeStyle = COLORS.borderLight;
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(PADDING, y + ROW_H);
    ctx.lineTo(WIDTH - PADDING, y + ROW_H);
    ctx.stroke();

    ctx.fillStyle = status === "folga" ? COLORS.folgaText : status === "plantao" ? COLORS.plantaoText : status === "exaustao" ? COLORS.exaustaoText : isWeekend ? COLORS.textMuted : COLORS.text;
    ctx.font = "700 20px sans-serif";
    ctx.fillText(String(d).padStart(2, "0"), PADDING + 12, y + 30);

    ctx.fillStyle = COLORS.textFaint;
    ctx.font = "400 10px sans-serif";
    ctx.fillText(NOMES_DIAS[wd], PADDING + 12, y + 46);

    const infoX = PADDING + DAY_COL_W + 12;
    if (status === "folga") {
      drawBadge(ctx, infoX, y + 18, "FOLGA", COLORS.folgaText, COLORS.folgaBorder);
    } else if (status === "plantao") {
      drawBadge(ctx, infoX, y + 18, "PLANTÃO", COLORS.plantaoText, COLORS.plantaoBorder);
    } else if (status === "exaustao") {
      drawBadge(ctx, infoX, y + 18, "EXAUSTÃO", COLORS.exaustaoText, COLORS.exaustaoBorder);
    }

    if (status !== "folga" && lojas.length > 0) {
      ctx.fillStyle = status === "plantao" ? COLORS.plantaoText : status === "exaustao" ? COLORS.exaustaoText : COLORS.textMuted;
      ctx.font = "500 12px sans-serif";
      const lojaText = lojas.join(" · ");
      ctx.fillText(truncateText(ctx, lojaText, INFO_COL_W - 16), infoX, y + 42);
    }
  }

  ctx.fillStyle = COLORS.textFaint;
  ctx.font = "400 10px sans-serif";
  ctx.fillText("Gerador de Escala", PADDING, TOTAL_H - 6);

  const link = document.createElement("a");
  link.download = `Escala_${tec.nome}_${nomeMes}_${ano}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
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

function drawBadge(ctx: CanvasRenderingContext2D, x: number, y: number, label: string, textColor: string, borderColor: string) {
  ctx.font = "600 11px sans-serif";
  const textW = ctx.measureText(label).width;
  const padH = 10, padV = 4;
  const bw = textW + padH * 2;
  const bh = 20;
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1;
  roundRect(ctx, x, y - bh + padV, bw, bh, 4);
  ctx.stroke();
  ctx.fillStyle = textColor;
  ctx.fillText(label, x + padH, y - 1);
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let truncated = text;
  while (ctx.measureText(truncated + "…").width > maxWidth && truncated.length > 0) {
    truncated = truncated.slice(0, -1);
  }
  return truncated + "…";
}