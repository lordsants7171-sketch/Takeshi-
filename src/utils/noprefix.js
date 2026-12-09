import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { PREFIX } from "../config.js";
import { getPrefix } from "./database.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.resolve(__dirname, "../../database");
const FILE = path.join(DIR, "noprefix.json");
const COMANDOS = path.resolve(__dirname, "../commands");

export const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

let db = { groups: {} };
try { db = JSON.parse(fs.readFileSync(FILE, "utf8")); } catch {}
db.groups ??= {};
function salvar() {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(FILE + ".tmp", JSON.stringify(db));
  fs.renameSync(FILE + ".tmp", FILE);
}
const grupo = (jid) => (db.groups[jid] ??= { on: false, items: [] });

// ---------- comandos que existem no bot (para validar o nome digitado) ----------
let cache = null, cacheEm = 0;
export async function carregarComandos() {
  if (cache && Date.now() - cacheEm < 60000) return cache;
  const nomes = new Map();
  const andar = async (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) await andar(p);
      else if (/\.(js|mjs)$/.test(e.name)) {
        try { const m = (await import(pathToFileURL(p).href)).default; for (const c of m?.commands || []) nomes.set(norm(c), String(c)); } catch {}
      }
    }
  };
  try { await andar(COMANDOS); } catch {}
  cacheEm = Date.now();
  return (cache = nomes);
}

// ---------- gerenciamento ----------
export const estaLigado = (jid) => !!db.groups[jid]?.on;
export const lista = (jid) => grupo(jid).items;
export function ligar(jid, valor) { grupo(jid).on = valor; salvar(); }

export function adicionar(jid, cmd, aliases) {
  const g = grupo(jid), novos = [], recusados = [];
  let item = g.items.find((i) => norm(i.cmd) === norm(cmd));
  for (const a of aliases) {
    const dono = g.items.find((i) => i.aliases.includes(a));
    if (dono) { recusados.push(dono === item ? `${a} (já estava na lista)` : `${a} (já usado em ${dono.cmd})`); continue; }
    if (!item) { item = { cmd, aliases: [] }; g.items.push(item); }
    item.aliases.push(a); novos.push(a);
  }
  salvar();
  return { novos, recusados };
}
// remover(jid, número, apelido?) → sem apelido remove a linha toda; com apelido remove só ele
export function remover(jid, n, alias) {
  const g = grupo(jid), item = g.items[n - 1];
  if (!item) return null;
  if (alias) {
    const a = norm(alias);
    if (!item.aliases.includes(a)) return { erro: `"${alias}" não está na linha ${n}.` };
    item.aliases = item.aliases.filter((x) => x !== a);
    if (!item.aliases.length) g.items.splice(n - 1, 1);
  } else g.items.splice(n - 1, 1);
  salvar();
  return { ok: true, cmd: item.cmd, alias };
}
export function textoLista(jid, P) {
  const g = grupo(jid);
  const L = [`⚡ *SEM PREFIXO* — ${g.on ? "🟢 LIGADO" : "🔴 DESLIGADO"}`, ""];
  if (!g.items.length) L.push("Nenhum comando na lista ainda.");
  g.items.forEach((i, k) => L.push(`${k + 1}. ${i.cmd} → ${i.aliases.join(", ")}`));
  L.push("", `➕ ${P}addnoprefix ban | b`, `➕ ${P}addnoprefix take | t ou tk`, `➖ ${P}rmvnoprefix 1`, `➖ ${P}rmvnoprefix 2 tk (só um apelido)`, `🔌 ${P}noprefix on / off`);
  return L.join("\n");
}

// ---------- GANCHO: chamado pelo bot em toda mensagem, antes de ler o comando ----------
function prefixoDe(jid) { try { return getPrefix(jid) || PREFIX; } catch { return PREFIX; } }
export function aplicarSemPrefixo(webMessage) {
  try {
    const jid = webMessage?.key?.remoteJid;
    if (!jid || !jid.endsWith("@g.us")) return;
    const g = db.groups[jid];
    if (!g || !g.on || !g.items.length) return;
    const msg = webMessage.message;
    if (!msg) return;
    const campo = msg.conversation != null ? [msg, "conversation"]
      : msg.extendedTextMessage?.text != null ? [msg.extendedTextMessage, "text"]
      : msg.imageMessage?.caption != null ? [msg.imageMessage, "caption"]
      : msg.videoMessage?.caption != null ? [msg.videoMessage, "caption"] : null;
    if (!campo) return;
    const texto = String(campo[0][campo[1]]).trim();
    if (!texto) return;
    const prefixo = prefixoDe(jid);
    if (texto.startsWith(prefixo)) return;
    const primeira = norm(texto.split(/\s+/)[0]);
    const item = g.items.find((i) => i.aliases.includes(primeira));
    if (!item) return; // apelido removido (ou palavra comum): não acontece nada
    campo[0][campo[1]] = texto.replace(/^\S+/, prefixo + item.cmd);
  } catch (e) { console.error("[noprefix]", e.message); }
}