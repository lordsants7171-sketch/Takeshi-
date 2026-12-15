import * as J from "../../utils/jogos.js";
import { EU_NUNCA, VAB } from "../../utils/dados-jogos.js";

export default {
  name: "eu-nunca",
  description: "Enquetes de 'Eu nunca' (já/nunca) e 'Você prefere' (vab)",
  commands: ["eu-nunca", "vab"],
  usage: `${J.PREFIX}eu-nunca | ${J.PREFIX}vab`,
  handle: async (c) => {
    const { cmd } = J.ler(c), jid = c.remoteJid;
    if (cmd === "eununca") {
      const frase = J.proximo("eununca:" + jid, EU_NUNCA);
      return J.enquete(c.socket, jid, `🙈 EU NUNCA...\n\nEu nunca ${frase}`, ["🙋 Eu já", "🙅 Eu nunca"]);
    }
    const [a, b] = J.proximo("vab:" + jid, VAB);
    return J.enquete(c.socket, jid, "🤔 VOCÊ PREFERE...?", [`🅰️ ${a}`, `🅱️ ${b}`]);
  },
};
// FIM enquetes.js
