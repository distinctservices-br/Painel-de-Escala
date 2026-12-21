/**
 * Monta um PDF simples, sem bibliotecas externas: cada página é uma folha A4
 * deitada com a imagem da escala (JPEG) ocupando a página toda.
 * As folhas já vêm com margem, então a imagem vai de ponta a ponta.
 */

const A4_W_PT = 842; // 297 mm
const A4_H_PT = 595; // 210 mm

function paraJpeg(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      async (b) => {
        if (!b) return reject(new Error("Não foi possível gerar a imagem"));
        resolve(new Uint8Array(await b.arrayBuffer()));
      },
      "image/jpeg",
      0.92
    );
  });
}

export async function montarPdf(folhas: HTMLCanvasElement[]): Promise<Blob> {
  const enc = new TextEncoder();
  const partes: Uint8Array[] = [];
  const offsets: number[] = [];
  let tamanho = 0;
  const add = (p: Uint8Array | string) => {
    const b = typeof p === "string" ? enc.encode(p) : p;
    partes.push(b);
    tamanho += b.length;
  };
  const objeto = (n: number) => {
    offsets[n] = tamanho;
  };

  add("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");

  // 1 = catálogo, 2 = páginas, depois 3 objetos por página (página, conteúdo, imagem)
  const n = folhas.length;
  const idPagina = (i: number) => 3 + i * 3;

  objeto(1);
  add("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
  objeto(2);
  add(`2 0 obj\n<< /Type /Pages /Count ${n} /Kids [${folhas.map((_, i) => `${idPagina(i)} 0 R`).join(" ")}] >>\nendobj\n`);

  for (let i = 0; i < n; i++) {
    const pg = idPagina(i);
    const jpg = await paraJpeg(folhas[i]);
    const conteudo = `q ${A4_W_PT} 0 0 ${A4_H_PT} 0 0 cm /Im${i} Do Q`;

    objeto(pg);
    add(
      `${pg} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4_W_PT} ${A4_H_PT}] ` +
        `/Resources << /XObject << /Im${i} ${pg + 2} 0 R >> >> /Contents ${pg + 1} 0 R >>\nendobj\n`
    );
    objeto(pg + 1);
    add(`${pg + 1} 0 obj\n<< /Length ${conteudo.length} >>\nstream\n${conteudo}\nendstream\nendobj\n`);
    objeto(pg + 2);
    add(
      `${pg + 2} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${folhas[i].width} /Height ${folhas[i].height} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`
    );
    add(jpg);
    add("\nendstream\nendobj\n");
  }

  const total = 3 + n * 3;
  const inicioXref = tamanho;
  let xref = `xref\n0 ${total}\n0000000000 65535 f \n`;
  for (let k = 1; k < total; k++) xref += `${String(offsets[k]).padStart(10, "0")} 00000 n \n`;
  add(xref);
  add(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${inicioXref}\n%%EOF\n`);

  return new Blob(partes as BlobPart[], { type: "application/pdf" });
}

export function baixarBlob(blob: Blob, nome: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
