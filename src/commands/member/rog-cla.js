import * as R from "../../utils/rpg.js";
const { defineCommand, PREFIX, money, fmtTime, stats, level, norm, rnd } = R;

const TAXA_CLA = 5000;
const poder = (u) => { const s = stats(u); return s.atk * 2 + s.def * 2 + s.maxHp / 5 + s.petAtk; };
const top5 = (c) => c.membros.map((j) => R.db.users[j]).filter(Boolean).sort((a, b) => poder(b) - poder(a)).slice(0, 5);

export default defineCommand(
  {
    name: "cla-rpg", description: "Clãs do RPG",
    commands: ["criar-cla", "entrar-cla", "sair-cla", "depositar-cla", "cla", "batalha-cla"],
    usage: `${PREFIX}criar-cla A elite | ${PREFIX}entrar-cla nome | ${PREFIX}sair-cla | ${PREFIX}depositar-cla 500 | ${PREFIX}cla | ${PREFIX}batalha-cla <clã rival>`,
  },
  async (x) => {
    const u = x.u, db = R.db, key = norm(x.rawArgs).replace(/\s+/g, " ");
    const meu = u.cla && db.clans[u.cla];

    if (x.cmd === "criar-cla") {
      if (meu) return x.reply("🏰 Você já está em um clã.");
      if (x.rawArgs.length < 2 || x.rawArgs.length > 20) return x.reply(`🏰 Use: ${PREFIX}criar-cla <nome> (2 a 20 letras)`);
      if (db.clans[key]) return x.reply("🏰 Já existe um clã com esse nome.");
      if (u.saldo < TAXA_CLA) return x.reply(`💸 A taxa para criar um clã é ${money(TAXA_CLA)}. Você tem ${money(u.saldo)}.`);
      u.saldo -= TAXA_CLA; db.clans[key] = { nome: x.rawArgs, dono: x.uid, membros: [x.uid], cofre: 0, t: 0 }; u.cla = key;
      return x.reply(`🏰 Clã *${x.rawArgs}* criado! (taxa paga: ${money(TAXA_CLA)})\nConvide amigos: ${PREFIX}entrar-cla ${x.rawArgs}`);
    }
    if (x.cmd === "entrar-cla") {
      const c = db.clans[key]; if (meu) return x.reply("🏰 Você já está em um clã. Saia antes.");
      if (!c) return x.reply("🏰 Clã não encontrado.");
      if (c.membros.length >= 10) return x.reply("🏰 Esse clã está cheio (10 membros).");
      c.membros.push(x.uid); u.cla = key; return x.reply(`🏰 Você entrou no clã *${c.nome}*!`);
    }
    if (x.cmd === "sair-cla") {
      if (!meu) return x.reply("🏰 Você não está em clã.");
      if (meu.dono === x.uid) { meu.membros.forEach((j) => { if (db.users[j]) db.users[j].cla = null; }); delete db.clans[u.cla]; return x.reply("🏰 Você era o dono: o clã foi *dissolvido*."); }
      meu.membros = meu.membros.filter((j) => j !== x.uid); u.cla = null; return x.reply("🏰 Você saiu do clã.");
    }
    if (x.cmd === "depositar-cla") {
      const v = parseInt(x.words[0]); if (!meu) return x.reply("🏰 Você não está em clã.");
      if (!v || v < 1 || v > u.saldo) return x.reply(`💸 Valor inválido. Seu saldo: ${money(u.saldo)}`);
      u.saldo -= v; meu.cofre += v; return x.reply(`🏰 Depositou ${money(v)}. Cofre do clã: ${money(meu.cofre)}`);
    }
    if (x.cmd === "cla") {
      const c = key ? db.clans[key] : meu; if (!c) return x.reply(`🏰 Clã não encontrado. Use ${PREFIX}cla <nome>`);
      const membros = c.membros.map((j) => db.users[j]).filter(Boolean);
      return x.reply(`🏰 *${c.nome}*\n👑 Dono: ${db.users[c.dono]?.nome}\n💰 Cofre: ${money(c.cofre)}\n⚔️ Poder (top 5): ${Math.round(top5(c).reduce((a, p) => a + poder(p), 0))}\n👥 Membros (${membros.length}/10):\n${membros.map((m) => `• ${m.nome} (Nv ${level(m)})`).join("\n")}`);
    }

    // batalha-cla
    if (!meu) return x.reply("🏰 Você não está em clã.");
    if (meu.dono !== x.uid) return x.reply("🏰 Só o dono do clã pode iniciar batalhas.");
    const rival = db.clans[key];
    if (!rival) return x.reply(`🏰 Clã rival não encontrado. Use ${PREFIX}batalha-cla <nome do clã rival>`);
    if (rival === meu) return x.reply("🏰 Você não pode atacar seu próprio clã.");
    const wait = (meu.t || 0) + 3600000 - Date.now();
    if (wait > 0) return x.reply(`⏳ Seu clã descansa por mais ${fmtTime(wait)}.`);
    meu.t = Date.now();
    const A = top5(meu), B = top5(rival);
    const pa = A.reduce((s, p) => s + poder(p), 0) * rnd(0.8, 1.2), pb = B.reduce((s, p) => s + poder(p), 0) * rnd(0.8, 1.2);
    const [win, lose, W, L] = pa >= pb ? [meu, rival, A, B] : [rival, meu, B, A];
    const premio = Math.min(Math.floor(lose.cofre * 0.2), 10000) + 300;
    lose.cofre = Math.max(0, lose.cofre - (premio - 300 > 0 ? premio - 300 : 0)); win.cofre += premio;
    [...W, ...L].forEach((p) => { p.hp = Math.max(1, p.hp - Math.ceil(stats(p).maxHp * 0.2)); });
    W.forEach((p) => R.addXp(p, 80)); L.forEach((p) => R.addXp(p, 20));
    return x.reply(`⚔️ *BATALHA DE CLÃS*\n${meu.nome} (${Math.round(pa)}) vs ${rival.nome} (${Math.round(pb)})\n\n🏆 Vitória: *${win.nome}*\n💰 Prêmio ao cofre: ${money(premio)}\n❤️ Os 5 mais fortes de cada clã perderam 20% do HP (vencedores +80 XP, perdedores +20 XP).`);
  }
);