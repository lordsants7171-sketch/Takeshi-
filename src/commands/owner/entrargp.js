import { PREFIX } from "../../config.js";
import * as CFG from "../../config.js";
import { dig } from "../../utils/lista-negra.js";
import { ehPrincipal, idsDoRemetente } from "../../utils/donos.js";

const sem = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
const VALIDADE_MS = 48 * 3600 * 1000;
const pendentes = new Map(); // id do grupo -> { onde, nome, t }  (solicitações aguardando os admins)

function codigoDe(texto) {
  const m = String(texto || "").match(/chat\.whatsapp\.com\/([A-Za-z0-9_-]{10,})/);
  return m ? m[1] : null;
}
function idsDoBot(socket) {
  const u = (socket && socket.user) || {};
  return [u.id, u.lid, CFG.BOT_LID].map(dig).filter(Boolean);
}
function erroAmigavel(e) {
  const t = `${e && e.message} ${e && e.data} ${e && e.output && e.output.statusCode}`.toLowerCase();
  if (/409|conflict/.test(t)) return "ℹ️ Eu já estou nesse grupo.";
  if (/410|gone|revoked/.test(t)) return "❌ Esse link foi redefinido ou expirou.";
  if (/401|not-authorized/.test(t)) return "🚫 Eu fui removido desse grupo antes. Só um admin do grupo consegue me adicionar de novo.";
  if (/403|forbidden/.test(t)) return "🚫 Não tenho permissão para entrar nesse grupo (pode estar cheio ou restrito).";
  if (/400|404|bad-request|not-found|invalid/.test(t)) return "❌ Link de grupo inválido.";
  return `❌ Não consegui entrar: ${(e && e.message) || "erro desconhecido"}`;
}

// avisa o dono quando os admins aceitarem a solicitação
function escutar(socket) {
  if (!socket || !socket.ev || socket.__entrarGpEv) return;
  socket.__entrarGpEv = true;
  const avisar = async (id, nome) => {
    const p = pendentes.get(id);
    if (!p) return;
    pendentes.delete(id);
    await socket.sendMessage(p.onde, { text: `✅ Os admins aceitaram! Entrei no grupo *${nome || p.nome}*.` }).catch(() => {});
  };
  socket.ev.on("groups.upsert", (lista) => { for (const g of lista || []) avisar(g.id, g.subject); });
  socket.ev.on("group-participants.update", (u) => {
    if (!u || u.action !== "add" || !pendentes.has(u.id)) return;
    const ids = (u.participants || []).map((p) => dig(typeof p === "string" ? p : p.id));
    const bot = idsDoBot(socket);
    if (ids.some((d) => bot.includes(d))) avisar(u.id);
  });
}

export default {
  name: "entrargp",
  description: "Dono principal: o bot entra em um grupo pelo link ou sai do grupo atual",
  commands: ["entrargp", "sairgp"],
  usage: `${PREFIX}entrargp https://chat.whatsapp.com/XXXX | ${PREFIX}sairgp`,
  handle: async (c) => {
    const P = c.prefix || PREFIX, jid = c.remoteJid, sock = c.socket;
    const m = c.webMessage?.message || {};
    const texto = String(m.conversation || m.extendedTextMessage?.text || "").trim();
    const cmd = sem(c.commandName || texto.slice(P.length).split(/\s+/)[0]);

    if (!ehPrincipal(idsDoRemetente(c))) return c.sendReply("🚫 Só o dono principal do bot pode usar esse comando.");

    // ---------- sair do grupo ----------
    if (cmd === "sairgp") {
      await sock.sendMessage(jid, { text: "👋 Estou saindo do grupo. Até mais!" }).catch(() => {});
      try { await sock.groupLeave(jid); }
      catch (e) { return c.sendReply(`❌ Não consegui sair do grupo: ${e.message}`); }
      return;
    }

    // ---------- entrar pelo link ----------
    for (const [id, p] of pendentes) if (Date.now() - p.t > VALIDADE_MS) pendentes.delete(id);
    escutar(sock);
    const citada = m.extendedTextMessage?.contextInfo?.quotedMessage || {};
    const textoCitado = citada.conversation || (citada.extendedTextMessage && citada.extendedTextMessage.text) || "";
    const codigo = codigoDe(texto) || codigoDe(textoCitado);
    if (!codigo) return c.sendReply(`Use: ${P}entrargp https://chat.whatsapp.com/XXXXXXXX\nou responda uma mensagem que tenha o link.`);

    let info = null;
    try { info = await sock.groupGetInviteInfo(codigo); }
    catch (e) { return c.sendReply(erroAmigavel(e)); }
    const nome = (info && info.subject) || "grupo";
    try {
      const entrou = await sock.groupAcceptInvite(codigo);
      if (entrou) return c.sendReply(`✅ Entrei no grupo *${nome}*!`);
      if (info && info.id) pendentes.set(info.id, { onde: jid, nome: nome, t: Date.now() });
      return c.sendReply(`📨 Solicitação enviada para *${nome}*.\nAgora é só os admins do grupo aceitarem. Eu aviso aqui assim que eu entrar.`);
    } catch (e) { return c.sendReply(erroAmigavel(e)); }
  },
};
// FIM entrargp.js