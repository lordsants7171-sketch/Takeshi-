import { PREFIX } from "../../config.js";
import { ehPrincipal, idsDoRemetente } from "../../utils/donos.js";
import * as V from "../../utils/menu-video.js";

const sem = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

// camadas em que o WhatsApp pode embrulhar a mídia citada
function camadasDe(q) {
  return [q, q.viewOnceMessage && q.viewOnceMessage.message, q.viewOnceMessageV2 && q.viewOnceMessageV2.message, q.ephemeralMessage && q.ephemeralMessage.message, q.documentWithCaptionMessage && q.documentWithCaptionMessage.message].filter(Boolean);
}
// acha o GIF/vídeo: enviado com a legenda do comando, ou citado (resposta)
function acharMidia(m) {
  const q = (m.extendedTextMessage && m.extendedTextMessage.contextInfo && m.extendedTextMessage.contextInfo.quotedMessage) || {};
  for (const x of [m, ...camadasDe(q)]) if (x.videoMessage) return { video: x.videoMessage };
  for (const x of [m, ...camadasDe(q)]) {
    const arq = x.documentMessage || x.imageMessage;
    if (arq && /gif/i.test(String(arq.mimetype || ""))) return { arquivoGif: true };
  }
  return {};
}

export default {
  name: "set-gif-menubot",
  description: "Dono principal: define o GIF (até 15s) que aparece no menu de botões",
  commands: ["set-gif-menubot", "set-video-menubot"],
  usage: `${PREFIX}set-gif-menubot (envie ou responda um GIF de até 15s) | ${PREFIX}set-gif-menubot remover`,
  handle: async (c) => {
    const P = c.prefix || PREFIX;
    if (!ehPrincipal(idsDoRemetente(c))) return c.sendReply("🚫 Só o dono principal do bot pode usar esse comando.");

    const m = c.webMessage?.message || {};
    const texto = String(m.conversation || m.extendedTextMessage?.text || m.videoMessage?.caption || m.imageMessage?.caption || m.documentMessage?.caption || "").trim();
    const arg = sem(texto.replace(/^\S+\s*/, ""));
    const achou = acharMidia(m);
    const video = achou.video;

    if (!video) {
      if (arg === "remover") return c.sendReply(V.removerVideo() ? "🗑️ GIF do menu removido." : "ℹ️ Não havia GIF no menu.");
      if (achou.arquivoGif) return c.sendReply("❌ Esse é um arquivo .gif. Envie o GIF pelo botão de GIF do WhatsApp (o WhatsApp converte sozinho) ou mande como um vídeo curto.");
      return c.sendReply(`🎞️ Envie um GIF de até ${V.MAX_SEGUNDOS} segundos com a legenda ${P}set-gif-menubot, ou responda o GIF com esse comando.\nPara tirar: ${P}set-gif-menubot remover`);
    }

    const seg = Number(video.seconds);
    if (!seg) return c.sendReply("❌ Não consegui ler a duração desse GIF. Tente enviar de novo.");
    if (seg > V.MAX_SEGUNDOS) return c.sendReply(`❌ O GIF tem ${seg}s. O máximo é ${V.MAX_SEGUNDOS} segundos.`);
    const tam = Number((video.fileLength && video.fileLength.toNumber ? video.fileLength.toNumber() : video.fileLength) || 0);
    if (tam > V.MAX_BYTES) return c.sendReply("❌ O arquivo é pesado demais (máximo 20 MB).");

    try {
      const B = await import("baileys");
      const W = B.downloadContentFromMessage ? B : B.default;
      const stream = await W.downloadContentFromMessage(video, "video");
      const partes = [];
      for await (const parte of stream) partes.push(parte);
      const arquivo = Buffer.concat(partes);
      if (!arquivo.length) throw new Error("o arquivo veio vazio");
      V.salvarVideo(arquivo);
    } catch (e) { return c.sendReply(`❌ Não consegui baixar o GIF: ${e.message}`); }
    return c.sendReply(`✅ GIF de ${seg}s salvo! Ele aparece em loop na tela inicial do ${P}menubot.`);
  },
};
// FIM set-video-menubot.js