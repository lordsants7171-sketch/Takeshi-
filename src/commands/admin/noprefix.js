import { PREFIX } from "../../config.js";
import * as NP from "../../utils/noprefix.js";

export default {
  name: "noprefix",
  description: "Comandos sem prefixo (por grupo)",
  commands: ["noprefix", "noorefix", "addnoprefix", "rmvnoprefix", "rmvnoprrfix"],
  usage: `${PREFIX}noprefix on | ${PREFIX}addnoprefix ban | b | ${PREFIX}rmvnoprefix 1`,
  handle: async (c) => {
    const P = c.prefix || PREFIX, jid = c.remoteJid;
    const m = c.webMessage?.message || {};
    const texto = String(m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption || m.videoMessage?.caption || "").trim();
    const cmd = NP.norm(c.commandName || texto.slice(P.length).split(/\s+/)[0]);
    const resto = (texto ? texto.replace(/^\S+\s*/, "") : String(c.fullArgs || "")).trim();

    if (cmd === "noprefix" || cmd === "noorefix") {
      const a = NP.norm(resto.split(/\s+/)[0]);
      if (["on", "1", "ligar"].includes(a)) { NP.ligar(jid, true); return c.sendReply(NP.textoLista(jid, P)); }
      if (["off", "0", "desligar"].includes(a)) { NP.ligar(jid, false); return c.sendReply("🔴 *Sem prefixo desligado* neste grupo. A lista foi guardada."); }
      return c.sendReply(NP.textoLista(jid, P));
    }

    if (cmd === "addnoprefix") {
      const [esq, ...dir] = resto.split("|");
      const direita = dir.join("|").trim();
      let nome = (esq || "").trim();
      if (nome.startsWith(P)) nome = nome.slice(P.length);
      if (!nome || !direita) return c.sendReply(`➕ Use: ${P}addnoprefix comando | apelido\nEx: ${P}addnoprefix ban | b\nEx: ${P}addnoprefix take | t ou tk`);

      const real = (await NP.carregarComandos()).get(NP.norm(nome));
      if (!real) return c.sendReply(`❌ O comando "${nome}" não existe no bot. Confira o nome no ${P}menu.`);

      const aliases = [...new Set(direita.split(/\s+ou\s+|[,\s]+/i).map((s) => NP.norm(s)).filter(Boolean))];
      const ruins = aliases.filter((a) => !/^[\p{L}\p{N}_-]{1,20}$/u.test(a));
      if (ruins.length) return c.sendReply(`❌ Apelido inválido: ${ruins.join(", ")}\nUse só letras, números, "-" ou "_" (até 20 caracteres), sem o prefixo.`);

      const r = NP.adicionar(jid, real, aliases);
      let msg = r.novos.length ? `✅ ${real} agora funciona sem prefixo como: ${r.novos.join(", ")}` : "⚠️ Nada foi adicionado.";
      if (r.recusados.length) msg += `\n⚠️ Não adicionei: ${r.recusados.join("; ")}`;
      if (!NP.estaLigado(jid)) msg += `\n\n🔴 O sem prefixo está *desligado*. Ligue com ${P}noprefix on`;
      return c.sendReply(msg + "\n\n" + NP.textoLista(jid, P));
    }

    // rmvnoprefix / rmvnoprrfix
    const [num, ap] = resto.split(/\s+/);
    const n = parseInt(num);
    if (!n || n < 1) return c.sendReply(`➖ Use: ${P}rmvnoprefix <número da lista>\n\n` + NP.textoLista(jid, P));
    const r = NP.remover(jid, n, ap);
    if (!r) return c.sendReply(`❌ Não existe o número ${n} na lista.\n\n` + NP.textoLista(jid, P));
    if (r.erro) return c.sendReply(`❌ ${r.erro}`);
    return c.sendReply(`🗑️ Removido: ${r.cmd}${r.alias ? " → " + r.alias : ""}. Sem prefixo, isso não funciona mais.\n\n` + NP.textoLista(jid, P));
  },
};
