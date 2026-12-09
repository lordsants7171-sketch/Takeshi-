"use strict";
/**
 * Núcleo do RPG: banco de dados (JSON), catálogo, batalha e helpers.
 * Salva tudo em <raiz do bot>/database/rpg.json
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PREFIX } from "../config.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const DIR = path.resolve(__dirname, "../../database");
const FILE = path.join(DIR, "rpg.json");
const DAY = 24 * 3600 * 1000;
let db = {};

function load() {
  try { db = JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { db = {}; }
  db.groups ??= {}; db.users ??= {}; db.clans ??= {}; db.loans ??= {}; db.battles ??= {};
  db.emperor ??= { jid: null, nome: null, taxa: 5, tesouro: 0, ultimaCobranca: 0 };
}
function save() {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(FILE + ".tmp", JSON.stringify(db));
  fs.renameSync(FILE + ".tmp", FILE);
}
load();

// ---------- helpers ----------
const rnd = (a, b) => Math.random() * (b - a) + a;
const ri = (a, b) => Math.floor(rnd(a, b + 1));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const money = (n) => `🪙 ${Math.floor(n).toLocaleString("pt-BR")}`;
const fmtTime = (ms) => {
  const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return [h && h + "h", m && m + "min", !h && sec && sec + "s"].filter(Boolean).join(" ") || "0s";
};
const bar = (a, b) => { const n = Math.max(0, Math.min(10, Math.round((a / b) * 10))); return "█".repeat(n) + "░".repeat(10 - n); };

// ---------- catálogo ----------
const CLASSES = {
  mago:        { emoji: "🧙", preco: 4000,  hp: 90,  atk: 6, def: 2, hab: "Bola de Fogo",      desc: "dano mágico enorme" },
  invocador:   { emoji: "🔮", preco: 4500,  hp: 95,  atk: 4, def: 3, hab: "Invocar Espírito",  desc: "seu pet ataca com força x3" },
  guerreiro:   { emoji: "🛡️", preco: 3500,  hp: 130, atk: 7, def: 6, hab: "Golpe Brutal",      desc: "dano forte e reduz o próximo ataque" },
  aventureiro: { emoji: "🧭", preco: 2000,  hp: 105, atk: 5, def: 3, hab: "Golpe Sortudo",     desc: "50% de crítico; +25% de ouro" },
  anjo:        { emoji: "😇", preco: 15000, hp: 110, atk: 6, def: 4, hab: "Luz Divina",        desc: "causa dano e cura você" },
  demonio:     { emoji: "😈", preco: 15000, hp: 100, atk: 9, def: 2, hab: "Drenar Alma",       desc: "causa dano e rouba vida" },
};
const BASE = { hp: 100, atk: 3, def: 1, hab: "—" };
const PETS = {
  fenix:    { emoji: "🔥🐦", preco: 12000, atk: 14, hp: 30 },
  dragao:   { emoji: "🐉",   preco: 20000, atk: 20, hp: 50 },
  tigre:    { emoji: "🐯",   preco: 6000,  atk: 10, hp: 20 },
  urso:     { emoji: "🐻",   preco: 5000,  atk: 8,  hp: 40 },
  lobo:     { emoji: "🐺",   preco: 3500,  atk: 7,  hp: 15 },
  cobra:    { emoji: "🐍",   preco: 3000,  atk: 6,  hp: 5 },
  gaviao:   { emoji: "🦅",   preco: 2500,  atk: 5,  hp: 5 },
  coruja:   { emoji: "🦉",   preco: 2000,  atk: 4,  hp: 10 },
  cachorro: { emoji: "🐶",   preco: 1000,  atk: 3,  hp: 10 },
  gato:     { emoji: "🐱",   preco: 800,   atk: 2,  hp: 5 },
};
const ITENS = {
  espada:   { emoji: "⚔️", nome: "Espada",         preco: 1500, atk: 8,  def: 0 },
  arco:     { emoji: "🏹", nome: "Arco e Flecha",  preco: 1800, atk: 9,  def: 0 },
  lanca:    { emoji: "🔱", nome: "Lança",          preco: 2000, atk: 10, def: 0 },
  besta:    { emoji: "🎯", nome: "Besta",          preco: 2200, atk: 11, def: 0 },
  cajado:   { emoji: "🪄", nome: "Cajado",         preco: 2500, atk: 12, def: 0 },
  escudo:   { emoji: "🛡️", nome: "Escudo",         preco: 1500, atk: 0,  def: 6 },
  armadura: { emoji: "🥋", nome: "Armadura",       preco: 3000, atk: 0,  def: 10 },
};
const ELIXIRES = {
  vida: { emoji: "🧪", nome: "Elixir de Vida",      preco: 150, pct: 0.6, desc: "recupera 60% do HP" },
  mega: { emoji: "💖", nome: "Mega Elixir de Vida", preco: 500, pct: 1,   desc: "recupera 100% do HP" },
};
const MONSTROS = ["Goblin", "Esqueleto", "Orc", "Aranha Gigante", "Lobisomem", "Golem de Pedra", "Troll", "Necromante", "Dragão Filhote", "Slime Ácido"];
const ALIAS = { dargao: "dragao", dragon: "dragao", phoenix: "fenix" };
function find(table, raw) {
  const k = norm(raw).replace(/\s+/g, "");
  const kk = ALIAS[k] || k;
  return table[kk] ? kk : null;
}

// ---------- jogadores ----------
const level = (u) => Math.floor(u.xp / 1000) + 1;
function stats(u) {
  const cl = CLASSES[u.classe] || BASE;
  let atk = 8 + level(u) * 2 + cl.atk, def = cl.def, maxHp = cl.hp + level(u) * 10, petAtk = 0, petName = null;
  for (const k of u.itens) if (ITENS[k]) { atk += ITENS[k].atk; def += ITENS[k].def; }
  for (const k of u.pets) if (PETS[k]) { maxHp += PETS[k].hp; if (PETS[k].atk > petAtk) { petAtk = PETS[k].atk; petName = k; } }
  return { atk, def, maxHp, petAtk, petName, cl };
}
function user(jid, nome) {
  let u = db.users[jid];
  if (!u) {
    u = db.users[jid] = { saldo: 500, xp: 0, hp: 1, classe: null, pets: [], itens: [], elixires: { vida: 0, mega: 0 }, cla: null, t: {}, nome: nome || "Jogador" };
    u.hp = stats(u).maxHp; u.hpT = Date.now();
  }
  if (nome) u.nome = nome;
  const s = stats(u), now = Date.now();
  if (u.hp >= s.maxHp) { u.hp = s.maxHp; u.hpT = now; }
  else {
    const gain = Math.floor((now - (u.hpT || now)) / 300000) * Math.ceil(s.maxHp * 0.05); // +5% a cada 5 min
    if (gain > 0) { u.hp = Math.min(s.maxHp, u.hp + gain); u.hpT = now; }
  }
  return u;
}
const userIfExists = (jid) => db.users[jid] || null;
function addXp(u, n) {
  const before = level(u);
  u.xp = Math.max(0, u.xp + n);
  const after = level(u);
  if (after > before) { u.hp = stats(u).maxHp; return `\n🎉 *LEVEL UP!* Você agora é nível ${after} (HP restaurado)`; }
  return "";
}
function cd(u, key, ms) {
  const left = (u.t[key] || 0) + ms - Date.now();
  if (left > 0) return left;
  u.t[key] = Date.now();
  return 0;
}
function pay(u, price) {
  const tax = Math.floor((price * db.emperor.taxa) / 100), total = price + tax;
  if (u.saldo < total) return { ok: false, total, tax };
  u.saldo -= total; db.emperor.tesouro += tax;
  return { ok: true, total, tax };
}
const group = (j) => (db.groups[j] ??= { enabled: false });

// ---------- loja ----------
function lojaText() {
  const L = [`🏪 *LOJA RPG* — imposto do Imperador: ${db.emperor.taxa}%`, ""];
  L.push(`🎭 *CLASSES* → ${PREFIX}comprar-classe <nome>`);
  for (const [k, c] of Object.entries(CLASSES)) L.push(`${c.emoji} ${k} — ${money(c.preco)}\n   ↳ ${c.hab}: ${c.desc}`);
  L.push("", `🐾 *PETS* → ${PREFIX}comprar-pet <nome>`);
  for (const [k, p] of Object.entries(PETS)) L.push(`${p.emoji} ${k} — ${money(p.preco)} (ATK +${p.atk} | HP +${p.hp})`);
  L.push("", "⚔️ *EQUIPAMENTOS*");
  for (const [k, i] of Object.entries(ITENS)) L.push(`${i.emoji} ${i.nome} — ${money(i.preco)} (${i.atk ? "ATK +" + i.atk : "DEF +" + i.def}) → ${PREFIX}comprar-${k}`);
  L.push("", "🧪 *ELIXIRES*");
  for (const [k, e] of Object.entries(ELIXIRES)) L.push(`${e.emoji} ${e.nome} — ${money(e.preco)} (${e.desc}) → ${PREFIX}comprar-elixir-${k} [qtd]`);
  return L.join("\n");
}

// ---------- batalha ----------
function newMonster(u, o = {}) {
  const lv = level(u), boss = o.boss ?? Math.random() < 0.1, bk = boss ? 1.8 : 1, mm = o.mult || 1, k = bk * mm;
  const hp = Math.round((40 + lv * 18 + ri(0, 20)) * k);
  return { nome: (boss ? "👑 Chefe " : "") + pick(o.nomes || MONSTROS), hp, max: hp, atk: Math.round((6 + lv * 2.5) * bk * Math.sqrt(mm)), xp: Math.round(ri(100, 200) * k), ouro: Math.round(ri(60, 160) * (1 + lv * 0.1) * k) };
}
function getBattle(uid) {
  const b = db.battles[uid];
  if (b && Date.now() - b.t > 10 * 60 * 1000) { delete db.battles[uid]; return null; }
  return b || null;
}
function battleStatus(u, b) {
  const s = stats(u);
  return `👹 *${b.m.nome}*\n${bar(b.m.hp, b.m.max)} ${Math.max(0, b.m.hp)}/${b.m.max}\n\n❤️ *Você*\n${bar(u.hp, s.maxHp)} ${Math.max(0, u.hp)}/${s.maxHp}\n\n${PREFIX}atacar | ${PREFIX}habilidade (${s.cl.hab}${b.cd > 0 ? ", recarga " + b.cd : ""}) | ${PREFIX}usar-elixir vida | ${PREFIX}fugir`;
}
function fight(u, b, action, arg) {
  const s = stats(u), m = b.m, log = [];
  if (action === "atacar") {
    let d = s.atk * rnd(0.85, 1.15) + s.petAtk * 0.5; const crit = Math.random() < 0.1; if (crit) d *= 1.8;
    d = Math.max(1, Math.round(d)); m.hp -= d;
    log.push(`⚔️ Você causou ${d} de dano${crit ? " (CRÍTICO!)" : ""}${s.petName ? ` — ${PETS[s.petName].emoji} ajudou` : ""}`);
  } else if (action === "habilidade") {
    if (b.cd > 0) return { err: `⏳ Habilidade em recarga (${b.cd} turno(s)).` };
    let d = 0, heal = 0;
    switch (u.classe) {
      case "mago": d = s.atk * 2.6; break;
      case "invocador": d = s.atk + s.petAtk * 3; break;
      case "guerreiro": d = s.atk * 1.8; b.guard = true; break;
      case "aventureiro": d = s.atk * 1.5 * (Math.random() < 0.5 ? 2 : 1); break;
      case "anjo": d = s.atk * 1.3; heal = Math.ceil(s.maxHp * 0.25); break;
      case "demonio": d = s.atk * 2; heal = Math.ceil(d * 0.5); break;
      default: d = s.atk * 1.4;
    }
    d = Math.max(1, Math.round(d * rnd(0.9, 1.1))); m.hp -= d; b.cd = 3;
    log.push(`✨ *${s.cl.hab}*: ${d} de dano!`);
    if (heal) { u.hp = Math.min(s.maxHp, u.hp + heal); log.push(`💚 Você recuperou ${heal} HP`); }
    if (b.guard) log.push("🛡️ Você se protege do próximo golpe");
  } else if (action === "elixir") {
    const k = norm(arg) === "mega" ? "mega" : "vida";
    if (!u.elixires[k]) return { err: `❌ Você não tem ${ELIXIRES[k].nome}. Compre com ${PREFIX}comprar-elixir-${k}` };
    u.elixires[k]--;
    const heal = Math.ceil(s.maxHp * ELIXIRES[k].pct); const before = u.hp; u.hp = Math.min(s.maxHp, u.hp + heal);
    log.push(`${ELIXIRES[k].emoji} Você bebeu ${ELIXIRES[k].nome}: +${u.hp - before} HP`);
  }
  if (action !== "habilidade" && b.cd > 0) b.cd--;

  if (m.hp <= 0) {
    let ouro = m.ouro; if (u.classe === "aventureiro") ouro = Math.round(ouro * 1.25);
    u.saldo += ouro; const up = addXp(u, m.xp);
    return { end: "win", text: log.join("\n") + `\n\n🏆 Você derrotou *${m.nome}*!\n+${m.xp} XP | +${money(ouro)}${up}` };
  }
  let md = Math.max(1, Math.round(m.atk * rnd(0.8, 1.2) - s.def * 0.6));
  if (b.guard) { md = Math.max(1, Math.round(md * 0.4)); b.guard = false; }
  u.hp -= md; log.push(`👹 ${m.nome} causou ${md} de dano em você`);
  if (u.hp <= 0) {
    const lost = Math.min(u.xp, 150); addXp(u, -lost); u.hp = Math.ceil(s.maxHp * 0.5);
    return { end: "lose", text: log.join("\n") + `\n\n💀 Você foi derrotado por *${m.nome}*!\n-${lost} XP. Você acorda com ${u.hp} HP.` };
  }
  return { text: log.join("\n") };
}
function turn(uid, u, action, arg) {
  const b = getBattle(uid);
  if (!b) return `⚔️ Você não está em batalha. Use ${PREFIX}explorar-masmorra`;
  const r = fight(u, b, action, arg);
  if (r.err) return r.err;
  if (r.end === "win" && b.dg && b.dg.floor < b.dg.total) {
    b.dg.floor++;
    const ultimo = b.dg.floor === b.dg.total;
    b.m = newMonster(u, { mult: b.dg.mult, nomes: b.dg.nomes, boss: ultimo });
    b.cd = 0; b.guard = false; b.t = Date.now();
    return r.text + `\n\n🚪 *Andar ${b.dg.floor}/${b.dg.total}*${ultimo ? " — 👑 CHEFE FINAL!" : ""}\n\n` + battleStatus(u, b);
  }
  if (r.end) {
    delete db.battles[uid];
    if (b.dg && r.end === "win") {
      u.saldo += b.dg.bonusOuro; const up = addXp(u, b.dg.bonusXp);
      return r.text + `\n\n🏰 *${b.dg.nome} CONCLUÍDA!*\nBônus: +${money(b.dg.bonusOuro)} | +${b.dg.bonusXp} XP${up}`;
    }
    if (b.dg) return r.text + "\n\n🏰 Você foi expulso da masmorra.";
    return r.text;
  }
  return r.text + "\n\n" + battleStatus(u, b);
}

// ---------- agiota ----------
function owed(l) {
  const periods = Math.floor(Math.max(0, Date.now() - l.due) / DAY);
  const rate = 0.10 + 0.05 * periods; // 10% + 5% por dia de atraso
  return { rate, periods, total: Math.ceil(l.principal * (1 + rate)) };
}

// ---------- contexto / registro de comandos ----------
function ctx(c) {
  const m = c.webMessage?.message || {};
  const text = m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption || m.videoMessage?.caption || "";
  const cmd = norm(c.commandName || text.trim().slice(PREFIX.length).split(/\s+/)[0]);
  const rawArgs = (c.fullArgs != null ? String(c.fullArgs) : text.trim().split(/\s+/).slice(1).join(" ")).trim();
  const words = rawArgs.split(/\s+/).filter(Boolean);
  const uid = c.userJid || c.userLid || c.webMessage?.key?.participant || c.remoteJid;
  const info = m.extendedTextMessage?.contextInfo || {};
  const target = info.mentionedJid?.[0] || c.replyJid || info.participant || null;
  const nome = c.webMessage?.pushName || "Jogador";
  const say = async (t, mentions = []) => (mentions.length && c.socket)
    ? c.socket.sendMessage(c.remoteJid, { text: t, mentions }, { quoted: c.webMessage })
    : c.sendReply(t);
  return { c, cmd, words, rawArgs, uid, jid: c.remoteJid, nome, target, say, reply: (t) => c.sendReply(t), u: user(uid, nome) };
}
function defineCommand(meta, fn) {
  return {
    name: meta.name, description: meta.description, commands: meta.commands, usage: meta.usage,
    handle: async (c) => {
      const x = ctx(c);
      x.u.grupos ??= {}; if (x.jid) x.u.grupos[x.jid] = 1;
      if (!meta.always && !group(x.jid).enabled) return x.reply(`🎮 O RPG está desligado neste grupo. Um admin pode ligar com ${PREFIX}rpg on`);
      try { await fn(x); save(); } catch (e) { console.error("[RPG]", e); await x.reply("❌ Deu erro no RPG. Tente de novo."); }
    },
  };
}

export {
  PREFIX, DAY, rnd, ri, pick, norm, money, fmtTime, bar, CLASSES, PETS, ITENS, ELIXIRES, find, level, stats, user, userIfExists,
  addXp, cd, pay, group, lojaText, newMonster, getBattle, battleStatus, turn, owed, defineCommand, save, db,
};