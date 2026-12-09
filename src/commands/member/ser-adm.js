import { PREFIX } from "../../config.js";
import * as CFG from "../../config.js";
import { dig, localizar } from "../../utils/lista-negra.js";
import { ehDonoBot, idsDoRemetente } from "../../utils/donos.js";

export default {
  name: "ser-adm",
  description: "O dono do bot vira admin (ou volta a ser membro) no grupo",
  commands: ["ser-adm", "ser-membro"],
  usage: `${PREFIX}ser-adm | ${PREFIX}ser-membro`,
  handle: async (c) => {
    const P = c.prefix || PREFIX, jid = c.remoteJid, sock = c.socket;
    const m = (c.webMessage && c.webMessage.message) || {};
    const texto = String(m.conversation || (m.extendedTextMessage && m.extendedTextMessage.text) || "").trim();
    // o bot entrega o nome sem hífen (ser-adm vira seradm)
    const cmd = String(c.commandName || texto.slice(P.length).split(/\s+/)[0]).toLowerCase().replace(/[^a-z0-9]/g, "");

    const eu = idsDoRemetente(c);
    if (!ehDonoBot(eu)) return c.sendReply("🚫 Só o dono do bot pode usar esse comando.");
    if (!jid.endsWith("@g.us")) return c.sendReply("Use esse comando dentro de um grupo.");

    const meta = await sock.groupMetadata(jid);
    const bots = [sock.user && sock.user.id, sock.user && sock.user.lid, CFG.BOT_LID].map(dig).filter(Boolean);
    const bot = localizar(meta, bots);
    if (!bot || !bot.admin) return c.sendReply("⚠️ Eu preciso ser *admin* do grupo para promover ou rebaixar você.");

    const voce = localizar(meta, [eu.lid, eu.numero].filter(Boolean));
    if (!voce) return c.sendReply("❌ Não achei você na lista de participantes do grupo.");
    const bruto = (meta.participants || []).find((p) => p.id === voce.id);
    const cargo = bruto && bruto.admin; // "admin", "superadmin" ou nada

    if (cmd === "seradm") {
      if (cargo) return c.sendReply("✅ Você já é admin deste grupo.");
      try { await sock.groupParticipantsUpdate(jid, [voce.id], "promote"); }
      catch (e) { return c.sendReply(`❌ Não consegui te promover: ${e.message}`); }
      return c.sendReply("👑 Pronto! Você agora é *admin* do grupo.");
    }
    if (cmd === "sermembro") {
      if (!cargo) return c.sendReply("✅ Você já é membro deste grupo.");
      if (cargo === "superadmin") return c.sendReply("⚠️ Você é o criador do grupo (superadmin). Não dá para rebaixar o criador.");
      try { await sock.groupParticipantsUpdate(jid, [voce.id], "demote"); }
      catch (e) { return c.sendReply(`❌ Não consegui te rebaixar: ${e.message}`); }
      return c.sendReply("👤 Pronto! Você agora é *membro* do grupo.");
    }
  },
};
// FIM ser-adm.js