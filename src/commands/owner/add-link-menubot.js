import { PREFIX } from "../../config.js";
import { ehDonoBot, idsDoRemetente } from "../../utils/donos.js";
import * as L from "../../utils/menu-link.js";

export default {
  name: "add-link-menubot",
  description: "Dono do bot: coloca um link (botão) que aparece junto do menu de botões",
  commands: ["add-link-menubot"],
  usage: `${PREFIX}add-link-menubot https://site.com Texto do botão | ${PREFIX}add-link-menubot remover`,
  handle: async (c) => {
    const P = c.prefix || PREFIX;
    if (!ehDonoBot(idsDoRemetente(c))) return c.sendReply("🚫 Só o dono do bot pode usar esse comando.");

    const m = (c.webMessage && c.webMessage.message) || {};
    const texto = String(m.conversation || (m.extendedTextMessage && m.extendedTextMessage.text) || "").trim();
    const resto = texto ? texto.replace(/^\S+\s*/, "").trim() : String(c.fullArgs || "").trim();
    const [primeiro, ...palavras] = resto.split(/\s+/).filter(Boolean);

    if (!primeiro) {
      const atual = L.lerLink();
      return c.sendReply(`🔗 *Link do menu*\n${atual ? `Atual: ${atual.url}\nBotão: ${atual.texto}` : "Nenhum link definido."}\n\nUse: ${P}add-link-menubot https://site.com Texto do botão\nO texto do botão é opcional.\nPara tirar: ${P}add-link-menubot remover`);
    }
    if (["remover", "apagar", "rmv", "off", "0"].includes(primeiro.toLowerCase())) {
      return c.sendReply(L.removerLink() ? "🗑️ Link do menu removido." : "ℹ️ Não havia link no menu.");
    }
    const r = L.normalizar(primeiro);
    if (r.erro) return c.sendReply(`❌ ${r.erro}\nEx: ${P}add-link-menubot https://instagram.com/seuperfil Meu Instagram`);
    const botao = palavras.join(" ").slice(0, 25).trim() || L.TEXTO_PADRAO;
    L.salvarLink(r.url, botao);
    return c.sendReply(`✅ Link salvo!\n🔗 ${r.url}\nBotão: ${botao}\n\nEle aparece toda vez que alguém pedir o ${P}menubot.\nPara tirar: ${P}add-link-menubot remover`);
  },
};
// FIM add-link-menubot.js