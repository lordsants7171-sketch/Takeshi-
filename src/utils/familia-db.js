import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { iguais } from "./lista-negra.js";
import { tag } from "./jogos.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.resolve(__dirname, "../../database");
const FILE = path.join(DIR, "familia.json");

// Banco da família: cada grupo tem a sua própria árvore (database/familia.json)
let db = { grupos: {} };
try { db = JSON.parse(fs.readFileSync(FILE, "utf8")); } catch (e) { db = { grupos: {} }; }
if (!db.grupos) db.grupos = {};

export function salvar() {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(FILE + ".tmp", JSON.stringify(db));
  fs.renameSync(FILE + ".tmp", FILE);
}
export function grupo(jid) {
  if (!db.grupos[jid]) db.grupos[jid] = { pessoas: {} };
  return db.grupos[jid];
}
export function achar(g, p) { return Object.values(g.pessoas).find((x) => iguais(x, p)) || null; }
export function obter(jid, p) {
  const g = grupo(jid);
  let x = achar(g, p);
  if (!x) {
    const id = p.lid || p.numero || p.jid;
    x = g.pessoas[id] = { id: id, jid: p.jid || "", lid: p.lid || "", numero: p.numero || "", parceiro: null, status: null, pais: [] };
  } else { // completa dados que faltavam
    x.jid = p.jid || x.jid; x.lid = x.lid || p.lid || ""; x.numero = x.numero || p.numero || "";
  }
  return x;
}

// ---------- parentesco (tudo calculado a partir de "pais" e "parceiro") ----------
export const paisDe = (g, x) => x.pais.map((i) => g.pessoas[i]).filter(Boolean);
export const filhosDe = (g, x) => Object.values(g.pessoas).filter((p) => p.pais.includes(x.id));
export const conjuge = (g, x) => (x.parceiro ? g.pessoas[x.parceiro] || null : null);
export function irmaosDe(g, x) {
  const m = new Map();
  for (const pai of paisDe(g, x)) for (const f of filhosDe(g, pai)) if (f.id !== x.id) m.set(f.id, f);
  return [...m.values()];
}
export function netosDe(g, x) {
  const m = new Map();
  for (const f of filhosDe(g, x)) for (const n of filhosDe(g, f)) m.set(n.id, n);
  return [...m.values()];
}
function ancestrais(g, x) {
  const out = new Set(), fila = [...x.pais];
  while (fila.length) {
    const id = fila.pop();
    if (out.has(id)) continue;
    out.add(id);
    const p = g.pessoas[id];
    if (p) fila.push(...p.pais);
  }
  return out;
}
export function parentesco(g, a, b) {
  if (a.id === b.id) return "mesma";
  if (a.parceiro === b.id) return "parceiro";
  if (ancestrais(g, a).has(b.id)) return "ancestral";   // b é pai/mãe/avô/avó de a
  if (ancestrais(g, b).has(a.id)) return "descendente"; // b é filho/neto de a
  if (irmaosDe(g, a).some((i) => i.id === b.id)) return "irmao";
  return null;
}

// ---------- regras de cada pedido (devolve o texto do erro, ou null se pode) ----------
export function validar(tipo, g, a, b) {
  const rel = parentesco(g, a, b);
  if (tipo === "namorar") {
    if (a.parceiro) return a.status === "casado" ? "💍 Você já é casado(a)!" : "💕 Você já está namorando. Termine antes de começar outro namoro.";
    if (rel && rel !== "parceiro") return `🚫 Vocês são da mesma família, não dá para namorar com ${tag(b)}.`;
    if (b.parceiro) return `💔 ${tag(b)} já tem parceiro(a).`;
  }
  if (tipo === "casar") {
    if (a.status === "casado") return "💍 Você já é casado(a)!";
    if (!(a.status === "namorando" && a.parceiro === b.id)) return "💔 Você só pode casar com quem está namorando. Use /namorar primeiro.";
  }
  if (tipo === "adotar") {
    if (rel === "parceiro") return "🚫 Você não pode adotar o(a) seu(sua) parceiro(a).";
    if (rel === "ancestral") return `🚫 ${tag(b)} é da geração acima da sua (pai, mãe, avô ou avó).`;
    if (rel === "irmao") return `🚫 ${tag(b)} é seu irmão(ã).`;
    if (rel === "descendente") return b.pais.includes(a.id) ? `👶 ${tag(b)} já é seu filho(a).` : `🍼 ${tag(b)} já é seu neto(a).`;
    if (b.pais.length >= 2) return `🚫 ${tag(b)} já tem pai e mãe. Use /deserdar ou peça para a pessoa usar /orfa antes.`;
  }
  return null;
}
// aplica o pedido aceito; devolve quem passou a ser pai/mãe (na adoção)
export function aplicar(tipo, g, a, b) {
  if (tipo === "namorar") { a.parceiro = b.id; b.parceiro = a.id; a.status = "namorando"; b.status = "namorando"; return []; }
  if (tipo === "casar") { a.status = "casado"; b.status = "casado"; return []; }
  const pais = [a];
  b.pais.push(a.id);
  const c = conjuge(g, a);
  if (c && a.status === "casado" && b.pais.length < 2 && !b.pais.includes(c.id) && !parentesco(g, c, b)) { b.pais.push(c.id); pais.push(c); }
  return pais;
}

// pedidos esperando resposta (ficam só na memória): chave "grupo|id de quem recebeu"
export const pedidos = new Map();
export const VALIDADE_MS = 2 * 60 * 1000;
// FIM familia-db.js