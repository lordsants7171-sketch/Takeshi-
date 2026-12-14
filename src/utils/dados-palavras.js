// Palavras da forca, desenhos do Gartic e músicas em emoji (pode editar e acrescentar à vontade)
// Forca: sem acento e em MAIÚSCULAS
export const FORCA = {
  animais: ["GATO", "CACHORRO", "ELEFANTE", "GIRAFA", "TARTARUGA", "GOLFINHO", "PAPAGAIO", "CAVALO", "COELHO", "MACACO", "LEOPARDO", "BORBOLETA"],
  frutas: ["BANANA", "MORANGO", "ABACAXI", "MELANCIA", "LARANJA", "MANGA", "GOIABA", "MAMAO", "PESSEGO", "LIMAO", "CEREJA", "MARACUJA"],
  paises: ["BRASIL", "ARGENTINA", "PORTUGAL", "JAPAO", "CANADA", "ITALIA", "ALEMANHA", "MEXICO", "EGITO", "ESPANHA", "FRANCA", "CHILE"],
  profissoes: ["MEDICO", "PROFESSOR", "BOMBEIRO", "ENGENHEIRO", "PADEIRO", "DENTISTA", "ADVOGADO", "PILOTO", "ARQUITETO", "JORNALISTA", "MOTORISTA", "COZINHEIRO"],
  objetos: ["TELEFONE", "GELADEIRA", "CADEIRA", "TECLADO", "VENTILADOR", "ESPELHO", "TESOURA", "CARTEIRA", "LANTERNA", "ESCOVA", "RELOGIO", "TRAVESSEIRO"],
  comidas: ["FEIJOADA", "LASANHA", "BRIGADEIRO", "PIPOCA", "HAMBURGUER", "MACARRAO", "TAPIOCA", "COXINHA", "PASTEL", "SORVETE", "OMELETE", "PAMONHA"],
  esportes: ["FUTEBOL", "VOLEIBOL", "NATACAO", "BASQUETE", "CICLISMO", "ATLETISMO", "TENIS", "JUDO", "BOXE", "SURFE", "HANDEBOL", "ESGRIMA"],
  tecnologia: ["COMPUTADOR", "INTERNET", "WHATSAPP", "SMARTPHONE", "ALGORITMO", "PROGRAMA", "NAVEGADOR", "SERVIDOR", "APLICATIVO", "BATERIA", "FONE", "IMPRESSORA"],
};
// Gartic: desenho em emoji, categoria e respostas aceitas
export const GARTIC = [
  { cat: "Animal", desenho: "🐱🧶", resp: ["gato", "gatinho"] }, { cat: "Esporte", desenho: "🚗💨🏁", resp: ["corrida", "automobilismo"] },
  { cat: "Clima", desenho: "🌧️☂️", resp: ["chuva", "guarda chuva"] }, { cat: "Comida", desenho: "🍕🧀🍅", resp: ["pizza"] },
  { cat: "Lugar", desenho: "🏖️🌴☀️", resp: ["praia"] }, { cat: "Festa", desenho: "🎂🕯️🎉", resp: ["aniversario", "festa de aniversario"] },
  { cat: "Animal", desenho: "🦁👑", resp: ["leao"] }, { cat: "Esporte", desenho: "⚽🥅🏃", resp: ["futebol", "gol"] },
  { cat: "Lugar", desenho: "📚✏️🎒", resp: ["escola"] }, { cat: "Natureza", desenho: "🌋🔥", resp: ["vulcao"] },
  { cat: "Data", desenho: "🎅🎄🎁", resp: ["natal"] }, { cat: "Atividade", desenho: "🐟🎣🌊", resp: ["pescaria", "pesca"] },
  { cat: "Lugar", desenho: "🏥💉🩺", resp: ["hospital"] }, { cat: "Personagem", desenho: "🦇🦸‍♂️🌃", resp: ["batman"] },
  { cat: "Personagem", desenho: "🧜‍♀️🌊🐚", resp: ["sereia"] }, { cat: "Personagem", desenho: "🧙‍♂️🪄✨", resp: ["mago", "feiticeiro"] },
  { cat: "Lugar", desenho: "🏰👸🐉", resp: ["castelo"] }, { cat: "Evento", desenho: "🎸🎤🎶", resp: ["show", "banda"] },
  { cat: "Comida", desenho: "🍫🍬🍭", resp: ["doce", "doces"] }, { cat: "Comida", desenho: "🌻🐝🍯", resp: ["mel"] },
  { cat: "Personagem", desenho: "🕷️🕸️🏙️", resp: ["homem aranha"] }, { cat: "Clima", desenho: "⛄❄️🧣", resp: ["boneco de neve", "inverno"] },
  { cat: "Atividade", desenho: "✈️🧳🌍", resp: ["viagem"] }, { cat: "Profissão", desenho: "🚒🔥👨‍🚒", resp: ["bombeiro"] },
  { cat: "Animal", desenho: "🦈🌊😱", resp: ["tubarao"] }, { cat: "Natureza", desenho: "🥶🧊", resp: ["gelo", "frio"] },
  { cat: "Data", desenho: "👻🎃🏚️", resp: ["halloween"] }, { cat: "Comida", desenho: "🍔🍟🥤", resp: ["lanche", "hamburguer"] },
  { cat: "Evento", desenho: "💍👰🤵", resp: ["casamento"] }, { cat: "Animal", desenho: "🐼🎋", resp: ["panda"] },
];
// Adivinhe a música: emojis e títulos aceitos
export const MUSICAS = [
  { emojis: "🎂🕯️🎉🎶", resp: ["parabens pra voce", "parabens"] }, { emojis: "🏹🐱🎵", resp: ["atirei o pau no gato"] },
  { emojis: "👧🏖️🌴🎶", resp: ["garota de ipanema"] }, { emojis: "🐌💃🔥", resp: ["despacito"] },
  { emojis: "🧟‍♂️🌕🕺", resp: ["thriller"] }, { emojis: "👑🎸🎤🚀", resp: ["bohemian rhapsody"] },
  { emojis: "❄️👸🏰🎶", resp: ["let it go", "livre estou"] }, { emojis: "🐥🟡🎵", resp: ["meu pintinho amarelinho"] },
  { emojis: "🌈🎨💧", resp: ["aquarela"] }, { emojis: "😁☀️👏", resp: ["happy"] },
  { emojis: "💔😢🔍📜", resp: ["evidencias"] }, { emojis: "🌎✌️💭🎶", resp: ["imagine"] },
  { emojis: "👑💃🪩", resp: ["dancing queen"] }, { emojis: "🐸🦶🚿", resp: ["o sapo nao lava o pe"] },
  { emojis: "🦋🏠🎶", resp: ["borboletinha"] }, { emojis: "🪳💋🎶", resp: ["a barata diz que tem"] },
  { emojis: "🪖🚶🎶", resp: ["marcha soldado"] }, { emojis: "🍭🔔🎶", resp: ["pirulito que bate bate"] },
  { emojis: "🎈⬇️🎶", resp: ["cai cai balao"] }, { emojis: "🌿✨🎶", resp: ["alecrim dourado"] },
  { emojis: "🦈👶🎶", resp: ["baby shark"] }, { emojis: "🕺🐴🎶", resp: ["gangnam style"] },
  { emojis: "🏆🥇🎤", resp: ["we are the champions"] }, { emojis: "🦁🗣️🎶", resp: ["roar"] },
  { emojis: "🟡🚢🎶", resp: ["yellow submarine"] }, { emojis: "🦁🐗🐒🎶", resp: ["hakuna matata"] },
  { emojis: "🚄💨🎶", resp: ["trem bala"] }, { emojis: "👋📞💔", resp: ["hello"] },
];
// FIM dados-palavras.js
