import { InvalidParameterError } from "../../errors/index.js";
import { salvarListaNick } from "../../utils/nickPendentes.js";

function mapearFaixa(texto, inicioMaiuscula, inicioMinuscula, inicioDigito = null) {
  return Array.from(String(texto)).map((caractere) => {
    const codigo = caractere.codePointAt(0);

    if (codigo >= 65 && codigo <= 90) {
      return String.fromCodePoint(inicioMaiuscula + codigo - 65);
    }

    if (codigo >= 97 && codigo <= 122) {
      return String.fromCodePoint(inicioMinuscula + codigo - 97);
    }

    if (inicioDigito !== null && codigo >= 48 && codigo <= 57) {
      return String.fromCodePoint(inicioDigito + codigo - 48);
    }

    return caractere;
  }).join("");
}

function aplicarEstilo(palavra, estilo) {
  const estilosUnicode = [
    (s) => mapearFaixa(s, 0x1D400, 0x1D41A, 0x1D7CE), // negrito
    (s) => mapearFaixa(s, 0x1D434, 0x1D44E), // itálico
    (s) => mapearFaixa(s, 0x1D468, 0x1D482), // negrito itálico
    (s) => mapearFaixa(s, 0x1D49C, 0x1D4B6), // script
    (s) => mapearFaixa(s, 0x1D4D0, 0x1D4EA), // script negrito
    (s) => mapearFaixa(s, 0x1D504, 0x1D51E), // fraktur
    (s) => mapearFaixa(s, 0x1D538, 0x1D552, 0x1D7D8), // double-struck
    (s) => mapearFaixa(s, 0x1D5A0, 0x1D5BA, 0x1D7E2), // sans
    (s) => mapearFaixa(s, 0x1D5D4, 0x1D5EE, 0x1D7EC), // sans negrito
    (s) => mapearFaixa(s, 0x1D608, 0x1D622), // sans itálico
    (s) => mapearFaixa(s, 0x1D63C, 0x1D656), // sans negrito itálico
    (s) => mapearFaixa(s, 0x1D670, 0x1D68A, 0x1D7F6), // monospace

    // largura completa
    (s) => Array.from(s).map((c) => {
      const n = c.codePointAt(0);
      return n >= 33 && n <= 126
        ? String.fromCodePoint(n + 0xFEE0)
        : c;
    }).join(""),

    // letras circuladas
    (s) => Array.from(s).map((c) => {
      const n = c.toUpperCase().codePointAt(0);
      return n >= 65 && n <= 90
        ? String.fromCodePoint(0x24B6 + n - 65)
        : c;
    }).join(""),

    // letras em círculo negativo
    (s) => Array.from(s).map((c) => {
      const n = c.toUpperCase().codePointAt(0);
      return n >= 65 && n <= 90
        ? String.fromCodePoint(0x1F150 + n - 65)
        : c;
    }).join(""),

    // letras quadradas
    (s) => Array.from(s).map((c) => {
      const n = c.toUpperCase().codePointAt(0);
      return n >= 65 && n <= 90
        ? String.fromCodePoint(0x1F130 + n - 65)
        : c;
    }).join(""),

    (s) => `『${s}』`,
    (s) => `꧁༺ ${s} ༻꧂`,
    (s) => `★彡 ${s} 彡★`,

    // sublinhado
    (s) => Array.from(s).map((c) =>
      /[A-Za-z0-9]/.test(c) ? c + "\u0332" : c
    ).join(""),

    // riscado
    (s) => Array.from(s).map((c) =>
      /[A-Za-z0-9]/.test(c) ? c + "\u0336" : c
    ).join(""),
  ];

  return estilosUnicode[estilo](palavra);
}

export default {
  name: "nick",
  description: "Criar 20 estilos diferentes para um nick",
  commands: ["nick"],
  usage: "/nick palavra",

  handle: async ({
    args,
    fullArgs,
    remoteJid,
    userLid,
    webMessage,
    sendReply,
    isGroup,
  }) => {
    if (!isGroup) {
      await sendReply("Esse comando só pode ser usado em grupos.");
      return;
    }

    const palavra = String(
      fullArgs ||
      (Array.isArray(args) ? args.join(" ") : "") ||
      ""
    ).trim();

    if (!palavra) {
      throw new InvalidParameterError(
        "Digite uma palavra. Exemplo: /nick Takeshi"
      );
    }

    if (Array.from(palavra).length > 32) {
      throw new InvalidParameterError(
        "Use uma palavra ou frase com até 32 caracteres."
      );
    }

    const participante =
      userLid ||
      webMessage?.key?.participant ||
      webMessage?.key?.remoteJid;

    if (!participante) {
      await sendReply(
        "Não consegui identificar quem pediu a lista. Tente novamente."
      );
      return;
    }

    const estilos = Array.from(
      { length: 20 },
      (_, indice) => aplicarEstilo(palavra, indice)
    );

    salvarListaNick({
      groupJid: remoteJid,
      participantJid: participante,
      palavra,
      estilos,
    });

    const linhas = estilos.map(
      (estilo, indice) => `${indice + 1}. ${estilo}`
    );

    await sendReply(
      `🎨 *20 estilos para:* ${palavra}\n\n` +
      linhas.join("\n") +
      "\n\n🔢 *Envie somente o número de 1 a 20 para escolher.*\n" +
      "⏳ A lista expira em 10 minutos e só você pode escolher."
    );
  },
};