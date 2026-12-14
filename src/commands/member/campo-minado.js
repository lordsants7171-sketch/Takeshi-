import * as J from "../../utils/jogos.js";

const N = 5, MINAS = 5;
const LETRAS = ["🇦", "🇧", "🇨", "🇩", "🇪"];
const NUM = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣"];

function vizinhos(i) {
  const r = Math.floor(i / N), col = i % N, out = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue;
    const rr = r + dr, cc = col + dc;
    if (rr >= 0 && rr < N && cc >= 0 && cc < N) out.push(rr * N + cc);
  }
  return out;
}
const contar = (est, i) => vizinhos(i).filter((v) => est.minas.has(v)).length;
function gerarMinas(est, primeira) { // a primeira jogada nunca cai numa mina
  const proibidos = new Set([primeira, ...vizinhos(primeira)]);
  const livres = J.embaralhar([...Array(N * N).keys()].filter((i) => !proibidos.has(i)));
  est.minas = new Set(livres.slice(0, MINAS));
}
function abrir(est, inicio) {
  const fila = [inicio];
  while (fila.length) {
    const x = fila.pop();
    if (est.abertas.has(x)) continue;
    est.abertas.add(x);
    if (contar(est, x) === 0) for (const v of vizinhos(x)) if (!est.abertas.has(v)) fila.push(v);
  }
}
function desenhar(est, fim, explodiu) {
  const linhas = ["⬛ " + LETRAS.join(" ")];
  for (let r = 0; r < N; r++) {
    const cel = [];
    for (let col = 0; col < N; col++) {
      const i = r * N + col;
      if (est.abertas.has(i)) { const n = contar(est, i); cel.push(n === 0 ? "⬜" : NUM[n - 1]); }
      else if (fim && est.minas && est.minas.has(i)) cel.push(i === explodiu ? "💥" : "💣");
      else cel.push("⬛");
    }
    linhas.push(NUM[r] + " " + cel.join(" "));
  }
  return linhas.join("\n");
}
async function mostrar(c, est, titulo) {
  const P = c.prefix || J.PREFIX, vez = [est.a, est.b][est.vez];
  await J.falar(c.socket, c.remoteJid, `${titulo}\n${J.tag(est.a)} x ${J.tag(est.b)}  |  💣 ${MINAS} minas escondidas\n\n${desenhar(est)}\n\n👉 Vez de ${J.tag(vez)}\nAbra uma casa com ${P}cm <coluna+linha>, ex: ${P}cm B3`, [est.a.jid, est.b.jid]);
}
const CFG = {
  mapa: "cm", nome: "Campo Minado", comando: "campo-minado", aceitar: "aceitar-cm", recusar: "recusar-cm",
  iniciar: async (c, est) => { est.minas = null; est.abertas = new Set(); est.vez = 0; await mostrar(c, est, "💣 *CAMPO MINADO* começou!"); },
};

export default {
  name: "campo-minado",
  description: "Campo minado entre duas pessoas do grupo (quem pisar na mina perde)",
  commands: ["campo-minado", "aceitar-cm", "recusar-cm", "cm"],
  usage: `${J.PREFIX}campo-minado @pessoa | ${J.PREFIX}aceitar-cm | ${J.PREFIX}recusar-cm | ${J.PREFIX}cm B3`,
  handle: async (c) => {
    const { P, cmd, resto } = J.ler(c);
    if (cmd === "campominado") return J.desafiar(c, CFG);
    if (cmd === "aceitarcm") return J.responderConvite(c, CFG, true);
    if (cmd === "recusarcm") return J.responderConvite(c, CFG, false);

    // ---------- jogada: /cm B3 ----------
    const est = J.partidas.cm.get(c.remoteJid);
    if (!est || est.fase !== "jogando") return c.sendReply(`ℹ️ Não há campo minado em andamento. Desafie alguém com ${P}campo-minado @pessoa`);
    const eu = J.jogador(c), jogadores = [est.a, est.b];
    if (!J.mesma(jogadores[est.vez], eu)) {
      if (J.mesma(jogadores[1 - est.vez], eu)) return c.sendReply("✋ Calma, ainda não é a sua vez.");
      return c.sendReply("🚫 Você não está jogando essa partida.");
    }
    const m = resto.toUpperCase().replace(/\s+/g, "").match(/^([A-E])([1-5])$/);
    if (!m) return c.sendReply(`Escolha uma casa de A1 até E5. Ex: ${P}cm B3`);
    const i = (parseInt(m[2]) - 1) * N + "ABCDE".indexOf(m[1]);
    if (est.abertas.has(i)) return c.sendReply("❌ Essa casa já está aberta. Escolha outra.");
    if (!est.minas) gerarMinas(est, i);
    est.t = Date.now();

    if (est.minas.has(i)) {
      J.partidas.cm.delete(c.remoteJid);
      return J.falar(c.socket, c.remoteJid, `💥 *BOOM!* ${J.tag(eu)} pisou numa mina!\n\n${desenhar(est, true, i)}\n\n🏆 ${J.tag(jogadores[1 - est.vez])} venceu!`, [est.a.jid, est.b.jid]);
    }
    abrir(est, i);
    if (est.abertas.size >= N * N - MINAS) {
      J.partidas.cm.delete(c.remoteJid);
      return J.falar(c.socket, c.remoteJid, `🎉 *CAMPO LIMPO!* Vocês abriram todas as casas seguras.\n\n${desenhar(est, true, -1)}\n\n🤝 Empate!`, [est.a.jid, est.b.jid]);
    }
    est.vez = 1 - est.vez;
    await mostrar(c, est, "💣 *CAMPO MINADO*");
  },
};
// FIM campo-minado.js