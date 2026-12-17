import crypto from "node:crypto";

// Troca o nome do pacote e do autor de uma figurinha (WebP), sem precisar de programas externos.
function lerChunks(webp) {
  if (webp.length < 20 || webp.toString("ascii", 0, 4) !== "RIFF" || webp.toString("ascii", 8, 12) !== "WEBP") throw new Error("isso não é uma figurinha WebP");
  const chunks = [];
  let pos = 12;
  while (pos + 8 <= webp.length) {
    const tipo = webp.toString("ascii", pos, pos + 4), tam = webp.readUInt32LE(pos + 4);
    if (pos + 8 + tam > webp.length) throw new Error("figurinha corrompida");
    chunks.push({ tipo: tipo, dados: webp.subarray(pos + 8, pos + 8 + tam) });
    pos += 8 + tam + (tam % 2);
  }
  return chunks;
}
function dimensoes(img) { // largura, altura e se tem transparência, direto do arquivo
  const d = img.dados;
  if (img.tipo === "VP8L") {
    const b = d.readUInt32LE(1);
    return { w: (b & 0x3fff) + 1, h: ((b >>> 14) & 0x3fff) + 1, alfa: ((b >>> 28) & 1) === 1 };
  }
  return { w: d.readUInt16LE(6) & 0x3fff, h: d.readUInt16LE(8) & 0x3fff, alfa: false };
}
function montarExif(pacote, autor) {
  const cabeca = Buffer.from([0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00, 0x00, 0x00, 0x16, 0x00, 0x00, 0x00]);
  const json = Buffer.from(JSON.stringify({
    "sticker-pack-id": crypto.randomBytes(16).toString("hex"),
    "sticker-pack-name": pacote,
    "sticker-pack-publisher": autor,
    emojis: [""],
  }), "utf8");
  const exif = Buffer.concat([cabeca, json]);
  exif.writeUInt32LE(json.length, 14);
  return exif;
}
export function colocarExif(webp, pacote, autor) {
  const lista = lerChunks(webp).filter((c) => c.tipo !== "EXIF"); // tira o nome antigo
  let vp8x = lista.find((c) => c.tipo === "VP8X");
  if (!vp8x) { // figurinha simples: cria o cabeçalho estendido que aceita metadados
    const img = lista.find((c) => c.tipo === "VP8 " || c.tipo === "VP8L");
    if (!img) throw new Error("não achei a imagem dentro da figurinha");
    const { w, h, alfa } = dimensoes(img);
    const d = Buffer.alloc(10);
    d[0] = alfa ? 0x10 : 0;
    d.writeUIntLE(w - 1, 4, 3); d.writeUIntLE(h - 1, 7, 3);
    vp8x = { tipo: "VP8X", dados: d };
    lista.unshift(vp8x);
  }
  vp8x = { tipo: "VP8X", dados: Buffer.from(vp8x.dados) };
  vp8x.dados[0] |= 0x08; // marca "tem EXIF"
  lista[lista.findIndex((c) => c.tipo === "VP8X")] = vp8x;
  lista.push({ tipo: "EXIF", dados: montarExif(pacote, autor) });
  const partes = lista.map((c) => {
    const cab = Buffer.alloc(8);
    cab.write(c.tipo, 0, "ascii"); cab.writeUInt32LE(c.dados.length, 4);
    return Buffer.concat([cab, c.dados, c.dados.length % 2 ? Buffer.alloc(1) : Buffer.alloc(0)]);
  });
  const corpo = Buffer.concat([Buffer.from("WEBP", "ascii"), ...partes]);
  const topo = Buffer.alloc(8);
  topo.write("RIFF", 0, "ascii"); topo.writeUInt32LE(corpo.length, 4);
  return Buffer.concat([topo, corpo]);
}
// lê de volta o pacote e o autor (usado nos testes)
export function lerExif(webp) {
  const e = lerChunks(webp).find((c) => c.tipo === "EXIF");
  return e ? JSON.parse(e.dados.subarray(22).toString("utf8")) : null;
}
// FIM sticker-exif.js
