import * as J from "../../utils/jogos.js";

const N = 5, TAMANHOS = [3, 2, 2];
const LETRAS = ["🇦", "🇧", "🇨", "🇩", "🇪"];
const NUM = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣"];

function posicionar() { // o bot esconde a frota de cada jogador
  for (;;) {
    const ocupadas = new Set(), navios = [];
    let ok = true;
    for (const tam of TAMANHOS) {
      let achou = false;
      for (let t = 0; t < 80 && !achou; t++) {
        const h = Math.random() < 0.5, r = Math.floor(Math.random() * N), c0 = Math.floor(Math.random() * N);
        if ((h ? c0 : r) + tam > N) continue;
        const cel = [];
        for (let k = 0; k < tam; k++) cel.push(h ? r * N + c0 + k : (r + k) * N + c0);
        if (cel.some((x) => ocupadas.has(x))) continue;
        cel.forEach((x) => ocupadas.add(x));
        navios.push({ cel: new Set(cel), acertos: new Set() });
        achou = true;
      }
      if (!achou) { ok = false; break; }
    }
    if (ok) return navios;
  }
}
// grade de quem RECEBEU os tiros (sem mostrar os navios, a não ser no fim)
function desenhar(est, k, fim) {
  const linhas = ["⬛ " + LETRAS.join(" ")];
  for (let r = 0; r < N; r++) {
    const cel = [];
    for (let col = 0; col < N; col++) {
      const i = r * N + col, tiro = est.tiros[k].get(i);
      if (tiro === "acerto") cel.push("💥");
      else if (tiro === "agua") cel.push("⚪");
      else if (fim && est.naves[k].some((n) => n.cel.has(i))) cel.push("🚢");
      else cel.push("🌊");
    }
    linhas.push(NUM[r] + " " + cel.join(" "));
  }
  return linhas.join("\n");
}
const todosAfundados = (naves) => naves.every((n) => n.acertos.size === n.cel.size);
const jogadoresDe = (est) => [est.a, est.b];

async function mostrar(c, est, titulo, resultado) {
  const P = c.prefix || J.PREFIX, [a, b] = jogadoresDe(est), alvo = 1 - est.vez;
  await J.falar(c.socket, c.remoteJid, `${titulo}\n${resultado ? resultado + "\n" : ""}\n🌊 Mar de ${J.tag(jogadoresDe(est)[alvo])}:\n${desenhar(est, alvo, false)}\n\n👉 Vez de ${J.tag(jogadoresDe(est)[est.vez])} atirar\nUse ${P}bn <coluna+linha>, ex: ${P}bn C2`, [a.jid, b.jid]);
}
const CFG = {
  mapa: "bn", nome: "Batalha Naval", comando: "batalha-narval", aceitar: "aceitar-bn", recusar: "recusar-bn",
  iniciar: async (c, est) => {
    est.naves = [posicionar(), posicionar()]; est.tiros = [new Map(), new Map()]; est.vez = 0;
    await J.falar(c.socket, c.remoteJid, `🚢 *BATALHA NAVAL* começou!\n${J.tag(est.a)} x ${J.tag(est.b)}\nCada um tem 3 navios (3, 2 e 2 casas) escondidos num mar 5x5.`, [est.a.jid, est.b.jid]);
    // o jogador "vez" atira no mar do outro; mostramos o mar de quem vai receber
    await mostrar(c, est, "🌊 *Mapa de tiros*", "");
  },
};

export default {
  name: "batalha-narval",
  description: "Batalha naval entre duas pessoas do grupo",
  commands: ["batalha-narval", "batalha-naval", "aceitar-bn", "recusar-bn", "bn"],
  usage: `${J.PREFIX}batalha-narval @pessoa | ${J.PREFIX}aceitar-bn | ${J.PREFIX}recusar-bn | ${J.PREFIX}bn C2`,
  handle: async (c) => {
    const { P, cmd, resto } = J.ler(c);
    if (cmd === "batalhanarval" || cmd === "batalhanaval") return J.desafiar(c, CFG);
    if (cmd === "aceitarbn") return J.responderConvite(c, CFG, true);
    if (cmd === "recusarbn") return J.responderConvite(c, CFG, false);

    // ---------- tiro: /bn C2 ----------
    const est = J.partidas.bn.get(c.remoteJid);
    if (!est || est.fase !== "jogando") return c.sendReply(`ℹ️ Não há batalha naval em andamento. Desafie alguém com ${P}batalha-narval @pessoa`);
    const eu = J.jogador(c), jogadores = jogadoresDe(est);
    if (!J.mesma(jogadores[est.vez], eu)) {
      if (J.mesma(jogadores[1 - est.vez], eu)) return c.sendReply("✋ Calma, ainda não é a sua vez de atirar.");
      return c.sendReply("🚫 Você não está jogando essa partida.");
    }
    const m = resto.toUpperCase().replace(/\s+/g, "").match(/^([A-E])([1-5])$/);
    if (!m) return c.sendReply(`Escolha uma casa de A1 até E5. Ex: ${P}bn C2`);
    const i = (parseInt(m[2]) - 1) * N + "ABCDE".indexOf(m[1]), alvo = 1 - est.vez;
    if (est.tiros[alvo].has(i)) return c.sendReply("❌ Você já atirou aí. Escolha outra casa.");
    est.t = Date.now();

    const navio = est.naves[alvo].find((n) => n.cel.has(i));
    let resultado = "🌊 Água! Errou.";
    if (navio) {
      est.tiros[alvo].set(i, "acerto"); navio.acertos.add(i);
      resultado = navio.acertos.size === navio.cel.size ? `🔥 *AFUNDOU* um navio de ${navio.cel.size} casas!` : "💥 *ACERTOU* um navio!";
    } else est.tiros[alvo].set(i, "agua");

    if (todosAfundados(est.naves[alvo])) {
      J.partidas.bn.delete(c.remoteJid);
      return J.falar(c.socket, c.remoteJid, `${resultado}\n\n🏆 *FIM DE JOGO!* ${J.tag(eu)} afundou toda a frota de ${J.tag(jogadores[alvo])}!\n\n🌊 Mar de ${J.tag(jogadores[alvo])}:\n${desenhar(est, alvo, true)}`, [est.a.jid, est.b.jid]);
    }
    est.vez = alvo; // a vez passa para o outro, que atira no mar de quem acabou de atirar
    await mostrar(c, est, "🚢 *BATALHA NAVAL*", resultado);
  },
};
// FIM batalha-naval.js