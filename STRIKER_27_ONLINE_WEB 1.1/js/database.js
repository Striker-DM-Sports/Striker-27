/* STRIKER 27 - database.js : Ligen, Vereine, Kader, Formationen, Stadien, Jubel */
(function () {
'use strict';
var S27 = window.S27 = window.S27 || {};
var DB = S27.DB = {};

function hash(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { var s = (seed >>> 0) || 1; return function () { s = s + 0x6D2B79F5 | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function split(s) { return s.split(','); }
DB.hash = hash; DB.rng = rng; DB.clamp = clamp;
DB.fmtMoney = function (m) { return m >= 1 ? (Math.round(m * 10) / 10).toFixed(1).replace('.', ',') + ' Mio €' : Math.round(m * 1000) + ' Tsd €'; };

/* ---------------- Ligen ---------------- */
DB.LEAGUES = {
  BL: { id: 'BL', name: 'Bundesliga', country: 'Deutschland', cup: 'DFB-Pokal', nat: 'DE' },
  PL: { id: 'PL', name: 'Premier League', country: 'England', cup: 'FA Cup', nat: 'EN' },
  LL: { id: 'LL', name: 'LaLiga', country: 'Spanien', cup: 'Copa del Rey', nat: 'ES' },
  L1: { id: 'L1', name: 'Ligue 1', country: 'Frankreich', cup: 'Coupe de France', nat: 'FR' },
  SA: { id: 'SA', name: 'Serie A', country: 'Italien', cup: 'Coppa Italia', nat: 'IT' },
  INT: { id: 'INT', name: 'Weitere Top-Clubs', country: 'International', cup: 'Intercontinental-Pokal', nat: 'BR' }
};
DB.LEAGUE_ORDER = ['BL', 'PL', 'LL', 'L1', 'SA', 'INT'];

/* id, Name, Kürzel, Liga, Stärke, Heim-Shirt, Heim-Hose, Auswärts-Shirt, Auswärts-Hose, Ausweich-Shirt, Stadion */
var CLUB_RAW = [
  ['fcb', 'FC Bayern München', 'FCB', 'BL', 86, '#dc052d', '#ffffff', '#f2f2f2', '#dc052d', '#0a1f44', 'allianz'],
  ['bvb', 'Borussia Dortmund', 'BVB', 'BL', 83, '#fde100', '#111111', '#161616', '#fde100', '#00b4ff', 'dortmund'],
  ['b04', 'Bayer 04 Leverkusen', 'B04', 'BL', 85, '#e32221', '#111111', '#151515', '#e32221', '#f5f5f5', 'allianz'],
  ['rbl', 'RB Leipzig', 'RBL', 'BL', 82, '#f5f5f5', '#d0021b', '#d0021b', '#f5f5f5', '#1a1a2e', 'allianz'],
  ['vfb', 'VfB Stuttgart', 'VFB', 'BL', 80, '#f5f5f5', '#e32219', '#e32219', '#f5f5f5', '#111111', 'dortmund'],
  ['sge', 'Eintracht Frankfurt', 'SGE', 'BL', 79, '#1b1b1b', '#1b1b1b', '#e1000f', '#e1000f', '#f5f5f5', 'dortmund'],
  ['scf', 'SC Freiburg', 'SCF', 'BL', 76, '#d4141c', '#111111', '#f5f5f5', '#111111', '#111111', 'allianz'],
  ['wob', 'VfL Wolfsburg', 'WOB', 'BL', 76, '#65b32e', '#ffffff', '#f5f5f5', '#65b32e', '#111111', 'allianz'],
  ['bmg', 'Borussia Mönchengladbach', 'BMG', 'BL', 75, '#f5f5f5', '#111111', '#111111', '#2fa84f', '#2fa84f', 'dortmund'],
  ['fcu', '1. FC Union Berlin', 'FCU', 'BL', 75, '#e30613', '#e30613', '#f5f5f5', '#e30613', '#111111', 'dortmund'],
  ['svw', 'SV Werder Bremen', 'SVW', 'BL', 74, '#1d9053', '#ffffff', '#f5f5f5', '#1d9053', '#111111', 'allianz'],
  ['m05', '1. FSV Mainz 05', 'M05', 'BL', 73, '#c3141e', '#ffffff', '#f5f5f5', '#c3141e', '#111111', 'dortmund'],
  ['mci', 'Manchester City', 'MCI', 'PL', 88, '#6cabdd', '#ffffff', '#7a1c3b', '#7a1c3b', '#f5f5f5', 'bernabeu'],
  ['ars', 'FC Arsenal', 'ARS', 'PL', 86, '#ef0107', '#ffffff', '#f6e300', '#1a1a3a', '#111111', 'allianz'],
  ['liv', 'FC Liverpool', 'LIV', 'PL', 86, '#c8102e', '#c8102e', '#f5f5f5', '#111111', '#1a1a1a', 'campnou'],
  ['che', 'FC Chelsea', 'CHE', 'PL', 82, '#034694', '#034694', '#f5f5f5', '#f5f5f5', '#111111', 'bernabeu'],
  ['mun', 'Manchester United', 'MUN', 'PL', 81, '#da291c', '#ffffff', '#f5f5f5', '#111111', '#111111', 'campnou'],
  ['tot', 'Tottenham Hotspur', 'TOT', 'PL', 81, '#f5f5f5', '#132257', '#132257', '#f5f5f5', '#7ac4f0', 'bernabeu'],
  ['new', 'Newcastle United', 'NEW', 'PL', 80, '#151515', '#151515', '#f5f5f5', '#111111', '#1a8cff', 'dortmund'],
  ['avl', 'Aston Villa', 'AVL', 'PL', 79, '#670e36', '#ffffff', '#f5f5f5', '#670e36', '#111111', 'allianz'],
  ['whu', 'West Ham United', 'WHU', 'PL', 77, '#7a263a', '#ffffff', '#f5f5f5', '#7a263a', '#111111', 'bernabeu'],
  ['bha', 'Brighton & Hove Albion', 'BHA', 'PL', 76, '#0057b8', '#ffffff', '#f5f5f5', '#0057b8', '#f2d200', 'allianz'],
  ['cry', 'Crystal Palace', 'CRY', 'PL', 75, '#1b458f', '#c4122e', '#f5f5f5', '#1b458f', '#111111', 'dortmund'],
  ['eve', 'FC Everton', 'EVE', 'PL', 74, '#003399', '#ffffff', '#f5f5f5', '#003399', '#111111', 'campnou'],
  ['rma', 'Real Madrid', 'RMA', 'LL', 89, '#f5f5f5', '#f5f5f5', '#1a1a40', '#1a1a40', '#7a2cc7', 'bernabeu'],
  ['bar', 'FC Barcelona', 'BAR', 'LL', 86, '#a50044', '#004d98', '#f2c500', '#111111', '#111111', 'campnou'],
  ['atm', 'Atlético Madrid', 'ATM', 'LL', 84, '#cb3524', '#273b8c', '#1b2a4e', '#1b2a4e', '#f5f5f5', 'bernabeu'],
  ['ath', 'Athletic Bilbao', 'ATH', 'LL', 79, '#ee2523', '#111111', '#f5f5f5', '#ee2523', '#111111', 'campnou'],
  ['rso', 'Real Sociedad', 'RSO', 'LL', 79, '#0067b1', '#ffffff', '#f5f5f5', '#0067b1', '#111111', 'bernabeu'],
  ['vil', 'FC Villarreal', 'VIL', 'LL', 78, '#fbe100', '#0067b1', '#0067b1', '#0067b1', '#111111', 'campnou'],
  ['bet', 'Real Betis', 'BET', 'LL', 77, '#0bb363', '#ffffff', '#f5f5f5', '#0bb363', '#111111', 'bernabeu'],
  ['sev', 'FC Sevilla', 'SEV', 'LL', 77, '#f5f5f5', '#d4141c', '#d4141c', '#d4141c', '#111111', 'campnou'],
  ['val', 'FC Valencia', 'VAL', 'LL', 75, '#f5f5f5', '#111111', '#111111', '#f5f5f5', '#f2a000', 'bernabeu'],
  ['gir', 'FC Girona', 'GIR', 'LL', 75, '#d4141c', '#ffffff', '#f5f5f5', '#d4141c', '#111111', 'campnou'],
  ['psg', 'Paris Saint-Germain', 'PSG', 'L1', 85, '#0a1f5c', '#0a1f5c', '#f5f5f5', '#f5f5f5', '#111111', 'allianz'],
  ['mon', 'AS Monaco', 'MON', 'L1', 78, '#e3001b', '#ffffff', '#f5f5f5', '#e3001b', '#111111', 'bernabeu'],
  ['om', 'Olympique Marseille', 'OM', 'L1', 78, '#f5f5f5', '#00a2e1', '#00a2e1', '#00a2e1', '#111111', 'campnou'],
  ['lil', 'LOSC Lille', 'LIL', 'L1', 77, '#e3001b', '#1b1b4a', '#f5f5f5', '#e3001b', '#111111', 'dortmund'],
  ['oly', 'Olympique Lyon', 'OL', 'L1', 77, '#f5f5f5', '#1c3a8a', '#1c3a8a', '#1c3a8a', '#111111', 'allianz'],
  ['nic', 'OGC Nizza', 'NIC', 'L1', 75, '#d4141c', '#111111', '#f5f5f5', '#111111', '#111111', 'bernabeu'],
  ['len', 'RC Lens', 'LEN', 'L1', 75, '#ffd500', '#e3001b', '#e3001b', '#ffd500', '#111111', 'dortmund'],
  ['ren', 'Stade Rennes', 'REN', 'L1', 74, '#e3001b', '#111111', '#f5f5f5', '#111111', '#111111', 'allianz'],
  ['int', 'Inter Mailand', 'INT', 'SA', 85, '#0a3d91', '#111111', '#f5f5f5', '#0a3d91', '#111111', 'allianz'],
  ['acm', 'AC Mailand', 'ACM', 'SA', 82, '#d4141c', '#111111', '#f5f5f5', '#d4141c', '#111111', 'bernabeu'],
  ['juv', 'Juventus Turin', 'JUV', 'SA', 82, '#f5f5f5', '#111111', '#111111', '#111111', '#e0b100', 'bernabeu'],
  ['nap', 'SSC Neapel', 'NAP', 'SA', 82, '#12a0d7', '#ffffff', '#f5f5f5', '#12a0d7', '#111111', 'campnou'],
  ['ata', 'Atalanta Bergamo', 'ATA', 'SA', 80, '#1e71b8', '#111111', '#f5f5f5', '#1e71b8', '#111111', 'dortmund'],
  ['rom', 'AS Rom', 'ROM', 'SA', 79, '#9c1c2a', '#ffffff', '#f5f5f5', '#9c1c2a', '#111111', 'campnou'],
  ['laz', 'Lazio Rom', 'LAZ', 'SA', 78, '#87d8f7', '#ffffff', '#f5f5f5', '#87d8f7', '#111111', 'campnou'],
  ['fio', 'AC Florenz', 'FIO', 'SA', 76, '#6b2d90', '#ffffff', '#f5f5f5', '#6b2d90', '#111111', 'bernabeu'],
  ['ben', 'Benfica Lissabon', 'BEN', 'INT', 79, '#e30613', '#ffffff', '#f5f5f5', '#e30613', '#111111', 'campnou'],
  ['por', 'FC Porto', 'POR', 'INT', 79, '#0a4ea2', '#ffffff', '#f5f5f5', '#0a4ea2', '#111111', 'bernabeu'],
  ['spo', 'Sporting Lissabon', 'SCP', 'INT', 79, '#00854a', '#ffffff', '#f5f5f5', '#00854a', '#111111', 'campnou'],
  ['aja', 'Ajax Amsterdam', 'AJA', 'INT', 77, '#f5f5f5', '#d4141c', '#111111', '#d4141c', '#00b4ff', 'allianz'],
  ['psv', 'PSV Eindhoven', 'PSV', 'INT', 78, '#e3001b', '#ffffff', '#f5f5f5', '#e3001b', '#111111', 'dortmund'],
  ['cel', 'Celtic Glasgow', 'CEL', 'INT', 74, '#00843d', '#ffffff', '#f5f5f5', '#00843d', '#111111', 'dortmund'],
  ['gal', 'Galatasaray Istanbul', 'GAL', 'INT', 76, '#f9a01b', '#a90432', '#a90432', '#f9a01b', '#111111', 'dortmund'],
  ['bru', 'FC Brügge', 'BRU', 'INT', 73, '#1b4fa0', '#111111', '#f5f5f5', '#1b4fa0', '#111111', 'allianz']
];
DB.CLUBS = CLUB_RAW.map(function (c) {
  return {
    id: c[0], name: c[1], short: c[2], league: c[3], ovr: c[4], stadium: c[10],
    kits: {
      home: { shirt: c[5], shorts: c[6], socks: c[6] === '#ffffff' ? c[5] : c[6] },
      away: { shirt: c[7], shorts: c[8], socks: c[8] },
      third: { shirt: c[9], shorts: c[9], socks: c[9] }
    }
  };
});
DB.club = function (id) { for (var i = 0; i < DB.CLUBS.length; i++) if (DB.CLUBS[i].id === id) return DB.CLUBS[i]; return null; };
DB.clubsOf = function (lg) { return DB.CLUBS.filter(function (c) { return c.league === lg; }); };

/* Echte Stars: Name|Pos|OVR|Alter */
var STARS = {
  fcb: 'Manuel Neuer|GK|85|39,Jamal Musiala|CAM|88|22,Harry Kane|ST|90|32,Joshua Kimmich|CM|87|30,Michael Olise|RW|85|23,Dayot Upamecano|CB|84|26,Alphonso Davies|LB|84|24',
  bvb: 'Gregor Kobel|GK|86|27,Julian Brandt|CAM|83|29,Serhou Guirassy|ST|84|29,Nico Schlotterbeck|CB|83|25,Jamie Gittens|LW|80|21,Felix Nmecha|CM|80|24',
  b04: 'Lukas Hradecky|GK|83|35,Florian Wirtz|CAM|89|22,Granit Xhaka|CM|85|33,Jeremie Frimpong|RB|84|24,Patrik Schick|ST|83|29,Alejandro Grimaldo|LB|84|29',
  rbl: 'Xavi Simons|CAM|85|22,Benjamin Sesko|ST|83|22,Castello Lukeba|CB|82|22,Péter Gulácsi|GK|82|35,David Raum|LB|80|27',
  vfb: 'Alexander Nübel|GK|82|29,Deniz Undav|ST|82|28,Angelo Stiller|CDM|83|24,Chris Führich|LW|80|27',
  sge: 'Hugo Ekitiké|ST|82|23,Mario Götze|CAM|80|33,Kevin Trapp|GK|82|34,Robin Koch|CB|80|28',
  mci: 'Ederson|GK|87|31,Erling Haaland|ST|92|24,Rodri|CDM|91|28,Phil Foden|CAM|88|25,Kevin De Bruyne|CM|89|34,Rúben Dias|CB|87|28,Bernardo Silva|RW|87|30,Joško Gvardiol|LB|85|23',
  ars: 'David Raya|GK|85|29,Bukayo Saka|RW|89|23,Martin Ødegaard|CAM|88|26,Declan Rice|CDM|88|26,William Saliba|CB|88|24,Gabriel Jesus|ST|82|28,Gabriel Martinelli|LW|83|24',
  liv: 'Alisson|GK|89|32,Mohamed Salah|RW|90|33,Virgil van Dijk|CB|89|33,Trent Alexander-Arnold|RB|87|26,Dominik Szoboszlai|CM|85|24,Darwin Núñez|ST|82|26,Alexis Mac Allister|CM|86|26',
  che: 'Cole Palmer|CAM|88|23,Enzo Fernández|CM|84|24,Moisés Caicedo|CDM|84|23,Nicolas Jackson|ST|81|24,Reece James|RB|84|25,Robert Sánchez|GK|79|27',
  mun: 'Bruno Fernandes|CAM|86|30,Marcus Rashford|LW|82|27,Rasmus Højlund|ST|79|22,Lisandro Martínez|CB|83|27,André Onana|GK|82|29,Kobbie Mainoo|CM|80|20',
  tot: 'Son Heung-min|LW|87|32,James Maddison|CAM|84|28,Cristian Romero|CB|85|27,Micky van de Ven|CB|82|23,Guglielmo Vicario|GK|83|28,Dejan Kulusevski|RW|83|25',
  new: 'Alexander Isak|ST|87|25,Bruno Guimarães|CM|86|27,Anthony Gordon|LW|83|24,Sven Botman|CB|82|25,Nick Pope|GK|82|33,Kieran Trippier|RB|81|34',
  rma: 'Thibaut Courtois|GK|90|32,Vinícius Júnior|LW|91|24,Jude Bellingham|CAM|91|21,Kylian Mbappé|ST|92|26,Federico Valverde|CM|88|26,Antonio Rüdiger|CB|86|31,Dani Carvajal|RB|84|33,Aurélien Tchouaméni|CDM|85|24,Rodrygo|RW|86|24,Éder Militão|CB|85|26',
  bar: 'Marc-André ter Stegen|GK|88|32,Lamine Yamal|RW|88|17,Robert Lewandowski|ST|88|36,Pedri|CM|88|22,Gavi|CM|85|20,Raphinha|LW|87|28,Ronald Araújo|CB|85|25,Frenkie de Jong|CM|86|27,Jules Koundé|RB|85|26',
  atm: 'Jan Oblak|GK|88|31,Antoine Griezmann|ST|86|33,Julián Álvarez|ST|86|24,Koke|CM|83|33,Rodrigo De Paul|CM|83|30,José María Giménez|CB|83|30',
  ath: 'Unai Simón|GK|85|27,Nico Williams|LW|85|22,Iñaki Williams|RW|82|30,Oihan Sancet|CAM|82|24',
  rso: 'Mikel Oyarzabal|ST|85|27,Martín Zubimendi|CDM|85|25,Takefusa Kubo|RW|83|23,Álex Remiro|GK|83|29',
  psg: 'Gianluigi Donnarumma|GK|88|25,Ousmane Dembélé|RW|87|27,Vitinha|CM|86|24,Achraf Hakimi|RB|86|26,Marquinhos|CB|86|30,Bradley Barcola|LW|83|22,Warren Zaïre-Emery|CM|82|18',
  mon: 'Aleksandr Golovin|CAM|82|28,Denis Zakaria|CDM|80|28,Folarin Balogun|ST|80|23',
  om: 'Mason Greenwood|RW|82|23,Adrien Rabiot|CM|82|29,Pierre-Emerick Aubameyang|ST|79|35',
  lil: 'Jonathan David|ST|84|25,Lucas Chevalier|GK|80|23,Bafodé Diakité|CB|79|24',
  int: 'Lautaro Martínez|ST|89|27,Nicolò Barella|CM|87|27,Hakan Çalhanoğlu|CM|86|30,Alessandro Bastoni|CB|86|25,Yann Sommer|GK|85|35,Marcus Thuram|ST|85|27,Federico Dimarco|LB|84|27,Denzel Dumfries|RB|82|28',
  acm: 'Rafael Leão|LW|86|25,Mike Maignan|GK|87|29,Theo Hernández|LB|86|27,Christian Pulisic|RW|83|26,Tijjani Reijnders|CM|83|26,Álvaro Morata|ST|82|32',
  juv: 'Dušan Vlahović|ST|84|24,Gleison Bremer|CB|85|27,Kenan Yıldız|LW|80|19,Teun Koopmeiners|CM|84|26,Michele Di Gregorio|GK|82|27',
  nap: 'Romelu Lukaku|ST|83|31,Scott McTominay|CM|83|28,Khvicha Kvaratskhelia|LW|85|23,Alessandro Buongiorno|CB|82|25,Stanislav Lobotka|CDM|83|29,Alex Meret|GK|82|28',
  ata: 'Ademola Lookman|LW|85|27,Mateo Retegui|ST|82|25,Marten de Roon|CDM|80|33,Marco Carnesecchi|GK|82|24',
  rom: 'Paulo Dybala|CAM|84|31,Artem Dovbyk|ST|82|27,Lorenzo Pellegrini|CM|82|28,Mile Svilar|GK|82|25',
  ben: 'Ángel Di María|RW|82|36,Orkun Kökçü|CM|81|24',
  por: 'Samu Aghehowa|ST|80|20,Diogo Costa|GK|85|25',
  spo: 'Viktor Gyökeres|ST|86|26,Morten Hjulmand|CDM|82|25,Francisco Trincão|RW|80|25',
  aja: 'Brian Brobbey|ST|80|22,Jordan Henderson|CM|77|34',
  psv: 'Luuk de Jong|ST|78|34,Jerdy Schouten|CDM|79|28,Johan Bakayoko|RW|80|21'
};

/* ---------------- Namen ---------------- */
var NAMES = {
  DE: { f: split('Lukas,Leon,Felix,Jonas,Maximilian,Tim,Niklas,Moritz,Jan,Florian,Kevin,Tobias,Julian,Fabian,Marcel,Pascal,Robin,Sebastian,Philipp,David,Nico,Lars,Timo,Kai,Dennis'), l: split('Müller,Schmidt,Schneider,Fischer,Weber,Meyer,Wagner,Becker,Hoffmann,Schulz,Koch,Richter,Klein,Wolf,Neumann,Schwarz,Krüger,Hartmann,Lange,Werner,Braun,Köhler,Vogel,Keller,Brandt') },
  EN: { f: split('Jack,Harry,Oliver,George,Charlie,Jamie,Tom,Ben,Callum,Liam,Mason,Declan,Kyle,Reece,Luke,Connor,Ryan,Adam,Jordan,Josh,Sam,Ollie,Danny,Will,Joe'), l: split('Smith,Jones,Taylor,Brown,Wilson,Evans,Walker,Wright,Robinson,Thompson,White,Hughes,Edwards,Green,Hall,Wood,Harris,Clarke,Jackson,Turner,Cooper,Ward,Morgan,Bell,Murray') },
  ES: { f: split('Alejandro,Pablo,Álvaro,Sergio,Diego,Carlos,Javier,Adrián,Iván,Raúl,Hugo,Mario,Marcos,Rubén,Jorge,Óscar,Dani,Nacho,Unai,Aitor,Borja,Cristian,Gonzalo,Víctor,Isco'), l: split('García,Martínez,López,Sánchez,Pérez,Gómez,Fernández,Ruiz,Díaz,Moreno,Álvarez,Romero,Navarro,Torres,Domínguez,Vázquez,Ramos,Gil,Serrano,Blanco,Molina,Ortega,Castro,Rubio,Medina') },
  FR: { f: split('Lucas,Hugo,Théo,Antoine,Maxime,Nicolas,Kévin,Mathieu,Julien,Romain,Alexandre,Clément,Baptiste,Axel,Florian,Rayan,Yanis,Enzo,Adrien,Thomas,Dylan,Matteo,Jules,Anthony,Karim'), l: split('Martin,Bernard,Dubois,Thomas,Robert,Richard,Petit,Durand,Leroy,Moreau,Simon,Laurent,Lefebvre,Michel,Garcia,David,Bertrand,Roux,Vincent,Fournier,Morel,Girard,André,Mercier,Dupont') },
  IT: { f: split('Marco,Luca,Matteo,Andrea,Francesco,Alessandro,Davide,Federico,Simone,Lorenzo,Giovanni,Stefano,Riccardo,Gabriele,Nicolò,Fabio,Daniele,Emanuele,Giacomo,Antonio,Mattia,Filippo,Leonardo,Salvatore,Claudio'), l: split('Rossi,Russo,Ferrari,Esposito,Bianchi,Romano,Colombo,Ricci,Marino,Greco,Bruno,Gallo,Conti,De Luca,Costa,Giordano,Mancini,Rizzo,Lombardi,Moretti,Barbieri,Fontana,Santoro,Mariani,Rinaldi') },
  BR: { f: split('João,Pedro,Gabriel,Rafael,Mateus,Bruno,Thiago,Felipe,Lucas,Matheus,Diego,Vitor,Caio,Rodrigo,Igor,Leandro,Danilo,Fabinho,Willian,Marcelo,Everton,Renan,Gustavo,Yuri,Kauã'), l: split('Silva,Santos,Oliveira,Souza,Costa,Pereira,Lima,Ferreira,Alves,Ribeiro,Carvalho,Gomes,Martins,Araújo,Rocha,Barbosa,Moreira,Cardoso,Nunes,Teixeira,Correia,Mendes,Vieira,Cunha,Freitas') }
};
var NAT_KEYS = ['DE', 'EN', 'ES', 'FR', 'IT', 'BR'];
var SKINS = ['#f6d5b8', '#ecc19c', '#d9a577', '#b98058', '#8a5a3a', '#5b3a26'];
var SKIN_W = { DE: [.5, .33, .1, .04, .02, .01], EN: [.45, .3, .1, .08, .05, .02], ES: [.35, .4, .2, .03, .02, 0], FR: [.3, .25, .12, .13, .12, .08], IT: [.3, .4, .25, .03, .02, 0], BR: [.1, .2, .28, .2, .15, .07] };
var HAIRC = ['#1a1209', '#2b1d12', '#5a3a1c', '#b58a4b', '#d9c27a', '#7a2f12', '#8a8a8a'];
DB.SKINS = SKINS; DB.HAIR_COLORS = HAIRC;
DB.HAIR_STYLES = ['short', 'undercut', 'afro', 'ponytail', 'curls', 'bald'];
DB.HAIR_NAMES = { short: 'Kurz', undercut: 'Undercut', afro: 'Afro', ponytail: 'Zopf', curls: 'Locken', bald: 'Glatze' };
DB.BEARDS = ['none', 'stubble', 'full'];
DB.BEARD_NAMES = { none: 'Glatt', stubble: 'Dreitagebart', full: 'Vollbart' };
DB.EYE_NAMES = ['Rund', 'Schmal', 'Groß', 'Mandel'];
DB.BROW_NAMES = ['Gerade', 'Schräg', 'Buschig', 'Dünn'];
DB.EXPR_NAMES = ['Neutral', 'Lächeln', 'Ernst', 'Entschlossen'];
DB.SHOE_COLORS = ['#111111', '#ffffff', '#2cff05', '#00b4ff', '#ff3b30', '#ffd60a', '#ff2dd0', '#ff8a00'];

function pickW(r, w) { var t = r(), a = 0; for (var i = 0; i < w.length; i++) { a += w[i]; if (t < a) return i; } return 0; }

DB.faceOf = function (p) {
  if (p.face) return p.face;
  var r = rng(p.seed || 1), nat = p.nat || 'DE';
  var w = SKIN_W[nat] || SKIN_W.DE, skin = pickW(r, w);
  var dark = skin >= 4;
  var hs = dark ? ['short', 'undercut', 'afro', 'curls', 'bald', 'short'][Math.floor(r() * 6)] : DB.HAIR_STYLES[Math.floor(r() * 6)];
  var hc = dark ? 0 : Math.floor(r() * HAIRC.length);
  var beard = r() < 0.38 ? (r() < 0.5 ? 'stubble' : 'full') : 'none';
  return { skin: SKINS[skin], hair: hs, hairColor: HAIRC[hc], beard: beard, eyes: Math.floor(r() * 4), brows: Math.floor(r() * 4), expr: Math.floor(r() * 4) };
};

/* ---------------- Formationen ---------------- */
/* Slot: [Position, Tiefe 0..1, Seite -1 links .. +1 rechts (aus Sicht des Angreifers)] */
DB.FORMATIONS = {
  '4-3-3': { name: '4-3-3', slots: [['GK', .04, 0], ['LB', .24, -.82], ['CB', .2, -.3], ['CB', .2, .3], ['RB', .24, .82], ['CM', .46, -.42], ['CDM', .38, 0], ['CM', .46, .42], ['LW', .78, -.75], ['ST', .86, 0], ['RW', .78, .75]] },
  '4-4-2': { name: '4-4-2', slots: [['GK', .04, 0], ['LB', .24, -.82], ['CB', .2, -.3], ['CB', .2, .3], ['RB', .24, .82], ['LW', .5, -.82], ['CM', .44, -.26], ['CM', .44, .26], ['RW', .5, .82], ['ST', .8, -.22], ['ST', .8, .22]] },
  '4-2-3-1': { name: '4-2-3-1', slots: [['GK', .04, 0], ['LB', .24, -.82], ['CB', .2, -.3], ['CB', .2, .3], ['RB', .24, .82], ['CDM', .38, -.25], ['CDM', .38, .25], ['LW', .64, -.75], ['CAM', .64, 0], ['RW', .64, .75], ['ST', .86, 0]] },
  '3-5-2': { name: '3-5-2', slots: [['GK', .04, 0], ['CB', .2, -.42], ['CB', .17, 0], ['CB', .2, .42], ['LB', .46, -.9], ['CM', .46, -.3], ['CDM', .37, 0], ['CM', .46, .3], ['RB', .46, .9], ['ST', .8, -.22], ['ST', .8, .22]] },
  '5-3-2': { name: '5-3-2', slots: [['GK', .04, 0], ['LB', .28, -.9], ['CB', .2, -.42], ['CB', .17, 0], ['CB', .2, .42], ['RB', .28, .9], ['CM', .46, -.35], ['CM', .42, 0], ['CM', .46, .35], ['ST', .8, -.22], ['ST', .8, .22]] },
  '4-1-2-1-2': { name: '4-1-2-1-2', slots: [['GK', .04, 0], ['LB', .24, -.82], ['CB', .2, -.3], ['CB', .2, .3], ['RB', .24, .82], ['CDM', .36, 0], ['CM', .5, -.4], ['CM', .5, .4], ['CAM', .66, 0], ['ST', .83, -.2], ['ST', .83, .2]] }
};
DB.FORMATION_KEYS = ['4-3-3', '4-4-2', '4-2-3-1', '3-5-2', '5-3-2', '4-1-2-1-2'];
DB.POS = { GK: [0, 0], RB: [1, .8], LB: [1, -.8], CB: [1, 0], CDM: [2, 0], CM: [3, 0], CAM: [4, 0], LW: [4, -.8], RW: [4, .8], ST: [5, 0] };

/* Ordnet 11 Spieler den Formations-Slots zu (beste Passung). */
DB.arrange = function (players, fkey) {
  var f = DB.FORMATIONS[fkey] || DB.FORMATIONS['4-3-3'], left = players.slice(), out = new Array(11);
  var order = f.slots.map(function (s, i) { return i; }).sort(function (a, b) { return DB.POS[f.slots[a][0]][0] - DB.POS[f.slots[b][0]][0]; });
  order.forEach(function (si) {
    var sl = f.slots[si], sp = DB.POS[sl[0]], best = 0, bc = 1e9;
    left.forEach(function (p, i) {
      var pi = DB.POS[p.pos] || DB.POS.CM;
      var c = Math.abs(pi[0] - sp[0]) * 2 + Math.abs(pi[1] - sl[2]) * .8;
      if ((p.pos === 'GK') !== (sl[0] === 'GK')) c += 60;
      if (c < bc) { bc = c; best = i; }
    });
    out[si] = left.splice(best, 1)[0];
  });
  return out;
};

/* Mentalität: 0 = ULTRA DEFENSIV ... 4 = ULTRA OFFENSIV */
DB.MENTALITY = [
  { id: 0, name: 'ULTRA DEFENSIV', tag: 'Ultra Low', push: -.17, risk: .1, press: .35, color: '#00b4ff' },
  { id: 1, name: 'DEFENSIV', tag: 'Low', push: -.08, risk: .25, press: .5, color: '#4fd0ff' },
  { id: 2, name: 'AUSGEGLICHEN', tag: 'Middle', push: 0, risk: .5, press: .65, color: '#2cff05' },
  { id: 3, name: 'OFFENSIV', tag: 'High', push: .08, risk: .72, press: .8, color: '#ffd60a' },
  { id: 4, name: 'ULTRA OFFENSIV', tag: 'Ultra High', push: .16, risk: .92, press: .95, color: '#ff3b30' }
];

/* Schwierigkeitsgrade 1-10 */
DB.DIFFICULTY = [];
for (var di = 1; di <= 10; di++) {
  DB.DIFFICULTY.push({
    level: di,
    name: ['Anfänger', 'Einsteiger', 'Leicht', 'Freizeit', 'Normal', 'Ambitioniert', 'Fortgeschritten', 'Profi', 'Weltklasse', 'Legende'][di - 1],
    gkReact: 0.62 - di * 0.05,      /* Torwart-Reaktionszeit (s) */
    gkSkill: 0.45 + di * 0.05,     /* Chance, erreichbare Bälle zu halten */
    aiSpeed: 0.78 + di * 0.03,
    aiTackle: 0.2 + di * 0.07,
    aiAim: 0.35 + di * 0.06
  });
}

/* Torjubel */
DB.CHEERS = [
  { id: 1, name: 'Siuuu – Sprungdrehung' }, { id: 2, name: 'Knierutscher' }, { id: 3, name: 'Flugzeug' },
  { id: 4, name: 'Herz-Zeichen' }, { id: 5, name: 'Salto' }, { id: 6, name: 'Telefon (Call me)' },
  { id: 7, name: 'Faust & Schrei' }, { id: 8, name: 'Salzstreuer' }, { id: 9, name: 'Meditation' }, { id: 10, name: 'Team-Umarmung' }
];

/* Stadien */
DB.STADIUMS = [
  { id: 'dortmund', name: 'Signal Iduna Park', city: 'Dortmund', cap: 81365, accent: '#fde100', desc: 'Die legendäre „Gelbe Wand“ – 25.000 Fans auf der Südtribüne, gelb-schwarze Dachpylonen.' },
  { id: 'allianz', name: 'Allianz Arena', city: 'München', cap: 75024, accent: '#dc052d', desc: 'Leuchtende ETFE-Fassade in Rot, Blau und Weiß und steile Ränge.' },
  { id: 'campnou', name: 'Spotify Camp Nou', city: 'Barcelona', cap: 99354, accent: '#a50044', desc: 'Weitläufige Blau-Rote Tribünenarchitektur auf drei Rängen.' },
  { id: 'bernabeu', name: 'Estadio Santiago Bernabéu', city: 'Madrid', cap: 83186, accent: '#c8d0d8', desc: 'High-Tech-Dach und silberne Fassade – das modernste Stadion der Welt.' }
];
DB.TIMES = [{ id: 'day', name: 'Tag' }, { id: 'evening', name: 'Abend' }, { id: 'night', name: 'Flutlicht-Nacht' }];
DB.WEATHERS = [{ id: 'clear', name: 'Klar' }, { id: 'cloud', name: 'Bewölkt' }, { id: 'rain', name: 'Regen' }, { id: 'snow', name: 'Schnee' }, { id: 'fog', name: 'Nebel' }];

/* ---------------- Spieler-Generierung ---------------- */
var TPL = ['GK', 'RB', 'CB', 'CB', 'LB', 'CM', 'CM', 'CAM', 'LW', 'RW', 'ST', 'GK', 'CB', 'RB', 'LB', 'CDM', 'CM', 'LW', 'RW', 'ST', 'CB', 'CM', 'ST', 'CAM', 'LW', 'RB'];
var NUMS = [1, 2, 4, 5, 3, 8, 6, 10, 11, 7, 9, 12, 15, 22, 23, 14, 16, 17, 18, 19, 13, 20, 21, 24, 25, 26];
var BOOTS = DB.SHOE_COLORS;
DB.valueOf = function (ovr, age) {
  var v = Math.pow(1.22, ovr - 60) * 0.6;
  var f = age <= 21 ? 1.5 : age <= 24 ? 1.25 : age <= 28 ? 1 : age <= 31 ? .7 : .4;
  return Math.max(0.1, Math.round(v * f * 10) / 10);
};
DB.wageOf = function (ovr) { return Math.max(5, Math.round(Math.pow(1.17, ovr - 55) * 2)); };
DB.heightFor = function (pos, r) { var b = 1.66 + r * .3; if (pos === 'GK') b += .08; if (pos === 'CB') b += .05; if (pos === 'LW' || pos === 'RW') b -= .03; return Math.round(clamp(b, 1.62, 2.02) * 100) / 100; };

DB.idCounter = 1000;
DB.newPlayer = function (o) {
  var id = o.id || ('p' + (++DB.idCounter));
  var r = rng(hash(id + (o.salt || '')));
  var nat = o.nat || NAT_KEYS[Math.floor(r() * 6)];
  var nm = NAMES[nat];
  var name = o.name || (nm.f[Math.floor(r() * nm.f.length)].charAt(0) + '. ' + nm.l[Math.floor(r() * nm.l.length)]);
  var age = o.age || 24, ovr = Math.round(o.ovr || 65), pos = o.pos || 'CM';
  var pot = o.pot || Math.min(96, ovr + (age < 22 ? 3 + Math.floor(r() * 8) : age < 26 ? Math.floor(r() * 4) : 0));
  var p = {
    id: id, name: name, pos: pos, age: age, ovr: ovr, pot: pot, nat: nat, seed: hash(id) % 99991,
    value: DB.valueOf(ovr, age), wage: DB.wageOf(ovr), years: o.years || 1 + Math.floor(r() * 4),
    h: DB.heightFor(pos, r()), shoe: BOOTS[Math.floor(r() * BOOTS.length)], num: o.num || 0, cheer: o.cheer || 1 + Math.floor(r() * 10),
    st: { app: 0, g: 0, a: 0, y: 0, r: 0, cs: 0 }
  };
  return p;
};

DB.genSquad = function (club) {
  var r = rng(hash('squad' + club.id)), nat = DB.LEAGUES[club.league].nat, sq = [];
  for (var i = 0; i < 26; i++) {
    var tier = i < 11 ? 0 : i < 20 ? 1 : 2;
    var ovr = club.ovr - (tier === 0 ? 9 : tier === 1 ? 14 : 18) + Math.round(r() * (tier === 0 ? 9 : 8));
    var age = tier === 2 ? 17 + Math.floor(r() * 7) : 20 + Math.floor(r() * 15);
    var n = r() < 0.7 ? nat : NAT_KEYS[Math.floor(r() * 6)];
    var p = DB.newPlayer({ id: club.id + '_' + i, pos: TPL[i], ovr: Math.max(48, ovr), age: age, nat: n });
    p.num = NUMS[i];
    p.cheer = ((i + hash(club.id)) % 10) + 1;
    sq.push(p);
  }
  (STARS[club.id] || '').split(',').filter(Boolean).forEach(function (s) {
    var a = s.split('|'), pos = a[1], idx = -1;
    for (var i = 0; i < 26; i++) { if (!sq[i].star && sq[i].pos === pos) { idx = i; break; } }
    if (idx < 0) { var line = DB.POS[pos][0]; for (var j = 0; j < 26; j++) { if (!sq[j].star && DB.POS[sq[j].pos][0] === line) { idx = j; break; } } }
    if (idx < 0) return;
    var p = sq[idx];
    p.name = a[0]; p.ovr = +a[2]; p.age = +a[3]; p.pos = pos; p.star = true; p.pot = Math.min(97, p.ovr + (p.age < 23 ? 5 : 0));
    p.value = DB.valueOf(p.ovr, p.age); p.wage = DB.wageOf(p.ovr); p.h = DB.heightFor(pos, r());
  });
  sq.forEach(function (p, i) { if (p.age > 40) p.age = 38; });
  return sq;
};

DB.makeWorld = function () {
  var w = { squads: {}, freeAgents: [] };
  DB.CLUBS.forEach(function (c) { w.squads[c.id] = DB.genSquad(c); });
  var r = rng(777), pl = ['GK', 'CB', 'RB', 'LB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST'];
  for (var i = 0; i < 24; i++) w.freeAgents.push(DB.newPlayer({ id: 'fa' + i, pos: pl[i % 10], ovr: 62 + Math.floor(r() * 14), age: 22 + Math.floor(r() * 13), salt: 'fa' }));
  return w;
};
DB.world = DB.makeWorld();
DB.squad = function (clubId) { return DB.world.squads[clubId]; };

DB.teamOvr = function (sq) {
  var s = sq.slice(0, 11).reduce(function (a, p) { return a + p.ovr; }, 0);
  return Math.round(s / 11);
};
/* beste Startelf automatisch: sortiert Kader (Startelf / Bank / Reserve) nach Position + Stärke */
DB.autoLineup = function (sq, fkey) {
  var f = DB.FORMATIONS[fkey] || DB.FORMATIONS['4-3-3'];
  var pool = sq.slice().sort(function (a, b) { return b.ovr - a.ovr; }), xi = [];
  var gk = pool.filter(function (p) { return p.pos === 'GK'; })[0];
  xi.push(gk); pool = pool.filter(function (p) { return p !== gk; });
  f.slots.slice(1).forEach(function (sl) {
    var sp = DB.POS[sl[0]], best = null, bs = -1e9;
    pool.forEach(function (p) {
      if (p.pos === 'GK') return;
      var pi = DB.POS[p.pos], pen = Math.abs(pi[0] - sp[0]) * 7 + Math.abs(pi[1] - sl[2]) * 3;
      var sc = p.ovr - pen; if (sc > bs) { bs = sc; best = p; }
    });
    xi.push(best); pool = pool.filter(function (p) { return p !== best; });
  });
  var bench = [], gk2 = pool.filter(function (p) { return p.pos === 'GK'; })[0];
  if (gk2) { bench.push(gk2); pool = pool.filter(function (p) { return p !== gk2; }); }
  var rest = pool.sort(function (a, b) { return b.ovr - a.ovr; });
  while (bench.length < 9 && rest.length) bench.push(rest.shift());
  var res = xi.concat(bench).concat(rest);
  for (var i = 0; i < res.length; i++) sq[i] = res[i];
  return sq;
};
DB.kitColors = function (club, which) { var k = club.kits[which] || club.kits.home; return { shirt: k.shirt, shorts: k.shorts, socks: k.socks }; };
DB.stadiumFor = function (club) { return club.stadium || 'allianz'; };
DB.nationLabel = function (n) { return { DE: 'GER', EN: 'ENG', ES: 'ESP', FR: 'FRA', IT: 'ITA', BR: 'BRA' }[n] || n; };

DB.randomName = function (nat, r) { var nm = NAMES[nat] || NAMES.DE; return nm.f[Math.floor(r() * nm.f.length)] + ' ' + nm.l[Math.floor(r() * nm.l.length)]; };
DB.NAT_KEYS = NAT_KEYS;

})();
