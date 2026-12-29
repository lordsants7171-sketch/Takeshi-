import * as J from "../../utils/jogos.js";
import * as F from "../../utils/familia-db.js";

const TEXTOS = {
  namorar: { titulo: "💕 *PEDIDO DE NAMORO*", frase: "quer namorar com" },
  casar: { titulo: "💍 *PEDIDO DE CASAMENTO*", frase: "quer casar com" },
  adotar: { titulo: "🍼 *PEDIDO DE ADOÇÃO*", frase: "quer adotar como filho(a)" },
};
const lista = (emoji, nome, pessoas) => `${emoji} ${nome}: ${pessoas.length ? pessoas.map(J.tag).join(", ") : "—"}`;
const jids = (...grupos) => [...new Set(grupos.flat().map((p) => p.jid).filter(Boolean))];

async function eu(c) {
  const p = await J.resolver(c, J.jogador(c));
  return { p: p, x: F.obter(c.remoteJid, p) };
}

async function pedir(c, tipo, resto) {
  const { P } = J.ler(c), jid = c.remoteJid, g = F.grupo(jid);
  const { p: euP, x: a } = await eu(c);
  let alvoP = J.alvoDe(c, resto);
  if (!alvoP && tipo === "casar" && a.status === "namorando") alvoP = F.conjuge(g, a); // /casar sozinho = pedir a quem você namora
  if (!alvoP) return c.sendReply(`Marque alguém ou responda a mensagem da pessoa.\nEx: ${P}${tipo} @pessoa`);
  alvoP = await J.resolver(c, alvoP);
  if (J.mesma(alvoP, euP)) return c.sendReply("🤨 Isso não dá para fazer com você mesmo.");
  if (J.ehBot(c, alvoP)) return c.sendReply("🤖 Eu sou só o bot, não entro em família. 😄");
  const b = F.obter(jid, alvoP);
  const erro = F.validar(tipo, g, a, b);
  if (erro) return J.falar(c.socket, jid, erro, jids([b]));
  const chave = jid + "|" + b.id, antigo = F.pedidos.get(chave);
  if (antigo && Date.now() - antigo.t < F.VALIDADE_MS) return J.falar(c.socket, jid, `⏳ ${J.tag(b)} já tem um pedido esperando resposta.`, jids([b]));
  F.pedidos.set(chave, { tipo: tipo, grupo: jid, a: a.id, b: b.id, t: Date.now() });
  const t = TEXTOS[tipo];
  await J.opcoes(c, `${t.titulo}\n\n${J.tag(a)} ${t.frase} ${J.tag(b)}!\n${J.tag(b)}, você aceita?`, [
    { title: "✅ Aceitar", description: "Dizer sim", id: P + "aceitar-pedido" },
    { title: "❌ Recusar", description: "Dizer não", id: P + "recusar-pedido" },
  ], jids([a, b]));
}

async function responder(c, aceitou) {
  const jid = c.remoteJid, g = F.grupo(jid), { p: euP } = await eu(c);
  const sou = F.achar(g, euP);
  let chave = null, pedido = null;
  for (const [k, p] of F.pedidos) if (p.grupo === jid && sou && p.b === sou.id) { chave = k; pedido = p; }
  if (!pedido) return c.sendReply("ℹ️ Não há nenhum pedido esperando a sua resposta.");
  F.pedidos.delete(chave);
  if (Date.now() - pedido.t > F.VALIDADE_MS) return c.sendReply("⌛ Esse pedido expirou. Peça de novo.");
  const a = g.pessoas[pedido.a], b = g.pessoas[pedido.b];
  if (!aceitou) return J.falar(c.socket, jid, `💔 ${J.tag(b)} recusou o pedido de ${J.tag(a)}.`, jids([a, b]));
  const erro = F.validar(pedido.tipo, g, a, b); // as coisas podem ter mudado enquanto esperava
  if (erro) return J.falar(c.socket, jid, `❌ O pedido não pode mais ser aceito.\n${erro}`, jids([a, b]));
  const pais = F.aplicar(pedido.tipo, g, a, b);
  F.salvar();
  if (pedido.tipo === "namorar") return J.falar(c.socket, jid, `💞 ${J.tag(a)} e ${J.tag(b)} agora estão *namorando*!`, jids([a, b]));
  if (pedido.tipo === "casar") return J.falar(c.socket, jid, `💒 ${J.tag(a)} e ${J.tag(b)} *se casaram*! Felicidades! 🎉`, jids([a, b]));
  return J.falar(c.socket, jid, `🍼 ${pais.map(J.tag).join(" e ")} adotou(aram) ${J.tag(b)}!\nBem-vindo(a) à família! 👨‍👩‍👧`, jids(pais, [b]));
}

async function mostrar(c, resto) {
  const { P } = J.ler(c), jid = c.remoteJid, g = F.grupo(jid);
  const { p: euP } = await eu(c);
  let alvoP = J.alvoDe(c, resto), propria = true;
  if (alvoP) { alvoP = await J.resolver(c, alvoP); propria = J.mesma(alvoP, euP); } else alvoP = euP;
  const x = F.achar(g, alvoP);
  const pais = x ? F.paisDe(g, x) : [], cj = x ? F.conjuge(g, x) : null;
  const filhos = x ? F.filhosDe(g, x) : [], irmaos = x ? F.irmaosDe(g, x) : [], netos = x ? F.netosDe(g, x) : [];
  const dono = x || { jid: alvoP.jid };
  if (!pais.length && !cj && !filhos.length) {
    return J.falar(c.socket, jid, `👨‍👩‍👧‍👦 ${propria ? "Você ainda não tem" : J.tag(dono) + " ainda não tem"} família neste grupo.\nComece com ${P}namorar @pessoa ou ${P}adotar @pessoa`, jids([dono]));
  }
  const casal = cj ? (x.status === "casado" ? lista("💍", "Esposo(a)", [cj]) : lista("💕", "Namorado(a)", [cj])) : "💍 Esposo(a): —";
  const texto = [
    `👨‍👩‍👧‍👦 *FAMÍLIA ${propria ? "DE VOCÊ" : "DE " + J.tag(dono)}*`, "",
    lista("👴", "Pai/Mãe", pais), casal, `🧍 ${propria ? "Você" : "Pessoa"}: ${J.tag(dono)}`,
    lista("👶", "Filhos", filhos), lista("👫", "Irmãos", irmaos), lista("🍼", "Netos", netos),
  ].join("\n");
  return J.falar(c.socket, jid, texto, jids([dono], pais, cj ? [cj] : [], filhos, irmaos, netos));
}

async function deserdar(c, resto) {
  const { P } = J.ler(c), jid = c.remoteJid, g = F.grupo(jid), { x: a } = await eu(c);
  let alvoP = J.alvoDe(c, resto);
  if (!alvoP) return c.sendReply(`Marque o filho(a) que você quer deserdar.\nEx: ${P}deserdar @pessoa`);
  alvoP = await J.resolver(c, alvoP);
  const b = F.achar(g, alvoP);
  if (!b || !b.pais.includes(a.id)) return c.sendReply("🚫 Essa pessoa não é seu filho(a) aqui no grupo.");
  b.pais = b.pais.filter((i) => i !== a.id);
  F.salvar();
  return J.falar(c.socket, jid, `💔 ${J.tag(a)} deserdou ${J.tag(b)}. Eles não são mais pai/mãe e filho(a).`, jids([a, b]));
}

async function orfa(c) {
  const g = F.grupo(c.remoteJid), { x: a } = await eu(c);
  if (!a.pais.length) return c.sendReply("ℹ️ Você já não tem pai nem mãe registrados aqui.");
  const antigos = F.paisDe(g, a);
  a.pais = [];
  F.salvar();
  return J.falar(c.socket, c.remoteJid, `🥀 ${J.tag(a)} saiu da família dos pais (${antigos.map(J.tag).join(" e ")}) e agora é órfã(o).\nO casamento e os filhos continuam.`, jids([a], antigos));
}

export default {
  name: "familia",
  description: "Família do grupo: namorar, casar, adotar, deserdar e ver a árvore",
  commands: ["familia", "namorar", "casar", "adotar", "deserdar", "orfa", "aceitar-pedido", "recusar-pedido"],
  usage: `${J.PREFIX}familia | ${J.PREFIX}namorar @pessoa | ${J.PREFIX}casar @pessoa | ${J.PREFIX}adotar @pessoa | ${J.PREFIX}deserdar @pessoa | ${J.PREFIX}orfa`,
  handle: async (c) => {
    const { cmd, resto } = J.ler(c);
    if (cmd === "namorar" || cmd === "casar" || cmd === "adotar") return pedir(c, cmd, resto);
    if (cmd === "aceitarpedido") return responder(c, true);
    if (cmd === "recusarpedido") return responder(c, false);
    if (cmd === "deserdar") return deserdar(c, resto);
    if (cmd === "orfa" || cmd === "orf") return orfa(c);
    return mostrar(c, resto);
  },
};
// FIM familia.js