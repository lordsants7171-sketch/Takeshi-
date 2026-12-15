import * as J from "../../utils/jogos.js";
import * as R from "../../utils/rodadas.js";
import { GARTIC, MUSICAS } from "../../utils/dados-palavras.js";

const tracos = (t) => t.split(" ").map((p) => [...p].map(() => "_").join(" ")).join("   ");
const JOGOS = {
  gartic: {
    tipo: "gartic", titulo: "🎨 GARTIC", comando: "gartic", itens: GARTIC,
    montar: (it, n, P) => `🎨 *GARTIC* — rodada ${n}\n📂 Categoria: ${it.cat}\n\n${it.desenho}\n\n🔤 ${tracos(it.resp[0])}\n⏱️ 1 minuto! Responda com ${P}gartic <resposta>`,
  },
  musica: {
    tipo: "musica", titulo: "🎵 ADIVINHE A MÚSICA", comando: "adivinhe-musica", itens: MUSICAS,
    montar: (it, n, P) => `🎵 *ADIVINHE A MÚSICA* — rodada ${n}\n\n${it.emojis}\n\n🔤 ${tracos(it.resp[0])}\n⏱️ 1 minuto! Responda com ${P}adivinhe-musica <nome da música>`,
  },
};

export default {
  name: "gartic",
  description: "Gartic (adivinhe o desenho em emoji) e Adivinhe a música — 1 minuto por rodada",
  commands: ["gartic", "adivinhe-musica"],
  usage: `${J.PREFIX}gartic 1 | ${J.PREFIX}gartic 0 | ${J.PREFIX}gartic <resposta>   (igual para ${J.PREFIX}adivinhe-musica)`,
  handle: async (c) => {
    const { P, cmd, resto } = J.ler(c), jid = c.remoteJid;
    const j = cmd === "gartic" ? JOGOS.gartic : JOGOS.musica, arg = J.sem(resto);

    if (["1", "on", "ligar"].includes(arg)) {
      if (R.ativo(j.tipo, jid)) return c.sendReply(`ℹ️ O ${j.titulo} já está ligado. Responda com ${P}${j.comando} <resposta>`);
      await c.sendReply(`🟢 *${j.titulo} ligado!* Errou, acertou ou passou 1 minuto: vem a próxima rodada.\nPara desligar: ${P}${j.comando} 0`);
      return R.iniciar({ tipo: j.tipo, socket: c.socket, jid, itens: j.itens, tempoMs: 60000, montar: (it, n) => j.montar(it, n, P) });
    }
    if (["0", "off", "desligar"].includes(arg)) {
      const r = R.parar(j.tipo, jid);
      if (!r) return c.sendReply(`ℹ️ O ${j.titulo} não estava ligado.`);
      return J.falar(c.socket, jid, `🏁 *${j.titulo} encerrado!* (${r.rodadas} rodada(s))\n\n🏆 Ranking:\n${r.texto}`, r.mencoes);
    }
    if (!resto) return c.sendReply(`${j.titulo}: ${R.ativo(j.tipo, jid) ? "🟢 ligado" : "🔴 desligado"}\nLigar: ${P}${j.comando} 1  |  Desligar: ${P}${j.comando} 0\nResponder: ${P}${j.comando} <resposta>`);
    if (!(await R.responder(c, j.tipo, resto))) return c.sendReply(`🔴 O ${j.titulo} está desligado. Ligue com ${P}${j.comando} 1`);
  },
};
// FIM jogos-rodadas.js
