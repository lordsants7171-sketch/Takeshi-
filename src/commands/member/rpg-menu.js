import * as R from "../../utils/rpg.js";
const { defineCommand, PREFIX } = R;

// Tipo de botão usado no /menurpg. Troque se o seu WhatsApp não mostrar:
// "lista-nativa" | "rapidos" | "lista-antiga" | "classico"
const MODO = "lista-nativa";
const MODOS = ["lista-nativa", "rapidos", "lista-antiga", "classico"];
const RODAPE = "🎮 RPG do grupo";

// [comando, descrição curta (botão)]  |  extra = comandos que precisam de argumento (só texto)
const CATS = {
  conta:    { nome: "👤 Conta", cmds: [["perfil-rpg", "Seu perfil"], ["saldo", "Seu saldo"], ["ricos", "Mais ricos do grupo"], ["ranking-rpg", "Ranking de nível"]], extra: [] },
  loja:     { nome: "🏪 Loja", cmds: [["lojarpg", "Ver a loja"]], extra: ["comprar-pet <nome>", "comprar-classe <nome>", "comprar-escudo", "comprar-elixir-vida [qtd]"] },
  aventura: { nome: "⚔️ Aventura", cmds: [["masmorras", "Lista de masmorras"], ["explorar-masmorra", "Explorar masmorra"], ["aventura", "Aventura rápida"], ["atacar", "Atacar"], ["habilidade", "Habilidade"], ["fugir", "Fugir"]], extra: ["masmorra goblin"] },
  dinheiro: { nome: "💰 Dinheiro", cmds: [["trabalhar", "Trabalhar"], ["mercado-negro", "Mercado negro"], ["divida", "Ver dívida"], ["imperador", "Ver o imperador"]], extra: ["roubar @pessoa", "agiota <valor>", "pagar-divida"] },
  cla:      { nome: "🏰 Clã", cmds: [["cla", "Ver seu clã"], ["sair-cla", "Sair do clã"]], extra: ["criar-cla <nome>", "entrar-cla <nome>", "depositar-cla <valor>", "batalha-cla <rival>"] },
  jogos:    { nome: "🎰 Apostas e duelos", cmds: [["aceitar-duelo", "Aceitar duelo"], ["recusar-duelo", "Recusar duelo"]], extra: ["roleta <valor> <cor>", "dado <valor>", "cassino <valor>", "duelo @pessoa <valor>"] },
};

function textoPrincipal(ligado) {
  const L = ["🎮 *MENU DO RPG*", ""];
  if (!ligado) L.push(`⚠️ O RPG está desligado aqui. Um admin liga com ${PREFIX}rpg on`, "");
  for (const [k, c] of Object.entries(CATS)) L.push(`${c.nome} → ${PREFIX}menurpg ${k}`);
  L.push("", `Versão só texto: ${PREFIX}menurpg-texto`);
  return L.join("\n");
}
function textoCategoria(k) {
  const c = CATS[k], L = [`${c.nome}`, ""];
  for (const [cmd, desc] of c.cmds) L.push(`• ${PREFIX}${cmd} — ${desc}`);
  for (const e of c.extra) L.push(`• ${PREFIX}${e}`);
  L.push("", `↩️ ${PREFIX}menurpg`);
  return L.join("\n");
}
// Opções dos botões: principal = categorias; categoria = comandos dela
function opcoes(cat) {
  if (cat) return CATS[cat].cmds.map(([cmd, desc]) => ({ label: desc.slice(0, 20), title: desc.slice(0, 24), description: PREFIX + cmd, id: PREFIX + cmd }));
  return Object.entries(CATS).map(([k, c]) => ({ label: c.nome.slice(0, 20), title: c.nome.slice(0, 24), description: `${PREFIX}menurpg ${k}`, id: `${PREFIX}menurpg ${k}` }));
}

// Envio de botões "nativos": o Baileys sozinho não manda esse tipo, então montamos a mensagem
// e juntamos os nós extras (biz/native_flow) que o WhatsApp exige.
async function enviarNativo(x, texto, botoes) {
  const B = await import("baileys");
  const W = B.generateWAMessageFromContent ? B : B.default;
  const sock = x.c.socket, jid = x.jid, IM = W.proto.Message.InteractiveMessage;
  const msg = W.generateWAMessageFromContent(jid, {
    viewOnceMessage: { message: {
      messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2 },
      interactiveMessage: IM.create({
        body: IM.Body.create({ text: texto }),
        footer: IM.Footer.create({ text: RODAPE }),
        header: IM.Header.create({ title: "", subtitle: "", hasMediaAttachment: false }),
        nativeFlowMessage: IM.NativeFlowMessage.create({ buttons: botoes, messageParamsJson: "" }),
      }),
    } },
  }, { quoted: x.c.webMessage, userJid: sock.user?.id });
  const nos = [{ tag: "biz", attrs: {}, content: [{ tag: "interactive", attrs: { type: "native_flow", v: "1" }, content: [{ tag: "native_flow", attrs: { v: "9", name: "mixed" } }] }] }];
  if (!jid.endsWith("@g.us")) nos.push({ tag: "bot", attrs: { biz_bot: "1" } });
  await sock.relayMessage(jid, msg.message, { messageId: msg.key.id, additionalNodes: nos });
}

async function enviarBotoes(x, modo, cat) {
  const sock = x.c.socket;
  if (!sock || !MODOS.includes(modo)) return false;
  const ops = opcoes(cat), alvo = x.jid, opt = { quoted: x.c.webMessage };
  const texto = cat ? `👇 Toque para usar (${CATS[cat].nome})` : "👇 Escolha uma categoria";
  const titulo = "📜 Abrir menu";
  if (modo === "lista-nativa") {
    await enviarNativo(x, texto, [{ name: "single_select", buttonParamsJson: JSON.stringify({ title: titulo, sections: [{ title: "Menu RPG", rows: ops.map((o) => ({ title: o.title, description: o.description, id: o.id })) }] }) }]);
  } else if (modo === "rapidos") {
    await enviarNativo(x, texto, ops.slice(0, 3).map((o) => ({ name: "quick_reply", buttonParamsJson: JSON.stringify({ display_text: o.label, id: o.id }) })));
  } else if (modo === "lista-antiga") {
    await sock.sendMessage(alvo, { text: texto, footer: RODAPE, title: "Menu RPG", buttonText: titulo, sections: [{ title: "Menu RPG", rows: ops.map((o) => ({ title: o.title, description: o.description, rowId: o.id })) }] }, opt);
  } else if (modo === "classico") {
    await sock.sendMessage(alvo, { text: texto, footer: RODAPE, buttons: ops.slice(0, 3).map((o) => ({ buttonId: o.id, buttonText: { displayText: o.label }, type: 1 })), headerType: 1 }, opt);
  }
  return true;
}

export default defineCommand(
  {
    name: "menurpg", description: "Menu do RPG com botões (e versão em texto)",
    commands: ["menurpg", "menu-rpg", "menurpg-texto", "testebotoes"],
    usage: `${PREFIX}menurpg | ${PREFIX}menurpg loja | ${PREFIX}menurpg-texto | ${PREFIX}testebotoes lista-nativa`,
    always: true,
  },
  async (x) => {
    const arg = R.norm(x.words[0]);

    if (x.cmd === "testebotoes") {
      if (!MODOS.includes(arg)) return x.reply(`🧪 Escolha um tipo de botão:\n${MODOS.map((m) => `• ${PREFIX}testebotoes ${m}`).join("\n")}`);
      try { await enviarBotoes(x, arg, null); } catch (e) { return x.reply(`❌ Esse tipo deu erro: ${e.message}`); }
      return x.reply(`🧪 Enviei no tipo *${arg}*. Apareceu botão? Se sim, coloque esse nome em MODO no rpg-menu.js.`);
    }

    const cat = CATS[arg] ? arg : null;
    await x.reply(cat ? textoCategoria(cat) : textoPrincipal(R.group(x.jid).enabled));
    if (x.cmd === "menurpg-texto") return;
    try { await enviarBotoes(x, MODO, cat); } catch (e) { console.error("[RPG menu] botões falharam:", e.message); }
  }
);