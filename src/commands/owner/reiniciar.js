
import { ehDonoBot, idsDoRemetente } from "../../utils/donos.js";

export default {
  name: "reiniciar",
  description: "Reinicia o bot pelo Termux",
  commands: ["reiniciar"],
  usage: "/reiniciar",

  handle: async (c) => {
    const eu = idsDoRemetente(c);

    if (!ehDonoBot(eu)) {
      return c.sendReply("🚫 Apenas o dono do bot pode usar este comando.");
    }

    await c.sendReply(
      "🔄 *REINICIANDO TAKESHI BOT*\n\n" +
      "O bot será encerrado agora e iniciado novamente em 15 segundos.\n" +
      "Aguarde..."
    );

    setTimeout(() => {
      console.log("[TAKESHI] Reinicialização solicitada pelo dono.");
      process.exit(0);
    }, 2000);
  },
};
