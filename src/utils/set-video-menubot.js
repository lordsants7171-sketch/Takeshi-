import { PREFIX } from "../../config.js";
import { ehDonoBot, idsDoRemetente } from "../../utils/donos.js";
import * as A from "../../utils/menu-audio.js";

const sem = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

// camadas em que o WhatsApp pode embrulhar a mídia citada
function camadasDe(q) {
  return [q, q.viewOnceMessage && q.viewOnceMessage.message, q.viewOnceMessageV2 && q.viewOnceMessageV2.message, q.ephemeralMessage && q.ephemeralMessage.message].filter(Boolean);
}
// áudio não tem legenda, então o comando é enviado em RESPOSTA ao áudio
function acharAudio(m) {
  const q = (m.extendedTextMessage && m.extendedTextMessage.contextInfo && m.extendedTextMessage.contextInfo.quotedMessage) || {};
  for (const x of [m, ...camadasDe(q)]) if (x.audioMessage) return x.audioMessage;
  return null;
}

export default {
  name: "set-audio-menubot",
  description: "Dono do bot: define (ou remove) o áudio que toca quando alguém pede o menu de botões",
  commands: ["set-audio-menubot", "rmv-set-audio-menubot"],
  usage: `${PREFIX}set-audio-menubot (responda um áudio) | ${PREFIX}rmv-set-audio-menubot`,
  handle: async (c) => {
    const P = c.prefix || PREFIX;
    const m = c.webMessage?.message || {};
    const texto = String(m.conversation || m.extendedTextMessage?.text || "").trim();
    // o bot entrega o nome sem hífen (set-audio-menubot vira setaudiomenubot)
    const cmd = sem(c.commandName || texto.slice(P.length).split(/\s+/)[0]);

    if (!ehDonoBot(idsDoRemetente(c))) return c.sendReply("🚫 Só o dono do bot pode usar esse comando.");

    if (cmd === "rmvsetaudiomenubot") {
      return c.sendReply(A.removerAudio() ? "🗑️ Áudio do menu removido." : "ℹ️ Não havia áudio no menu.");
    }

    const audio = acharAudio(m);
    if (!audio) return c.sendReply(`🎵 Responda um áudio (ou mensagem de voz) com ${P}set-audio-menubot.\nEle vai tocar toda vez que alguém pedir o ${P}menubot.\nPara tirar: ${P}rmv-set-audio-menubot`);

    const seg = Number(audio.seconds);
    if (!seg) return c.sendReply("❌ Não consegui ler a duração desse áudio. Tente de novo.");
    if (seg > A.MAX_SEGUNDOS) return c.sendReply(`❌ O áudio tem ${seg}s. O máximo é ${A.MAX_SEGUNDOS} segundos.`);
    const tam = Number((audio.fileLength && audio.fileLength.toNumber ? audio.fileLength.toNumber() : audio.fileLength) || 0);
    if (tam > A.MAX_BYTES) return c.sendReply("❌ O arquivo é pesado demais (máximo 16 MB).");

    try {
      const B = await import("baileys");
      const W = B.downloadContentFromMessage ? B : B.default;
      const stream = await W.downloadContentFromMessage(audio, "audio");
      const partes = [];
      for await (const parte of stream) partes.push(parte);
      const arquivo = Buffer.concat(partes);
      if (!arquivo.length) throw new Error("o áudio veio vazio");
      A.salvarAudio(arquivo, { mimetype: audio.mimetype || "audio/ogg; codecs=opus", ptt: !!audio.ptt, seconds: seg });
    } catch (e) { return c.sendReply(`❌ Não consegui baixar o áudio: ${e.message}`); }
    return c.sendReply(`✅ Áudio de ${seg}s salvo! Ele toca quando alguém pedir o ${P}menubot.\nPara tirar: ${P}rmv-set-audio-menubot`);
  },
};
// FIM set-audio-menubot.js
