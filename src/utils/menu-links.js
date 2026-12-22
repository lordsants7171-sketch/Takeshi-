import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.resolve(__dirname, "../../database");
const ARQUIVO = path.join(DIR, "menubot-link.json");

export const TEXTO_PADRAO = "🔗 Abrir link";

export function lerLink() {
  try { const j = JSON.parse(fs.readFileSync(ARQUIVO, "utf8")); return j && j.url ? j : null; } catch (e) { return null; }
}
export function salvarLink(url, texto) {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(ARQUIVO, JSON.stringify({ url: url, texto: texto || TEXTO_PADRAO }));
}
export function removerLink() {
  if (!fs.existsSync(ARQUIVO)) return false;
  fs.unlinkSync(ARQUIVO);
  return true;
}
// aceita qualquer link http/https (com ou sem "https://"): site, Instagram, YouTube, grupo de WhatsApp, Drive, Pix, etc.
export function normalizar(entrada) {
  let t = String(entrada || "").trim();
  if (!t) return { erro: "Nenhum link informado." };
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(t) && !/^https?:\/\//i.test(t)) return { erro: "O WhatsApp só abre links que começam com http ou https." };
  if (/^(javascript|data|file|tel|mailto|sms):/i.test(t)) return { erro: "O WhatsApp só abre links que começam com http ou https." };
  if (!/^https?:\/\//i.test(t)) t = "https://" + t.replace(/^\/+/, "");
  if (t.length > 2000) return { erro: "Esse link é grande demais." };
  let u;
  try { u = new URL(t); } catch (e) { return { erro: "Esse link não parece válido." }; }
  if (!u.hostname.includes(".")) return { erro: "Esse link não parece válido (faltou o endereço do site)." };
  return { url: u.href };
}
// manda o botão do link (se o botão interativo falhar, manda o link em texto)
export async function enviarLink(socket, jid, citada) {
  const l = lerLink();
  if (!l) return false;
  try {
    const B = await import("baileys");
    const W = B.generateWAMessageFromContent ? B : B.default;
    const IM = W.proto.Message.InteractiveMessage;
    const botao = { name: "cta_url", buttonParamsJson: JSON.stringify({ display_text: l.texto, url: l.url, merchant_url: l.url }) };
    const msg = W.generateWAMessageFromContent(jid, {
      viewOnceMessage: { message: {
        messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2 },
        interactiveMessage: IM.create({
          body: IM.Body.create({ text: `${l.texto}\n${l.url}` }), footer: IM.Footer.create({ text: "🤖 Menu do bot" }),
          header: IM.Header.create({ title: "", subtitle: "", hasMediaAttachment: false }),
          nativeFlowMessage: IM.NativeFlowMessage.create({ buttons: [botao], messageParamsJson: "" }),
        }),
      } },
    }, { quoted: citada, userJid: socket.user && socket.user.id });
    const nos = [{ tag: "biz", attrs: {}, content: [{ tag: "interactive", attrs: { type: "native_flow", v: "1" }, content: [{ tag: "native_flow", attrs: { v: "9", name: "mixed" } }] }] }];
    if (!jid.endsWith("@g.us")) nos.push({ tag: "bot", attrs: { biz_bot: "1" } });
    await socket.relayMessage(jid, msg.message, { messageId: msg.key.id, additionalNodes: nos });
  } catch (e) {
    console.error("[menu-link] botão falhou, mandando em texto:", e.message);
    await socket.sendMessage(jid, { text: `${l.texto}\n${l.url}` });
  }
  return true;
}
// FIM menu-link.js