import * as CFG from "../../config.js";
import { colocarExif } from "../../utils/sticker-exif.js";

const PREFIX = CFG.PREFIX || "/";
const BOT_NAME = CFG.BOT_NAME || "Bot";

// acha a figurinha respondida (ela pode vir embrulhada pelo WhatsApp)
function acharFigurinha(m) {
  const q = (m.extendedTextMessage && m.extendedTextMessage.contextInfo && m.extendedTextMessage.contextInfo.quotedMessage) || {};
  const camadas = [q, q.viewOnceMessage && q.viewOnceMessage.message, q.viewOnceMessageV2 && q.viewOnceMessageV2.message, q.ephemeralMessage && q.ephemeralMessage.message];
  for (const x of camadas) if (x && x.stickerMessage) return x.stickerMessage;
  return null;
}

export default {
  name: "take",
  description: "Responda uma figurinha: ela volta com o seu nome como autor e o nome do bot como pacote",
  commands: ["take", "t"],
  usage: `${PREFIX}take (responda uma figurinha)`,
  handle: async (c) => {
    const P = c.prefix || PREFIX;
    const m = (c.webMessage && c.webMessage.message) || {};
    const figurinha = acharFigurinha(m);
    if (!figurinha) return c.sendReply(`🏷️ Responda a uma figurinha com ${P}take.\nEla volta com o seu nome como autor e "${BOT_NAME}" como pacote.`);

    const autor = String((c.webMessage && c.webMessage.pushName) || "").trim() || "Sem nome";
    try {
      const B = await import("baileys");
      const W = B.downloadContentFromMessage ? B : B.default;
      const stream = await W.downloadContentFromMessage(figurinha, "sticker");
      const partes = [];
      for await (const parte of stream) partes.push(parte);
      const original = Buffer.concat(partes);
      if (!original.length) throw new Error("a figurinha veio vazia");
      const nova = colocarExif(original, BOT_NAME, autor);
      await c.socket.sendMessage(c.remoteJid, { sticker: nova }, { quoted: c.webMessage });
    } catch (e) {
      console.error("[take]", e.message);
      return c.sendReply(`❌ Não consegui renomear essa figurinha: ${e.message}`);
    }
  },
};
// FIM take.js
