import { defineCommand, group, PREFIX } from "../../utils/rpg.js";

export default defineCommand(
  { name: "rpg", description: "Liga ou desliga o RPG no grupo", commands: ["rpg"], usage: `${PREFIX}rpg on/off  ou  ${PREFIX}rpg 1/0`, always: true },
  async (x) => {
    const a = (x.words[0] || "").toLowerCase(), g = group(x.jid);
    if (["on", "1", "ligar"].includes(a)) { g.enabled = true; return x.reply(`🎮 *RPG LIGADO!*\nVeja a loja com ${PREFIX}lojarpg e seu perfil com ${PREFIX}perfil-rpg`); }
    if (["off", "0", "desligar"].includes(a)) { g.enabled = false; return x.reply("🔴 *RPG DESLIGADO* neste grupo."); }
    return x.reply(`🎮 RPG está *${g.enabled ? "ligado" : "desligado"}*.\nUse ${PREFIX}rpg on/off ou ${PREFIX}rpg 1/0`);
  }
);