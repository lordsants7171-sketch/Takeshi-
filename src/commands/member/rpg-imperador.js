import * as R from "../../utils/rpg.js";
const { defineCommand, PREFIX, money, fmtTime } = R;
const CUSTO = 50000, INTERVALO = 5 * 3600 * 1000;

export default defineCommand(
  {
    name: "imperador", description: "Imperador do RPG: cobra impostos da loja e dos clãs",
    commands: ["imperador"],
    usage: `${PREFIX}imperador | ${PREFIX}imperador assumir | ${PREFIX}imperador cobrar | ${PREFIX}imperador taxa 8`,
  },
  async (x) => {
    const e = R.db.emperor, u = x.u, sub = R.norm(x.words[0]), souEu = e.jid === x.uid;

    if (sub === "assumir") {
      if (souEu) return x.reply("👑 Você já é o Imperador!");
      if (u.saldo < CUSTO) return x.reply(`👑 O trono custa ${money(CUSTO)}. Você tem ${money(u.saldo)}.`);
      u.saldo -= CUSTO;
      const antigo = e.jid && R.userIfExists(e.jid); if (antigo) antigo.saldo += CUSTO;
      e.jid = x.uid; e.nome = x.nome; e.taxa = 5;
      return x.reply(`👑 *${x.nome} é o novo IMPERADOR!*\nImposto da loja: 5%. Use ${PREFIX}imperador cobrar a cada 5h.`);
    }
    if (sub === "cobrar") {
      if (!souEu) return x.reply("👑 Só o Imperador pode cobrar impostos.");
      const falta = e.ultimaCobranca + INTERVALO - Date.now();
      if (falta > 0) return x.reply(`⏳ Próxima cobrança em ${fmtTime(falta)}.`);
      let clas = 0; const detalhes = [];
      for (const c of Object.values(R.db.clans)) { const t = Math.floor(c.cofre * 0.1); if (t > 0) { c.cofre -= t; clas += t; detalhes.push(`• ${c.nome}: ${money(t)}`); } }
      const loja = e.tesouro; e.tesouro = 0; u.saldo += loja + clas; e.ultimaCobranca = Date.now();
      return x.reply(`👑 *IMPOSTOS COBRADOS*\n🏪 Loja: ${money(loja)}\n🏰 Clãs (10% do cofre): ${money(clas)}\n${detalhes.join("\n")}\n💰 Total: ${money(loja + clas)}\n💳 Saldo: ${money(u.saldo)}`);
    }
    if (sub === "taxa") {
      if (!souEu) return x.reply("👑 Só o Imperador pode mudar a taxa.");
      const t = parseInt(x.words[1]); if (isNaN(t) || t < 0 || t > 20) return x.reply("👑 A taxa deve ficar entre 0 e 20%.");
      e.taxa = t; return x.reply(`👑 Imposto da loja agora é *${t}%*.`);
    }
    const falta = e.ultimaCobranca + INTERVALO - Date.now();
    return x.reply(e.jid
      ? `👑 *Imperador:* ${R.userIfExists(e.jid)?.nome || e.nome}\n🏪 Imposto da loja: ${e.taxa}%\n💰 Tesouro acumulado: ${money(e.tesouro)}\n⏳ Cobrança: ${falta > 0 ? "em " + fmtTime(falta) : "disponível!"}`
      : `👑 O trono está vazio! Use ${PREFIX}imperador assumir (${money(CUSTO)}).`);
  }
);