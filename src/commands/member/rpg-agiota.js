import * as R from "../../utils/rpg.js";
const { defineCommand, PREFIX, money, fmtTime, level, owed, DAY } = R;

export default defineCommand(
  {
    name: "agiota", description: "Empréstimos do agiota (10% de juros, +5% por dia de atraso)",
    commands: ["agiota", "pagar-divida", "divida"],
    usage: `${PREFIX}agiota 500 | ${PREFIX}divida | ${PREFIX}pagar-divida [valor]`,
  },
  async (x) => {
    const u = x.u, loans = R.db.loans, l = loans[x.uid];

    if (x.cmd === "divida" || (x.cmd === "agiota" && !x.words[0])) {
      const max = 1000 + level(u) * 500;
      if (!l) return x.reply(`🦹 *AGIOTA*\nEmpresto até ${money(max)} (seu nível).\n• Juros: 10% se pagar em 24h\n• Atrasou? +5% de juros a cada dia\n\nUse ${PREFIX}agiota <valor>`);
      const o = owed(l), resta = l.due - Date.now();
      return x.reply(`🦹 *Sua dívida:* ${money(o.total)} (juros ${Math.round(o.rate * 100)}%)\n${resta > 0 ? `⏳ Prazo: ${fmtTime(resta)}` : `🚨 ATRASADA há ${o.periods + 1} dia(s)! Os juros sobem 5% por dia.`}\nPague com ${PREFIX}pagar-divida`);
    }
    if (x.cmd === "agiota") {
      const v = parseInt(x.words[0]), max = 1000 + level(u) * 500;
      if (l) return x.reply(`🦹 Você já me deve ${money(owed(l).total)}. Pague primeiro!`);
      if (!v || v < 100 || v > max) return x.reply(`🦹 Empresto de ${money(100)} até ${money(max)}.`);
      loans[x.uid] = { principal: v, due: Date.now() + DAY, taken: Date.now() }; u.saldo += v;
      return x.reply(`🦹 Aqui está ${money(v)}.\nVocê me deve *${money(Math.ceil(v * 1.1))}* em 24h. Se atrasar, +5% por dia... 😏`);
    }
    // pagar-divida
    if (!l) return x.reply("🦹 Você não deve nada. Que milagre!");
    const o = owed(l), v = x.words[0] ? parseInt(x.words[0]) : o.total;
    if (!v || v < 1) return x.reply("🦹 Valor inválido.");
    const pago = Math.min(v, o.total, u.saldo);
    if (pago < 1) return x.reply(`💸 Você está sem saldo. Dívida: ${money(o.total)}.`);
    u.saldo -= pago;
    if (pago >= o.total) { delete loans[x.uid]; return x.reply(`✅ Dívida quitada com ${money(pago)}! 💳 Saldo: ${money(u.saldo)}`); }
    l.principal = (l.principal * (o.total - pago)) / o.total;
    return x.reply(`💰 Pagou ${money(pago)}. Ainda deve ${money(owed(l).total)}.`);
  }
);