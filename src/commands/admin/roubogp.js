import { PREFIX } from "../../config.js";
import { localizar } from "../../utils/lista-negra.js";
import { ehDonoBot, idsDoRemetente, alvoDe } from "../../utils/donos.js";
import * as G from "../../utils/roubogp.js";

const nomeDe = (e) => e.numero || "LID " + e.lid;
const sem = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

export default {
  name: "roubogp",
  description: "Anti-roubo de grupo e lista de donos do grupo",
  commands: ["anti-roubogp", "donogp", "rmv-donogp", "list-donogp"],
  usage: `${PREFIX}anti-roubogp 1/0 | ${PREFIX}donogp @pessoa | ${PREFIX}rmv-donogp 551896154439 | ${PREFIX}list-donogp`,
  handle: async (c) => {
    const P = c.prefix || PREFIX, jid = c.remoteJid;
    const m = (c.webMessage && c.webMessage.message) || {};
    const texto = String(m.conversation || (m.extendedTextMessage && m.extendedTextMessage.text) || "").trim();
    const cmd = sem(c.commandName || texto.slice(P.length).split(/\s+/)[0]);
    const resto = (texto ? texto.replace(/^\S+\s*/, "") : String(c.fullArgs || "")).trim();
    const arg = sem(resto.split(/\s+/)[0]);

    // quem manda o comando (com número e LID completos, se o grupo souber)
    let meta = null;
    try { meta = await c.socket.groupMetadata(jid); } catch (e) { meta = null; }
    const eu = idsDoRemetente(c);
    const achei = meta && localizar(meta, [eu.lid, eu.numero].filter(Boolean));
    if (achei) { eu.lid = eu.lid || achei.lid; eu.numero = eu.numero || achei.numero; }
    // só o dono do bot, um dono do grupo cadastrado ou o criador do grupo mexem nas regras
    const autoridade = ehDonoBot(eu) || G.ehDonoGp(jid, eu) || (meta ? G.ehCriador(meta, eu) : false);

    if (cmd === "antiroubogp") {
      if (["1", "on", "ligar"].includes(arg)) { G.ligar(jid, true); return c.sendReply(`🟢 *Anti-roubo de grupo ligado.*\nSe o dono do grupo sair e alguém promover ou rebaixar sem permissão, eu desfaço e rebaixo a pessoa.\n⚠️ Eu preciso ser *admin*. Cadastre os donos com ${P}donogp.`); }
      if (["0", "off", "desligar"].includes(arg)) {
        if (!autoridade) return c.sendReply("🚫 Só o dono do bot, um dono do grupo cadastrado ou o criador do grupo pode desligar.");
        G.ligar(jid, false);
        return c.sendReply("🔴 *Anti-roubo de grupo desligado.*");
      }
      return c.sendReply(`Anti-roubo de grupo: ${G.cfg(jid).on ? "🟢 ligado" : "🔴 desligado"}\nDonos do grupo cadastrados: ${G.donosGp(jid).length}\nUse ${P}anti-roubogp 1 (ligar) ou ${P}anti-roubogp 0 (desligar).`);
    }

    if (cmd === "listdonogp") {
      const l = G.donosGp(jid), L = ["👑 *DONOS DO GRUPO*", ""];
      if (!l.length) L.push("Ninguém cadastrado.");
      l.forEach((e, i) => L.push(`${i + 1}. ${nomeDe(e)}`));
      return c.sendReply(L.join("\n"));
    }

    if (!autoridade) return c.sendReply("🚫 Só o dono do bot, um dono do grupo cadastrado ou o criador do grupo pode mudar essa lista.");
    const alvo = alvoDe(c, resto);
    if (!alvo) return c.sendReply(`Use: ${P}${cmd === "donogp" ? "donogp" : "rmv-donogp"} 551896154439\nou marque a pessoa com @ / responda a mensagem dela.`);
    const p = meta && localizar(meta, [alvo.lid, alvo.numero].filter(Boolean));
    if (p) { alvo.lid = alvo.lid || p.lid; alvo.numero = alvo.numero || p.numero; }

    if (cmd === "donogp") {
      const r = G.addDonoGp(jid, alvo);
      if (r.erro) return c.sendReply("ℹ️ Essa pessoa já é dona do grupo na lista.");
      return c.sendReply(`👑 ${nomeDe(alvo)} agora é *dono do grupo* (lista do bot).\nEla pode promover e rebaixar admins sem ser desfeita pelo anti-roubo.`);
    }
    const e = G.rmvDonoGp(jid, alvo);
    if (!e) return c.sendReply("❌ Essa pessoa não está na lista de donos do grupo.");
    return c.sendReply(`✅ ${nomeDe(e)} saiu da lista de donos do grupo.`);
  },
};
// FIM roubogp.js (comando)