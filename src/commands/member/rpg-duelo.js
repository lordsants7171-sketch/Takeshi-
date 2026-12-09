import * as R from "../../utils/rpg.js";
const { defineCommand, PREFIX, money, fmtTime, rnd, stats, bar, norm } = R;
const EXPIRA = 2 * 60 * 1000;
const APOSTA_MIN = 10;

// Lê a aposta: 500, 1.000, 2k, 1,5k, "tudo". Ignora a menção (@pessoa).
function lerAposta(words) {
  const resto = words.filter((w) => !w.startsWith("@"));
  if (!resto.length) return { bet: 0 };
  for (const w of resto) {
    const t = norm(w).replace(/\./g, "").replace(",", ".");
    if (t === "tudo" || t === "all") return { bet: "tudo" };
    const m = t.match(/^(\d+(?:\.\d+)?)(k|mil)?$/);
    if (m) return { bet: Math.floor(parseFloat(m[1]) * (m[2] ? 1000 : 1)) };
  }
  return { invalido: true };
}

function sim(a, b) {
  const S = [stats(a), stats(b)], H = [a.hp, b.hp], N = [a.nome, b.nome], C = [0, 0], log = [];
  let i = Math.random() < 0.5 ? 0 : 1, rounds = 0;
  while (H[0] > 0 && H[1] > 0 && rounds < 60) {
    rounds++; const j = 1 - i, at = S[i], df = S[j]; C[i]++;
    let d = at.atk * rnd(0.85, 1.15) + at.petAtk * 0.5, tag = "";
    if (C[i] % 3 === 0) { d *= 1.8; tag = ` ✨${at.cl.hab === "—" ? "Golpe Forte" : at.cl.hab}`; }
    if (Math.random() < 0.1) { d *= 1.6; tag += " 💥CRÍTICO"; }
    d = Math.max(1, Math.round(d - df.def * 0.5)); H[j] -= d;
    log.push(`${N[i]} causou ${d}${tag}`); i = j;
  }
  const w = H[0] > 0 && H[1] <= 0 ? 0 : H[1] > 0 && H[0] <= 0 ? 1 : (H[0] / S[0].maxHp >= H[1] / S[1].maxHp ? 0 : 1);
  return { w, H, S, log, rounds };
}

export default defineCommand(
  {
    name: "duelo", description: "Duelo contra outro membro com aposta em dinheiro",
    commands: ["duelo", "aceitar-duelo", "recusar-duelo"],
    usage: `${PREFIX}duelo @pessoa 500 | ${PREFIX}duelo @pessoa tudo | ${PREFIX}aceitar-duelo | ${PREFIX}recusar-duelo`,
  },
  async (x) => {
    const D = (R.db.duelos ??= {}), u = x.u, tag = (j) => "@" + j.split("@")[0];

    if (x.cmd === "duelo") {
      if (!x.target) return x.reply(`⚔️ Marque alguém ou responda a mensagem da pessoa.\nEx: ${PREFIX}duelo @pessoa 500\nSem aposta: ${PREFIX}duelo @pessoa\nTudo que puder: ${PREFIX}duelo @pessoa tudo`);
      if (x.target === x.uid) return x.reply("🤨 Você não pode duelar consigo mesmo.");
      const v = R.userIfExists(x.target); if (!v) return x.reply("⚔️ Essa pessoa ainda não joga o RPG.");

      const l = lerAposta(x.words);
      if (l.invalido) return x.reply(`💸 Valor da aposta inválido.\nEx: ${PREFIX}duelo @pessoa 500 (ou 1.000, 2k, tudo)`);
      let bet = l.bet === "tudo" ? Math.min(u.saldo, v.saldo) : l.bet;
      if (bet > 0 && bet < APOSTA_MIN) return x.reply(`💸 A aposta mínima é ${money(APOSTA_MIN)}.`);
      if (bet > u.saldo) return x.reply(`💸 Você não tem ${money(bet)}. Seu saldo: ${money(u.saldo)}.`);
      if (bet > v.saldo) return x.reply(`💸 ${v.nome} só tem ${money(v.saldo)}. Aposte até esse valor.`);
      if (u.hp < stats(u).maxHp * 0.4) return x.reply("🩸 Seu HP está baixo demais para duelar (mínimo 40%).");
      const left = R.cd(u, "duelo", 5 * 60 * 1000);
      if (left) return x.reply(`⏳ Espere ${fmtTime(left)} para desafiar de novo.`);

      D[x.target] = { de: x.uid, bet, t: Date.now() };
      return x.say(`⚔️ ${tag(x.target)}, *${u.nome}* te desafiou para um duelo!\n💰 Aposta: ${bet ? money(bet) + " (quem ganhar leva)" : "sem aposta"}\n\nResponda com ${PREFIX}aceitar-duelo ou ${PREFIX}recusar-duelo (2 min)`, [x.target]);
    }

    const d = D[x.uid];
    if (!d || Date.now() - d.t > EXPIRA) { delete D[x.uid]; return x.reply("⚔️ Você não tem nenhum desafio pendente."); }
    const a = R.userIfExists(d.de), b = u;
    if (x.cmd === "recusar-duelo") { delete D[x.uid]; return x.say(`🏳️ ${b.nome} recusou o duelo de ${tag(d.de)}.`, [d.de]); }

    if (!a) { delete D[x.uid]; return x.reply("⚔️ O desafiante não existe mais."); }
    if (a.saldo < d.bet) { delete D[x.uid]; return x.reply(`💸 Duelo cancelado: ${a.nome} não tem mais ${money(d.bet)}.`); }
    if (b.saldo < d.bet) return x.reply(`💸 Você precisa de ${money(d.bet)} para aceitar. Seu saldo: ${money(b.saldo)}.`);
    if (a.hp < stats(a).maxHp * 0.4) { delete D[x.uid]; return x.reply(`🩸 Duelo cancelado: ${a.nome} está com HP baixo demais.`); }
    if (b.hp < stats(b).maxHp * 0.4) return x.reply("🩸 Seu HP está baixo demais para duelar (mínimo 40%). Use um elixir ou recuse.");
    delete D[x.uid];

    const r = sim(a, b), W = r.w === 0 ? a : b, L = r.w === 0 ? b : a, wi = r.w, li = 1 - r.w;
    const shown = r.log.length > 6 ? [...r.log.slice(0, 3), "...", ...r.log.slice(-3)] : r.log;
    W.hp = Math.max(1, r.H[wi]); L.hp = Math.max(1, Math.ceil(r.S[li].maxHp * 0.15));
    if (d.bet) { W.saldo += d.bet; L.saldo -= d.bet; }
    const upW = R.addXp(W, 60); R.addXp(L, 15);
    return x.say(`⚔️ *DUELO!* ${a.nome} vs ${b.nome}\n\n${shown.join("\n")}\n\n🏆 *${W.nome} venceu* em ${r.rounds} rodadas!${d.bet ? `\n💰 ${W.nome} ganhou ${money(d.bet)} de ${L.nome}` : ""}\n+60 XP para o vencedor, +15 XP para o perdedor${upW}\n❤️ ${W.nome}: ${bar(W.hp, r.S[wi].maxHp)} ${W.hp}/${r.S[wi].maxHp}`, [d.de, x.uid]);
  }
);