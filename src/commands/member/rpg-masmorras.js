import * as R from "../../utils/rpg.js";
const { defineCommand, PREFIX, money, fmtTime, level, stats } = R;

const DG = {
  goblin:   { nome: "Caverna dos Goblins", emoji: "🕳️", nivel: 1,  andares: 3, mult: 1,   bonusOuro: 500,  bonusXp: 150,  nomes: ["Goblin", "Goblin Arqueiro", "Slime Ácido", "Rato Gigante"] },
  cripta:   { nome: "Cripta dos Mortos",   emoji: "⚰️", nivel: 3,  andares: 4, mult: 1.3, bonusOuro: 900,  bonusXp: 250,  nomes: ["Esqueleto", "Zumbi", "Necromante", "Fantasma"] },
  floresta: { nome: "Floresta Amaldiçoada", emoji: "🌲", nivel: 5,  andares: 4, mult: 1.6, bonusOuro: 1500, bonusXp: 350,  nomes: ["Lobisomem", "Aranha Gigante", "Ent Sombrio", "Bruxa"] },
  dragao:   { nome: "Covil do Dragão",     emoji: "🐲", nivel: 8,  andares: 5, mult: 2,   bonusOuro: 4000, bonusXp: 600,  nomes: ["Kobold Guerreiro", "Dragão Filhote", "Wyvern", "Golem de Magma"] },
  abismo:   { nome: "Abismo Demoníaco",    emoji: "🌋", nivel: 12, andares: 6, mult: 2.5, bonusOuro: 9000, bonusXp: 1000, nomes: ["Demônio Menor", "Cavaleiro Infernal", "Súcubo", "Behemoth"] },
};

export default defineCommand(
  {
    name: "masmorras", description: "Lista e explora masmorras com vários andares",
    commands: ["masmorras", "masmorra", ...Object.keys(DG).map((k) => "masmorra-" + k)],
    usage: `${PREFIX}masmorras | ${PREFIX}masmorra goblin | ${PREFIX}masmorra-cripta`,
  },
  async (x) => {
    const u = x.u, s = stats(u);
    const key = x.cmd.startsWith("masmorra-") ? x.cmd.slice(9) : R.find(DG, x.words[0]);

    if (x.cmd === "masmorras" || !key) {
      const L = ["🏰 *MASMORRAS*", `Seu nível: ${level(u)}`, ""];
      for (const [k, d] of Object.entries(DG))
        L.push(`${d.emoji} *${d.nome}* ${level(u) >= d.nivel ? "✅" : "🔒"}\n   Nível ${d.nivel}+ | ${d.andares} andares | bônus ${money(d.bonusOuro)} + ${d.bonusXp} XP\n   → ${PREFIX}masmorra ${k}`);
      L.push("", "Cada andar é uma batalha. O último andar tem um chefe!");
      return x.reply(L.join("\n"));
    }

    const d = DG[key];
    const b0 = R.getBattle(x.uid);
    if (b0) return x.reply("⚔️ Você já está em batalha!\n\n" + R.battleStatus(u, b0));
    if (level(u) < d.nivel) return x.reply(`🔒 ${d.nome} exige nível ${d.nivel}. Você é nível ${level(u)}.`);
    if (u.hp < s.maxHp * 0.4) return x.reply(`🩸 HP baixo (${u.hp}/${s.maxHp}). Precisa de pelo menos 40%. Use ${PREFIX}usar-elixir vida.`);
    const left = R.cd(u, "masmorra-dg", 5 * 60 * 1000);
    if (left) return x.reply(`⏳ Você precisa descansar ${fmtTime(left)} antes de outra masmorra.`);

    const m = R.newMonster(u, { mult: d.mult, nomes: d.nomes, boss: false });
    R.db.battles[x.uid] = { m, cd: 0, t: Date.now(), guard: false, dg: { key, nome: d.nome, floor: 1, total: d.andares, mult: d.mult, nomes: d.nomes, bonusOuro: d.bonusOuro, bonusXp: d.bonusXp } };
    return x.reply(`${d.emoji} *${d.nome}*\n🚪 Andar 1/${d.andares}\nVocê encontra *${m.nome}*!\n\n` + R.battleStatus(u, R.db.battles[x.uid]));
  }
);