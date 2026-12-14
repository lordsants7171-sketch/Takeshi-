import * as CFG from "../config.js";
import { dig, iguais, localizar } from "./lista-negra.js";

export const PREFIX = CFG.PREFIX || "/";
export const tempo = { escala: 1 }; // (só para testes) multiplica todos os tempos
// partidas em andamento (por grupo, na memória)
export const partidas = { jdv: new Map(), cm: new Map(), bn: new Map(), forca: new Map(), quiz: new Map(), vod: new Map(), stop: new Map() };

export const sem = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
export const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
export const sortear = (l) => l[Math.floor(Math.random() * l.length)];
export function embaralhar(l) {
  const a = [...l];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const sacolas = new Map();
// sorteia sem repetir até todos terem saído
export function proximo(chave, lista) {
  let s = sacolas.get(chave);
  if (!s || !s.length) { s = embaralhar(lista); sacolas.set(chave, s); }
  return s.pop();
}

// ---------- leitura do comando ----------
export function ler(c) {
  const m = (c.webMessage && c.webMessage.message) || {};
  const texto = String(m.conversation || (m.extendedTextMessage && m.extendedTextMessage.text) || (m.imageMessage && m.imageMessage.caption) || (m.videoMessage && m.videoMessage.caption) || "").trim();
  const P = c.prefix || PREFIX;
  const cmd = sem(c.commandName || texto.slice(P.length).split(/\s+/)[0]);
  const resto = texto ? texto.replace(/^\S+\s*/, "").trim() : String(c.fullArgs || "").trim();
  return { P, cmd, resto };
}

// ---------- pessoas ----------
export function jogador(c) {
  const key = (c.webMessage && c.webMessage.key) || {};
  const q = { lid: "", numero: "" };
  for (const v of [c.userLid, c.userJid, key.participant, key.participantAlt, key.participantPn, key.participantLid]) {
    const s = String(v || ""), d = dig(s);
    if (d.length < 5) continue;
    if (s.endsWith("@lid")) q.lid = q.lid || d; else q.numero = q.numero || d;
  }
  return { jid: key.participant || c.userLid || c.userJid || "", lid: q.lid, numero: q.numero, nome: (c.webMessage && c.webMessage.pushName) || "Jogador" };
}
export function mesma(a, b) { return iguais(a, b); }
export const tag = (p) => "@" + String(p.jid || "").split("@")[0].split(":")[0];
// alvo = menção, resposta a uma mensagem ou número digitado
export function alvoDe(c, resto) {
  const m = (c.webMessage && c.webMessage.message) || {};
  const info = (m.extendedTextMessage && m.extendedTextMessage.contextInfo) || {};
  const v = (info.mentionedJid && info.mentionedJid[0]) || c.replyLid || c.replyJid || info.participant;
  if (v) { const s = String(v), d = dig(s); return { jid: s, lid: s.endsWith("@lid") ? d : "", numero: s.endsWith("@lid") ? "" : d, nome: "" }; }
  const d = String(resto || "").split(/\s+/)[0].replace(/\D/g, "");
  return d.length >= 7 ? { jid: d + "@s.whatsapp.net", lid: "", numero: d, nome: "" } : null;
}
function idsDoBot(c) {
  const u = (c.socket && c.socket.user) || {};
  return [u.id, u.lid, CFG.BOT_LID].map(dig).filter(Boolean);
}
export function ehBot(c, p) { const b = idsDoBot(c); return [p.lid, p.numero].filter(Boolean).some((d) => b.includes(d)); }
// completa lid/número/jid consultando os participantes do grupo
export async function resolver(c, p) {
  try {
    const meta = await c.socket.groupMetadata(c.remoteJid);
    const x = localizar(meta, [p.lid, p.numero].filter(Boolean));
    if (x) return { jid: x.id, lid: x.lid || p.lid, numero: x.numero || p.numero, nome: p.nome };
  } catch (e) { /* segue com o que tem */ }
  return p;
}
export async function participantes(c) {
  const meta = await c.socket.groupMetadata(c.remoteJid);
  const bot = idsDoBot(c);
  return (meta.participants || []).map((p) => ({
    jid: p.id,
    lid: dig(p.lid || (String(p.id).endsWith("@lid") ? p.id : "")),
    numero: dig(p.phoneNumber || p.jid || (!String(p.id).endsWith("@lid") ? p.id : "")),
    nome: "",
  })).filter((p) => ![p.lid, p.numero].filter(Boolean).some((d) => bot.includes(d)));
}

// ---------- mensagens ----------
export async function falar(socket, jid, texto, mencoes = []) {
  return socket.sendMessage(jid, { text: texto, mentions: mencoes.filter(Boolean) });
}
export async function enquete(socket, jid, nome, opcoesEnquete) {
  return socket.sendMessage(jid, { poll: { name: nome, values: opcoesEnquete, selectableCount: 1 } });
}
// lista de botões (com texto de reserva se o WhatsApp recusar)
export async function opcoes(c, texto, linhas, mencoes = []) {
  const jid = c.remoteJid, sock = c.socket;
  try {
    if (!sock) throw new Error("sem socket");
    const B = await import("baileys");
    const W = B.generateWAMessageFromContent ? B : B.default;
    const IM = W.proto.Message.InteractiveMessage;
    const botao = { name: "single_select", buttonParamsJson: JSON.stringify({ title: "🎮 Escolher", sections: [{ title: "Opções", rows: linhas }] }) };
    const msg = W.generateWAMessageFromContent(jid, {
      viewOnceMessage: { message: {
        messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2 },
        interactiveMessage: IM.create({
          body: IM.Body.create({ text: texto }), footer: IM.Footer.create({ text: "🎮 Jogos do grupo" }),
          header: IM.Header.create({ title: "", subtitle: "", hasMediaAttachment: false }),
          contextInfo: { mentionedJid: mencoes.filter(Boolean) },
          nativeFlowMessage: IM.NativeFlowMessage.create({ buttons: [botao], messageParamsJson: "" }),
        }),
      } },
    }, { quoted: c.webMessage, userJid: sock.user && sock.user.id });
    const nos = [{ tag: "biz", attrs: {}, content: [{ tag: "interactive", attrs: { type: "native_flow", v: "1" }, content: [{ tag: "native_flow", attrs: { v: "9", name: "mixed" } }] }] }];
    if (!jid.endsWith("@g.us")) nos.push({ tag: "bot", attrs: { biz_bot: "1" } });
    await sock.relayMessage(jid, msg.message, { messageId: msg.key.id, additionalNodes: nos });
  } catch (e) {
    console.error("[jogos] botões falharam:", e.message);
    const reserva = texto + "\n\n" + linhas.map((l) => `${l.title} → ${l.id}`).join("\n");
    if (sock) await falar(sock, jid, reserva, mencoes); else await c.sendReply(reserva);
  }
}

// ---------- jogos de 2 pessoas: convite, aceitar e recusar ----------
// cfg = { mapa, nome, comando, aceitar, recusar, iniciar(c, est) }
export async function desafiar(c, cfg) {
  const { P, resto } = ler(c);
  const jid = c.remoteJid, eu = jogador(c), mapa = partidas[cfg.mapa];
  let alvo = alvoDe(c, resto);
  if (!alvo) return c.sendReply(`🎮 Marque alguém ou responda a mensagem da pessoa.\nEx: ${P}${cfg.comando} @pessoa`);
  alvo = await resolver(c, alvo);
  if (mesma(alvo, eu)) return c.sendReply("🤨 Você não pode jogar contra você mesmo.");
  if (ehBot(c, alvo)) return c.sendReply("🤖 Eu só organizo o jogo, não jogo. Chame outra pessoa!");
  const atual = mapa.get(jid);
  if (atual && Date.now() - atual.t < 10 * 60 * 1000) return c.sendReply(`⚠️ Já existe um ${cfg.nome} em andamento neste grupo. Espere terminar (ou o dono pode resetar).`);
  mapa.set(jid, { fase: "convite", a: eu, b: alvo, t: Date.now() });
  await opcoes(c, `🎮 *${cfg.nome.toUpperCase()}*\n\n${tag(eu)} desafiou ${tag(alvo)}!\n${tag(alvo)}, você aceita?`, [
    { title: "✅ Aceitar", description: "Começar a partida", id: P + cfg.aceitar },
    { title: "❌ Recusar", description: "Não quero jogar", id: P + cfg.recusar },
  ], [eu.jid, alvo.jid]);
}
export async function responderConvite(c, cfg, aceitou) {
  const jid = c.remoteJid, eu = jogador(c), mapa = partidas[cfg.mapa], est = mapa.get(jid);
  if (!est || est.fase !== "convite") return c.sendReply(`ℹ️ Não há convite de ${cfg.nome} esperando resposta.`);
  if (Date.now() - est.t > 2 * 60 * 1000) { mapa.delete(jid); return c.sendReply("⌛ O convite expirou. Desafie de novo."); }
  if (!mesma(est.b, eu)) return falar(c.socket, jid, `🚫 Só ${tag(est.b)} pode responder esse convite.`, [est.b.jid]);
  if (!aceitou) { mapa.delete(jid); return falar(c.socket, jid, `😕 ${tag(est.b)} recusou o desafio de ${tag(est.a)}.`, [est.a.jid, est.b.jid]); }
  est.fase = "jogando"; est.t = Date.now();
  await cfg.iniciar(c, est);
}
export function resetar(nomeMapa, jid, todos) {
  const mapa = partidas[nomeMapa];
  if (todos) { const n = mapa.size; mapa.clear(); return n; }
  return mapa.delete(jid) ? 1 : 0;
}
// FIM jogos.js