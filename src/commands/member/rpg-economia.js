import * as R from "../../utils/rpg.js";
const { defineCommand, PREFIX, money, fmtTime, ri, pick, level } = R;

// ----- ajustes do mercado negro -----
const CHANCE_PRESO = 0.25;  // 25% de chance de ser preso
const ESPERA_MS = 60 * 1000; // 1 minuto entre uma tentativa e outra
const GANHO_MIN = 150;       // ganho base (cresce com o nível)
const GANHO_MAX = 450;
const MULTA_MIN = 150;       // multa se for preso
const MULTA_MAX = 400;
const NEGOCIOS = [
  "vendeu relíquias roubadas",
  "contrabandeou poções raras",
  "negociou artefatos proibidos",
  "revendeu armas desviadas",
  "fechou um leilão clandestino",
];

const JOBS = { minerador: [80, 200], lenhador: [60, 160], pescador: [50, 180], ferreiro: [120, 260], cacador: [100, 240] };

export default defineCommand(
  {
    name: "economia-rpg", description: "Trabalhar, mercado negro e roubar",
    commands: ["trabalhar", "mercado-negro", "roubar"],
    usage: `${PREFIX}trabalhar [profissão] | ${PREFIX}mercado-negro | ${PREFIX}roubar @pessoa (ou responda a mensagem)`,
  },
  async (x) => {
    const u = x.u;
    // o bot entrega o nome sem hífen (mercado-negro vira mercadonegro)
    const cmd = String(x.cmd).replace(/[^a-z0-9]/g, "");

    if (cmd === "trabalhar") {
      const arg = R.norm(x.words[0]);
      const job = JOBS[arg] ? arg : pick(Object.keys(JOBS));
      const left = R.cd(u, "trabalho", 10 * 60 * 1000);
      if (left) return x.reply(`⏳ Você está cansado. Volte em ${fmtTime(left)}.\nProfissões: ${Object.keys(JOBS).join(", ")}`);
      const [a, b] = JOBS[job];
      let ganho = Math.round(ri(a, b) * (1 + level(u) * 0.08));
      if (u.classe === "aventureiro") ganho = Math.round(ganho * 1.1);
      u.saldo += ganho;
      const xp = ri(15, 35), up = R.addXp(u, xp);
      return x.reply(`⚒️ Você trabalhou como *${job}*\n+${money(ganho)} | +${xp} XP${up}\n💳 Saldo: ${money(u.saldo)}`);
    }

    if (cmd === "mercadonegro") {
      const left = R.cd(u, "negro", ESPERA_MS);
      if (left) return x.reply(`🚔 A guarda está de olho. Volte em ${fmtTime(left)}.`);

      if (Math.random() < CHANCE_PRESO) {
        const multa = Math.min(u.saldo, ri(MULTA_MIN, MULTA_MAX));
        u.saldo -= multa;
        u.hp = Math.max(1, u.hp - 10);
        return x.reply(`🚨 *VOCÊ FOI PRESO!*\nA guarda te pegou no mercado negro.\n-${money(multa)} de multa e -10 HP.\n💳 Saldo: ${money(u.saldo)}`);
      }

      const ganho = Math.round(ri(GANHO_MIN, GANHO_MAX) * (1 + level(u) * 0.05));
      u.saldo += ganho;
      return x.reply(`🕶️ No mercado negro você ${pick(NEGOCIOS)}.\n+${money(ganho)}\n💳 Saldo: ${money(u.saldo)}\n\n⚠️ Risco de ser preso: ${Math.round(CHANCE_PRESO * 100)}%`);
    }

    if (cmd !== "roubar") return;

    // ---------- roubar ----------
    if (!x.target) return x.reply(`🥷 Marque alguém ou responda a mensagem da pessoa: ${PREFIX}roubar @pessoa`);
    if (x.target === x.uid) return x.reply("🤨 Você não pode roubar a si mesmo.");
    const v = R.userIfExists(x.target);
    if (!v) return x.reply("🥷 Essa pessoa ainda não joga o RPG.");
    if (v.saldo < 200) return x.reply("🪙 A vítima está pobre demais (menos de 200).");
    if ((v.t.protegido || 0) > Date.now()) return x.reply(`🛡️ A vítima está protegida por mais ${fmtTime(v.t.protegido - Date.now())}.`);
    const left = R.cd(u, "roubo", 30 * 60 * 1000);
    if (left) return x.reply(`⏳ Você precisa se esconder. Volte em ${fmtTime(left)}.`);
    const chance = 0.55 + (u.classe === "aventureiro" ? 0.05 : 0);
    const mention = [x.target], tag = "@" + x.target.split("@")[0];
    if (Math.random() < chance) {
      const val = Math.min(20000, Math.floor(v.saldo * (ri(15, 30) / 100)));
      v.saldo -= val; u.saldo += val; v.t.protegido = Date.now() + 10 * 60 * 1000;
      return x.say(`🥷 *ROUBO BEM SUCEDIDO!*\nVocê levou ${money(val)} de ${tag}!\n💳 Saldo: ${money(u.saldo)}`, mention);
    }
    const multa = Math.min(u.saldo, ri(100, 400) + Math.floor(u.saldo * 0.05));
    u.saldo -= multa; v.saldo += multa; u.hp = Math.max(1, u.hp - 10);
    return x.say(`🚨 *VOCÊ FOI PEGO!*\nPagou ${money(multa)} para ${tag} e perdeu 10 HP.`, mention);
  }
);
// FIM rpg-economia.js