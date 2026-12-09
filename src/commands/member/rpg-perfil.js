import * as R from "../../utils/rpg.js";
const { defineCommand, PREFIX, money, bar, level, stats, PETS, ITENS, CLASSES } = R;

export default defineCommand(
  {
    name: "perfil-rpg", description: "Perfil, saldo, ranking e elixires do RPG",
    commands: ["perfil-rpg", "saldo", "ranking-rpg", "usar-elixir"],
    usage: `${PREFIX}perfil-rpg | ${PREFIX}saldo | ${PREFIX}ranking-rpg [saldo/nivel] | ${PREFIX}usar-elixir vida`,
  },
  async (x) => {
    const u = x.u;
    if (x.cmd === "saldo") return x.reply(`💳 Seu saldo: ${money(u.saldo)}`);

    if (x.cmd === "usar-elixir") {
      if (R.getBattle(x.uid)) return x.reply(R.turn(x.uid, u, "elixir", x.words[0]));
      const k = R.norm(x.words[0]) === "mega" ? "mega" : "vida", s = stats(u);
      if (!u.elixires[k]) return x.reply(`❌ Você não tem esse elixir. Compre com ${PREFIX}comprar-elixir-${k}`);
      if (u.hp >= s.maxHp) return x.reply("❤️ Seu HP já está cheio!");
      u.elixires[k]--; const before = u.hp; u.hp = Math.min(s.maxHp, u.hp + Math.ceil(s.maxHp * R.ELIXIRES[k].pct));
      return x.reply(`${R.ELIXIRES[k].emoji} +${u.hp - before} HP\n❤️ ${bar(u.hp, s.maxHp)} ${u.hp}/${s.maxHp}`);
    }

    if (x.cmd === "ranking-rpg") {
      const porNivel = ["nivel", "level", "xp"].includes(R.norm(x.words[0]));
      const lista = Object.values(R.db.users).sort((a, b) => (porNivel ? b.xp - a.xp : b.saldo - a.saldo)).slice(0, 10);
      const med = ["🥇", "🥈", "🥉"];
      const L = [porNivel ? "🏆 *RANKING — MAIORES NÍVEIS*" : "🏆 *RANKING — MAIS RICOS*", ""];
      lista.forEach((p, i) => L.push(`${med[i] || "🔹"} Top ${i + 1} — ${p.nome} — ${porNivel ? `Nível ${level(p)} (${p.xp} XP)` : money(p.saldo)}`));
      if (!lista.length) L.push("Ninguém jogou ainda.");
      return x.reply(L.join("\n"));
    }

    // perfil-rpg
    const s = stats(u), emp = R.db.emperor.jid === x.uid ? " 👑 IMPERADOR" : "";
    const cl = u.cla && R.db.clans[u.cla] ? R.db.clans[u.cla].nome : "—";
    return x.reply([
      `🎮 *${u.nome}*${emp}`,
      `⭐ Nível ${level(u)} — ${u.xp % 1000}/1000 XP`,
      `❤️ ${bar(u.hp, s.maxHp)} ${u.hp}/${s.maxHp}`,
      `⚔️ ATK ${s.atk} | 🛡️ DEF ${s.def}`,
      `💳 Saldo: ${money(u.saldo)}`,
      `🎭 Classe: ${u.classe ? CLASSES[u.classe].emoji + " " + u.classe : "nenhuma"}`,
      `🐾 Pets: ${u.pets.map((p) => PETS[p].emoji + p).join(", ") || "—"}`,
      `🎒 Itens: ${u.itens.map((i) => ITENS[i].emoji + ITENS[i].nome).join(", ") || "—"}`,
      `🧪 Elixires: vida x${u.elixires.vida} | mega x${u.elixires.mega}`,
      `🏰 Clã: ${cl}`,
    ].join("\n"));
  }
);