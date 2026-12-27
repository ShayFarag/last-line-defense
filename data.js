// All balance numbers and texts live here.
const COLS = 16, ROWS = 11, CX = (COLS-1)/2, CZ = (ROWS-1)/2;
let WAY = [[-0.4,2],[4,2],[4,8],[8,8],[8,2],[12,2],[12,8],[15,8]]; // enemy route, [column,row]
let END = WAY[WAY.length-1], MAP = 2; // MAP: raise when the layout changes, so old saves are refunded
let DECOR = { tree:[[0,5],[0,9],[15,1],[15,4]], rock:[[6,0],[13,10]] };
// four roofs beside the route; each battle two of them, drawn at random, can be opened for gold
let ROOFS = [[2,4],[10,0],[10,9],[6,10]]; const ROOF_COST = [90,160], ROOF_H = 1.16, ROOF_REACH = .9;
const HIGH = { hammer:'מכת הברק מגיעה מהר יותר', laser:'הלייזר חודר שריון', hunter:'הנחיתה פוגעת גם במעופפים', web:'הרשת לוכדת גם את מי שליד', shield:'המגן פוגע גם במעופפים' };
const FOE_SIZE = .82, TOWER_SIZE = .93; // figures against one square
const START_GOLD = 260, START_LIVES = 20, WAVES_TO_WIN = 10;

// a / b: the two upgrade paths. Choosing one locks the other. cd: ability cooldown in seconds.
const TOWERS = {
  hammer:{ name:'פטיש רועם', short:'פטיש', cost:100, range:1.75, rate:1.5, dmg:11, air:true,
    role:'ברקים בלי הפסקה על כל מי שבטווח, ומכת ברק כבדה על החזק ביותר.',
    ab:['סופה','ברקים מהשמיים, ונזק כפול ל־3 שניות'], cd:16,
    steps:[['שרשרת ברק','מכת הברק קופצת לשני אויבים קרובים'],['זעזוע','המכה משתקת ושוברת שריון'],['סופה','המכה פוגעת בכל מי שבטווח, והטווח גדל']],
    heavy:{ every:[3.2,2.9,2.5,2.2], dmg:5, jump:.4, storm:.45 } },
  laser:{ name:'רובוט לייזר', short:'רובוט', cost:120, range:3.4, rate:1.3, dmg:34, air:true,
    role:'מרחף ויורה לייזר חזק, לטווח רחוק. יד אחת בהתחלה. חלש נגד נחילים.',
    ab:['אש מלאה','אלומה רצופה ל־3 שניות, מתעלמת משריון'], cd:20,
    steps:[['שתי ידיים','הרובוט יורה משתי הידיים יחד'],['טילי כתף','טיל מתפוצץ על המטרה ופוגע בסביבתה'],['טילים כפולים','שני טילים בכל ירייה']] },
  hunter:{ name:'הפנתר', short:'פנתר', cost:90, range:2.3, rate:2.2, dmg:55, air:false,
    role:'קופץ אל הקבוצה הכי צפופה ונוחת עליה בכוח. איטי, אבל פוגע חזק בכל מי שליד.',
    ab:['השתוללות','חמש נחיתות ברצף, בלי לחזור לבסיס'], cd:18,
    steps:[['נחיתה כבדה','אזור הפגיעה רחב יותר'],['רעידת אדמה','מי שנפגע נעצר לרגע'],['טורף','אחרי הנחיתה הוא קופץ מיד לקבוצה נוספת']],
    leap:{ area:[.95,1.3,1.35,1.4], load:.45, fly:.55, stun:.8 } },
  web:{ name:'יורה קורים', short:'קורים', cost:80, range:2.6, rate:.9, dmg:5, air:true,
    role:'עכביש מכני שעוטף אויבים ברשת ומאט אותם. כמעט לא גורם נזק לבדו.',
    ab:['רשת','משתקת אזור שלם לשנייה וחצי'], cd:16,
    steps:[['קורי דבק','ההאטה מצטברת מפגיעה לפגיעה'],['משיכה','מושך אויבים אחורה בשביל'],['רשת חזקה','האטה חזקה יותר']] },
  shield:{ name:'עמדת המגן', short:'מגן', cost:110, range:2, rate:7, dmg:9, air:false,
    role:'המגן נזרק, קופץ בין אויבים וחוזר. החיילים חוסמים את השביל. חייל חדש עולה 3 זהב.',
    ab:['גיוס','שלושה חיילים מיד, ל־15 שניות'], cd:22,
    steps:[['חומת מגן','החיילים סופגים פחות נזק'],['גל גיוס','יותר חיילים, שחוזרים מהר'],['שריון כבד','החיילים עמידים עוד יותר']] }
};

const LEVEL_DMG = [1,1.6,2.6,3.4];
const upCost = (k,lv) => Math.round(TOWERS[k].cost*[.9,1.7,2.6][lv]/5)*5;

// armor: share of damage blocked. immune: 'web' or 'bolt'. cost: lives lost at the crystal.
const FOES = {
  blob:{ name:'חייל פלישה', hp:58, spd:.95, gold:7, cost:1, hit:6, size:1 },
  run:{ name:'אצן להבים', hp:38, spd:1.65, gold:6, cost:1, hit:4, size:.85 },
  tank:{ name:'שריונאי', hp:105, spd:.68, gold:12, cost:2, hit:11, size:1.05, armor:.55 },
  fly:{ name:'רוכב שמיים', hp:66, spd:1.1, gold:9, cost:1, hit:0, size:.95, fly:1 },
  // bosses, one for each map. early: how it comes in wave 5, before it runs off; every: seconds between its powers once it is angry
  king:{ name:'מנפץ השערים', hp:1200, first:1150, spd:.48, gold:200, cost:20, hit:45, size:2, boss:1, immune:'web', note:'חסין לקורים', every:7, rage:'המכות שלו משתקות מגינים' },
  deep:{ name:'אדון המעמקים', hp:2250, first:1700, spd:.48, gold:200, cost:20, hit:45, size:2, boss:1, immune:'bite', note:'חסין לפנתר', every:9, rage:'בערפל רואים אותו רק מקרוב' },
  loco:{ name:'הקטר', hp:2200, first:2250, spd:.48, gold:200, cost:20, hit:45, size:2, boss:1, immune:'disc', note:'חסין למגן המעופף', every:7, rage:'דוהר! להאט או לחסום אותו' },
  core:{ name:'המצביא הסגול', hp:2000, first:1600, spd:.48, gold:200, cost:20, hit:45, size:2, boss:1, immune:'bolt', note:'חסין לברק', every:1e9, rage:'שברו את המגן הסגול' }
};
const EARLY = { spd:.5, gold:130, cost:10, hit:34 }; // every boss in wave 5
const POWER = { slam:2.4, numb:1.5, fog:4, sight:1.9, dash:1.5, rush:3.2, ward:.25 };
const WAVES = [
  [['blob',8]], [['blob',9],['run',6]], [['run',10],['tank',4]], [['blob',10],['fly',8]], [['blob',8],['run',6],['boss',1]],
  [['tank',8],['run',14]], [['fly',14],['blob',14]], [['tank',10],['fly',10],['run',8]], [['run',20],['tank',10],['fly',10]], [['tank',8],['blob',14],['fly',8],['boss',1]]
];
// ---- arenas. v: raise when a layout changes. A win in one opens the next ----
const ARENAS = [
  { key:'', name:'מרכז העיר', boss:'king', note:'רחובות, גגות ופינות חדות', v:MAP, way:WAY, decor:DECOR, roofs:ROOFS, waves:WAVES, hp:1.12, water:[], show:[0,0], shown:[[10,0],[2,4]] },
  { key:'-harbor', name:'הנמל', boss:'deep', note:'מסלול ארוך, והרבה אצנים', v:1, hp:1.32,
    way:[[-.4,9],[2,9],[2,3],[5,3],[5,9],[8,9],[8,3],[11,3],[11,9],[13,9],[13,5],[15,5]],
    decor:{ tree:[[0,5],[0,1],[15,9],[14,1]], rock:[[4,1],[6,10]] }, roofs:[[1,6],[7,8],[12,7],[7,1]],
    water:[9,10].flatMap(c=>[0,1,2,4,5].map(r=>[c,r])), show:[-6,1], shown:[[7,1],[12,7]],
    waves:[ [['run',9]], [['blob',7],['run',9]], [['run',14],['tank',3]], [['run',12],['fly',8]], [['run',16],['boss',1]],
      [['tank',8],['run',18]], [['fly',14],['run',20]], [['tank',10],['fly',10],['run',14]], [['run',28],['tank',10],['fly',10]], [['tank',8],['run',22],['fly',8],['boss',1]] ] },
  // two gates: both ways are equally long, so one distance along the road means the same on either; join: where they meet
  { key:'-station', name:'תחנת הרכבת', boss:'loco', note:'שני שערים ושני מסלולים', v:1, hp:1.2, join:19.4, roof:'statB',
    way:[[-.4,1],[4,1],[4,3],[8,3],[8,1],[11,1],[11,5],[13,5],[13,8],[15,8]], way2:[[-.4,9],[2,9],[2,7],[6,7],[6,9],[11,9],[11,5],[13,5],[13,8],[15,8]],
    decor:{ tree:[[0,3],[8,5]], rock:[[6,0],[13,10]] }, roofs:[[2,3],[8,7],[13,3],[9,3]], water:[], block:[[0,5],[1,5],[2,5],[14,1],[15,1]], show:[-5,0], shown:[[2,3],[13,3]],
    sky:{ bg:'#e6bfa0', hemi:'#ffe2c4', low:'#9a8480', hi:1.05, sun:'#ffb870', si:2.85, env:'#ecd9c6', rim:.45 },
    waves:[ [['blob',10]], [['run',12],['blob',4]], [['blob',10],['tank',4]], [['run',10],['fly',8]], [['blob',10],['run',6],['boss',1]],
      [['tank',8],['blob',12]], [['fly',14],['run',16]], [['tank',12],['fly',8],['blob',8]], [['run',20],['tank',10],['fly',10]], [['tank',8],['blob',14],['fly',8],['boss',1]] ] },
  { key:'-core', name:'ליבת הפלישה', boss:'core', note:'מסלול קצר בלב הרובע ההרוס', v:1, hp:1.1, roof:'coreB', night:1,
    way:[[-.4,2],[5,2],[5,7],[10,7],[10,3],[15,3]],
    decor:{ tree:[[1,6],[13,8]], rock:[[7,0],[3,9]] }, roofs:[[3,4],[7,9],[12,5],[8,1]], water:[], block:[[0,9],[15,6],[12,10]], show:[-3,-1], shown:[[3,4],[12,5]],
    sky:{ bg:'#2f2b4c', hemi:'#c2c8ff', low:'#75647f', hi:1.18, sun:'#cfd8ff', si:1.95, win:'#c98aff', env:'#9a9ab8', rim:.8 },
    waves:[ [['blob',9]], [['fly',7],['blob',5]], [['tank',6],['blob',5]], [['fly',14]], [['tank',4],['fly',6],['boss',1]],
      [['tank',12],['fly',8]], [['fly',22],['run',6]], [['tank',14],['fly',10]], [['fly',18],['tank',12],['run',8]], [['tank',12],['fly',14],['boss',1]] ] }
];
ARENAS.forEach(a=>{ a.waves=a.waves.map(w=>w.map(([k,n])=>[k==='boss'?a.boss:k,n])); });
let ARENA = ARENAS[0], AI = 0;
// after wave 10 the last five repeat, with more invaders each time and a second boss from wave 20
const waveOf = n => n<=10 ? ARENA.waves[n-1] : ARENA.waves[5+(n-1)%5].map(([k,c])=>[k,FOES[k].boss?1+((n-10)/10|0):Math.round(c*(1+.05*(n-10)))]);
const hpMul = n => ARENA.hp*(1+.25*(n-1)+.06*(n-1)*(n-1))*Math.pow(1.08,Math.max(0,n-10));

// ---- permanent upgrades, bought with gems between battles ----
const VIL_COST=[15,30,55,90], VIL_MAX=5;
const HERO={ name:'איתן, מפקד הבסיס', hp:260, dmg:24, spd:2.1, reach:1.7, back:12, ab:[['מכת קרקע',14],['קריאת קרב',26]] };
// the gun on the bunker roof fires by itself at whatever comes near
const GUN={ range:l=>3.4+.35*(l-1), dmg:l=>8*(1+.3*(l-1)), rate:l=>.25*(1-.07*(l-1)), barrels:l=>l<3?2:l<5?4:6 };
const VILLAGE={
  home:{ name:'בונקר הפיקוד', does:l=>`${START_LIVES+3*(l-1)} חיים בתחילת משחק${l>4?', שריון כבד':l>2?', לוחות שריון':''}` },
  gun:{ name:'מקלע הגג', does:l=>`נזק ${Math.round(GUN.dmg(l))}, ${Math.round(1/GUN.rate(l)*10)/10} יריות בשנייה, טווח ${GUN.range(l).toFixed(1)}, ${GUN.barrels(l)} קנים` },
  hero:{ name:HERO.name, does:l=>`${Math.round(HERO.hp*(1+.2*(l-1)))} חיים, ${Math.round(HERO.dmg*(1+.18*(l-1)))} נזק` },
  hammer:{}, laser:{}, hunter:{}, web:{}, shield:{}
};
VILLAGE.home.st=l=>[['חיים',START_LIVES+3*(l-1)]];
VILLAGE.gun.st=l=>[['נזק',Math.round(GUN.dmg(l))],['קצב',Math.round(1/GUN.rate(l)*10)/10],['טווח',GUN.range(l).toFixed(1)],['קנים',GUN.barrels(l)]];
VILLAGE.hero.st=l=>[['חיים',Math.round(HERO.hp*(1+.2*(l-1)))],['נזק',Math.round(HERO.dmg*(1+.18*(l-1)))]];
for(const k in TOWERS) VILLAGE[k]={ name:TOWERS[k].name, st:l=>[['נזק',l>1?`+${8*(l-1)}%`:'0%'],['טווח',l>1?`+${3*(l-1)}%`:'0%']], does:l=>l>1?`נזק ‎+${8*(l-1)}%‎, טווח ‎+${3*(l-1)}%‎`:'נזק וטווח רגילים' };
