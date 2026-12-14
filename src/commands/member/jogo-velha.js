import * as J from "../../utils/jogos.js";
import { ehDonoBot, idsDoRemetente } from "../../utils/donos.js";

export default {
  name: "reset-jdv",
  description: "Dono do bot: reseta o jogo da velha (ou o jogo da forca) do grupo",
  commands: ["reset-jdv", "reset-jgdf"],
  usage: `${J.PREFIX}reset-jdv | ${J.PREFIX}reset-jgdf   (acrescente "todos" para limpar todos os grupos)`,
  handle: async (c) => {
    const { cmd, resto } = J.ler(c);
    if (!ehDonoBot(idsDoRemetente(c))) return c.sendReply("🚫 Só o dono do bot pode usar esse comando.");
    const todos = J.sem(resto) === "todos";
    if (cmd === "resetjdv") {
      const n = J.resetar("jdv", c.remoteJid, todos);
      return c.sendReply(n ? `🔄 Jogo da velha resetado${todos ? " em todos os grupos" : " neste grupo"}.` : "ℹ️ Não havia jogo da velha em andamento.");
    }
    const n = J.resetar("forca", c.remoteJid, todos);
    return c.sendReply(n ? `🔄 Jogo da forca resetado${todos ? " em todos os grupos" : " neste grupo"}.` : "ℹ️ Não havia jogo da forca em andamento.");
  },
};
// FIM reset-jogos.js