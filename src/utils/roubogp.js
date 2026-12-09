import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as CFG from "../config.js";
import { dig, identidade, iguais, localizar } from "./lista-negra.js";
import { ehDonoBot } from "./donos.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.resolve(__dirname, "../../database");
const FILE = path.join(DIR, "roubogp.json");

// ----- ajustes -----
const SO_SEM_DONO = true; // true = só protege quando o dono (criador) do grupo não está mais no grupo
const IDADE_MAX_S = 120;  // ignora eventos antigos

let db = { groups: {} };
try { db = JSON.parse(fs.readFileSync(FILE, "utf8")); } catch (e) { db = { groups: {} }; }
if (!db.groups) db.groups = {};
function salvar() {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(FILE + ".tmp", JSON.stringify(db));
  fs.renameSync(FILE + ".tmp", FILE);
}

// ---------- configuração por grupo ----------
export function cfg(jid) {
  if (!db.groups[jid]) db.groups[jid] = { on: false, donos: [] };
  return db.groups[jid];
}
export function ligar(jid, valor) { cfg(jid).on = valor; salvar(); }
export function donosGp(jid) { return cfg(jid).donos; }
export function ehDonoGp(jid, q) { return cfg(jid).donos.some((e) => iguais(e, q)); }
export function addDonoGp(jid, q) {
  const g = cfg(jid);
  if (g.donos.some((e) => iguais(e, q))) return { erro: "ja" };
  g.donos.push({ lid: q.lid || "", numero: q.numero || "", quando: Date.now() });
  salvar();
  return { ok: true };
}
export function rmvDonoGp(jid, q) {
  const g = cfg(jid), i = g.donos.findIndex((e) => iguais(e, q));
  if (i < 0) return null;
  const e = g.donos.splice(i, 1)[0];
  salvar();
  return e;
}
export function ehCriador(meta, q) {
  const c = [meta.owner, meta.ownerPn, meta.ownerLid].map(dig).filter(Boolean);
  return [q.lid, q.numero].filter(Boolean).some((d) => c.includes(d));
}

// ---------- vigia de promoções e rebaixamentos ----------
const PROMOVER = [29, "GROUP_PARTICIPANT_PROMOTE"];
const REBAIXAR = [30, "GROUP_PARTICIPANT_DEMOTE"];
const recentes = []; // evita tratar duas vezes o mesmo fato (mensagem de sistema + evento)

function log(...a) { console.log("[anti-roubogp]", ...a); }
function idsDoBot(socket) {
  const u = (socket && socket.user) || {};
  return [u.id, u.lid, CFG.BOT_LID].map(dig).filter(Boolean);
}
function tempo(ts) {
  if (ts && typeof ts === "object") return ts.toNumber ? ts.toNumber() : Number(ts.low);
  return Number(ts);
}
function pessoa(meta, digitos) {
  const p = localizar(meta, digitos);
  return p ? { id: p.id, admin: p.admin, q: { lid: p.lid, numero: p.numero } } : null;
}
function lidOuNumero(lista) {
  const r = { lid: "", numero: "" };
  for (const v of lista) {
    const s = String(v || ""), d = dig(s);
    if (d.length < 5) continue;
    if (s.endsWith("@lid")) r.lid = r.lid || d; else r.numero = r.numero || d;
  }
  return r;
}

// ev = { grupo, autor:{lid,numero}, autorJid, alvos:[[dígitos...], ...], promocao, origem }
async function tratar(socket, ev) {
  const grupo = ev.grupo, g = db.groups[grupo];
  const meta = await socket.groupMetadata(grupo);
  const todos = meta.participants || [];
  const bots = idsDoBot(socket);
  const criador = [meta.owner, meta.ownerPn, meta.ownerLid].map(dig).filter(Boolean);
  const criadorPresente = todos.some((p) => [p.id, p.lid, p.phoneNumber, p.jid].map(dig).some((d) => d && criador.includes(d)));

  const autorizado = (q) => {
    const ds = [q.lid, q.numero].filter(Boolean);
    return ds.some((d) => bots.includes(d) || criador.includes(d)) || ehDonoBot(q) || g.donos.some((e) => iguais(e, q));
  };

  // quem fez a ação e quem foi afetado
  const pa = pessoa(meta, [ev.autor.lid, ev.autor.numero].filter(Boolean));
  const autor = { lid: (pa && pa.q.lid) || ev.autor.lid, numero: (pa && pa.q.numero) || ev.autor.numero };
  const alvos = ev.alvos.map((d) => pessoa(meta, d)).filter(Boolean);
  const autAutorizado = autorizado(autor);
  log(`${ev.origem}: ${ev.promocao ? "PROMOVEU" : "REBAIXOU"} | autor=${autor.numero || autor.lid} autorizado=${autAutorizado} | dono do grupo presente=${criadorPresente} | alvos=${alvos.map((a) => (a.q.numero || a.q.lid) + (a.admin ? "(adm)" : "")).join(",") || "nenhum achado"}`);
  if (autAutorizado) return;
  // promover alguém só é "roubo" quando o dono do grupo saiu; rebaixar um dono protegido é sempre roubo
  if (ev.promocao && SO_SEM_DONO && criadorPresente) { log("promoção ignorada: o dono do grupo está no grupo"); return; }

  const acoes = []; // [ação, id, motivo]
  if (ev.promocao) {
    for (const a of alvos) if (a.admin && !autorizado(a.q)) acoes.push(["demote", a.id, "promoção desfeita"]);
  } else {
    for (const a of alvos) if (!a.admin && autorizado(a.q)) acoes.push(["promote", a.id, "cargo devolvido"]);
  }
  if (!acoes.length) { log("nada a desfazer"); return; }
  if (pa && pa.admin) acoes.push(["demote", pa.id, "quem tentou foi rebaixado"]);

  const res = await Promise.allSettled(acoes.map((a) => socket.groupParticipantsUpdate(grupo, [a[1]], a[0])));
  acoes.forEach((a, i) => log(`${a[0]} ${a[1]}: ${res[i].status === "fulfilled" ? "ok" : "FALHOU - " + (res[i].reason && res[i].reason.message)}`));
  const tag = (id) => "@" + String(id).split("@")[0].split(":")[0];
  const linhas = acoes.map((a, i) => `${res[i].status === "fulfilled" ? "✅" : "⚠️"} ${tag(a[1])}: ${a[2]}`);
  const quemJid = ev.autorJid || (pa && pa.id);
  const quem = quemJid ? tag(quemJid) : "alguém";
  let texto = `🛡️ *ANTI-ROUBO DE GRUPO*\n${quem} ${ev.promocao ? "promoveu alguém" : "rebaixou um dono"} sem permissão.\n\n${linhas.join("\n")}`;
  if (res.some((r) => r.status === "rejected")) texto += "\n\n⚠️ Algo falhou. O bot precisa ser *admin* do grupo.";
  const mencoes = [...new Set([quemJid, ...acoes.map((a) => a[1])].filter(Boolean))];
  await socket.sendMessage(grupo, { text: texto, mentions: mencoes }).catch(() => {});
}

function processar(socket, ev) {
  const g = db.groups[ev.grupo];
  if (!g || !g.on) return;
  const agora = Date.now();
  while (recentes.length && agora - recentes[0].t > 5000) recentes.shift();
  const digs = ev.alvos.flat();
  if (!digs.length) return;
  const autorDigs = [ev.autor.lid, ev.autor.numero].filter(Boolean);
  // mesmo fato = mesmo grupo, mesma ação, mesmo alvo e mesmo autor (a mensagem de sistema e o evento chegam juntos)
  const repetido = recentes.some((r) => r.grupo === ev.grupo && r.promocao === ev.promocao
    && digs.some((d) => r.digs.has(d)) && (!autorDigs.length || !r.autor.size || autorDigs.some((d) => r.autor.has(d))));
  if (repetido) return;
  recentes.push({ grupo: ev.grupo, promocao: ev.promocao, digs: new Set(digs), autor: new Set(autorDigs), t: agora });
  tratar(socket, ev).catch((e) => console.error("[anti-roubogp]", e.message));
}
export function reiniciarVigia() { recentes.length = 0; }

// fonte 1: a mensagem de sistema que o WhatsApp manda no grupo
export function vigiarAdmins(socket, webMessage) {
  try {
    registrarEvento(socket);
    const key = webMessage && webMessage.key;
    if (!key || !key.remoteJid || !key.remoteJid.endsWith("@g.us") || !key.participant) return;
    const t = webMessage.messageStubType;
    const promocao = PROMOVER.includes(t), rebaixa = REBAIXAR.includes(t);
    if (!promocao && !rebaixa) return;
    const ts = tempo(webMessage.messageTimestamp);
    if (ts && Date.now() / 1000 - ts > IDADE_MAX_S) return;
    const params = webMessage.messageStubParameters || [];
    const alvos = params.flatMap((p) => String(p).match(/\d{7,}/g) || []).map((n) => [n]);
    processar(socket, { grupo: key.remoteJid, autor: identidade(key), autorJid: key.participant, alvos: alvos, promocao: promocao, origem: "mensagem de sistema" });
  } catch (e) { console.error("[anti-roubogp]", e.message); }
}

// fonte 2: o evento "group-participants.update", que sempre diz quem fez a ação
function vigiarEvento(socket, u) {
  try {
    const acao = u && u.action;
    if (acao !== "promote" && acao !== "demote") return;
    if (!u.id || !String(u.id).endsWith("@g.us") || !u.author) return;
    const alvos = (u.participants || [])
      .map((p) => (typeof p === "string" ? [dig(p)] : [p.id, p.lid, p.phoneNumber, p.jid].map(dig).filter(Boolean)))
      .filter((a) => a.length);
    processar(socket, { grupo: u.id, autor: lidOuNumero([u.author, u.authorPn]), autorJid: u.author, alvos: alvos, promocao: acao === "promote", origem: "evento do grupo" });
  } catch (e) { console.error("[anti-roubogp]", e.message); }
}
function registrarEvento(socket) {
  if (!socket || !socket.ev || socket.__roubogpEv) return;
  socket.__roubogpEv = true;
  socket.ev.on("group-participants.update", (u) => vigiarEvento(socket, u));
  log("vigia de eventos do grupo ligado");
}
// FIM roubogp.js