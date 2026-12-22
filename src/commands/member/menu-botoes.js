import * as CFG from "../../config.js";
import { CATS } from "../../utils/menu-dados.js";
import * as V from "../../utils/menu-video.js";
import * as A from "../../utils/menu-audio.js";
import * as L from "../../utils/menu-link.js";

const PREFIX = CFG.PREFIX || "/";
const BOT_NAME = CFG.BOT_NAME || "Bot";
const RODAPE = "🤖 Menu do bot";
// false = o botão do link vem numa mensagem logo abaixo do menu (mais seguro). true = tenta o botão dentro do próprio menu.
const LINK_JUNTO = false;

const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

// categoria simples (só "itens") vira uma seção única
function subsDe(c) { return c.subs || { todos: { nome: c.nome, itens: c.itens } }; }
function total(c) { return Object.values(subsDe(c)).reduce((a, s) => a + s.itens.length, 0); }

// ---------- textos (mesmo formato do menu de texto) ----------
function cabecalho(P) {
  const d = new Date();
  return `╭━━⪩ BEM VINDO! ⪨━━\n▢\n▢ • ${BOT_NAME}\n▢ • Data: ${d.toLocaleDateString("pt-br")}\n▢ • Hora: ${d.toLocaleTimeString("pt-br")}\n▢ • Prefixo: ${P}\n▢\n╰━━─「🪐」─━━`;
}
function linhaCmd(it, P) { return `▢ • ${P}${it[0]}${it[2] && it[2].includes("t") ? " (1/0)" : ""}`; }
function bloco(titulo, emoji, itens, P) {
  return `╭━━⪩ ${titulo} ⪨━━\n▢\n${itens.map((i) => linhaCmd(i, P)).join("\n")}\n▢\n╰━━─「${emoji}」─━━`;
}
function blocoCategoria(c, P) {
  const todos = Object.values(subsDe(c)).flatMap((s) => s.itens);
  return bloco(c.nome, c.emoji, todos, P);
}
function textoCompleto(P) {
  return cabecalho(P) + "\n\n" + Object.values(CATS).map((c) => blocoCategoria(c, P)).join("\n\n");
}

// ---------- telas (cada uma cabe numa lista de no máx. 10 linhas) ----------
function telaPrincipal(P) {
  const linhas = Object.entries(CATS).map(([k, c]) => ({ title: `${c.emoji} ${c.nome}`.slice(0, 24), description: `${total(c)} comandos`, id: `${P}menubot ${k}` }));
  return { corpo: `${cabecalho(P)}\n\n👇 Toque em *Abrir menu* e escolha a categoria`, linhas, plano: textoCompleto(P), video: true };
}
function telaSecoes(k, P) {
  const c = CATS[k];
  const linhas = Object.entries(c.subs).map(([id, s]) => ({ title: s.nome.slice(0, 24), description: `${s.itens.length} comandos`, id: `${P}menubot ${k} ${id}` }));
  linhas.push({ title: "↩️ Menu principal", description: "Voltar às categorias", id: `${P}menubot` });
  return { corpo: `${c.emoji} *${c.nome}*\n\n👇 Escolha a seção`, linhas, plano: blocoCategoria(c, P) };
}
function telaComandos(k, sid, P) {
  const c = CATS[k], s = subsDe(c)[sid];
  const linhas = s.itens.map(([cmd, desc, f]) => ({
    title: (P + cmd).slice(0, 24),
    description: (desc + (f && f.includes("t") ? " (1/0)" : "")).slice(0, 72),
    id: f && f.includes("x") ? `${P}menubot aviso ${cmd}` : P + cmd,
  }));
  const unica = !c.subs;
  linhas.push({ title: "↩️ Voltar", description: unica ? "Menu principal" : "Seções de " + c.nome, id: unica ? `${P}menubot` : `${P}menubot ${k}` });
  const titulo = unica ? c.nome : `${c.nome} • ${s.nome}`;
  return { corpo: bloco(titulo, c.emoji, s.itens, P) + "\n\n👇 Toque em *Abrir menu* para usar", linhas, plano: bloco(titulo, c.emoji, s.itens, P) };
}

// Botão nativo: o Baileys não envia sozinho, então juntamos os nós extras exigidos pelo WhatsApp.
async function enviarLista(c, texto, linhas, comVideo, linkBtn) {
  const sock = c.socket, jid = c.remoteJid;
  if (!sock) throw new Error("sem socket");
  const B = await import("baileys");
  const W = B.generateWAMessageFromContent ? B : B.default;
  const IM = W.proto.Message.InteractiveMessage;
  let videoMsg = null; // vídeo do menu (definido com /set-video-menubot)
  if (comVideo) { try { videoMsg = await V.videoDoMenu(sock, W); } catch (e) { console.error("[menu-botoes] vídeo falhou:", e.message); } }
  const botao = { name: "single_select", buttonParamsJson: JSON.stringify({ title: "📜 Abrir menu", sections: [{ title: "Menu", rows: linhas }] }) };
  const botoes = [botao];
  if (linkBtn) botoes.push({ name: "cta_url", buttonParamsJson: JSON.stringify({ display_text: linkBtn.texto, url: linkBtn.url, merchant_url: linkBtn.url }) });
  const msg = W.generateWAMessageFromContent(jid, {
    viewOnceMessage: { message: {
      messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2 },
      interactiveMessage: IM.create({
        body: IM.Body.create({ text: texto }), footer: IM.Footer.create({ text: RODAPE }),
        header: videoMsg ? IM.Header.create({ title: "", subtitle: "", hasMediaAttachment: true, videoMessage: videoMsg }) : IM.Header.create({ title: "", subtitle: "", hasMediaAttachment: false }),
        nativeFlowMessage: IM.NativeFlowMessage.create({ buttons: botoes, messageParamsJson: "" }),
      }),
    } },
  }, { quoted: c.webMessage, userJid: sock.user && sock.user.id });
  const nos = [{ tag: "biz", attrs: {}, content: [{ tag: "interactive", attrs: { type: "native_flow", v: "1" }, content: [{ tag: "native_flow", attrs: { v: "9", name: "mixed" } }] }] }];
  if (!jid.endsWith("@g.us")) nos.push({ tag: "bot", attrs: { biz_bot: "1" } });
  await sock.relayMessage(jid, msg.message, { messageId: msg.key.id, additionalNodes: nos });
}

export default {
  name: "menubot",
  description: "Menu geral do bot com botões",
  commands: ["menubot", "menu-botoes", "menubot-texto", "menurpg"],
  usage: `${PREFIX}menubot`,
  handle: async (c) => {
    const P = c.prefix || PREFIX;
    const m = c.webMessage?.message || {};
    const text = m.conversation || m.extendedTextMessage?.text || "";
    // o bot entrega o nome do comando sem hífen (menubot-texto vira menubottexto)
    const cmd = norm(c.commandName || text.trim().slice(P.length).split(/\s+/)[0]).replace(/[^a-z0-9]/g, "");
    const args = String(c.fullArgs != null ? c.fullArgs : text.trim().split(/\s+/).slice(1).join(" ")).trim().split(/\s+/).filter(Boolean);
    let k = norm(args[0]) === "admins" ? "admin" : norm(args[0]);
    let sid = norm(args[1]);
    if (cmd === "menurpg") { k = "rpg"; sid = norm(args[0]); }

    if (k === "aviso") return c.sendReply(`⚠️ Por segurança, ${P}${args[1] || "esse comando"} não roda por botão. Digite o comando manualmente.`);
    if (cmd === "menubottexto") return c.sendReply(textoCompleto(P));

    const cat = CATS[k];
    let tela;
    if (!cat) tela = telaPrincipal(P);
    else if (!cat.subs) tela = telaComandos(k, "todos", P);
    else if (cat.subs[sid]) tela = telaComandos(k, sid, P);
    else tela = telaSecoes(k, P);

    const link = tela.video ? L.lerLink() : null; // link do /add-link-menubot (só na tela inicial)
    let enviado = false, linkNoMenu = false;
    try { await enviarLista(c, tela.corpo, tela.linhas, tela.video, LINK_JUNTO ? link : null); enviado = true; linkNoMenu = !!(LINK_JUNTO && link); }
    catch (e) {
      console.error("[menu-botoes] envio falhou:", e.message);
      if (tela.video) {
        try { await enviarLista(c, tela.corpo, tela.linhas, false, null); enviado = true; }
        catch (e2) { console.error("[menu-botoes] botões falharam:", e2.message); }
      }
      if (!enviado) await c.sendReply(tela.plano);
    }
    if (link && !linkNoMenu) {
      try { await L.enviarLink(c.socket, c.remoteJid, c.webMessage); }
      catch (e) { console.error("[menu-botoes] link falhou:", e.message); }
    }
    // áudio do menu (definido com /set-audio-menubot): toca só quando pedem a tela inicial
    if (tela.video) {
      try { await A.tocarAudio(c.socket, c.remoteJid, c.webMessage); }
      catch (e) { console.error("[menu-botoes] áudio falhou:", e.message); }
    }
  },
};
// FIM menu-botoes.js