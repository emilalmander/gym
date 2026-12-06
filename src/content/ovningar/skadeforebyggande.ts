import type { Exercise } from "./types";

// =====================================================================
// Skadeförebyggande övningar och block.
//
// Blocken bygger på etablerade program med vetenskapligt stöd. Doseringen
// är förenklad för att passa in i ett gympass – se källorna för de
// fullständiga programmen. Förslagen är inga medicinska råd: har du ont,
// prata med en fysioterapeut eller läkare.
// =====================================================================

export const SKADEFOREBYGGANDE: Exercise[] = [
  // ------------------------------------------------------------- Axel
  {
    slug: "utatrotation-band",
    name: "Utåtrotation med band",
    category: "skadeforebyggande",
    pattern: "axel",
    needs: "hemma",
    level: 1,
    unit: "reps",
    perSide: true,
    loadable: false,
    instruction: "Armbågen mot sidan i 90 grader, vrid underarmen utåt mot bandet och tillbaka långsamt.",
    mistakes: ["Armbågen glider från kroppen", "Vrider överkroppen", "För hårt band"],
    why: "Stärker musklerna som bromsar armen efter ett skott – kastaxelns viktigaste skydd.",
  },
  {
    slug: "utatrotation-90",
    name: "Utåtrotation med armen i 90 grader",
    category: "skadeforebyggande",
    pattern: "axel",
    needs: "hemma",
    level: 2,
    unit: "reps",
    perSide: true,
    loadable: false,
    instruction: "Överarmen i axelhöjd ut åt sidan, armbågen i 90 grader. Vrid upp underarmen mot bandet och sänk långsamt.",
    mistakes: ["Armbågen sjunker", "Axeln åker upp mot örat"],
    why: "Tränar axeln i samma läge som i kastet.",
  },
  {
    slug: "ytw",
    name: "Y-T-W på mage",
    category: "skadeforebyggande",
    pattern: "axel",
    needs: "kroppsvikt",
    level: 1,
    unit: "reps",
    loadable: false,
    instruction: "Ligg på mage eller lutad framåt. Lyft armarna i formen Y, T och W med tummarna uppåt och skulderbladen bakåt-nedåt.",
    mistakes: ["Axlarna åker upp mot öronen", "Svankar för att lyfta högre"],
    why: "Lär skulderbladet att röra sig rätt, så att axeln får en stabil bas i kastet.",
  },
  {
    slug: "armhavning-plus",
    name: "Armhävning plus",
    category: "skadeforebyggande",
    pattern: "axel",
    needs: "kroppsvikt",
    level: 1,
    unit: "reps",
    loadable: false,
    instruction: "I armhävningsläge med raka armar: sänk bröstet lite genom att föra ihop skulderbladen, tryck sedan isär dem så långt det går.",
    mistakes: ["Böjer armarna", "Höften sjunker"],
    why: "Stärker muskeln som håller skulderbladet mot bröstkorgen (serratus).",
  },
  {
    slug: "sovarstretch",
    name: "Sovarstretch",
    category: "skadeforebyggande",
    pattern: "axel",
    needs: "kroppsvikt",
    level: 1,
    unit: "sek",
    perSide: true,
    loadable: false,
    instruction: "Ligg på kastarmens sida med armen i 90 grader framför dig. Tryck försiktigt ner underarmen mot golvet med andra handen.",
    mistakes: ["Trycker så att det gör ont", "Rullar bakåt med kroppen"],
    why: "Kastare tappar ofta inåtrotation i kastaxeln. Stretchen hjälper att behålla den.",
  },
  // ------------------------------------------------------------- Knä och landning
  {
    slug: "enbensknaboj",
    name: "Enbensknäböj mot stol",
    category: "skadeforebyggande",
    pattern: "landning",
    needs: "kroppsvikt",
    level: 1,
    unit: "reps",
    perSide: true,
    loadable: false,
    instruction: "Stå på ett ben framför en stol. Sätt dig långsamt ner mot stolen med knät rakt över foten och res dig.",
    mistakes: ["Knät faller inåt", "Höften sjunker åt sidan", "Faller ner på stolen"],
    why: "Knät i linje med foten är det viktigaste för att undvika knäskador i finter och landningar.",
  },
  {
    slug: "partnerputt-landning",
    name: "Landning med knäkontroll",
    category: "skadeforebyggande",
    pattern: "landning",
    needs: "kroppsvikt",
    level: 2,
    unit: "reps",
    perSide: true,
    loadable: false,
    instruction: "Hoppa framåt och landa på ett ben. Fånga landningen med böjt knä rakt över foten och håll i tre sekunder.",
    mistakes: ["Landar med rakt knä", "Knät faller inåt", "Överkroppen vrids"],
    why: "Landningar efter hoppskott är vanliga skadetillfällen i handboll. Kontroll här skyddar korsbandet.",
  },
  // ------------------------------------------------------------- Baksida lår
  {
    slug: "nordic-hamstring",
    name: "Nordic hamstring",
    category: "skadeforebyggande",
    pattern: "baksida",
    needs: "kroppsvikt",
    level: 2,
    unit: "reps",
    loadable: false,
    instruction: "Stå på knä med fötterna fasthållna. Fall långsamt framåt med rak kropp så länge du kan, ta emot med händerna och tryck upp dig.",
    mistakes: ["Böjer i höften", "Faller för snabbt i början", "Ökar för fort – börja med få reps"],
    why: "Den bäst dokumenterade övningen mot skador på baksida lår vid sprint.",
  },
  {
    slug: "glidande-hamstring-curl",
    name: "Glidande hamstringscurl",
    category: "skadeforebyggande",
    pattern: "baksida",
    needs: "kroppsvikt",
    level: 1,
    unit: "reps",
    loadable: false,
    instruction: "Ligg på rygg med hälarna på en handduk på golvet. Lyft höften och dra in hälarna, glid sedan ut långsamt.",
    mistakes: ["Höften sjunker", "Glider ut för snabbt"],
    why: "Ett första steg mot nordic hamstring – stärker baksida lår när muskeln förlängs.",
  },
  // ------------------------------------------------------------- Ljumske
  {
    slug: "copenhagen-kort",
    name: "Copenhagen med kort hävarm",
    category: "skadeforebyggande",
    pattern: "ljumske",
    needs: "kroppsvikt",
    level: 1,
    unit: "reps",
    perSide: true,
    loadable: false,
    instruction: "Sidoplanka med övre benets knä på en bänk. Lyft höften med hjälp av det övre benet och sänk långsamt.",
    mistakes: ["Höften sjunker", "Rullar framåt"],
    why: "Stärker insidan av låret, som tar stor belastning i riktningsförändringar.",
  },
  {
    slug: "copenhagen-lang",
    name: "Copenhagen",
    category: "skadeforebyggande",
    pattern: "ljumske",
    needs: "kroppsvikt",
    level: 2,
    unit: "reps",
    perSide: true,
    loadable: false,
    instruction: "Sidoplanka med övre benets fot på en bänk eller hållen av en kamrat. Lyft höften och sänk långsamt.",
    mistakes: ["Höften sjunker", "För många reps för snabbt"],
    why: "Programmet minskade ljumskproblem kraftigt hos fotbollsspelare. Samma rörelser finns i handboll.",
  },
  {
    slug: "ljumskklamning",
    name: "Ljumskklämning",
    category: "skadeforebyggande",
    pattern: "ljumske",
    needs: "kroppsvikt",
    level: 1,
    unit: "sek",
    loadable: false,
    instruction: "Ligg på rygg med böjda knän och en boll eller knytnävar mellan knäna. Kläm hårt i fem sekunder och slappna av.",
    mistakes: ["Håller andan", "Lyfter höften"],
    why: "Ett skonsamt sätt att aktivera ljumsken, till exempel på MD-1.",
  },
  // ------------------------------------------------------------- Fotled
  {
    slug: "enbensbalans",
    name: "Enbensbalans",
    category: "skadeforebyggande",
    pattern: "fotled",
    needs: "kroppsvikt",
    level: 1,
    unit: "sek",
    perSide: true,
    loadable: false,
    instruction: "Stå på ett ben med lätt böjt knä. Gör det svårare genom att blunda eller kasta en boll mot väggen.",
    mistakes: ["Låst knä", "Håller i något"],
    why: "Balansträning minskar risken för fotledsstukningar, den vanligaste skadan i inomhusidrott.",
  },
  {
    slug: "talyft-excentriskt",
    name: "Tåhävningar på ett ben",
    category: "skadeforebyggande",
    pattern: "fotled",
    needs: "kroppsvikt",
    level: 1,
    unit: "reps",
    perSide: true,
    loadable: true,
    instruction: "Stå på ett ben på en trappkant. Gå upp på tå och sänk långsamt under tre sekunder.",
    mistakes: ["Studsar", "Halva rörelser"],
    why: "Starka vader och hälsenor tål hopp och landningar bättre.",
  },
  {
    slug: "balans-ostadigt",
    name: "Balans på ostadigt underlag med kast",
    category: "skadeforebyggande",
    pattern: "fotled",
    needs: "hemma",
    level: 2,
    unit: "sek",
    perSide: true,
    loadable: false,
    instruction: "Stå på ett ben på en kudde eller balansplatta och kasta en boll mot väggen eller med en kamrat.",
    mistakes: ["Tittar ner på foten", "Låst knä"],
    why: "Tränar fotleden att parera när kroppen gör något annat samtidigt, som i match.",
  },
];

// =====================================================================
// Block
// =====================================================================
export type PreventionKey = "axel" | "kna" | "baksida" | "ljumske" | "fotled";

export type BlockItem = { slug: string; sets: number; reps: string; minLevel?: 1 | 2 | 3; maxLevel?: 1 | 2 | 3 };

export type PreventionBlock = {
  key: PreventionKey;
  name: string;
  /** Kort om vad blocket gör. */
  aim: string;
  /** Rekommenderad frekvens. */
  dose: string;
  items: BlockItem[];
  sources: string[];
};

export const PREVENTION_BLOCKS: PreventionBlock[] = [
  {
    key: "axel",
    name: "Axel",
    aim: "Utåtrotation och kontroll av skulderbladet.",
    dose: "3 gånger i veckan, cirka 10 minuter.",
    items: [
      { slug: "utatrotation-band", sets: 2, reps: "12–15", maxLevel: 1 },
      { slug: "utatrotation-90", sets: 2, reps: "10–12", minLevel: 2 },
      { slug: "ytw", sets: 2, reps: "8 av varje" },
      { slug: "armhavning-plus", sets: 2, reps: "10–12" },
      { slug: "sovarstretch", sets: 2, reps: "30 s" },
    ],
    sources: [
      "Andersson SH, Bahr R, Clarsen B, Myklebust G. Preventing overuse shoulder injuries among throwing athletes: a cluster-randomised controlled trial in 660 elite handball players. Br J Sports Med. 2017;51(14):1073–1080. (OSTRC Shoulder Injury Prevention Programme)",
    ],
  },
  {
    key: "kna",
    name: "Knä och landning",
    aim: "Knät över foten i böj, finter och landningar.",
    dose: "2–3 gånger i veckan, gärna i uppvärmningen.",
    items: [
      { slug: "enbensknaboj", sets: 2, reps: "8" },
      { slug: "upphopp-landning", sets: 2, reps: "5" },
      { slug: "partnerputt-landning", sets: 2, reps: "5", minLevel: 2 },
    ],
    sources: [
      "Olsen OE, Myklebust G, Engebretsen L, Holme I, Bahr R. Exercises to prevent lower limb injuries in youth sports: cluster randomised controlled trial. BMJ. 2005;330(7489):449.",
      "Achenbach L, Krutsch V, Weber J, m.fl. Neuromuscular exercises prevent severe knee injury in adolescent team handball players. Knee Surg Sports Traumatol Arthrosc. 2018;26(7):1901–1908.",
      "Waldén M, Atroshi I, Magnusson H, Wagner P, Hägglund M. Prevention of acute knee injuries in adolescent female football players: cluster randomised controlled trial. BMJ. 2012;344:e3042. (Knäkontroll, SvFF)",
    ],
  },
  {
    key: "baksida",
    name: "Baksida lår",
    aim: "Excentrisk styrka mot sträckningar vid sprint.",
    dose: "1–2 gånger i veckan. Börja med få reps och öka under flera veckor.",
    items: [
      { slug: "glidande-hamstring-curl", sets: 2, reps: "6–8", maxLevel: 1 },
      { slug: "nordic-hamstring", sets: 2, reps: "4–6", minLevel: 2 },
    ],
    sources: [
      "Petersen J, Thorborg K, Nielsen MB, Budtz-Jørgensen E, Hölmich P. Preventive effect of eccentric training on acute hamstring injuries in men's soccer: a cluster-randomized controlled trial. Am J Sports Med. 2011;39(11):2296–2303.",
      "van der Horst N, Smits DW, Petersen J, Goedhart EA, Backx FJ. The preventive effect of the Nordic hamstring exercise on hamstring injuries in amateur soccer players: a randomized controlled trial. Am J Sports Med. 2015;43(6):1316–1323.",
    ],
  },
  {
    key: "ljumske",
    name: "Ljumske",
    aim: "Starkare insida lår för riktningsförändringar.",
    dose: "2–3 gånger i veckan under försäsong, 1 gång i veckan under säsong.",
    items: [
      { slug: "ljumskklamning", sets: 2, reps: "5 × 5 s" },
      { slug: "copenhagen-kort", sets: 2, reps: "5–8", maxLevel: 1 },
      { slug: "copenhagen-lang", sets: 2, reps: "4–8", minLevel: 2 },
    ],
    sources: [
      "Harøy J, Clarsen B, Wiger EG, m.fl. The Adductor Strengthening Programme prevents groin problems among male football players: a cluster-randomised controlled trial. Br J Sports Med. 2019;53(3):150–157.",
    ],
  },
  {
    key: "fotled",
    name: "Fotled",
    aim: "Balans och starka vader mot stukningar.",
    dose: "3 gånger i veckan, 5–10 minuter.",
    items: [
      { slug: "enbensbalans", sets: 2, reps: "30 s" },
      { slug: "talyft-excentriskt", sets: 2, reps: "10–12" },
      { slug: "balans-ostadigt", sets: 2, reps: "30 s", minLevel: 2 },
    ],
    sources: [
      "Hupperets MDW, Verhagen EALM, van Mechelen W. Effect of unsupervised home based proprioceptive training on recurrences of ankle sprain: randomised controlled trial. BMJ. 2009;339:b2684.",
      "Olsen OE, Myklebust G, Engebretsen L, Holme I, Bahr R. Exercises to prevent lower limb injuries in youth sports: cluster randomised controlled trial. BMJ. 2005;330(7489):449.",
    ],
  },
];
