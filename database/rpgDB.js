import { Low, JSONFile } from 'lowdb'; 
const adapter = new 
JSONFile('src/database/rpg.json'); export 
const rpgDB = new Low(adapter); await 
rpgDB.read(); rpgDB.data ||= {
  rpgAtivado: false, usuarios: {}, clãs: 
  {}, imperador: null, ultimoImposto: 0
};
await rpgDB.write();
