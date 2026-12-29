// Cada categoria tem "itens" (lista única) ou "subs" (seções). Cada seção cabe numa lista de botões (máx. 9 comandos).
// [comando, descrição curta, flags]  flags: "t" = liga/desliga (1/0) | "x" = sensível (não roda por botão)
export const CATS = {
  dono: { nome: "DONO", emoji: "🌌", subs: {
    bot: { nome: "⚙️ Controle do bot", itens: [
      ["exec", "Executar comando no servidor", "x"], ["getgroupid", "Ver o ID do grupo"], ["off", "Desligar o bot no grupo", "x"],
      ["on", "Ligar o bot no grupo"], ["setprefix", "Trocar o prefixo"], ["tema", "Trocar o tema do bot"],
      ["setmenuimage", "Trocar a imagem do menu"],
      ["auto-conversa", "ligar auto conversa"],
    ] },
    menu: { nome: "🎞️ Menu e chaves", itens: [
      ["setmenugif", "GIF do menu de texto"], ["set-gif-menubot", "GIF do menu de botões"], ["set-audio-menubot", "Definir o áudio do menu"],
      ["rmv-set-audio-menubot", "Remover o áudio do menu"], ["setlinkertoken", "Definir token do Linker"], ["setspiderapitoken", "Definir token da Spider API"],
      ["set-api-gemini", "Configurar API do Gemini"], ["add-link-menubot", "Link no menu de botões"],
    ] },
    donos: { nome: "👑 Donos do bot", itens: [
      ["ser-adm", "Virar admin do grupo"], ["ser-membro", "Voltar a ser membro"], ["donobot", "Adicionar dono do bot"],
      ["list-donobot", "Ver os donos do bot"], ["rmv-donobot", "Remover dono do bot"], ["reiniciar, reicia o bot"]
    ] },
    grupos: { nome: "🏠 Grupos e reset", itens: [
      ["entrargp", "Bot entrar em um grupo (link)"], ["sairgp", "Bot sair do grupo", "x"],
      ["reset-jdv", "Resetar o jogo da velha"], ["reset-jgdf", "Resetar o jogo da forca"],
    ] },
  } },
  rpg: { nome: "RPG", emoji: "🧝", subs: {
    conta: { nome: "👤 Conta", itens: [
      ["rpg", "Ligar/desligar o RPG", "t"], ["menurpg", "Menu do RPG"], ["perfil-rpg", "Seu perfil do RPG"],
      ["saldo", "Seu saldo"], ["ranking-rpg", "Ranking de nível"], ["ricos", "Os mais ricos"],
      ["usar-elixir", "Usar um elixir"],
    ] },
    loja: { nome: "🏪 Loja", itens: [
      ["lojarpg", "Ver a loja"], ["comprar-pet", "Comprar pet"], ["comprar-classe", "Comprar classe"],
      ["comprar-elixir-vida", "Comprar elixir de vida"], ["comprar-elixir-mega", "Comprar mega elixir"],
    ] },
    equip: { nome: "⚔️ Equipamentos", itens: [
      ["comprar-espada", "Comprar espada"], ["comprar-arco", "Comprar arco e flecha"], ["comprar-lanca", "Comprar lança"],
      ["comprar-besta", "Comprar besta"], ["comprar-cajado", "Comprar cajado"], ["comprar-escudo", "Comprar escudo"],
      ["comprar-armadura", "Comprar armadura"],
    ] },
    masmorras: { nome: "🏰 Masmorras", itens: [
      ["masmorras", "Lista de masmorras"], ["masmorra-goblin", "Caverna dos Goblins"], ["masmorra-cripta", "Cripta dos Mortos"],
      ["masmorra-floresta", "Floresta Amaldiçoada"], ["masmorra-dragao", "Covil do Dragão"], ["masmorra-abismo", "Abismo Demoníaco"],
    ] },
    batalha: { nome: "🗡️ Batalha", itens: [
      ["explorar-masmorra", "Explorar masmorra"], ["aventura", "Aventura rápida"], ["atacar", "Atacar"],
      ["habilidade", "Usar habilidade"], ["fugir", "Fugir da batalha"],
    ] },
    dinheiro: { nome: "💰 Dinheiro", itens: [
      ["trabalhar", "Trabalhar"], ["mercado-negro", "Mercado negro"], ["roubar", "Roubar alguém"],
      ["agiota", "Pegar empréstimo"], ["divida", "Ver dívida"], ["pagar-divida", "Pagar dívida"],
      ["imperador", "Imperador e impostos"],
    ] },
    cla: { nome: "🛡️ Clã", itens: [
      ["criar-cla", "Criar clã"], ["entrar-cla", "Entrar em um clã"], ["sair-cla", "Sair do clã"],
      ["depositar-cla", "Depositar no cofre do clã"], ["cla", "Ver o clã"], ["batalha-cla", "Batalha entre clãs"],
    ] },
    jogos: { nome: "🎰 Apostas e duelos", itens: [
      ["roleta", "Apostar na roleta"], ["dado", "Apostar no dado"], ["cassino", "Apostar no cassino"],
      ["duelo", "Duelar com alguém"], ["aceitar-duelo", "Aceitar duelo"], ["recusar-duelo", "Recusar duelo"],
    ] },
  } },
  admin: { nome: "ADMINS", emoji: "⭐", subs: {
    grupo: { nome: "🔧 Grupo", itens: [
      ["abrir", "Abrir o grupo"], ["fechar", "Fechar o grupo"], 
      ["hidetag", "Marcar todos (oculto)"], ["delete", "Apagar mensagem"], ["revelar", "Revelar mídia"],
      ["limparchat", "Limpar o chat", "x"], ["exit", "Bot sair do grupo", "tx"], ["bam", "Faz uma brincadeira de falso banimento"],
      ["aceitar", "aceitar pedido de entrada"], [ "recusar", "recusar pedido de enttada"],
    ] },
    membros: { nome: "👥 Membros", itens: [
      ["ban", "Banir membro"], ["mute", "Silenciar membro"], ["unmute", "Tirar silêncio"],
      ["promover", "Promover a admin"], ["rebaixar", "Rebaixar admin"], ["onlyadmin", "Só admins usam o bot", "t"],
      ["leveling", "Sistema de níveis", "t"],
    ] },
    boasvindas: { nome: "👋 Boas-vindas", itens: [
      ["welcome", "Boas-vindas", "t"], ["legendabv", "Legenda de boas-vindas"], ["legendasaiu", "Legenda de saída"],
    ] },
    prot1: { nome: "🚫 Proteções 1", itens: [
      ["antiaudio", "Bloquear áudios", "t"], ["anticall", "Bloquear chamadas", "t"], ["antidocument", "Bloquear documentos", "t"],
      ["antievent", "Bloquear eventos", "t"], ["antigemidao", "Bloquear gemidão", "t"], ["antiimage", "Bloquear imagens", "t"],
      ["antilink", "Bloquear links", "t"], ["antilottiesticker", "Bloquear figurinhas animadas", "t"], ["antipayment", "Bloquear pagamentos", "t"],
    ] },
    prot2: { nome: "🚫 Proteções 2", itens: [
      ["antiproduct", "Bloquear produtos", "t"], ["antistealth", "Proteção anti-stealth", "t"], ["antisticker", "Bloquear figurinhas", "t"],
      ["antistickeraudio", "Bloquear figurinha com áudio", "t"], ["antistatusgrupo", "Bloquear status de grupo", "t"], ["antivideo", "Bloquear vídeos", "t"],
      ["anti-invisivel", "Banir mensagem invisível", "t"], ["anti-bypass", "Banir quem enviar bypass", "t"], ["anti-pagamento", "Banir quem enviar pagamento", "t"],
    ] },
    auto: { nome: "🤖 Respostas automáticas", itens: [
      ["autoresponder", "Respostas automáticas", "t"], ["addautoresponder", "Adicionar resposta automática"], ["deleteautoresponder", "Remover resposta automática"],
      ["listautoresponder", "Listar respostas automáticas"], ["autosticker", "Figurinha automática", "t"], ["agendarmensagem", "Agendar mensagem"],
    ] },
    donosgp: { nome: "👑 Donos do grupo", itens: [
      ["anti-roubogp", "Proteger o grupo contra roubo", "t"], ["donogp", "Adicionar dono do grupo"], ["rmv-donogp", "Remover dono do grupo"],
      ["list-donogp", "Ver os donos do grupo"],
    ] },
    lista: { nome: "⛔ Lista negra e sem prefixo", itens: [
      ["add-lista-negra", "Adicionar à lista negra"], ["rmv-lista-negra", "Remover da lista negra"], ["list-lista-negra", "Ver a lista negra"],
      ["seguranca", "Ver as proteções do grupo"], ["noprefix", "Comandos sem prefixo", "t"], ["addnoprefix", "Adicionar comando sem prefixo"],
      ["rmvnoprefix", "Remover comando sem prefixo"],
    ] },
  } },
  jogos: { nome: "JOGOS", emoji: "🎮", subs: {
    velha: { nome: "❌ Jogo da velha", itens: [
      ["jogo-da-velha", "Desafiar alguém"], ["aceitar-jdv", "Aceitar o desafio"], ["recusar-jdv", "Recusar o desafio"], ["jdv", "Fazer uma jogada (1-9)"],
    ] },
    minado: { nome: "💣 Campo minado", itens: [
      ["campo-minado", "Desafiar alguém"], ["aceitar-cm", "Aceitar o desafio"], ["recusar-cm", "Recusar o desafio"], ["cm", "Abrir uma casa (ex: B3)"],
    ] },
    naval: { nome: "🚢 Batalha naval", itens: [
      ["batalha-narval", "Desafiar alguém"], ["aceitar-bn", "Aceitar o desafio"], ["recusar-bn", "Recusar o desafio"], ["bn", "Atirar (ex: C2)"],
    ] },
    palavras: { nome: "🔤 Palavras e músicas", itens: [
      ["jogodaforca", "Jogo da forca"], ["forca", "Palpite da forca"], ["gartic", "Gartic (ligar/desligar)", "t"], ["adivinhe-musica", "Adivinhe a música", "t"],
    ] },
    grupo: { nome: "🎉 Jogos do grupo", itens: [
      ["eu-nunca", "Enquete: eu já / eu nunca"], ["vab", "Enquete: você prefere"], ["quiz", "Quiz de perguntas"],
      ["verdade-ou-desafio", "Sortear verdade ou desafio"], ["verdade", "Escolher verdade"], ["desafio", "Escolher desafio"],
      ["tubes", "Jogo Tubes"],
    ] },
  } },
   familia: { nome: "FAMÍLIA", emoji: "👨‍👩‍👧‍👦", itens: [
    ["familia", "Ver a sua família"], ["namorar", "Pedir em namoro"], ["casar", "Pedir em casamento"], ["adotar", "Adotar alguém"],
    ["deserdar", "Deserdar um filho"], ["orfa", "Sair da família dos pais"], ["aceitar-pedido", "Aceitar um pedido"], ["recusar-pedido", "Recusar um pedido"],
  ] },
  principal: { nome: "PRINCIPAL", emoji: "🚀", subs: {
    figurinhas: { nome: "🖼️ Figurinhas", itens: [
      ["sticker", "Criar figurinha"], ["stickeraudio", "Figurinha com áudio", "figsom", "fig"], ["attp", "Texto animado em figurinha"],
      ["ttp", "Texto em figurinha"], ["brat", "Figurinha brat"], ["bratvid", "Figurinha brat animada"],
      ["rename", "Renomear figurinha"], ["togif", "Converter em GIF"], ["toimage", "Converter em imagem"],
      ["take", "Renomear figurinha"], ["nick", "Criar nick com 20 estilos diferentes"],
    ] },
    ferramentas: { nome: "🛠️ Ferramentas", itens: [
      ["cep", "Buscar CEP"], ["ytsearch", "Buscar no YouTube"], ["fakechat", "Criar conversa falsa"],
      ["gerarlink", "Gerar link de imagem"], ["removebg", "Remover fundo da imagem"], ["rawmessage", "Ver mensagem bruta"],
      ["exemplosdemensagens", "Exemplos de mensagens"], ["tomp3", "Converter em MP3"], ["horoscopo", "Horóscopo"],
      ["remove-fig-animadabg", "Remover fundo de figurinha animada"],
    ] },
    bot: { nome: "🤖 Bot e menus", itens: [
      ["ping", "Testar o bot"], ["info", "Informações do bot"], ["suporte", "Suporte"], 
      ["menubot", "Este menu com botões"], ["menuadmin", "Menu de administração (texto)"], ["listnoprefix", "Lista sem prefixo"],
      ["linkgrupo", "Link do grupo"],
    ] },
    perfil: { nome: "👤 Perfil e nível", itens: [
      ["perfil", "Seu perfil"], ["level", "Seu nível"], ["rank", "Ranking de níveis"], ["meulid", "Seu LID"],
    ] },
  } },
  downloads: { nome: "DOWNLOADS", emoji: "🎶", subs: {
    social: { nome: "📱 Redes sociais", itens: [
      ["facebook", "Baixar do Facebook"], ["instagram", "Baixar do Instagram"], ["pinterest", "Baixar do Pinterest"],
      ["tiktok", "Baixar do TikTok"], ["tiktokaudio", "Áudio do TikTok"], ["xtwitter", "Baixar do X/Twitter"],
    ] },
    youtube: { nome: "▶️ YouTube e música", itens: [
      ["playaudio", "Baixar áudio por nome"], ["playvideo", "Baixar vídeo por nome"], ["ytmp3", "YouTube em MP3"],
      ["ytmp4", "YouTube em MP4"],
    ] },
  } },
  brincadeiras: { nome: "BRINCADEIRAS", emoji: "🎡", itens: [
    ["abracar", "Abraçar alguém"], ["beijar", "Beijar alguém"], ["dado", "Jogar o dado"], ["jantar", "Chamar para jantar"],
    ["lutar", "Lutar com alguém"], ["matar", "Matar alguém"], ["socar", "Socar alguém"],
  ] },
  ia: { nome: "IA", emoji: "🚀", subs: {
    conversa1: { nome: "💬 Conversar 1", itens: [
      ["claude", "Conversar com o Claude"], ["deepseek", "Conversar com o DeepSeek"], ["deepseek41", "DeepSeek 4.1"],
      ["gemini", "Conversar com o Gemini"], ["glm", "Conversar com o GLM"],
    ] },
    conversa2: { nome: "💬 Conversar 2", itens: [
      ["gpt56luna", "GPT 5.6 Luna"], ["gpt5mini", "GPT 5 Mini"], ["gpt6luna", "GPT 6 Luna"],
      ["qwen37", "Qwen 3.7"], ["qwen38", "Qwen 3.8"],
    ] },
    imagens: { nome: "🖼️ Imagens e áudio", itens: [
      ["flux", "Gerar imagem (Flux)"], ["hyimage", "Gerar imagem (HY)"], ["recraft", "Gerar imagem (Recraft)"],
      ["recraftv2", "Gerar imagem (Recraft v2)"], ["iasticker", "Figurinha por IA"], ["transcrever", "Transcrever áudio"],
      ["tts", "Texto em voz"],
    ] },
    vozes: { nome: "🎙️ Vozes", itens: [
      ["vozbolsonaro", "Voz do Bolsonaro"], ["vozcapitao", "Voz do Capitão"], ["vozgoku", "Voz do Goku"],
      ["vozisabela", "Voz da Isabela"], ["vozlula", "Voz do Lula"], ["vozneymar", "Voz do Neymar"],
      ["vozsilviosantos", "Voz do Silvio Santos"],
    ] },
  } },
  canvas: { nome: "CANVAS", emoji: "❇", subs: {
    efeitos1: { nome: "🎨 Efeitos 1", itens: [
      ["blur", "Desfocar imagem"], ["bolsonaro", "Efeito Bolsonaro"], ["cadeia", "Efeito cadeia"],
      ["contraste", "Aumentar contraste"], ["espelhar", "Espelhar imagem"],
    ] },
    efeitos2: { nome: "🎨 Efeitos 2", itens: [
      ["gray", "Preto e branco"], ["inverter", "Inverter cores"], ["naodeagua", "Efeito não de água"],
      ["pixel", "Pixelar imagem"], ["rip", "Efeito RIP"],
    ] },
  } },
};
// FIM menu-dados.js