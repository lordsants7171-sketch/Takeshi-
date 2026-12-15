import * as J from "../../utils/jogos.js";
import { QUIZ } from "../../utils/dados-jogos.js";

const NUM = ["1️⃣", "2️⃣", "3️⃣", "4️⃣"];
function texto(est, P, titulo) {
  return `${titulo}\n\n❓ *${est.p}*\n\n${est.ops.map((o, i) => `${NUM[i]} ${o}`).join("\n")}\n\n⏱️ 45 segundos! Responda com ${P}quiz <1-4>`;
}

export default {
  name: "quiz",
  description: "Quiz de perguntas e respostas: o primeiro a acertar ganha",
  commands: ["quiz"],
  usage: `${J.PREFIX}quiz | ${J.PREFIX}quiz <1-4>`,
  handle: async (c) => {
    const { P, resto } = J.ler(c), jid = c.remoteJid, mapa = J.partidas.quiz;
    const est = mapa.get(jid), arg = J.sem(resto);

    // ---------- resposta: /quiz 2 (ou a, b, c, d) ----------
    if (est && /^[1-4a-d]$/.test(arg)) {
      const eu = J.jogador(c), id = eu.lid || eu.numero || eu.jid;
      if (est.tentou.has(id)) return c.sendReply("✋ Você já respondeu essa pergunta.");
      est.tentou.add(id);
      const escolha = /\d/.test(arg) ? parseInt(arg) - 1 : "abcd".indexOf(arg);
      if (escolha === est.certa) {
        clearTimeout(est.timer); mapa.delete(jid);
        return J.falar(c.socket, jid, `🏆 ${J.tag(eu)} acertou! A resposta é *${est.ops[est.certa]}*.\n\nPróxima pergunta: ${P}quiz`, [eu.jid]);
      }
      return J.falar(c.socket, jid, `❌ ${J.tag(eu)} errou! Quem mais arrisca?`, [eu.jid]);
    }
    if (!est && /^[1-4a-d]$/.test(arg)) return c.sendReply(`ℹ️ Não há pergunta aberta. Peça uma com ${P}quiz`);

    // ---------- nova pergunta (ou repete a que está aberta) ----------
    if (est) return J.falar(c.socket, jid, texto(est, P, "❓ *QUIZ* (pergunta em aberto)"));
    const [pergunta, certa, ...erradas] = J.proximo("quiz:" + jid, QUIZ);
    const ops = J.embaralhar([certa, ...erradas]);
    const novo = { p: pergunta, ops, certa: ops.indexOf(certa), tentou: new Set(), timer: null };
    novo.timer = setTimeout(() => {
      if (mapa.get(jid) !== novo) return;
      mapa.delete(jid);
      J.falar(c.socket, jid, `⏰ *Tempo esgotado!* A resposta era *${ops[novo.certa]}*.\n\nOutra pergunta: ${P}quiz`).catch(() => {});
    }, 45000 * J.tempo.escala);
    if (novo.timer.unref) novo.timer.unref();
    mapa.set(jid, novo);
    await J.falar(c.socket, jid, texto(novo, P, "🧠 *QUIZ*"));
  },
};
// FIM quiz.js
