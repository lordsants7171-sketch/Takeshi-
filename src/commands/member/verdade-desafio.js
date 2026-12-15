import * as J from "../../utils/jogos.js";
import { VERDADES, DESAFIOS } from "../../utils/dados-jogos.js";

const idDe = (p) => p.lid || p.numero || p.jid;

export default {
  name: "verdade-ou-desafio",
  description: "Verdade ou desafio: o bot sorteia quem escolhe",
  commands: ["verdade-ou-desafio", "verdade", "desafio"],
  usage: `${J.PREFIX}verdade-ou-desafio | ${J.PREFIX}verdade | ${J.PREFIX}desafio`,
  handle: async (c) => {
    const { P, cmd } = J.ler(c), jid = c.remoteJid, mapa = J.partidas.vod;

    // ---------- sorteia a próxima pessoa ----------
    if (cmd === "verdadeoudesafio") {
      const todos = await J.participantes(c);
      if (!todos.length) return c.sendReply("❌ Não consegui ver os participantes do grupo.");
      const anterior = mapa.get(jid) && mapa.get(jid).ultimo;
      const candidatos = todos.length > 1 ? todos.filter((p) => idDe(p) !== anterior) : todos;
      const vez = J.sortear(candidatos);
      mapa.set(jid, { vez, fase: "escolha", ultimo: idDe(vez), t: Date.now() });
      return J.opcoes(c, `🎭 *VERDADE OU DESAFIO*\n\n${J.tag(vez)}, o bot te sorteou!\nO que você escolhe?`, [
        { title: "🧠 Verdade", description: "Responder uma pergunta", id: P + "verdade" },
        { title: "🔥 Desafio", description: "Cumprir um desafio", id: P + "desafio" },
      ], [vez.jid]);
    }

    // ---------- a pessoa sorteada escolhe ----------
    const est = mapa.get(jid), eu = J.jogador(c);
    if (!est || est.fase !== "escolha") return c.sendReply(`ℹ️ Ninguém está escolhendo agora. Comece com ${P}verdade-ou-desafio`);
    if (!J.mesma(est.vez, eu)) return J.falar(c.socket, jid, `🚫 Quem escolhe agora é ${J.tag(est.vez)}.`, [est.vez.jid]);
    est.fase = "resposta"; est.t = Date.now();
    const final = `\n\nQuando terminar, qualquer um use ${P}verdade-ou-desafio para sortear a próxima pessoa.`;
    if (cmd === "verdade") {
      return J.falar(c.socket, jid, `🧠 *VERDADE* para ${J.tag(eu)}:\n\n❓ ${J.proximo("verdade:" + jid, VERDADES)}\n\nResponda com sinceridade!${final}`, [eu.jid]);
    }
    return J.falar(c.socket, jid, `🔥 *DESAFIO* para ${J.tag(eu)}:\n\n🎯 ${J.proximo("desafio:" + jid, DESAFIOS)}\n\nVale cumprir!${final}`, [eu.jid]);
  },
};
// FIM verdade-desafio.js
