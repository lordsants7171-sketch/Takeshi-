import * as CFG from "../../config.js";

const PREFIX = CFG.PREFIX || "/";

// ======================================================
// ESTADO DOS JOGOS
// ======================================================

const jogos = new Map();
const timers = new Map();

const key = (grupo, jogo) => `${grupo}:${jogo}`;

function stopTimer(id) {
  const timer = timers.get(id);

  if (timer) clearTimeout(timer);

  timers.delete(id);
}

function put(id, dados, tempo = 0, aoExpirar = null) {
  stopTimer(id);
  jogos.set(id, dados);

  if (tempo > 0) {
    const timer = setTimeout(async () => {
      try {
        if (jogos.get(id) !== dados) return;

        if (aoExpirar) await aoExpirar();
      } catch (e) {
        console.error("[JOGOS] Erro no temporizador:", e);
      } finally {
        if (jogos.get(id) === dados) jogos.delete(id);
        timers.delete(id);
      }
    }, tempo);

    timers.set(id, timer);
  }
}

export function resetGame(grupo, jogo) {
  const id = key(grupo, jogo);

  stopTimer(id);

  return jogos.delete(id);
}

// ======================================================
// PERGUNTAS E CONTEÚDOS
// ======================================================

const perguntasNunca = [
  "Eu nunca fingi estar doente para não sair.",
  "Eu nunca stalkeei alguém nas redes sociais.",
  "Eu nunca mandei mensagem para a pessoa errada.",
  "Eu nunca dormi durante uma aula.",
  "Eu nunca menti sobre já ter visto um filme.",
  "Eu nunca tive uma paixão por alguém do grupo.",
  "Eu nunca cantei no banho.",
  "Eu nunca ri em um momento sério.",
  "Eu nunca comi algo que caiu no chão.",
  "Eu nunca esqueci o aniversário de alguém importante.",
  "Eu nunca fiquei acordado a noite inteira.",
  "Eu nunca passei vergonha em público.",
  "Eu nunca inventei uma desculpa para não sair.",
  "Eu nunca chorei assistindo a um filme.",
];

const vab = [
  ["Morar na praia para sempre", "Morar na montanha para sempre"],
  ["Poder voar", "Ficar invisível"],
  ["Saber o futuro", "Mudar o passado"],
  ["Ter muito dinheiro e pouco tempo", "Ter muito tempo e dinheiro suficiente"],
  ["Nunca mais usar celular", "Nunca mais assistir filmes"],
  ["Viajar para o passado", "Viajar para o futuro"],
  ["Ser famoso", "Ser milionário anonimamente"],
  ["Ler pensamentos", "Prever acontecimentos"],
];

const forcaTemas = {
  animais: [
    "elefante", "girafa", "tartaruga", "borboleta",
    "canguru", "cachorro", "ornitorrinco",
  ],
  frutas: [
    "abacaxi", "morango", "melancia", "carambola",
    "jabuticaba", "laranja", "acerola",
  ],
  objetos: [
    "computador", "geladeira", "ventilador",
    "mochila", "tesoura", "televisao",
  ],
  paises: [
    "brasil", "argentina", "portugal",
    "alemanha", "japao", "canada",
  ],
  profissões: [
    "professor", "bombeiro", "advogado",
    "medico", "engenheiro", "cozinheiro",
  ],
  comidas: [
    "lasanha", "hamburguer", "macarronada",
    "churrasco", "panqueca", "brigadeiro",
  ],
  transportes: [
    "bicicleta", "helicoptero", "motocicleta",
    "caminhao", "aviao", "navio",
  ],
};

const garticTemas = [
  ["Animal", "elefante"],
  ["Comida", "pizza"],
  ["Filme", "titanic"],
  ["Objeto", "guarda-chuva"],
  ["Profissão", "bombeiro"],
  ["Personagem", "mickey"],
  ["Fruta", "abacaxi"],
  ["Transporte", "helicoptero"],
];

const musicas = [
  ["🎤 👑 💃", "show das poderosas"],
  ["🌧️ ❤️ 🎶", "chove chuva"],
  ["🧊 👸", "let it go"],
  ["🚗 💨 🌃", "vida loka"],
  ["🐍 🪗", "asa branca"],
  ["💔 📞 😭", "telefone"],
  ["🌻 ❤️", "girassol"],
  ["☀️ 🌊 🏖️", "o sol"],
];

const quiz = [
  ["Qual é o maior planeta do Sistema Solar?", "jupiter"],
  ["Quantos lados tem um hexágono?", "6"],
  ["Qual é a capital do Japão?", "toquio"],
  ["Quanto é 9 × 8?", "72"],
  ["Qual animal é conhecido como rei da selva?", "leao"],
  ["Quantos dias tem uma semana?", "7"],
  ["Qual é o maior oceano do mundo?", "pacifico"],
  ["Qual é a cor formada por azul e amarelo?", "verde"],
];

const verdades = [
  "Qual foi a maior vergonha que você já passou?",
  "Quem do grupo você levaria para uma ilha deserta?",
  "Qual foi sua paixão mais inesperada?",
  "Qual mentira você contou e se arrependeu?",
  "Qual é seu maior medo?",
  "Qual foi a coisa mais louca que você já fez?",
  "Você já gostou de alguém deste grupo?",
];

const desafios = [
  "Imite um personagem por 20 segundos.",
  "Envie um áudio cantando um refrão.",
  "Fale um trava-língua três vezes.",
  "Faça uma declaração dramática para um objeto.",
  "Conte uma piada.",
  "Escreva uma frase usando apenas emojis.",
  "Imite um animal no áudio.",
];

// ======================================================
// FUNÇÕES AUXILIARES
// ======================================================

const pick = (lista) =>
  lista[Math.floor(Math.random() * lista.length)];

const shuffle = (lista) =>
  [...lista].sort(() => Math.random() - 0.5);

const norm = (texto) =>
  String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

const clean = (texto) =>
  norm(texto).replace(/[^a-z0-9]/g, "");

const mentions = (c) =>
  c.webMessage?.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];

const who = (c) =>
  c.webMessage?.key?.participant ||
  c.userLid ||
  "";

const groupOnly = async (c) => {
  if (!c.remoteJid?.endsWith("@g.us")) {
    await c.sendReply("Este jogo só funciona em grupos.");
    return false;
  }

  return true;
};

const getMentioned = (c) =>
  mentions(c).find((jid) => jid !== who(c));

const renderBoard = (board) =>
  ` ${board[0]} │ ${board[1]} │ ${board[2]}
───┼───┼───
 ${board[3]} │ ${board[4]} │ ${board[5]}
───┼───┼───
 ${board[6]} │ ${board[7]} │ ${board[8]}`;

function winner(board) {
  const linhas = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6],
  ];

  for (const [a, b, c] of linhas) {
    if (
      board[a] === board[b] &&
      board[b] === board[c] &&
      board[a] !== "⬜"
    ) {
      return board[a];
    }
  }

  return board.every((x) => x !== "⬜") ? "empate" : null;
}

function randomCells(quantidade) {
  const resultado = [];

  while (resultado.length < quantidade) {
    const celula =
      `${"ABCDE"[Math.floor(Math.random() * 5)]}${1 + Math.floor(Math.random() * 5)}`;

    if (!resultado.includes(celula)) {
      resultado.push(celula);
    }
  }

  return resultado;
}

// ======================================================
// GARTIC
// ======================================================

async function nextGartic(c, partida) {
  const id = key(c.remoteJid, "gartic");

  stopTimer(id);

  if (partida.i >= partida.temas.length) {
    jogos.delete(id);

    return c.sendReply("🏁 Todas as rodadas do Gartic terminaram!");
  }

  jogos.set(id, partida);

  const tema = partida.temas[partida.i];

  const timer = setTimeout(async () => {
    const atual = jogos.get(id);

    if (!atual || atual !== partida) return;

    await c.socket.sendMessage(c.remoteJid, {
      text: `⌛ Tempo esgotado!\nA resposta era: *${tema[1]}*`,
    });

    atual.i++;

    await nextGartic(c, atual);
  }, 60000);

  timers.set(id, timer);

  return c.sendReply(
    `🎨 *GARTIC*\n\n` +
    `Rodada: ${partida.i + 1}/${partida.temas.length}\n` +
    `Tema: *${tema[0]}*\n\n` +
    `⏱️ Você tem 60 segundos.\n` +
    `Responda com:\n${c.prefix || PREFIX}gartic sua resposta`
  );
}

async function responderGartic(c, resposta) {
  const id = key(c.remoteJid, "gartic");
  const partida = jogos.get(id);

  if (!partida?.ativo) {
    return c.sendReply("❌ Não existe Gartic ativo.");
  }

  const tema = partida.temas[partida.i];

  stopTimer(id);

  const acertou = clean(resposta) === clean(tema[1]);

  await c.sendReply(
    acertou
      ? `🎉 Acertou! A resposta era *${tema[1]}*!`
      : `❌ Resposta errada!\nA resposta era *${tema[1]}*.`
  );

  partida.i++;

  return nextGartic(c, partida);
}

// ======================================================
// ADIVINHE A MÚSICA
// ======================================================

async function nextMusic(c, partida) {
  const id = key(c.remoteJid, "musica");

  stopTimer(id);

  if (partida.i >= partida.musicas.length) {
    jogos.delete(id);

    return c.sendReply("🏁 Todas as músicas terminaram!");
  }

  jogos.set(id, partida);

  const musica = partida.musicas[partida.i];

  const timer = setTimeout(async () => {
    const atual = jogos.get(id);

    if (!atual || atual !== partida) return;

    await c.socket.sendMessage(c.remoteJid, {
      text: `⌛ Tempo esgotado!\nA música era: *${musica[1]}*`,
    });

    atual.i++;

    await nextMusic(c, atual);
  }, 60000);

  timers.set(id, timer);

  return c.sendReply(
    `🎵 *ADIVINHE A MÚSICA*\n\n` +
    `${musica[0]}\n\n` +
    `⏱️ Você tem 60 segundos.\n` +
    `Responda com:\n${c.prefix || PREFIX}adivinhe-musica sua resposta`
  );
}

async function responderMusica(c, resposta) {
  const id = key(c.remoteJid, "musica");
  const partida = jogos.get(id);

  if (!partida?.ativo) {
    return c.sendReply("❌ Não existe jogo de música ativo.");
  }

  const musica = partida.musicas[partida.i];

  stopTimer(id);

  const acertou = clean(resposta) === clean(musica[1]);

  await c.sendReply(
    acertou
      ? `🎉 @${who(c).split("@")[0]} acertou!\n🎵 Música: *${musica[1]}*`
      : `❌ Resposta errada!\nA música era *${musica[1]}*.`,
    acertou ? [who(c)] : []
  );

  partida.i++;

  return nextMusic(c, partida);
}

// ======================================================
// COMANDOS
// ======================================================

async function handle(c) {
  if (!(await groupOnly(c))) return;

  const cmd = norm(c.commandName).replace(/[^a-z0-9]/g, "");

  const args = Array.isArray(c.args)
    ? c.args
    : String(c.fullArgs || "").split(/\s+/).filter(Boolean);

  const rest = String(c.fullArgs || "").trim();

  const grupo = c.remoteJid;
  const usuario = who(c);
  const prefixo = c.prefix || PREFIX;

  const send = (texto, marcacoes = []) =>
    c.sendReply(texto, marcacoes);

  // ====================================================
  // CONVITES
  // ====================================================

  if (
    ["jogodavelha", "campominado", "batalhanaval"].includes(cmd) &&
    !jogos.get(key(grupo, cmd))?.status?.includes("ativo")
  ) {
    const alvo = getMentioned(c);

    if (!alvo) {
      return send(
        `Marque uma pessoa.\nExemplo: ${prefixo}${cmd === "jogodavelha" ? "jogo-da-velha" : cmd === "campominado" ? "campo-minado" : "batalha-naval"} @pessoa`
      );
    }

    if (alvo === usuario) {
      return send("❌ Você não pode desafiar a si mesmo.");
    }

    const id = key(grupo, cmd);

    if (jogos.has(id)) {
      return send("⚠️ Já existe um convite ou partida desse jogo neste grupo.");
    }

    const partida = {
      status: "convite",
      a: usuario,
      b: alvo,
    };

    put(id, partida, 120000, async () => {
      await c.socket.sendMessage(grupo, {
        text: "⌛ O convite expirou.",
      });
    });

    return send(
      `🎮 @${usuario.split("@")[0]} desafiou @${alvo.split("@")[0]}!\n\n` +
      `Para aceitar: ${prefixo}aceitar-jogo\n` +
      `Para recusar: ${prefixo}recusar-jogo\n\n` +
      `⏱️ O convite expira em 2 minutos.`,
      [usuario, alvo]
    );
  }

  // ====================================================
  // ACEITAR E RECUSAR
  // ====================================================

  if (cmd === "aceitarjogo" || cmd === "recusarjogo") {
    for (const nome of ["jogodavelha", "campominado", "batalhanaval"]) {
      const id = key(grupo, nome);
      const partida = jogos.get(id);

      if (
        !partida ||
        partida.status !== "convite" ||
        partida.b !== usuario
      ) {
        continue;
      }

      stopTimer(id);

      if (cmd === "recusarjogo") {
        jogos.delete(id);

        return send("❌ Convite recusado.");
      }

      partida.status = "ativo";

      if (nome === "jogodavelha") {
        partida.board = Array(9).fill("⬜");
        partida.turn = partida.a;

        jogos.set(id, partida);

        return send(
          `⭕ *JOGO DA VELHA INICIADO!*\n\n` +
          `${renderBoard(partida.board)}\n\n` +
          `❌ @${partida.a.split("@")[0]}\n` +
          `⭕ @${partida.b.split("@")[0]}\n\n` +
          `Vez de @${partida.turn.split("@")[0]}.\n` +
          `Use ${prefixo}jogar-casa 1 até 9.`,
          [partida.a, partida.b]
        );
      }

      if (nome === "batalhanaval") {
        partida.shipsA = randomCells(3);
        partida.shipsB = randomCells(3);
        partida.hitsA = [];
        partida.hitsB = [];
        partida.turn = partida.a;

        jogos.set(id, partida);

        return send(
          `🚢 *BATALHA NAVAL INICIADA!*\n\n` +
          `Cada jogador tem 3 navios escondidos em um tabuleiro 5×5.\n` +
          `Coordenadas: A1 até E5.\n\n` +
          `Digite ${prefixio}batalha-naval B3 para atacar.\n` +
          `Começa @${partida.a.split("@")[0]}.`,
          [partida.a, partida.b]
        );
      }

      partida.mines = [];
      while (partida.mines.length < 8) {
        const n = Math.floor(Math.random() * 40);

        if (!partida.mines.includes(n)) {
          partida.mines.push(n);
        }
      }

      partida.revealed = [];
      partida.turn = partida.a;

      jogos.set(id, partida);

      return send(
        `💣 *CAMPO MINADO INICIADO!*\n\n` +
        `Tabuleiro: 5 linhas × 8 colunas.\n` +
        `Cada jogador joga uma vez por turno.\n\n` +
        `Use ${prefixo}campo-minado linha,coluna\n` +
        `Exemplo: ${prefixo}campo-minado 2,4\n\n` +
        `Começa @${partida.a.split("@")[0]}.`,
        [partida.a, partida.b]
      );
    }

    return send("❌ Você não possui convite pendente.");
  }

  // ====================================================
  // JOGO DA VELHA
  // ====================================================

  if (cmd === "jogarcasa") {
    const id = key(grupo, "jogodavelha");
    const partida = jogos.get(id);

    if (!partida || partida.status !== "ativo") {
      return send("❌ Não existe jogo da velha ativo.");
    }

    if (![partida.a, partida.b].includes(usuario)) {
      return send("❌ Você não participa desta partida.");
    }

    if (usuario !== partida.turn) {
      return send("⏳ Ainda não é sua vez.");
    }

    const numero = Number(args[0]);

    if (
      !Number.isInteger(numero) ||
      numero < 1 ||
      numero > 9 ||
      partida.board[numero - 1] !== "⬜"
    ) {
      return send("❌ Escolha uma casa livre de 1 a 9.");
    }

    partida.board[numero - 1] =
      usuario === partida.a ? "❌" : "⭕";

    const resultado = winner(partida.board);

    if (resultado) {
      jogos.delete(id);

      if (resultado === "empate") {
        return send(
          `🤝 *EMPATE!*\n\n${renderBoard(partida.board)}`,
          [partida.a, partida.b]
        );
      }

      const vencedor = resultado === "❌" ? partida.a : partida.b;

      return send(
        `🏆 *FIM DE JOGO!*\n\n` +
        `${renderBoard(partida.board)}\n\n` +
        `Vencedor: @${vencedor.split("@")[0]}!`,
        [partida.a, partida.b]
      );
    }

    partida.turn =
      usuario === partida.a ? partida.b : partida.a;

    jogos.set(id, partida);

    return send(
      `${renderBoard(partida.board)}\n\n` +
      `Vez de @${partida.turn.split("@")[0]}.\n` +
      `Use ${prefixio}jogar-casa 1 até 9.`,
      [partida.a, partida.b]
    );
  }

  // ====================================================
  // EU NUNCA
  // ====================================================

  if (cmd === "eununca") {
    const pergunta = pick(perguntasNunca);

    return c.sendPoll(
      `🙈 ${pergunta}`,
      [
        { optionName: "Eu já" },
        { optionName: "Eu nunca" },
      ],
      true
    );
  }

  // ====================================================
  // VAB
  // ====================================================

  if (cmd === "vab") {
    const [a, b] = pick(vab);

    return c.sendPoll(
      `🤔 O QUE VOCÊ ESCOLHERIA?\n\nA) ${a}\nB) ${b}`,
      [
        { optionName: `A) ${a}` },
        { optionName: `B) ${b}` },
      ],
      true
    );
  }

  // ====================================================
  // JOGO DA FORCA
  // ====================================================

  if (cmd === "jogodaforca") {
    const id = key(grupo, "forca");
    const acao = norm(args[0]);

    if (["0", "off", "desativar"].includes(acao)) {
      resetGame(grupo, "forca");

      return send("🛑 Jogo da forca encerrado.");
    }

    if (["1", "on", "ativar"].includes(acao) || !jogos.has(id)) {
      const tema = pick(Object.keys(forcaTemas));
      const palavra = pick(forcaTemas[tema]);

      const partida = {
        tema,
        palavra,
        letras: [],
        erros: 0,
      };

      jogos.set(id, partida);

      return send(
        `🎯 *JOGO DA FORCA*\n\n` +
        `Tema: *${tema}*\n` +
        `${"_ ".repeat(palavra.length)}\n\n` +
        `Máximo de erros: 6.\n` +
        `Use ${prefixio}jogodaforca letra`
      );
    }

    const partida = jogos.get(id);

    if (!partida) {
      return send(`Use ${prefixio}jogodaforca 1 para iniciar.`);
    }

    const letra = clean(args[0] || "");

    if (!/^[a-z]$/.test(letra)) {
      return send(`Digite uma letra. Exemplo: ${prefixio}jogodaforca a`);
    }

    if (partida.letras.includes(letra)) {
      return send("⚠️ Essa letra já foi utilizada.");
    }

    partida.letras.push(letra);

    if (!partida.palavra.includes(letra)) {
      partida.erros++;
    }

    const exibicao = [...partida.palavra]
      .map((letraAtual) =>
        partida.letras.includes(letraAtual)
          ? letraAtual.toUpperCase()
          : "_"
      )
      .join(" ");

    if ([...partida.palavra].every((x) => partida.letras.includes(x))) {
      jogos.delete(id);

      return send(
        `🎉 *VOCÊS VENCERAM!*\n\nA palavra era *${partida.palavra}*.`
      );
    }

    if (partida.erros >= 6) {
      jogos.delete(id);

      return send(
        `💀 *FIM DE JOGO!*\n\nA palavra era *${partida.palavra}*.`
      );
    }

    jogos.set(id, partida);

    return send(
      `🎯 *JOGO DA FORCA*\n` +
      `Tema: ${partida.tema}\n\n` +
      `${exibicao}\n\n` +
      `Letras usadas: ${partida.letras.join(", ")}\n` +
      `Erros: ${partida.erros}/6`
    );
  }

  // ====================================================
  // GARTIC
  // ====================================================

  if (cmd === "gartic") {
    const id = key(grupo, "gartic");
    const acao = norm(args[0]);

    if (["0", "off", "desativar"].includes(acao)) {
      resetGame(grupo, "gartic");

      return send("🛑 Gartic desativado.");
    }

    if (["1", "on", "ativar"].includes(acao)) {
      if (jogos.has(id)) {
        return send("⚠️ Já existe um Gartic ativo.");
      }

      const partida = {
        ativo: true,
        i: 0,
        temas: shuffle(garticTemas),
      };

      return nextGartic(c, partida);
    }

    if (!jogos.get(id)?.ativo) {
      return send(`Ative o Gartic com ${prefixio}gartic 1.`);
    }

    if (!rest) {
      return send(`Responda com ${prefixio}gartic sua resposta.`);
    }

    return responderGartic(c, rest);
  }

  // ====================================================
  // QUIZ
  // ====================================================

  if (cmd === "quiz") {
    const id = key(grupo, "quiz");
    const partida = jogos.get(id);

    if (!rest || ["iniciar", "start"].includes(norm(args[0]))) {
      if (partida) {
        return send("⚠️ Já existe uma pergunta ativa.");
      }

      const pergunta = pick(quiz);

      const nova = {
        pergunta,
        resposta: pergunta[1],
      };

      put(id, nova, 60000, async () => {
        await c.socket.sendMessage(grupo, {
          text: `⌛ Tempo esgotado!\nResposta: *${pergunta[1]}*`,
        });
      });

      return send(
        `🧠 *QUIZ*\n\n${pergunta[0]}\n\n` +
        `⏱️ Tempo: 60 segundos.\n` +
        `Responda com ${prefixio}quiz sua resposta`
      );
    }

    if (!partida) {
      return send(`Não há pergunta ativa. Digite ${prefixio}quiz.`);
    }

    stopTimer(id);
    jogos.delete(id);

    if (clean(rest) === clean(partida.resposta)) {
      return send(
        `🎉 @${usuario.split("@")[0]} acertou!\n🏆 Resposta correta!`,
        [usuario]
      );
    }

    return send(
      `❌ Resposta incorreta.\nA resposta era *${partida.resposta}*.`
    );
  }

  // ====================================================
  // VERDADE OU DESAFIO
  // ====================================================

  if (cmd === "verdadeoudesafio") {
    const id = key(grupo, "vd");
    let partida = jogos.get(id);

    if (!partida) {
      const participantes = await c.getGroupParticipants();

      const jogadores = participantes
        .map((p) => p.id)
        .filter(Boolean);

      if (!jogadores.length) {
        return send("Não consegui encontrar participantes.");
      }

      const alvo = pick(jogadores);

      partida = {
        target: alvo,
        stage: "escolha",
      };

      jogos.set(id, partida);

      return send(
        `🎲 *VERDADE OU DESAFIO*\n\n` +
        `Pessoa sorteada: @${alvo.split("@")[0]}!\n\n` +
        `Escolha:\n` +
        `${prefixio}verdade-ou-desafio verdade\n` +
        `${prefixio}verdade-ou-desafio desafio`,
        [alvo]
      );
    }

    if (partida.stage === "escolha") {
      if (usuario !== partida.target) {
        return send(
          `⏳ É a vez de @${partida.target.split("@")[0]}.`,
          [partida.target]
        );
      }

      const escolha = norm(args[0]);

      if (!["verdade", "desafio"].includes(escolha)) {
        return send(
          `Escolha verdade ou desafio:\n` +
          `${prefixio}verdade-ou-desafio verdade\n` +
          `${prefixio}verdade-ou-desafio desafio`
        );
      }

      partida.stage = "resposta";
      partida.choice = escolha;

      jogos.set(id, partida);

      if (escolha === "verdade") {
        return send(
          `💬 *VERDADE*\n\n${pick(verdades)}\n\n` +
          `Depois de responder, digite ${prefixio}verdade-ou-desafio proximo.`
        );
      }

      return send(
        `🔥 *DESAFIO*\n\n${pick(desafios)}\n\n` +
        `Depois de cumprir, digite ${prefixio}verdade-ou-desafio proximo.`
      );
    }

    if (norm(args[0]) === "proximo") {
      if (usuario !== partida.target) {
        return send("Somente a pessoa sorteada pode encerrar sua rodada.");
      }

      jogos.delete(id);

      return send(
        `✅ Rodada concluída!\nDigite ${prefixio}verdade-ou-desafio para sortear outra pessoa.`
      );
    }

    return send(
      `A pessoa sorteada deve concluir a rodada e digitar ${prefixio}verdade-ou-desafio proximo.`
    );
  }

  // ====================================================
  // STOP
  // ====================================================

  if (cmd === "stopiniciar") {
    const id = key(grupo, "stop");

    if (jogos.has(id)) {
      return send("⚠️ Já existe uma rodada de STOP ativa.");
    }

    const listas = [
      ["Nome", "Animal", "Cidade", "Fruta", "Objeto", "Cor", "Profissão"],
      ["Filme", "Comida", "País", "Marca", "Celebridade", "Esporte", "Série"],
      ["Nome", "País", "Animal", "Comida", "Personagem", "Objeto", "Profissão"],
    ];

    const temas = pick(listas);

    const partida = {
      temas,
      answers: {},
      started: Date.now(),
    };

    put(id, partida, 120000, async () => {
      await c.socket.sendMessage(grupo, {
        text: "⌛ O tempo do STOP acabou!",
      });
    });

    return send(
      `🛑 *STOP INICIADO!*\n\n` +
      `⏱️ Tempo: 2 minutos.\n\n` +
      `Temas:\n${temas.map((t, i) => `${i + 1}. ${t}`).join("\n")}\n\n` +
      `Envie suas respostas assim:\n` +
      `${prefixio}stop-responder resposta1; resposta2; resposta3; resposta4; resposta5; resposta6; resposta7\n\n` +
      `Quando terminar, digite ${prefixio}stop-tmp.`
    );
  }

  if (cmd === "stopresponder") {
    const id = key(grupo, "stop");
    const partida = jogos.get(id);

    if (!partida) {
      return send("❌ Não existe uma rodada de STOP ativa.");
    }

    if (!rest) {
      return send(
        `Envie suas respostas separadas por ponto e vírgula.\nExemplo: ${prefixio}stop-responder Ana; cachorro; Recife; maçã; mesa; azul; médico`
      );
    }

    const respostas = rest
      .split(";")
      .map((x) => x.trim())
      .slice(0, 7);

    partida.answers[usuario] = respostas;

    // Atualiza os dados sem alterar o temporizador original.
    jogos.set(id, partida);

    return send(
      `✅ Respostas registradas!\n` +
      `Você respondeu ${respostas.filter(Boolean).length}/7 temas.\n\n` +
      `Quando terminar, digite ${prefixio}stop-tmp.`
    );
  }

  if (cmd === "stoptmp") {
    const id = key(grupo, "stop");
    const partida = jogos.get(id);

    if (!partida) {
      return send("❌ Não existe uma rodada de STOP ativa.");
    }

    stopTimer(id);
    jogos.delete(id);

    const ranking = Object.entries(partida.answers)
      .map(([jid, respostas]) =>
        `@${jid.split("@")[0]}: ${respostas.filter(Boolean).length}/7`
      )
      .join("\n");

    return send(
      `🛑 *STOP!*\n\n` +
      `@${usuario.split("@")[0]} pediu STOP!\n\n` +
      `${ranking || "Ninguém enviou respostas."}\n\n` +
      `🏁 Rodada encerrada.`,
      [usuario, ...Object.keys(partida.answers)]
    );
  }

  // ====================================================
  // ADIVINHE A MÚSICA
  // ====================================================

  if (cmd === "adivinhemusica") {
    const id = key(grupo, "musica");
    const acao = norm(args[0]);

    if (["0", "off", "desativar"].includes(acao)) {
      resetGame(grupo, "musica");

      return send("🛑 Adivinhe a música desativado.");
    }

    if (["1", "on", "ativar"].includes(acao)) {
      if (jogos.has(id)) {
        return send("⚠️ Já existe um jogo de música ativo.");
      }

      const partida = {
        ativo: true,
        i: 0,
        musicas: shuffle(musicas),
      };

      return nextMusic(c, partida);
    }

    const partida = jogos.get(id);

    if (!partida?.ativo) {
      return send(`Ative com ${prefixio}adivinhe-musica 1.`);
    }

    if (!rest) {
      return send(
        `Responda com ${prefixio}adivinhe-musica sua resposta.`
      );
    }

    return responderMusica(c, rest);
  }

  // ====================================================
  // CAMPO MINADO
  // ====================================================

  if (cmd === "campominado") {
    const id = key(grupo, "campominado");
    const partida = jogos.get(id);

    if (!partida || partida.status !== "ativo") {
      return send(
        `Não existe campo minado ativo.\n` +
        `Para desafiar alguém, use ${prefixio}campo-minado @pessoa.`
      );
    }

    if (![partida.a, partida.b].includes(usuario)) {
      return send("❌ Você não participa desta partida.");
    }

    if (usuario !== partida.turn) {
      return send("⏳ Ainda não é sua vez.");
    }

    const [linha, coluna] = String(args[0] || "")
      .split(",")
      .map(Number);

    if (
      !Number.isInteger(linha) ||
      !Number.isInteger(coluna) ||
      linha < 1 ||
      linha > 5 ||
      coluna < 1 ||
      coluna > 8
    ) {
      return send(
        `Informe linha,coluna entre 1,1 e 5,8.\n` +
        `Exemplo: ${prefixio}campo-minado 2,4`
      );
    }

    const posicao = (linha - 1) * 8 + (coluna - 1);

    if (partida.revealed.includes(posicao)) {
      return send("⚠️ Essa casa já foi aberta.");
    }

    partida.revealed.push(posicao);

    if (partida.mines.includes(posicao)) {
      const vencedor = usuario === partida.a
        ? partida.b
        : partida.a;

      jogos.delete(id);

      return send(
        `💥 @${usuario.split("@")[0]} encontrou uma mina!\n` +
        `🏆 @${vencedor.split("@")[0]} venceu!`,
        [partida.a, partida.b]
      );
    }

    partida.turn =
      usuario === partida.a ? partida.b : partida.a;

    jogos.set(id, partida);

    return send(
      `💚 Casa segura: ${linha},${coluna}!\n` +
      `Vez de @${partida.turn.split("@")[0]}.`,
      [partida.a, partida.b]
    );
  }

  // ====================================================
  // BATALHA NAVAL
  // ====================================================

  if (cmd === "batalhanaval") {
    const id = key(grupo, "batalhanaval");
    const partida = jogos.get(id);

    if (!partida || partida.status !== "ativo") {
      return send(
        `🚢 Para desafiar alguém, use ${prefixio}batalha-naval @pessoa.`
      );
    }

    if (![partida.a, partida.b].includes(usuario)) {
      return send("❌ Você não participa desta partida.");
    }

    if (usuario !== partida.turn) {
      return send("⏳ Ainda não é sua vez.");
    }

    const coordenada = String(args[0] || "").toUpperCase();

    if (!/^[A-E][1-5]$/.test(coordenada)) {
      return send(
        `Coordenada inválida.\nUse A1 até E5.\nExemplo: ${prefixio}batalha-naval B3`
      );
    }

    const ataques = usuario === partida.a
      ? (partida.hitsA ||= [])
      : (partida.hitsB ||= []);

    if (ataques.includes(coordenada)) {
      return send("⚠️ Você já atacou essa coordenada.");
    }

    ataques.push(coordenada);

    const defensor = usuario === partida.a
      ? partida.b
      : partida.a;

    const navios = defensor === partida.a
      ? (partida.shipsA || [])
      : (partida.shipsB || []);

    if (!navios.length) {
      jogos.delete(id);
      return send("❌ A partida ficou inválida. Inicie uma nova Batalha Naval.");
    }

    const acertou = navios.includes(coordenada);

    if (acertou && navios.every((x) => ataques.includes(x))) {
      jogos.delete(id);

      return send(
        `💥 Todos os navios foram encontrados!\n` +
        `🏆 @${usuario.split("@")[0]} venceu a batalha naval!`,
        [partida.a, partida.b]
      );
    }

    partida.turn = defensor;

    jogos.set(id, partida);

    return send(
      `${acertou ? "💥 Acertou um navio!" : "🌊 Água!"}\n\n` +
      `Vez de @${defensor.split("@")[0]}.`,
      [partida.a, partida.b]
    );
  }
}

// ======================================================
// EXPORTAÇÃO DO COMANDO
// ======================================================

export default {
  name: "jogos-em-grupo",
  description: "Jogos e brincadeiras para grupos",

  commands: [
    "jogo-da-velha",
    "jogar-casa",
    "aceitar-jogo",
    "recusar-jogo",
    "eu-nunca",
    "vab",
    "jogodaforca",
    "gartic",
    "quiz",
    "verdade-ou-desafio",
    "batalha-naval",
    "campo-minado",
    "stop-iniciar",
    "stop-responder",
    "stop-tmp",
    "adivinhe-musica",
  ],

  usage: `${PREFIX}jogo-da-velha @pessoa`,

  handle,
};