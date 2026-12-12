
// Cada categoria tem "itens" (lista única) ou "subs" (seções).
// Cada seção cabe numa lista de botões (máx. 9 comandos).
// [comando, descrição curta, flags]
// flags: "t" = liga/desliga (1/0) | "x" = não executar por botão

export const CATS = {
  dono: {
    nome: "DONO",
    emoji: "🌌",
    subs: {
      bot: {
        nome: "⚙️ Controle do bot",
        itens: [
          ["exec", "Executar comando no servidor", "x"],
          ["get-group-id", "Ver o ID do grupo"],
          ["off", "Desligar o bot no grupo", "x"],
          ["on", "Ligar o bot no grupo"],
          ["set-menu-image", "Trocar a imagem do menu"],
          ["set-prefix", "Trocar o prefixo"],
          ["set-spider-api-token", "Definir token da Spider API"],
        ],
      },
      donos: {
        nome: "👑 Donos do bot",
        itens: [
          ["ser-adm", "Virar admin do grupo"],
          ["ser-membro", "Voltar a ser membro"],
          ["donobot", "Adicionar dono do bot"],
          ["list-donobot", "Ver os donos do bot"],
          ["rmv-donobot", "Remover dono do bot"],
        ],
      },
      midia: {
        nome: "🎞️ Menu e grupos",
        itens: [
          ["set-gif-menubot", "Definir o GIF do menu"],
          ["set-audio-menubot", "Definir o áudio do menu"],
          ["rmv-set-audio-menubot", "Remover o áudio do menu"],
          ["entrargp", "Bot entrar em um grupo (link)"],
          ["sairgp", "Bot sair do grupo", "x"],
        ],
      },
    },
  },

  rpg: {
    nome: "RPG",
    emoji: "🧝",
    subs: {
      conta: {
        nome: "👤 Conta",
        itens: [
          ["rpg", "Ligar/desligar o RPG", "t"],
          ["menurpg", "Menu do RPG"],
          ["perfil-rpg", "Seu perfil do RPG"],
          ["saldo", "Seu saldo"],
          ["ranking-rpg", "Ranking de nível"],
          ["ricos", "Os mais ricos"],
          ["usar-elixir", "Usar um elixir"],
        ],
      },
      loja: {
        nome: "🏪 Loja",
        itens: [
          ["lojarpg", "Ver a loja"],
          ["comprar-pet", "Comprar pet"],
          ["comprar-classe", "Comprar classe"],
          ["comprar-elixir-vida", "Comprar elixir de vida"],
          ["comprar-elixir-mega", "Comprar mega elixir"],
        ],
      },
      equip: {
        nome: "⚔️ Equipamentos",
        itens: [
          ["comprar-espada", "Comprar espada"],
          ["comprar-arco", "Comprar arco e flecha"],
          ["comprar-lanca", "Comprar lança"],
          ["comprar-besta", "Comprar besta"],
          ["comprar-cajado", "Comprar cajado"],
          ["comprar-escudo", "Comprar escudo"],
          ["comprar-armadura", "Comprar armadura"],
        ],
      },
      masmorras: {
        nome: "🏰 Masmorras",
        itens: [
          ["masmorras", "Lista de masmorras"],
          ["masmorra-goblin", "Caverna dos Goblins"],
          ["masmorra-cripta", "Cripta dos Mortos"],
          ["masmorra-floresta", "Floresta Amaldiçoada"],
          ["masmorra-dragao", "Covil do Dragão"],
          ["masmorra-abismo", "Abismo Demoníaco"],
        ],
      },
      batalha: {
        nome: "🗡️ Batalha",
        itens: [
          ["explorar-masmorra", "Explorar masmorra"],
          ["aventura", "Aventura rápida"],
          ["atacar", "Atacar"],
          ["habilidade", "Usar habilidade"],
          ["fugir", "Fugir da batalha"],
        ],
      },
      dinheiro: {
        nome: "💰 Dinheiro",
        itens: [
          ["trabalhar", "Trabalhar"],
          ["mercado-negro", "Mercado negro"],
          ["roubar", "Roubar alguém"],
          ["agiota", "Pegar empréstimo"],
          ["divida", "Ver dívida"],
          ["pagar-divida", "Pagar dívida"],
          ["imperador", "Imperador e impostos"],
        ],
      },
      cla: {
        nome: "🛡️ Clã",
        itens: [
          ["criar-cla", "Criar clã"],
          ["entrar-cla", "Entrar em um clã"],
          ["sair-cla", "Sair do clã"],
          ["depositar-cla", "Depositar no cofre do clã"],
          ["cla", "Ver o clã"],
          ["batalha-cla", "Batalha entre clãs"],
        ],
      },
      jogos: {
        nome: "🎰 Apostas e duelos",
        itens: [
          ["roleta", "Apostar na roleta"],
          ["dado", "Apostar no dado"],
          ["cassino", "Apostar no cassino"],
          ["duelo", "Duelar com alguém"],
          ["aceitar-duelo", "Aceitar duelo"],
          ["recusar-duelo", "Recusar duelo"],
        ],
      },
    },
  },

  admin: {
    nome: "ADMINS",
    emoji: "⭐",
    subs: {
      grupo: {
        nome: "🔧 Grupo",
        itens: [
          ["abrir", "Abrir o grupo"],
          ["fechar", "Fechar o grupo"],
          ["link-grupo", "Link do grupo"],
          ["hidetag", "Marcar todos (oculto)"],
          ["delete", "Apagar mensagem"],
          ["revelar", "Revelar mídia"],
          ["limpar-chat", "Limpar o chat", "x"],
          ["exit", "Bot sair do grupo", "tx"],
          ["set-proxy", "Configurar proxy"],
        ],
      },
      membros: {
        nome: "👥 Membros",
        itens: [
          ["ban", "Banir membro"],
          ["mute", "Silenciar membro"],
          ["unmute", "Tirar silêncio"],
          ["promover", "Promover a admin"],
          ["rebaixar", "Rebaixar admin"],
          ["welcome", "Boas-vindas", "t"],
          ["only-admin", "Só admins usam o bot", "t"],
        ],
      },
      prot1: {
        nome: "🚫 Proteções 1",
        itens: [
          ["anti-audio", "Bloquear áudios", "t"],
          ["anti-call", "Bloquear chamadas", "t"],
          ["anti-document", "Bloquear documentos", "t"],
          ["anti-event", "Bloquear eventos", "t"],
          ["anti-image", "Bloquear imagens", "t"],
          ["anti-link", "Bloquear links", "t"],
          ["anti-lottie-sticker", "Bloquear figurinhas animadas", "t"],
        ],
      },
      prot2: {
        nome: "🚫 Proteções 2",
        itens: [
          ["anti-payment", "Bloquear pagamentos", "t"],
          ["anti-product", "Bloquear produtos", "t"],
          ["anti-sticker", "Bloquear figurinhas", "t"],
          ["anti-status-grupo", "Bloquear status de grupo", "t"],
          ["anti-video", "Bloquear vídeos", "t"],
          ["anti-invisivel", "Banir mensagem invisível", "t"],
          ["anti-bypass", "Banir quem enviar bypass", "t"],
          ["anti-pagamento", "Banir quem enviar pagamento", "t"],
          ["anti-roubogp", "Proteger o grupo contra roubo", "t"],
        ],
      },
      auto: {
        nome: "🤖 Respostas automáticas",
        itens: [
          ["auto-responder", "Respostas automáticas", "t"],
          ["add-auto-responder", "Adicionar resposta automática"],
          ["delete-auto-responder", "Remover resposta automática"],
          ["list-auto-responder", "Listar respostas automáticas"],
          ["auto-sticker", "Figurinha automática", "t"],
          ["agendar-mensagem", "Agendar mensagem"],
        ],
      },
      donosgp: {
        nome: "👑 Donos do grupo",
        itens: [
          ["donogp", "Adicionar dono do grupo"],
          ["rmv-donogp", "Remover dono do grupo"],
          ["list-donogp", "Ver os donos do grupo"],
        ],
      },
      lista: {
        nome: "⛔ Lista negra e sem prefixo",
        itens: [
          ["add-lista-negra", "Adicionar à lista negra"],
          ["rmv-lista-negra", "Remover da lista negra"],
          ["list-lista-negra", "Ver a lista negra"],
          ["seguranca", "Ver as proteções do grupo"],
          ["noprefix", "Comandos sem prefixo", "t"],
          ["addnoprefix", "Adicionar comando sem prefixo"],
          ["rmvnoprefix", "Remover comando sem prefixo"],
        ],
      },
    },
  },

  principal: {
    nome: "PRINCIPAL",
    emoji: "🚀",
    subs: {
      figurinhas: {
        nome: "🖼️ Figurinhas",
        itens: [
          ["sticker", "Criar figurinha"],
          ["attp", "Texto animado em figurinha"],
          ["ttp", "Texto em figurinha"],
          ["brat", "Figurinha brat"],
          ["bratvid", "Figurinha brat animada"],
          ["rename", "Renomear figurinha"],
          ["to-gif", "Converter em GIF"],
          ["to-image", "Converter em imagem"],
          ["to-mp3", "Converter em MP3"],
        ],
      },
      ferramentas: {
        nome: "🛠️ Ferramentas",
        itens: [
          ["cep", "Buscar CEP"],
          ["yt-search", "Buscar no YouTube"],
          ["fake-chat", "Criar conversa falsa"],
          ["gerar-link", "Gerar link de imagem"],
          ["removebg", "Remover fundo da imagem"],
          ["raw-message", "Ver mensagem bruta"],
          ["exemplos-de-mensagens", "Exemplos de mensagens"],
        ],
      },
      bot: {
        nome: "🤖 Bot e perfil",
        itens: [
          ["ping", "Testar o bot"],
          ["info", "Informações do bot"],
          ["perfil", "Seu perfil"],
          ["meu-lid", "Seu LID"],
          ["suporte", "Suporte"],
          ["menubot", "Este menu com botões"],
          ["listnoprefix", "Lista sem prefixo"],
        ],
      },
    },
  },

  downloads: {
    nome: "DOWNLOADS",
    emoji: "🎶",
    subs: {
      social: {
        nome: "📱 Redes sociais",
        itens: [
          ["facebook", "Baixar do Facebook"],
          ["instagram", "Baixar do Instagram"],
          ["pinterest", "Baixar do Pinterest"],
          ["tik-tok", "Baixar do TikTok"],
          ["tik-tok-audio", "Áudio do TikTok"],
          ["xtwitter", "Baixar do X/Twitter"],
        ],
      },
      youtube: {
        nome: "▶️ YouTube e música",
        itens: [
          ["play-audio", "Baixar áudio por nome"],
          ["play-video", "Baixar vídeo por nome"],
          ["yt-mp3", "YouTube em MP3"],
          ["yt-mp4", "YouTube em MP4"],
        ],
      },
    },
  },

  brincadeiras: {
    nome: "BRINCADEIRAS",
    emoji: "🎡",
    subs: {
      classicas: {
        nome: "🎡 Brincadeiras clássicas",
        itens: [
          ["abracar", "Abraçar alguém"],
          ["beijar", "Beijar alguém"],
          ["jantar", "Chamar para jantar"],
          ["lutar", "Lutar com alguém"],
          ["matar", "Matar alguém"],
          ["socar", "Socar alguém"],
        ],
      },
      jogos1: {
        nome: "🎮 Jogos de grupo",
        itens: [
          ["jogo-da-velha", "Desafiar alguém para jogo da velha"],
          ["jogar-casa", "Jogar em uma casa (A1, B2 etc.)", "x"],
          ["aceitar-jogo", "Aceitar convite de jogo"],
          ["recusar-jogo", "Recusar convite de jogo"],
          ["campo-minado", "Jogar campo minado"],
          ["batalha-naval", "Jogar batalha naval"],
        ],
      },
      jogos2: {
        nome: "🧠 Perguntas e desafios",
        itens: [
          ["eu-nunca", "Jogar Eu Nunca"],
          ["vab", "Votação entre duas opções"],
          ["quiz", "Jogar quiz"],
          ["verdade-ou-desafio", "Verdade ou desafio"],
          ["jogodaforca", "Jogar jogo da forca"],
        ],
      },
      jogos3: {
        nome: "🎨 Jogos de criatividade",
        itens: [
          ["gartic", "Jogar Gartic"],
          ["stop-iniciar", "Iniciar uma rodada de STOP"],
          ["stop-responder", "Enviar respostas do STOP", "x"],
          ["stop-tmp", "Pedir STOP"],
          ["adivinhe-musica", "Adivinhar a música"],
        ],
      },
    },
  },

  ia: {
    nome: "IA",
    emoji: "🚀",
    itens: [
      ["deepseek", "Conversar com o DeepSeek"],
      ["flux", "Gerar imagem"],
      ["gemini", "Conversar com o Gemini"],
      ["gpt-5-mini", "Conversar com o GPT"],
      ["ia-sticker", "Figurinha por IA"],
      ["transcrever", "Transcrever áudio"],
      ["tts", "Texto em voz"],
    ],
  },

  canvas: {
    nome: "CANVAS",
    emoji: "❇",
    itens: [
      ["blur", "Desfocar imagem"],
      ["bolsonaro", "Efeito Bolsonaro"],
      ["cadeia", "Efeito cadeia"],
      ["contraste", "Aumentar contraste"],
      ["espelhar", "Espelhar imagem"],
      ["gray", "Preto e branco"],
      ["inverter", "Inverter cores"],
      ["pixel", "Pixelar imagem"],
      ["rip", "Efeito RIP"],
    ],
  },
};

// FIM menu-dados.js
