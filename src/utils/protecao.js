
import * as CFG from "../config.js";

import {
  desembrulhar,
  ehInvisivel,
  ehPagamento,
  ehBypass,
} from "./deteccao.js";

import {
  obterGrupo,
  grupoCfg,
  dig,
  identidade,
  iguais,
  adicionarLista,
  localizar,
  acharParticipante,
} from "./lista-negra.js";

// Código do evento GROUP_PARTICIPANT_LEAVE no Baileys.
const GROUP_PARTICIPANT_LEAVE = 32;

// Funções usadas pelo comando seguranca.js.
export {
  estado,
  alternar,
  dig,
  adicionarLista,
  removerLista,
  textoLista,
  acharParticipante,
} from "./lista-negra.js";

const PROTEGER_ADMINS = false;
const IDADE_MAX_S = 120;

const vistos = new Set();
const filas = new Map();

function protegido(q) {
  const donos = [
    CFG.OWNER_LID,
    CFG.BOT_LID,
    CFG.OWNER_NUMBER,
  ].map(dig).filter(Boolean);

  return donos.some(
    (d) => d === q.lid || d === q.numero
  );
}

function tempo(ts) {
  if (ts && typeof ts === "object") {
    return ts.toNumber
      ? ts.toNumber()
      : Number(ts.low);
  }

  return Number(ts);
}

function jidLimpo(jid) {
  return String(jid || "").replace(/:\d+(?=@)/, "");
}

function enfileirar(grupo, tarefa) {
  const anterior =
    filas.get(grupo) || Promise.resolve();

  const atual = anterior
    .catch(() => {})
    .then(tarefa);

  filas.set(grupo, atual);

  atual.finally(() => {
    if (filas.get(grupo) === atual) {
      filas.delete(grupo);
    }
  }).catch(() => {});

  return atual;
}

async function tentar(nome, tarefa) {
  try {
    await tarefa();
    return true;
  } catch (erro) {
    console.error(
      `[SEGURANCA] Falha em ${nome}:`,
      erro.message
    );

    return false;
  }
}

// ---------- punição ----------
async function executar(
  socket,
  webMessage,
  quem,
  tipo
) {
  const key = webMessage.key;
  const grupo = key.remoteJid;
  const participanteOriginal = key.participant;

  const ehLista = tipo === "lista";

  let participante = jidLimpo(
    participanteOriginal
  );

  let meta = null;
  let pessoa = null;
  let fechadoPorNos = false;

  try {
    meta = await socket.groupMetadata(grupo);

    pessoa = localizar(
      meta,
      [quem.lid, quem.numero].filter(Boolean)
    );
  } catch (erro) {
    console.error(
      "[SEGURANCA] Não foi possível consultar o grupo:",
      erro.message
    );
  }

  if (pessoa) {
    quem.lid ||= pessoa.lid;
    quem.numero ||= pessoa.numero;

    participante = jidLimpo(
      pessoa.id || participante
    );
  }

  if (!participante) return;

  if (PROTEGER_ADMINS && pessoa?.admin) {
    console.log(
      "[SEGURANCA] Administrador protegido."
    );
    return;
  }

  // Preserva o estado anterior do grupo.
  const estavaFechado = Boolean(meta?.announce);

  // 1. Apaga a mensagem infratora.
  await tentar("apagar mensagem", async () => {
    await socket.sendMessage(grupo, {
      delete: {
        remoteJid: grupo,
        fromMe: false,
        id: key.id,
        participant: participanteOriginal,
      },
    });
  });

  if (ehLista) {
    await tentar(
      "banir pessoa da lista negra",
      async () => {
        await socket.groupParticipantsUpdate(
          grupo,
          [participante],
          "remove"
        );
      }
    );

    return;
  }

  // 2. Fecha o grupo somente se estava aberto.
  if (meta && !estavaFechado) {
    fechadoPorNos = await tentar(
      "fechar grupo",
      async () => {
        await socket.groupSettingUpdate(
          grupo,
          "announcement"
        );
      }
    );
  }

  // 3. Registra na lista negra antes do banimento.
  try {
    adicionarLista(
      grupo,
      quem,
      `${tipo} (automático)`
    );
  } catch (erro) {
    console.error(
      "[SEGURANCA] Erro ao salvar lista negra:",
      erro.message
    );
  }

  // 4. Remove o participante.
  await tentar("banir pessoa", async () => {
    await socket.groupParticipantsUpdate(
      grupo,
      [participante],
      "remove"
    );
  });

  // 5. Reabre somente se esta rotina conseguiu fechar.
  if (fechadoPorNos) {
    await tentar("abrir grupo", async () => {
      await socket.groupSettingUpdate(
        grupo,
        "not_announcement"
      );
    });
  }
}

// ---------- lista negra ----------
async function removerListados(
  socket,
  grupo,
  digitos
) {
  const g = grupoCfg(grupo);

  const p = await acharParticipante(
    socket,
    grupo,
    digitos
  );

  if (
    !p ||
    !g.lista.some((e) => iguais(e, p))
  ) {
    return;
  }

  await socket.groupParticipantsUpdate(
    grupo,
    [p.id],
    "remove"
  );
}

export async function removerAgora(
  socket,
  grupo,
  digitos
) {
  return removerListados(
    socket,
    grupo,
    digitos
  );
}

// ---------- gancho de proteção ----------
export function protegerGrupo(
  socket,
  webMessage
) {
  try {
    const key = webMessage?.key;
    const grupo = key?.remoteJid;

    if (
      !grupo ||
      !grupo.endsWith("@g.us") ||
      key.fromMe
    ) {
      return false;
    }

    const g = obterGrupo(grupo);

    if (!g) return false;

    const temLista = g.lista.length > 0;

    if (
      !temLista &&
      !g.invisivel &&
      !g.pagamento &&
      !g.bypass
    ) {
      return false;
    }

    const ts = tempo(
      webMessage.messageTimestamp
    );

    if (
      ts &&
      Date.now() / 1000 - ts > IDADE_MAX_S
    ) {
      return false;
    }

    // Verifica participantes adicionados que já estão na lista negra.
    if (
      webMessage.messageStubType &&
      temLista
    ) {
      if (
        webMessage.messageStubType === GROUP_PARTICIPANT_LEAVE ||
        webMessage.messageStubType === 28
      ) {
        return false;
      }

      const params =
        webMessage.messageStubParameters || [];

      const nums = params.flatMap(
        (p) => String(p).match(/\d{7,}/g) || []
      );

      if (nums.length) {
        removerListados(
          socket,
          grupo,
          nums
        ).catch((erro) => {
          console.error(
            "[SEGURANCA]",
            erro.message
          );
        });

        return true;
      }

      return false;
    }

    if (
      !webMessage.message ||
      !key.participant
    ) {
      return false;
    }

    const quem = identidade(key);

    if (protegido(quem)) return false;

    if (key.id && vistos.has(key.id)) {
      return true;
    }

    let tipo = null;

    if (
      temLista &&
      g.lista.some((e) => iguais(e, quem))
    ) {
      tipo = "lista";
    } else {
      const d = desembrulhar(
        webMessage.message
      );

      if (
        g.pagamento &&
        ehPagamento(webMessage, d)
      ) {
        tipo = "uma mensagem de pagamento";
      } else if (
        g.invisivel &&
        ehInvisivel(d.textos)
      ) {
        tipo = "uma mensagem invisível";
      } else if (
        g.bypass &&
        ehBypass(d)
      ) {
        tipo = "uma tentativa de bypass";
      }
    }

    if (!tipo) return false;

    if (key.id) {
      vistos.add(key.id);

      if (vistos.size > 1000) {
        vistos.delete(
          vistos.values().next().value
        );
      }
    }

    enfileirar(grupo, () =>
      executar(
        socket,
        webMessage,
        quem,
        tipo
      )
    ).catch((erro) => {
      console.error(
        "[SEGURANCA] Erro na punição:",
        erro.message
      );
    });

    return true;
  } catch (erro) {
    console.error(
      "[SEGURANCA] Erro na detecção:",
      erro.message
    );

    return false;
  }
}
