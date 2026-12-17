
import { hasPaymentMessage } from "./paymentMessage.js";

// Ajustes
const INVISIVEL_MIN = 20;
const TEXTO_MAX = 30000;

const EMBRULHOS = [
  "ephemeralMessage",
  "viewOnceMessage",
  "viewOnceMessageV2",
  "viewOnceMessageV2Extension",
  "documentWithCaptionMessage",
  "editedMessage",
  "lottieStickerMessage",
  "botInvokeMessage",
];

const INVISIVEIS =
  /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180E\u2800\u3164\uFFA0\uFFF9-\uFFFB]|\uDB40[\uDC00-\uDC7F]/g;

const BIDI = /[\u202A-\u202E\u2066-\u2069]/g;

const CHAVES_PAGAMENTO = [
  "requestPaymentMessage",
  "sendPaymentMessage",
  "cancelPaymentRequestMessage",
  "declinePaymentRequestMessage",
  "paymentInviteMessage",
  "invoiceMessage",
];

const BOTOES_PAGAMENTO = [
  "review_and_pay",
  "payment_info",
  "review_order",
  "order_details",
  "payment_status",
  "payment_method",
];

const URL =
  /(?:https?|hxxps?):\/\/|www\.|(?:[a-z0-9-]+\.)+(?:com|net|org|info|biz|app|dev|br|io|me|gg|xyz|site|online)\b/i;

function contarCamadas(msg) {
  let atual = msg;
  let prof = 0;

  while (atual && prof < 20) {
    const chave = EMBRULHOS.find(
      (k) => atual[k]?.message
    );

    if (chave) {
      atual = atual[chave].message;
      prof++;
      continue;
    }

    if (atual.protocolMessage?.editedMessage) {
      atual = atual.protocolMessage.editedMessage;
      prof++;
      continue;
    }

    break;
  }

  return { atual, prof };
}

// Extrai textos e nomes dos campos da mensagem.
export function desembrulhar(msg) {
  const textos = [];
  const chaves = new Set();
  const vistos = new WeakSet();

  function percorrer(obj, profundidade = 0) {
    if (!obj || typeof obj !== "object") return;
    if (profundidade > 15 || vistos.has(obj)) return;
    if (ArrayBuffer.isView(obj)) return;

    vistos.add(obj);

    for (const [k, v] of Object.entries(obj)) {
      chaves.add(k);

      if (
        typeof v === "string" &&
        /text|caption|title|description|content|url|displayText|button|name/i.test(k)
      ) {
        textos.push(v);
      } else if (v && typeof v === "object") {
        percorrer(v, profundidade + 1);
      }
    }
  }

  percorrer(msg);

  const { atual, prof } = contarCamadas(msg);

  return {
    atual,
    prof,
    chaves,
    textos,
  };
}

// Detecta mensagens compostas por caracteres invisíveis.
export function ehInvisivel(textos) {
  for (const t of textos) {
    if (typeof t !== "string" || !t) continue;

    const inv = (t.match(INVISIVEIS) || []).length;
    const resto = t
      .replace(INVISIVEIS, "")
      .replace(/\s+/g, "");

    if (
      !resto &&
      (inv >= INVISIVEL_MIN || t.length >= 200)
    ) {
      return true;
    }

    if (
      t.length >= 100 &&
      inv / t.length >= 0.85
    ) {
      return true;
    }

    if ((t.match(BIDI) || []).length >= 40) {
      return true;
    }
  }

  return false;
}

// Detecta mensagens de pagamento.
export function ehPagamento(webMessage, d) {
  try {
    if (hasPaymentMessage(webMessage)) return true;
  } catch {}

  if (
    CHAVES_PAGAMENTO.some(
      (k) => d.chaves.has(k)
    )
  ) {
    return true;
  }

  const nf =
    d.atual?.interactiveMessage?.nativeFlowMessage;

  const botoes = nf?.buttons || [];

  return botoes.some(
    (b) => b && BOTOES_PAGAMENTO.includes(b.name)
  );
}

// Detecta links disfarçados e conteúdo que tenta escapar.
function temLinkDisfarcado(texto) {
  if (!texto) return false;

  const original = String(texto);
  const normalizado = original.normalize("NFKC");

  const semInvisiveis = normalizado.replace(
    INVISIVEIS,
    ""
  );

  const pontuacao = semInvisiveis
    .replace(/\[\s*\.\s*\]|\(\s*\.\s*\)/g, ".")
    .replace(/\[\s*dot\s*\]/gi, ".")
    .replace(/\[\s*ponto\s*\]/gi, ".");

  const compacto = pontuacao.replace(/\s+/g, "");

  INVISIVEIS.lastIndex = 0;
  BIDI.lastIndex = 0;

  const tinhaControle =
    INVISIVEIS.test(normalizado) ||
    BIDI.test(normalizado);

  INVISIVEIS.lastIndex = 0;
  BIDI.lastIndex = 0;

  const tinhaDisfarce =
    /\[\s*\.\s*\]|\(\s*\.\s*\)|\[\s*(?:dot|ponto)\s*\]/i.test(original);

  const urlNormal = URL.test(original);
  const urlCompacta = URL.test(compacto);

  if (
    urlCompacta &&
    !urlNormal &&
    (tinhaControle || tinhaDisfarce || /\s/.test(original))
  ) {
    return true;
  }

  if (
    /\b[a-z0-9-]{2,}\s+(?:dot|ponto)\s+(?:com|net|org|info|br|io)\b/i.test(original)
  ) {
    return true;
  }

  return false;
}

// Não considera botões e listas normais como bypass.
export function ehBypass(d) {
  if (d.prof >= 6) return true;

  if (
    d.textos.some(
      (t) => typeof t === "string" &&
        t.length > TEXTO_MAX
    )
  ) {
    return true;
  }

  return d.textos.some(temLinkDisfarcado);
}
