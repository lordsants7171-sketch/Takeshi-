import { protegerGrupo as protecao } from "./protecao.js";
import { vigiarAdmins } from "./roubogp.js";
import { ehDonoBot, aprender } from "./donos.js";
import { identidade } from "./lista-negra.js";

// Primeira coisa que o bot faz com cada mensagem: vigia admins, poupa donos e aplica as proteções.
export function protegerGrupo(socket, webMessage) {
  try {
    vigiarAdmins(socket, webMessage);
    const key = webMessage && webMessage.key;
    if (key && key.participant) {
      const q = identidade(key);
      aprender(q);
      if (ehDonoBot(q)) return false; // dono do bot (principal ou da lista) nunca é punido
    }
  } catch (e) { console.error("[guarda]", e.message); }
  return protecao(socket, webMessage);
}
// FIM guarda.js
