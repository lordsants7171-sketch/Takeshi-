
import { PREFIX } from "../../config.js";

export default {
  name: "hide-tag",
  description: "Marca todos do grupo sem exibir as menções",
  commands: ["hide-tag", "totag","cita", "all"],
  usage: `${PREFIX}hide-tag mensagem`,

  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    fullArgs,
    socket,
    remoteJid,
    sendText,
  }) => {
    if (!remoteJid.endsWith("@g.us")) {
      return sendText("❌ Esse comando só funciona em grupos.");
    }

    if (!fullArgs?.trim()) {
      return sendText(`❌ Digite uma mensagem.\nExemplo: ${PREFIX}hide-tag bom dia`);
    }

    const { participants } = await socket.groupMetadata(remoteJid);
    const mentions = participants.map(({ id }) => id);

    await sendText(fullArgs.trim(), mentions);
  },
};
