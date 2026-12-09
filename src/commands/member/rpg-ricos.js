import * as R from "../../utils/rpg.js";
const { defineCommand, PREFIX, money } = R;

export default defineCommand(
  {
    name: "ricos", description: "Ranking dos mais ricos do grupo (ou global)",
    commands: ["ricos", "top-ricos"],
    usage: `${PREFIX}ricos | ${PREFIX}ricos global`,
  },
  async (x) => {
    const global = R.norm(x.words[0]) === "global";
    const lista = Object.entries(R.db.users)
      .filter(([, p]) => global || (p.grupos && p.grupos[x.jid]))
      .sort((a, b) => b[1].saldo - a[1].saldo);
    const med = ["🥇", "🥈", "🥉"];
    const L = [global ? "💎 *OS MAIS RICOS — GLOBAL*" : "💎 *OS MAIS RICOS DO GRUPO*", ""];
    lista.slice(0, 10).forEach(([id, p], i) => L.push(`${med[i] || "🔹"} Top ${i + 1} — ${p.nome}${R.db.emperor.jid === id ? " 👑" : ""} — ${money(p.saldo)}`));
    if (!lista.length) L.push("Ninguém jogou ainda neste grupo.");
    const pos = lista.findIndex(([id]) => id === x.uid);
    if (pos >= 0) L.push("", `📍 Sua posição: #${pos + 1} de ${lista.length}`);
    return x.reply(L.join("\n"));
  }
);