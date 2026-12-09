import * as R from "../../utils/rpg.js";
const { defineCommand, PREFIX, money, ri, pick, norm } = R;
const VERMELHOS = [1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];
const MIN = 10, MAX = 10000;

export default defineCommand(
  {
    name: "apostas-rpg", description: "Roleta, dado e cassino",
    commands: ["roleta", "dado", "cassino"],
    usage: `${PREFIX}roleta 100 vermelho | ${PREFIX}dado 100 | ${PREFIX}cassino 100`,
  },
  async (x) => {
    const u = x.u, raw = norm(x.words[0]);
    const bet = raw === "tudo" || raw === "all" ? Math.min(u.saldo, MAX) : parseInt(raw);
    if (!bet || bet < MIN || bet > MAX) return x.reply(`🎲 Aposta inválida. Use ${PREFIX}${x.cmd} <valor> (mín ${MIN}, máx ${MAX}).`);
    if (bet > u.saldo) return x.reply(`💸 Saldo insuficiente (${money(u.saldo)}).`);

    if (x.cmd === "roleta") {
      const esc = norm(x.words[1]);
      const cores = { vermelho: "vermelho", preto: "preto", verde: "verde" };
      const num = /^\d+$/.test(esc) ? parseInt(esc) : null;
      if (!cores[esc] && !(num >= 0 && num <= 36)) return x.reply(`🎡 Escolha: vermelho, preto, verde ou um número de 0 a 36.\nEx: ${PREFIX}roleta 100 vermelho`);
      const n = ri(0, 36), cor = n === 0 ? "verde" : VERMELHOS.includes(n) ? "vermelho" : "preto";
      const emoji = { vermelho: "🔴", preto: "⚫", verde: "🟢" }[cor];
      let mult = 0;
      if (num !== null && num === n) mult = 36; else if (cores[esc] === cor) mult = cor === "verde" ? 14 : 2;
      u.saldo -= bet; u.saldo += bet * mult;
      return x.reply(`🎡 Caiu *${emoji} ${n}*\n${mult ? `✅ Você ganhou ${money(bet * mult - bet)}!` : `❌ Você perdeu ${money(bet)}.`}\n💳 Saldo: ${money(u.saldo)}`);
    }
    if (x.cmd === "dado") {
      const a = ri(1, 6) + ri(1, 6), b = ri(1, 6) + ri(1, 6);
      let r; if (a > b) { u.saldo += bet; r = `✅ Você ganhou ${money(bet)}!`; } else if (a < b) { u.saldo -= bet; r = `❌ Você perdeu ${money(bet)}.`; } else r = "🤝 Empate! Aposta devolvida.";
      return x.reply(`🎲 Você: *${a}* | Banca: *${b}*\n${r}\n💳 Saldo: ${money(u.saldo)}`);
    }
    // cassino
    const S = ["🍒", "🍋", "🔔", "⭐", "💎", "7️⃣"];
    const r = [pick(S), pick(S), pick(S)], iguais = new Set(r).size;
    let mult = 0; if (iguais === 1) mult = r[0] === "7️⃣" ? 10 : 5; else if (iguais === 2) mult = 1.5;
    const ganho = Math.floor(bet * mult); u.saldo = u.saldo - bet + ganho;
    return x.reply(`🎰 | ${r.join(" | ")} |\n${mult ? (iguais === 1 ? `🎉 JACKPOT! ` : "") + `✅ Você ganhou ${money(ganho - bet)}!` : `❌ Você perdeu ${money(bet)}.`}\n💳 Saldo: ${money(u.saldo)}`);
  }
);