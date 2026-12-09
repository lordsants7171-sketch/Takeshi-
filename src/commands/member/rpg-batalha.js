import * as R from "../../utils/rpg.js";
const { defineCommand, PREFIX, money, fmtTime, ri, pick, level, stats } = R;

export default defineCommand(
  {
    name: "batalha-rpg", description: "Masmorra, aventuras e comandos de batalha",
    commands: ["explorar-masmorra", "aventura", "atacar", "habilidade", "fugir"],
    usage: `${PREFIX}explorar-masmorra | ${PREFIX}aventura | ${PREFIX}atacar | ${PREFIX}habilidade | ${PREFIX}fugir`,
  },
  async (x) => {
    const u = x.u, s = stats(u);

    if (["atacar", "habilidade"].includes(x.cmd)) return x.reply(R.turn(x.uid, u, x.cmd));
    if (x.cmd === "fugir") {
      if (!R.getBattle(x.uid)) return x.reply("🏃 Você não está em batalha.");
      delete R.db.battles[x.uid]; return x.reply("🏃 Você fugiu da batalha!");
    }

    if (x.cmd === "explorar-masmorra") {
      const b = R.getBattle(x.uid);
      if (b) return x.reply("⚔️ Você já está em batalha!\n\n" + R.battleStatus(u, b));
      if (u.hp < s.maxHp * 0.25) return x.reply(`🩸 Você está ferido demais (${u.hp}/${s.maxHp}). Descanse ou use ${PREFIX}usar-elixir vida.`);
      const left = R.cd(u, "masmorra", 60 * 1000);
      if (left) return x.reply(`⏳ Espere ${fmtTime(left)} para entrar de novo.`);
      const roll = Math.random();
      if (roll < 0.7) {
        const m = R.newMonster(u); R.db.battles[x.uid] = { m, cd: 0, t: Date.now(), guard: false };
        return x.reply(`🏰 Você desce na masmorra e encontra *${m.nome}*!\n\n` + R.battleStatus(u, R.db.battles[x.uid]));
      }
      if (roll < 0.85) {
        const g = Math.round(ri(100, 400) * (1 + level(u) * 0.1)), up = R.addXp(u, 40); u.saldo += g;
        return x.reply(`💎 Você achou um baú!\n+${money(g)} | +40 XP${up}`);
      }
      if (roll < 0.95) {
        const dano = Math.min(u.hp - 1, Math.ceil(s.maxHp * ri(10, 25) / 100)); u.hp -= dano;
        return x.reply(`🕳️ Armadilha! Você perdeu ${dano} HP.\n❤️ ${u.hp}/${s.maxHp}`);
      }
      const cura = Math.ceil(s.maxHp * 0.2); u.hp = Math.min(s.maxHp, u.hp + cura);
      return x.reply(`⛲ Você achou uma fonte mágica! +${cura} HP\n❤️ ${u.hp}/${s.maxHp}`);
    }

    // aventura (rápida, só HP + recompensa)
    if (R.getBattle(x.uid)) return x.reply("⚔️ Termine a batalha atual primeiro!");
    if (u.hp < s.maxHp * 0.3) return x.reply(`🩸 HP baixo demais (${u.hp}/${s.maxHp}). Use ${PREFIX}usar-elixir vida.`);
    const left = R.cd(u, "aventura", 15 * 60 * 1000);
    if (left) return x.reply(`⏳ Você está descansando. Volte em ${fmtTime(left)}.`);
    const lugar = pick(["Floresta Sombria", "Montanhas Geladas", "Ruínas Antigas", "Pântano Maldito", "Deserto Escaldante"]);
    const chance = Math.min(0.85, Math.max(0.4, 0.5 + ((s.atk + s.def) / (100 + level(u) * 20)) * 0.2));
    if (Math.random() < chance) {
      const dano = Math.min(u.hp - 1, Math.ceil(s.maxHp * ri(10, 20) / 100)), g = Math.round(ri(150, 500) * (1 + level(u) * 0.1)), xp = ri(40, 90);
      u.hp -= dano; u.saldo += g; const up = R.addXp(u, xp);
      return x.reply(`🗺️ *Aventura em ${lugar}* — sucesso!\n+${money(g)} | +${xp} XP | -${dano} HP${up}\n❤️ ${u.hp}/${s.maxHp}`);
    }
    const dano = Math.ceil(s.maxHp * ri(25, 45) / 100);
    if (u.hp - dano <= 0) { u.hp = 1; const lost = Math.min(u.xp, 50); R.addXp(u, -lost); return x.reply(`💀 *Aventura em ${lugar}* — você desmaiou!\n-${lost} XP. HP: 1/${s.maxHp}`); }
    u.hp -= dano;
    return x.reply(`🗺️ *Aventura em ${lugar}* — fracasso!\nVocê fugiu ferido: -${dano} HP\n❤️ ${u.hp}/${s.maxHp}`);
  }
);