
const partidas = new Map();
const PREFIXO_PADRAO = "/";

const escolher = (lista) => lista[Math.floor(Math.random() * lista.length)];
const embaralhar = (lista) => [...lista].sort(() => Math.random() - 0.5);

const perguntasNunca = [
  "Eu nunca stalkeei alguém nas redes sociais.",
  "Eu nunca menti para escapar de um compromisso.",
  "Eu nunca mandei mensagem para a pessoa errada.",
  "Eu nunca dormi durante uma aula.",
  "Eu nunca tive uma paixão secreta.",
  "Eu nunca fingi estar ocupado.",
  "Eu nunca ri em um momento sério.",
  "Eu nunca esqueci o aniversário de alguém."
];

const perguntasVab = [
  ["Morar na praia", "Morar na montanha"],
  ["Viajar para o passado", "Viajar para o futuro"],
  ["Ter muito dinheiro", "Ter muito tempo livre"],
  ["Ficar sem celular", "Ficar sem internet"],
  ["Ler pensamentos", "Prever o futuro"],
  ["Ser famoso", "Ser anônimo e rico"],
  ["Voar", "Ficar invisível"],
  ["Nunca mais assistir filmes", "Nunca mais ouvir música"]
];

const perguntasQuiz = [
  { p: "Qual é o maior planeta do Sistema Solar?", r: "jupiter" },
  { p: "Quantos lados tem um hexágono?", r: "6" },
  { p: "Qual é a capital do Japão?", r: "toquio" },
  { p: "Qual animal é conhecido como rei da selva?", r: "leao" },
  { p: "Quanto é 9 x 8?", r: "72" },
  { p: "Qual é o planeta conhecido como planeta vermelho?", r: "marte" },
  { p: "Quantos dias tem uma semana?", r: "7" }
];

const forcaPalavras = {
  animais: ["elefante", "girafa", "cachorro", "borboleta"],
  frutas: ["abacaxi", "morango", "melancia", "banana"],
  objetos: ["computador", "telefone", "cadeira", "geladeira"],
  paises: ["brasil", "argentina", "portugal", "japao"]
};

const musicas = [
  { emoji: "👑🦁", resposta: "rei leao" },
  { emoji: "❄️👸", resposta: "frozen" },
  { emoji: "🕷️🧑", resposta: "homem aranha" },
  { emoji: "🚢🧊💔", resposta: "titanic" },
  { emoji: "🧙‍♂️💍", resposta: "senhor dos aneis" },
  { emoji: "🐠🔎", resposta: "procurando nemo" }
];

const garticTemas = [
  "Animais", "Comidas", "Filmes", "Objetos", "Profissões",
  "Personagens", "Países", "Transportes", "Frutas", "Esportes"
];

const normalizar = (s) => String(s || "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase()
  .trim();

const obterMencoes = (c) => {
  const msg = c.webMessage?.message || {};
  const contexto =
    msg.extendedTextMessage?.contextInfo ||
    msg.imageMessage?.contextInfo ||
    msg.videoMessage?.contextInfo ||
    {};
  return contexto.mentionedJid || [];
};

const idUsuario = (c) => c.userLid || c.webMessage?.key?.participant || c.webMessage?.key?.remoteJid || "jogador";

const grupo = (c) => c.remoteJid;

const chave = (c, nome) => `${grupo(c)}:${nome}`;

const enviar = async (c, texto) => c.sendReply(texto);

const criarPartida = (id, dados) => {
  partidas.set(id, { ...dados, criadaEm: Date.now() });
};

const encerrar = (id) => {
  const p = partidas.get(id);
  if (p?.timer) clearTimeout(p.timer);
  partidas.delete(id);
};

const iniciarTimer = (id, segundos, callback) => {
  const p = partidas.get(id);
  if (!p) return;
  p.timer = setTimeout(() => {
    if (partidas.has(id)) callback();
  }, segundos * 1000);
};

const participantes = async (c) => {
  try {
    const lista = await c.getGroupParticipants();
    return lista.map((p) => p.id || p.jid).filter(Boolean);
  } catch {
    return [];
  }
};

const sortearParticipante = async (c) => {
  const lista = await participantes(c);
  return lista.length ? escolher(lista) : idUsuario(c);
};

const enviarEnquete = async (c, titulo, opcoes) => {
  if (typeof c.sendPoll !== "function") {
    return enviar(c, `${titulo}\n\n${opcoes.map((o, i) => `${i + 1}. ${o}`).join("\n")}`);
  }
  return c.sendPoll(titulo, opcoes.map((optionName) => ({ optionName })), true);
};

const responderConvite = async (c, tipo, resposta) => {
  const id = chave(c, tipo);
  const p = partidas.get(id);
  if (!p) return enviar(c, "❌ Não existe convite pendente.");

  const jogador = idUsuario(c);
  if (jogador !== p.desafiado) {
    return enviar(c, "❌ Somente a pessoa convidada pode responder.");
  }

  if (resposta === "recusar") {
    encerrar(id);
    return enviar(c, "❌ Convite recusado.");
  }

  p.aceito = true;
  p.iniciador = p.desafiante;
  p.jogador2 = p.desafiado;

  if (tipo === "jdv") {
    p.tabuleiro = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
    p.vez = p.iniciador;
    return enviar(c,
      `🎮 *JOGO DA VELHA INICIADO!*\n\n❌ Jogador 1: @${p.iniciador.split("@")[0]}\n⭕ Jogador 2: @${p.jogador2.split("@")[0]}\n\n${p.tabuleiro.join(" | ").replace(/(.{5})/g, "$1\n")}\n\nUse /jogar 1 até /jogar 9 para marcar uma posição.`
    );
  }

  if (tipo === "campo") {
    p.mapa = Array(9).fill("⬜");
    p.vez = p.iniciador;
    return enviar(c, "💣 *CAMPO MINADO iniciado!*\nUse `/campo 1` até `/campo 9` para escolher uma casa. A primeira pessoa que encontrar uma mina perde.");
  }

  return enviar(c, "✅ Convite aceito!");
};

export default {
  name: "jogos",
  description: "Jogos e brincadeiras para grupos",
  commands: [
    "jogo-da-velha", "jogar", "aceitar-jogo", "recusar-jogo",
    "eu-nunca", "vab", "jogodaforca", "forca-letra",
    "gartic", "quiz", "quiz-responder",
    "verdade-ou-desafio", "verdade", "desafio",
    "batalha-naval", "naval",
    "stop-iniciar", "stop-tmp", "stop-responder",
    "campo-minado", "campo", "aceitar-campo", "recusar-campo",
    "adivinhe-musica", "musica-responder"
  ],
  usage: "/jogo-da-velha, /eu-nunca, /vab, /jogodaforca",
  handle: async (c) => {
    const cmd = normalizar(c.commandName);
    const args = Array.isArray(c.args) ? c.args : String(c.fullArgs || "").split(/\s+/).filter(Boolean);
    const texto = args.join(" ").trim();
    const usuario = idUsuario(c);
    const P = c.prefix || PREFIXO_PADRAO;

    // JOGO DA VELHA: convite
    if (cmd === "jogo-da-velha") {
      const mencoes = obterMencoes(c);
      const alvo = mencoes[0] || c.replyLid;
      if (!alvo) return enviar(c, `Marque alguém ou responda à mensagem da pessoa.\nExemplo: ${P}jogo-da-velha @pessoa`);
      if (alvo === usuario) return enviar(c, "Você não pode jogar contra si mesmo.");
      const id = chave(c, "jdv");
      if (partidas.has(id)) return enviar(c, "Já existe uma partida de jogo da velha neste grupo.");
      criarPartida(id, { tipo: "convite", desafiante: usuario, desafiado: alvo });
      return enviar(c, `🎮 @${usuario.split("@")[0]} convidou @${alvo.split("@")[0]} para jogar!\n\n@${alvo.split("@")[0]}, digite ${P}aceitar-jogo ou ${P}recusar-jogo.`);
    }

    if (cmd === "aceitar-jogo") return responderConvite(c, "jdv", "aceitar");
    if (cmd === "recusar-jogo") return responderConvite(c, "jdv", "recusar");

    if (cmd === "jogar") {
      const id = chave(c, "jdv");
      const p = partidas.get(id);
      if (!p?.aceito) return enviar(c, "Não há jogo da velha em andamento.");
      if (usuario !== p.vez) return enviar(c, "Ainda não é sua vez.");
      const n = Number(args[0]) - 1;
      if (!Number.isInteger(n) || n < 0 || n > 8) return enviar(c, `Use ${P}jogar 1 até ${P}jogar 9.`);
      if (["❌", "⭕"].includes(p.tabuleiro[n])) return enviar(c, "Essa posição já está ocupada.");
      const marca = usuario === p.iniciador ? "❌" : "⭕";
      p.tabuleiro[n] = marca;
      const linhas = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
      const ganhou = linhas.some(l => l.every(i => p.tabuleiro[i] === marca));
      const cheio = p.tabuleiro.every(v => ["❌", "⭕"].includes(v));
      const tab = `${p.tabuleiro.slice(0,3).join(" | ")}\n${p.tabuleiro.slice(3,6).join(" | ")}\n${p.tabuleiro.slice(6,9).join(" | ")}`;
      if (ganhou || cheio) {
        encerrar(id);
        return enviar(c, `🎮 *FIM DE JOGO!*\n\n${tab}\n\n${ganhou ? `🏆 Vencedor: @${usuario.split("@")[0]}` : "🤝 Empate!"}`);
      }
      p.vez = usuario === p.iniciador ? p.jogador2 : p.iniciador;
      return enviar(c, `${tab}\n\nVez de @${p.vez.split("@")[0]} (${p.vez === p.iniciador ? "❌" : "⭕"}).`);
    }

    // EU NUNCA
    if (cmd === "eu-nunca") {
      const pergunta = escolher(perguntasNunca);
      await enviar(c, `🙈 *EU NUNCA*\n\n${pergunta}`);
      return enviarEnquete(c, "Você já fez isso?", ["Eu já", "Eu nunca"]);
    }

    // VAB: duas situações
    if (cmd === "vab") {
      const [a, b] = escolher(perguntasVab);
      await enviar(c, `🤔 *VOCÊ ESCOLHE!*\n\n🅰️ ${a}\n\n🅱️ ${b}`);
      return enviarEnquete(c, "Qual você escolheria?", [`A: ${a}`, `B: ${b}`]);
    }

    // FORCA
    if (cmd === "jogodaforca") {
      const tema = normalizar(args[0] || "animais");
      const lista = forcaPalavras[tema];
      if (!lista) return enviar(c, "Temas: animais, frutas, objetos ou paises.\nExemplo: /jogodaforca frutas");
      const id = chave(c, "forca");
      if (partidas.has(id)) return enviar(c, "Já existe uma forca ativa. Use /forca-letra para jogar.");
      const palavra = escolher(lista);
      criarPartida(id, { palavra, letras: [], erros: 0, tema });
      return enviar(c, `🎯 *JOGO DA FORCA*\nTema: ${tema}\n\n${"_ ".repeat(palavra.length)}\n\nUse ${P}forca-letra letra`);
    }

    if (cmd === "forca-letra") {
      const id = chave(c, "forca");
      const p = partidas.get(id);
      if (!p) return enviar(c, "Não existe jogo da forca ativo.");
      const letra = normalizar(args[0] || "");
      if (!/^[a-z]$/.test(letra)) return enviar(c, "Digite uma letra. Exemplo: /forca-letra a");
      if (p.letras.includes(letra)) return enviar(c, "Essa letra já foi usada.");
      p.letras.push(letra);
      if (!p.palavra.includes(letra)) p.erros++;
      const desenho = [...p.palavra].map(l => p.letras.includes(l) ? l : "_").join(" ");
      if (p.erros >= 6 || !desenho.includes("_")) {
        encerrar(id);
        return enviar(c, `${p.erros >= 6 ? "💀 Você perdeu!" : "🎉 Palavra descoberta!"}\nPalavra: *${p.palavra}*`);
      }
      return enviar(c, `🎯 ${desenho}\nLetras: ${p.letras.join(", ")}\nErros: ${p.erros}/6`);
    }

    // GARTIC textual
    if (cmd === "gartic") {
      const id = chave(c, "gartic");
      if (args[0] === "0") {
        encerrar(id);
        return enviar(c, "🛑 Gartic desativado.");
      }
      if (args[0] === "1") {
        if (partidas.has(id)) return enviar(c, "O Gartic já está ativo.");
        criarPartida(id, { rodada: 0, pontos: {}, tema: escolher(garticTemas) });
        const p = partidas.get(id);
        const proxima = () => {
          const atual = partidas.get(id);
          if (!atual) return;
          if (atual.rodada >= 7) {
            const placar = Object.entries(atual.pontos).sort((a,b) => b[1]-a[1]).map(([u,v]) => `@${u.split("@")[0]}: ${v}`).join("\n");
            encerrar(id);
            return enviar(c, `🏁 *GARTIC FINALIZADO!*\n${placar || "Sem pontos."}`);
          }
          atual.rodada++;
          atual.tema = escolher(garticTemas);
          enviar(c, `🎨 *GARTIC — Rodada ${atual.rodada}/7*\nTema: *${atual.tema}*\nVocê tem 60 segundos para desenhar ou adivinhar usando ${P}gartic resposta.`);
          iniciarTimer(id, 60, () => {
            enviar(c, `⏰ Tempo encerrado! Próximo tema em breve.`);
            proxima();
          });
        };
        p.proxima = proxima;
        return proxima();
      }
      const p = partidas.get(id);
      if (!p) return enviar(c, `Use ${P}gartic 1 para iniciar ou ${P}gartic 0 para parar.`);
      if (!texto) return enviar(c, `Digite ${P}gartic sua resposta.`);
      if (!p.pontos[usuario]) p.pontos[usuario] = 0;
      p.pontos[usuario]++;
      clearTimeout(p.timer);
      await enviar(c, `✅ Resposta registrada para @${usuario.split("@")[0]}!`);
      return p.proxima();
    }

    // QUIZ
    if (cmd === "quiz") {
      const id = chave(c, "quiz");
      if (partidas.has(id)) return enviar(c, "Já existe um quiz ativo. Responda com /quiz-responder.");
      const q = escolher(perguntasQuiz);
      criarPartida(id, { ...q });
      iniciarTimer(id, 60, () => {
        const atual = partidas.get(id);
        if (!atual) return;
        encerrar(id);
        enviar(c, `⏰ Tempo encerrado! Resposta: ${q.r}`);
      });
      return enviar(c, `🧠 *QUIZ*\n\n${q.p}\n\nVocê tem 60 segundos.\nResponda: ${P}quiz-responder sua resposta`);
    }

    if (cmd === "quiz-responder") {
      const id = chave(c, "quiz");
      const p = partidas.get(id);
      if (!p) return enviar(c, "Não há quiz ativo.");
      if (normalizar(texto) === normalizar(p.r)) {
        encerrar(id);
        return enviar(c, `🎉 @${usuario.split("@")[0]} acertou! Resposta: ${p.r}`);
      }
      return enviar(c, "❌ Resposta incorreta. Tente novamente!");
    }

    // VERDADE OU DESAFIO
    if (cmd === "verdade-ou-desafio") {
      const id = chave(c, "vd");
      const sorteado = await sortearParticipante(c);
      criarPartida(id, { jogador: sorteado, fase: "escolha" });
      return enviar(c, `🎲 @${sorteado.split("@")[0]}, foi escolhido!\nDigite ${P}verdade ou ${P}desafio.`);
    }

    if (cmd === "verdade" || cmd === "desafio") {
      const id = chave(c, "vd");
      const p = partidas.get(id);
      if (!p) return enviar(c, `Inicie com ${P}verdade-ou-desafio.`);
      if (usuario !== p.jogador) return enviar(c, "Não é sua vez.");
      p.fase = cmd;
      const perguntas = cmd === "verdade"
        ? ["Qual foi sua maior vergonha?", "Qual seu maior medo?", "De quem você já gostou em segredo?", "Qual foi sua maior mentira?"]
        : ["Imite um animal.", "Cante um trecho de música.", "Conte uma piada.", "Fale um trava-língua."];
      return enviar(c, `${cmd === "verdade" ? "💬 VERDADE" : "🔥 DESAFIO"}\n${escolher(perguntas)}\n\nDepois, digite ${P}verdade-ou-desafio para sortear outra pessoa.`);
    }

    // STOP
    if (cmd === "stop-iniciar") {
      const id = chave(c, "stop");
      if (partidas.has(id)) return enviar(c, "Já existe uma partida de STOP.");
      const temas = embaralhar(["Nome", "Animal", "Cidade", "Fruta", "Objeto", "Profissão", "Comida"]).slice(0,7);
      criarPartida(id, { temas, respostas: {}, encerrado: false });
      iniciarTimer(id, 120, () => {
        const p = partidas.get(id);
        if (!p) return;
        p.encerrado = true;
        enviar(c, `⏰ Tempo encerrado!\nTemas: ${p.temas.join(", ")}\nUse ${P}stop-tmp para finalizar.`);
      });
      return enviar(c, `🛑 *STOP INICIADO!*\nTemas: ${temas.join(" | ")}\nTempo: 2 minutos.\nEnvie ${P}stop-responder resposta1; resposta2; ...\nQuem terminar digita ${P}stop-tmp.`);
    }

    if (cmd === "stop-responder") {
      const p = partidas.get(chave(c, "stop"));
      if (!p || p.encerrado) return enviar(c, "Não há STOP recebendo respostas.");
      p.respostas[usuario] = texto.split(";").map(x => x.trim()).slice(0,7);
      return enviar(c, "✅ Suas respostas foram registradas. Digite /stop-tmp quando terminar.");
    }

    if (cmd === "stop-tmp") {
      const id = chave(c, "stop");
      const p = partidas.get(id);
      if (!p) return enviar(c, "Não existe STOP ativo.");
      const placar = Object.entries(p.respostas).map(([u,r]) => `@${u.split("@")[0]}: ${r.join(", ")}`).join("\n");
      encerrar(id);
      return enviar(c, `🛑 *STOP FINALIZADO!*\n\n${placar || "Ninguém enviou respostas."}`);
    }

    // CAMPO MINADO: convite
    if (cmd === "campo-minado") {
      const alvo = obterMencoes(c)[0] || c.replyLid;
      if (!alvo) return enviar(c, `Marque alguém. Exemplo: ${P}campo-minado @pessoa`);
      const id = chave(c, "campo");
      if (partidas.has(id)) return enviar(c, "Já existe campo minado neste grupo.");
      criarPartida(id, { desafiante: usuario, desafiado: alvo, aceito: false });
      return enviar(c, `💣 @${usuario.split("@")[0]} desafiou @${alvo.split("@")[0]}!\n${P}aceitar-campo ou ${P}recusar-campo`);
    }

    if (cmd === "aceitar-campo") return responderConvite(c, "campo", "aceitar");
    if (cmd === "recusar-campo") return responderConvite(c, "campo", "recusar");

    if (cmd === "campo") {
      const id = chave(c, "campo");
      const p = partidas.get(id);
      if (!p?.aceito) return enviar(c, "Não há campo minado iniciado.");
      if (usuario !== p.vez) return enviar(c, "Ainda não é sua vez.");
      const n = Number(args[0]) - 1;
      if (n < 0 || n > 8 || !Number.isInteger(n)) return enviar(c, "Escolha uma casa de 1 a 9.");
      if (p.mapa[n] !== "⬜") return enviar(c, "Essa casa já foi escolhida.");
      const bomba = p.bomba ?? (p.bomba = Math.floor(Math.random() * 9));
      if (n === bomba) {
        const vencedor = usuario === p.iniciador ? p.jogador2 : p.iniciador;
        encerrar(id);
        return enviar(c, `💥 @${usuario.split("@")[0]} encontrou uma mina!\n🏆 Vencedor: @${vencedor.split("@")[0]}`);
      }
      p.mapa[n] = "🟩";
      p.vez = usuario === p.iniciador ? p.jogador2 : p.iniciador;
      return enviar(c, `${p.mapa.slice(0,3).join(" ")}\n${p.mapa.slice(3,6).join(" ")}\n${p.mapa.slice(6).join(" ")}\n\nVez de @${p.vez.split("@")[0]}.`);
    }

    // BATALHA NAVAL simplificada
    if (cmd === "batalha-naval") {
      const id = chave(c, "naval");
      if (partidas.has(id)) return enviar(c, "Já existe uma batalha naval neste grupo.");
      criarPartida(id, { bombas: embaralhar([0,1,2,3,4,5,6,7,8]).slice(0,3), tentativas: [] });
      return enviar(c, `🚢 *BATALHA NAVAL*\nHá 3 navios escondidos em 9 posições.\nUse ${P}naval 1 até ${P}naval 9 para atacar.`);
    }

    if (cmd === "naval") {
      const id = chave(c, "naval");
      const p = partidas.get(id);
      if (!p) return enviar(c, `Inicie com ${P}batalha-naval.`);
      const n = Number(args[0]) - 1;
      if (!Number.isInteger(n) || n < 0 || n > 8) return enviar(c, "Escolha uma posição de 1 a 9.");
      if (p.tentativas.includes(n)) return enviar(c, "Você já atacou essa posição.");
      p.tentativas.push(n);
      if (p.bombas.includes(n)) p.acertos++;
      if ((p.acertos || 0) >= 3 || p.tentativas.length >= 9) {
        encerrar(id);
        return enviar(c, `🏁 Batalha encerrada! Acertos: ${p.acertos || 0}/3.`);
      }
      return enviar(c, p.bombas.includes(n) ? `💥 Navio atingido! ${p.acertos || 0}/3` : `🌊 Água! ${p.acertos || 0}/3`);
    }

    // ADIVINHE A MÚSICA
    if (cmd === "adivinhe-musica") {
      const id = chave(c, "musica");
      if (args[0] === "0") {
        encerrar(id);
        return enviar(c, "🎵 Adivinhe a música desativado.");
      }
      if (args[0] === "1") {
        if (partidas.has(id)) return enviar(c, "O jogo já está ativo.");
        criarPartida(id, { rodada: 0, atual: null });
        const proxima = () => {
          const p = partidas.get(id);
          if (!p) return;
          p.rodada++;
          if (p.rodada > musicas.length) {
            encerrar(id);
            return enviar(c, "🏁 Todas as músicas foram apresentadas!");
          }
          p.atual = escolher(musicas);
          enviar(c, `🎵 *ADIVINHE A MÚSICA ${p.rodada}/${musicas.length}*\n\n${p.atual.emoji}\n\nResponda com ${P}musica-responder nome da música. Você tem 60 segundos.`);
          iniciarTimer(id, 60, () => {
            enviar(c, `⏰ Tempo esgotado! Resposta: ${p.atual.resposta}`);
            proxima();
          });
        };
        partidas.get(id).proxima = proxima;
        return proxima();
      }
      return enviar(c, `Use ${P}adivinhe-musica 1 para ativar ou ${P}adivinhe-musica 0 para desativar.`);
    }

    if (cmd === "musica-responder") {
      const id = chave(c, "musica");
      const p = partidas.get(id);
      if (!p?.atual) return enviar(c, "Não há música ativa.");
      if (normalizar(texto) !== normalizar(p.atual.resposta)) return enviar(c, "❌ Não foi dessa vez. Tente novamente!");
      clearTimeout(p.timer);
      await enviar(c, `🎉 @${usuario.split("@")[0]} acertou: *${p.atual.resposta}*!`);
      return p.proxima();
    }
  }
};
