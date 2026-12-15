import * as J from "../../utils/jogos.js";
import { FORCA } from "../../utils/dados-palavras.js";

function boneco(e) {
  const L = [
    "  +---+", "  |   |",
    `  ${e > 0 ? "O" : " "}   |`,
    ` ${e > 2 ? "/" : " "}${e > 1 ? "|" : " "}${e > 3 ? "\\" : " "}  |`,
    ` ${e > 4 ? "/" : " "} ${e > 5 ? "\\" : " "}  |`,
    "      |", "=========",
  ];
  return "```\n" + L.join("\n") + "\n```";
}
const mostrarPalavra = (est) => [...est.palavra].map((l) => (est.letras.has(l) ? l : "_")).join(" ");
async function mostrar(c, est, titulo) {
  const P = c.prefix || J.PREFIX;
  await J.falar(c.socket, c.remoteJid, `${titulo}\n🎯 Tema: *${est.tema}*\n\n${boneco(est.erros.length)}\n\n${mostrarPalavra(est)}\n\n❌ Erros (${est.erros.length}/6): ${est.erros.join(" ") || "nenhum"}\nUse ${P}forca <letra> ou ${P}forca <palavra>`);
}
const temaDe = (texto) => Object.keys(FORCA).find((t) => J.norm(t) === J.norm(texto));

export default {
  name: "jogodaforca",
  description: "Jogo da forca com vários temas (todo o grupo joga junto)",
  commands: ["jogodaforca", "forca"],
  usage: `${J.PREFIX}jogodaforca [tema] | ${J.PREFIX}forca <letra ou palavra>`,
  handle: async (c) => {
    const { P, cmd, resto } = J.ler(c), jid = c.remoteJid, mapa = J.partidas.forca;

    if (cmd === "jogodaforca") {
      const atual = mapa.get(jid);
      if (atual && Date.now() - atual.t < 30 * 60 * 1000) return mostrar(c, atual, "🎯 *JOGO DA FORCA* (já em andamento)");
      let tema = null;
      if (resto) {
        tema = temaDe(resto);
        if (!tema) return c.sendReply(`❌ Tema não encontrado.\nTemas: ${Object.keys(FORCA).join(", ")}\nEx: ${P}jogodaforca animais`);
      } else tema = J.sortear(Object.keys(FORCA));
      const est = { tema, palavra: J.proximo("forca:" + tema, FORCA[tema]), letras: new Set(), erros: [], t: Date.now() };
      mapa.set(jid, est);
      return mostrar(c, est, "🎯 *JOGO DA FORCA* começou!");
    }

    // ---------- palpite: /forca <letra ou palavra> ----------
    const est = mapa.get(jid);
    if (!est) return c.sendReply(`ℹ️ Não há forca em andamento. Comece com ${P}jogodaforca`);
    const eu = J.jogador(c), tentativa = J.norm(resto).replace(/ /g, "").toUpperCase();
    if (!tentativa) return c.sendReply(`Use: ${P}forca <letra> ou ${P}forca <palavra>`);
    est.t = Date.now();
    const fim = async (texto) => { mapa.delete(jid); return J.falar(c.socket, jid, texto, [eu.jid]); };

    if (tentativa.length === 1) {
      if (est.letras.has(tentativa) || est.erros.includes(tentativa)) return c.sendReply("↩️ Essa letra já foi tentada.");
      if (est.palavra.includes(tentativa)) {
        est.letras.add(tentativa);
        if ([...est.palavra].every((l) => est.letras.has(l))) return fim(`🎉 ${J.tag(eu)} completou a palavra: *${est.palavra}*!\n\n${boneco(est.erros.length)}`);
      } else est.erros.push(tentativa);
    } else if (tentativa === est.palavra) {
      return fim(`🎉 ${J.tag(eu)} acertou a palavra: *${est.palavra}*!\n\n${boneco(est.erros.length)}`);
    } else est.erros.push(tentativa.slice(0, 8));

    if (est.erros.length >= 6) return fim(`💀 *Enforcado!* A palavra era *${est.palavra}*.\n\n${boneco(6)}`);
    await mostrar(c, est, "🎯 *JOGO DA FORCA*");
  },
};
// FIM forca.js
