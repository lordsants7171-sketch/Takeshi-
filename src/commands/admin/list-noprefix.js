import { PREFIX } from "../../config.js";
import * as NP from "../../utils/noprefix.js";

export default {
  name: "listnoprefix",
  description: "Lista os comandos sem prefixo do grupo",
  commands: ["listnoprefix", "list-noprefix"],
  usage: `${PREFIX}listnoprefix`,
  handle: async (c) => {
    const jid = c.remoteJid;
    const itens = NP.lista(jid);
    const L = [`⚡ *COMANDOS SEM PREFIXO* — ${NP.estaLigado(jid) ? "🟢 LIGADO" : "🔴 DESLIGADO"}`, ""];
    if (!itens.length) L.push("Nenhum comando na lista ainda.");
    itens.forEach((i, k) => L.push(`${k + 1}. ${i.cmd} → ${i.aliases.join(", ")}`));
    if (itens.length) L.push("", "Escreva só o apelido da direita no grupo, sem o prefixo.");
    await c.sendReply(L.join("\n"));
  },
};