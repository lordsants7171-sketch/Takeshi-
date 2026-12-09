import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as CFG from "../config.js";
import { dig, iguais } from "./lista-negra.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.resolve(__dirname, "../../database");
const FILE = path.join(DIR, "donos.json");
export const MAX_DONOS = 10;

let db = { extras: [] };
try { db = JSON.parse(fs.readFileSync(FILE, "utf8")); } catch (e) { db = { extras: [] }; }
if (!Array.isArray(db.extras)) db.extras = [];
function salvar() {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(FILE + ".tmp", JSON.stringify(db));
  fs.renameSync(FILE + ".tmp", FILE);
}

// ---------- dono principal (vem do config.js, ninguém muda por comando) ----------
export function principal() { return { lid: dig(CFG.OWNER_LID), numero: dig(CFG.OWNER_NUMBER) }; }
export function ehPrincipal(q) { return iguais(principal(), q); }

// ---------- donos extras (lista de até 10) ----------
export function extras() { return db.extras; }
export function ehDonoBot(q) { return ehPrincipal(q) || db.extras.some((e) => iguais(e, q)); }
export function adicionar(q) {
  if (ehPrincipal(q)) return { erro: "principal" };
  if (db.extras.some((e) => iguais(e, q))) return { erro: "ja" };
  if (db.extras.length >= MAX_DONOS) return { erro: "cheia" };
  db.extras.push({ lid: q.lid || "", numero: q.numero || "", quando: Date.now() });
  salvar();
  return { ok: true };
}
export function removerIndice(n) {
  const e = db.extras[n - 1];
  if (!e) return null;
  db.extras.splice(n - 1, 1);
  salvar();
  return e;
}
export function removerPessoa(q) {
  const i = db.extras.findIndex((e) => iguais(e, q));
  if (i < 0) return null;
  const e = db.extras.splice(i, 1)[0];
  salvar();
  return e;
}
// completa o número/LID de um dono quando ele aparece falando
export function aprender(q) {
  const e = db.extras.find((x) => iguais(x, q));
  if (!e) return;
  if ((!e.lid && q.lid) || (!e.numero && q.numero)) { e.lid = e.lid || q.lid; e.numero = e.numero || q.numero; salvar(); }
}
export function nomeDe(e) { return e.numero ? e.numero : "LID " + e.lid; }

// ---------- quem está mandando o comando / quem é o alvo ----------
export function idsDoRemetente(c) {
  const key = (c.webMessage && c.webMessage.key) || {};
  const r = { lid: "", numero: "" };
  for (const v of [c.userLid, c.userJid, key.participant, key.participantAlt, key.participantPn, key.participantLid]) {
    const s = String(v || ""), d = dig(s);
    if (d.length < 5) continue;
    if (s.endsWith("@lid")) r.lid = r.lid || d; else r.numero = r.numero || d;
  }
  return r;
}
// alvo = menção, resposta a uma mensagem ou número digitado (com ou sem @)
export function alvoDe(c, resto) {
  const m = (c.webMessage && c.webMessage.message) || {};
  const info = (m.extendedTextMessage && m.extendedTextMessage.contextInfo) || {};
  const v = (info.mentionedJid && info.mentionedJid[0]) || c.replyLid || c.replyJid || info.participant;
  const q = { lid: "", numero: "" };
  if (v) {
    const d = dig(v);
    if (String(v).endsWith("@lid")) q.lid = d; else q.numero = d;
  } else {
    const d = String(resto || "").split(/\s+/)[0].replace(/\D/g, "");
    if (d.length >= 7) q.numero = d;
  }
  return q.lid || q.numero ? q : null;
}
// FIM donos.js
