import { PREFIX } from "../../config.js";
import { localizar } from "../../utils/lista-negra.js";
import * as D from "../../utils/donos.js";

const sem = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

export default {
  name: "donobot",
  description: "Donos do bot (o dono principal escolhe até 10)",
  commands: ["donobot", "list-donobot", "rmv-donobot"],
  usage: `${PREFIX}donobot 551896154439 | ${PREFIX}list-donobot | ${PREFIX}rmv-donobot 1`,
  handle: async (c) => {
    const P = c.prefix || PREFIX;
    const m = (c.webMessage && c.webMessage.message) || {};
    const texto = String(m.conversation || (m.extendedTextMessage && m.extendedTextMessage.text) || "").trim();
    const cmd = sem(c.commandName || texto.slice(P.length).split(/\s+/)[0]);
    const resto = (texto ? texto.replace(/^\S+\s*/, "") : String(c.fullArgs || "")).trim();
    const arg = resto.split(/\s+/)[0] || "";

    const eu = D.idsDoRemetente(c);
    if (!D.ehDonoBot(eu)) return c.sendReply("🚫 Só os donos do bot podem usar esse comando.");
    const euPrincipal = D.ehPrincipal(eu);

    // ---------- lista ----------
    if (cmd === "listdonobot") {
      const pr = D.principal(), ex = D.extras();
      const L = ["👑 *DONO PRINCIPAL*", pr.numero || (pr.lid ? "LID " + pr.lid : "(não definido no config)"), "", `👥 *DONOS DO BOT* (${ex.length}/${D.MAX_DONOS})`];
      for (let i = 0; i < D.MAX_DONOS; i++) L.push(`${i + 1}. ${ex[i] ? D.nomeDe(ex[i]) : "— vago —"}`);
      return c.sendReply(L.join("\n"));
    }

    // ---------- adicionar ----------
    if (cmd === "donobot") {
      if (!euPrincipal) return c.sendReply("🚫 Só o *dono principal* do bot pode adicionar donos.");
      const alvo = D.alvoDe(c, resto);
      if (!alvo) return c.sendReply(`Use: ${P}donobot 551896154439\nou marque a pessoa com @ / responda a mensagem dela.`);
      try {
        const meta = await c.socket.groupMetadata(c.remoteJid);
        const p = localizar(meta, [alvo.lid, alvo.numero].filter(Boolean));
        if (p) { alvo.lid = alvo.lid || p.lid; alvo.numero = alvo.numero || p.numero; }
      } catch (e) { /* fora de grupo ou sem dados: segue só com o número */ }
      const r = D.adicionar(alvo);
      if (r.erro === "principal") return c.sendReply("👑 Essa pessoa já é o dono principal.");
      if (r.erro === "ja") return c.sendReply("ℹ️ Essa pessoa já é dona do bot.");
      if (r.erro === "cheia") return c.sendReply(`⚠️ A lista está cheia (${D.MAX_DONOS}/${D.MAX_DONOS}). Remova alguém com ${P}rmv-donobot.`);
      return c.sendReply(`✅ ${D.nomeDe(alvo)} agora é *dono do bot* (${D.extras().length}/${D.MAX_DONOS}).`);
    }

    // ---------- remover ----------
    let indice = null, alvo = null, mirouPrincipal = false;
    if (/^\d{1,2}$/.test(arg) && arg !== "0") indice = parseInt(arg);
    else if (arg === "0" || sem(arg) === "principal") mirouPrincipal = true;
    else {
      alvo = D.alvoDe(c, resto);
      if (!alvo) return c.sendReply(`Use: ${P}rmv-donobot <número da lista>\nVeja a lista com ${P}list-donobot`);
      if (D.ehPrincipal(alvo)) mirouPrincipal = true;
    }

    if (mirouPrincipal) {
      if (euPrincipal) return c.sendReply("👑 O dono principal não pode ser removido da lista de donos.");
      D.removerPessoa(eu); // tentou tirar o dono principal: perde o próprio cargo
      return c.sendReply("🚨 Você tentou remover o *dono principal* do bot e perdeu o seu cargo de dono.");
    }
    if (!euPrincipal) return c.sendReply("🚫 Só o *dono principal* do bot pode remover donos da lista.");
    const e = indice ? D.removerIndice(indice) : D.removerPessoa(alvo);
    if (!e) return c.sendReply("❌ Não achei essa pessoa/posição na lista. Veja com " + P + "list-donobot");
    return c.sendReply(`✅ ${D.nomeDe(e)} foi removido da lista de donos do bot.`);
  },
};
// FIM donobot.js