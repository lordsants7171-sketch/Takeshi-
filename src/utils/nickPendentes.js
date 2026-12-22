// Controle das listas de nick por grupo e participante.

const pendentes = new Map();

const TEMPO_EXPIRACAO = 10 * 60 * 1000;

function normalizarJid(valor) {
  return String(valor || "")
    .replace(/:\d+@/, "@")
    .trim();
}

function chave(groupJid, participantJid) {
  return `${normalizarJid(groupJid)}::${normalizarJid(participantJid)}`;
}

export function salvarListaNick({
  groupJid,
  participantJid,
  palavra,
  estilos,
}) {
  pendentes.set(chave(groupJid, participantJid), {
    palavra: String(palavra),
    estilos: Array.isArray(estilos) ? estilos.slice(0, 20) : [],
    criadoEm: Date.now(),
  });
}

export function consumirEscolhaNick({
  groupJid,
  participantJid,
  numero,
}) {
  const id = chave(groupJid, participantJid);
  const lista = pendentes.get(id);

  if (!lista) return null;

  if (Date.now() - lista.criadoEm > TEMPO_EXPIRACAO) {
    pendentes.delete(id);
    return null;
  }

  const indice = Number(numero) - 1;

  if (
    !Number.isInteger(indice) ||
    indice < 0 ||
    indice >= lista.estilos.length
  ) {
    return null;
  }

  const escolhido = lista.estilos[indice];

  pendentes.delete(id);

  return escolhido || null;
}
