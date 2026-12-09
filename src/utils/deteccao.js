import { hasPaymentMessage } from "./paymentMessage.js";

// ----- ajustes -----
const INVISIVEL_MIN = 20; // mínimo de caracteres invisíveis para ser "mensagem invisível"
const TEXTO_MAX = 30000;  // texto maior que isso conta como bypass (mensagem gigante)

const EMBRULHOS = ["ephemeralMessage", "viewOnceMessage", "viewOnceMessageV2", "viewOnceMessageV2Extension", "documentWithCaptionMessage", "editedMessage", "lottieStickerMessage", "botInvokeMessage"];

// Abre as "camadas" da mensagem e junta tudo que tem de texto
export function desembrulhar(msg) {
  let atual = msg, prof = 0;
  const chaves = new Set(), textos = [];
  while (atual && prof < 12) {
    Object.keys(atual).forEach((k) => chaves.add(k));
    const candidatos = [
      atual.conversation,
      atual.extendedTextMessage && atual.extendedTextMessage.text,
      atual.imageMessage && atual.imageMessage.caption,
      atual.videoMessage && atual.videoMessage.caption,
      atual.documentMessage && atual.documentMessage.caption,
      atual.interactiveMessage && atual.interactiveMessage.body && atual.interactiveMessage.body.text,
      atual.buttonsMessage && atual.buttonsMessage.contentText,
    ];
    for (const t of candidatos) if (typeof t === "string") textos.push(t);
    const emb = EMBRULHOS.find((k) => atual[k] && atual[k].message);
    if (emb) { atual = atual[emb].message; prof++; continue; }
    if (atual.protocolMessage && atual.protocolMessage.editedMessage) { atual = atual.protocolMessage.editedMessage; prof++; continue; }
    break;
  }
  return { atual: atual, prof: prof, chaves: chaves, textos: textos };
}

// ---------- mensagem invisível ----------
const INVISIVEIS = /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180E\u2800\u3164\uFFA0\uFFF9-\uFFFB]|\uDB40[\uDC00-\uDC7F]/g;
const BIDI = /[\u202A-\u202E\u2066-\u2069]/g;
export function ehInvisivel(textos) {
  for (const t of textos) {
    if (!t || t.length < INVISIVEL_MIN) continue;
    const inv = (t.match(INVISIVEIS) || []).length;
    const resto = t.replace(INVISIVEIS, "").replace(/\s+/g, "");
    if (!resto && (inv >= INVISIVEL_MIN || t.length >= 200)) return true; // só invisível ou branco
    if (t.length >= 100 && inv / t.length >= 0.85) return true;            // quase tudo invisível
    if ((t.match(BIDI) || []).length >= 40) return true;                   // enxurrada de controle de direção
  }
  return false;
}

// ---------- pagamento ----------
const CHAVES_PAGAMENTO = ["requestPaymentMessage", "sendPaymentMessage", "cancelPaymentRequestMessage", "declinePaymentRequestMessage", "paymentInviteMessage", "invoiceMessage"];
const BOTOES_PAGAMENTO = ["review_and_pay", "payment_info", "review_order", "order_details", "payment_status", "payment_method"];
export function ehPagamento(webMessage, d) {
  try { if (hasPaymentMessage(webMessage)) return true; } catch (e) { /* segue */ }
  if (CHAVES_PAGAMENTO.some((k) => d.chaves.has(k))) return true;
  const nf = d.atual && d.atual.interactiveMessage && d.atual.interactiveMessage.nativeFlowMessage;
  const botoes = (nf && nf.buttons) || [];
  return botoes.some((b) => b && BOTOES_PAGAMENTO.includes(b.name));
}

// ---------- bypass ----------
const INTERATIVAS = ["interactiveMessage", "buttonsMessage", "listMessage", "templateMessage"];
export function ehBypass(d) {
  if (d.prof >= 3) return true;                               // embrulhada em camadas demais
  if (INTERATIVAS.some((k) => d.chaves.has(k))) return true;  // usuário comum não envia isso
  return d.textos.some((t) => t && t.length > TEXTO_MAX);     // texto gigante
}
// FIM deteccao.js