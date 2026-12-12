
import { partidas } from "../member/jogos.js";

export default {
  name: "reset-jogos",
  description: "Reinicia jogos do grupo",
  commands: ["reset-jdv", "reset-jgdf"],
  usage: "/reset-jdv ou /reset-jgdf",

  handle: async (c) => {
    const cmd = String(c.commandName || "").toLowerCase();
    const grupo = c.remoteJid;

    const nomes = cmd === "reset-jdv"
      ? ["jdv"]
      : ["forca"];

    let removidas = 0;

    for (const nome of nomes) {
      const id = `${grupo}:${nome}`;
      const partida = partidas.get(id);

      if (partida?.timer) clearTimeout(partida.timer);

      if (partidas.delete(id)) removidas++;
    }

    if (removidas) {
      return c.sendReply("✅ Jogo reiniciado com sucesso!");
    }

    return c.sendReply("ℹ️ Não existe partida desse jogo ativa neste grupo.");
  }
};
