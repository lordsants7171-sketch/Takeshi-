import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.resolve(__dirname, "../../database");
const FILE = path.join(DIR, "seguranca.json");

let db = { groups: {} };
try { db = JSON.parse(fs.readFileSync(FILE, "utf8")); } catch (e) { db = { groups: {} }; }
if (!db.groups) db.groups = {};

export function salvar() {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(FILE + ".tmp", JSON.stringify(db));
  fs.renameSync(FILE + ".tmp", FILE);
}
export function grupoCfg(jid) {
  if (!db.groups[jid]) db.groups[jid] = { invisivel: false, pagamento: false, bypass: false, lista: [] };
  return db.groups[jid];
}
export function obterGrupo(jid) { return db.groups[jid] || null; }
export const estado = grupoCfg;
export function alternar(jid, chave, valor) { grupoCfg(jid)[chave] = valor; salvar(); }

// ---------- identidade ----------
export function dig(v) { return String(v || "").split("@")[0].split(":")[0].replace(/\D/g, ""); }
export function identidade(key) {
  const r = { lid: "", numero: "" };
  const lista = [key.participant, key.participantAlt, key.participantPn, key.participantLid];
  for (const v of lista) {
    const s = String(v || ""), d = dig(s);
    if (d.length < 5) continue;
    if (s.endsWith("@lid")) r.lid = r.lid || d; else r.numero = r.numero || d;
  }
  return r;
}
export function iguais(a, b) {
  const x = [a.lid, a.numero].filter(Boolean), y = [b.lid, b.numero].filter(Boolean);
  return x.some((v) => y.includes(v));
}

// ---------- lista negra ----------
export function adicionarLista(grupo, quem, motivo) {
  const g = grupoCfg(grupo);
  let e = g.lista.find((x) => iguais(x, quem));
  if (e) {
    e.lid = e.lid || quem.lid;
    e.numero = e.numero || quem.numero;
  } else {
    e = { lid: quem.lid || "", numero: quem.numero || "", motivo: motivo, quando: Date.now() };
    g.lista.push(e);
  }
  salvar();
  return e;
}
// termo: número da pessoa (7+ dígitos) ou posição na lista
export function removerLista(grupo, termo) {
  const g = grupoCfg(grupo), t = dig(termo);
  let i = -1;
  if (t.length >= 7) i = g.lista.findIndex((e) => e.lid === t || e.numero === t);
  else if (t) i = parseInt(t) - 1;
  if (i < 0 || !g.lista[i]) return null;
  const e = g.lista.splice(i, 1)[0];
  salvar();
  return e;
}
export function textoLista(grupo) {
  const l = grupoCfg(grupo).lista;
  const L = ["🚫 *LISTA NEGRA*", ""];
  if (!l.length) L.push("Ninguém na lista.");
  l.forEach((e, k) => {
    const quem = e.numero || "LID " + e.lid;
    L.push(`${k + 1}. ${quem} — ${e.motivo} (${new Date(e.quando).toLocaleDateString("pt-br")})`);
  });
  return L.join("\n");
}

// ---------- achar pessoa nos participantes do grupo ----------
export function localizar(meta, digitos) {
  const todos = (meta && meta.participants) || [];
  const p = todos.find((x) => [x.id, x.lid, x.phoneNumber, x.jid].some((v) => {
    const d = dig(v);
    return d && digitos.includes(d);
  }));
  if (!p) return null;
  const lidJ = String(p.lid || (String(p.id).endsWith("@lid") ? p.id : ""));
  const pnJ = String(p.phoneNumber || p.jid || (!String(p.id).endsWith("@lid") ? p.id : ""));
  return { id: p.id, admin: !!p.admin, lid: dig(lidJ), numero: dig(pnJ) };
}
export async function acharParticipante(socket, grupo, digitos) {
  return localizar(await socket.groupMetadata(grupo), digitos);
}
// FIM lista-negra.js