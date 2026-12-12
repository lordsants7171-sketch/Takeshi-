
export const partidas = new Map();

export function encerrarPartida(id) {
  const partida = partidas.get(id);

  if (partida?.timer) {
    clearTimeout(partida.timer);
  }

  partidas.delete(id);
}

export function iniciarTimer(id, segundos, callback) {
  const partida = partidas.get(id);
  if (!partida) return;

  if (partida.timer) clearTimeout(partida.timer);

  partida.timer = setTimeout(() => {
    if (partidas.has(id)) callback();
  }, segundos * 1000);
}
