import * as R from "../../utils/rpg.js";
const { defineCommand, PREFIX, money, find, PETS, ITENS, CLASSES, ELIXIRES } = R;

const equip = Object.keys(ITENS).map((k) => "comprar-" + k);
export default defineCommand(
  {
    name: "lojarpg", description: "Loja do RPG e compras",
    commands: ["lojarpg", "comprar-pet", "comprar-classe", "comprar-elixir-vida", "comprar-elixir-mega", ...equip],
    usage: `${PREFIX}lojarpg | ${PREFIX}comprar-pet fênix | ${PREFIX}comprar-escudo | ${PREFIX}comprar-elixir-vida 3`,
  },
  async (x) => {
    if (x.cmd === "lojarpg") return x.reply(R.lojaText());
    const u = x.u, t = x.cmd.replace("comprar-", "");
    let nome, preco, aplicar;

    if (t === "pet") {
      const k = find(PETS, x.rawArgs); if (!k) return x.reply(`🐾 Pet não encontrado. Veja a lista em ${PREFIX}lojarpg`);
      if (u.pets.includes(k)) return x.reply("🐾 Você já tem esse pet!");
      nome = `${PETS[k].emoji} ${k}`; preco = PETS[k].preco; aplicar = () => u.pets.push(k);
    } else if (t === "classe") {
      const k = find(CLASSES, x.rawArgs); if (!k) return x.reply(`🎭 Classe não encontrada. Veja a lista em ${PREFIX}lojarpg`);
      if (u.classe === k) return x.reply("🎭 Você já é dessa classe!");
      nome = `${CLASSES[k].emoji} classe ${k}`; preco = CLASSES[k].preco; aplicar = () => (u.classe = k);
    } else if (ITENS[t]) {
      if (u.itens.includes(t)) return x.reply("⚔️ Você já tem esse item!");
      nome = `${ITENS[t].emoji} ${ITENS[t].nome}`; preco = ITENS[t].preco; aplicar = () => u.itens.push(t);
    } else if (t.startsWith("elixir-")) {
      const k = t.slice(7), qtd = Math.min(20, Math.max(1, parseInt(x.words[0]) || 1));
      nome = `${ELIXIRES[k].emoji} ${qtd}x ${ELIXIRES[k].nome}`; preco = ELIXIRES[k].preco * qtd; aplicar = () => (u.elixires[k] += qtd);
    } else return;

    const p = R.pay(u, preco);
    if (!p.ok) return x.reply(`💸 Saldo insuficiente! Custa ${money(p.total)} (inclui ${money(p.tax)} de imposto). Você tem ${money(u.saldo)}.`);
    aplicar();
    return x.reply(`✅ Você comprou ${nome}!\n💰 Pago: ${money(p.total)} (imposto: ${money(p.tax)})\n💳 Saldo: ${money(u.saldo)}`);
  }
);