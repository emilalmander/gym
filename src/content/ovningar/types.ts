/** Övningsbanken – typer. Banken ligger i koden och versionshanteras (se README). */

export type Category = "underkropp" | "overkropp" | "bal" | "explosivt" | "rorlighet" | "kondition" | "skadeforebyggande";

/** Minsta utrustning som behövs. Den som har gym kan göra allt, hemma = band och lätta hantlar. */
export type Equipment = "kroppsvikt" | "hemma" | "gym";

/** 1 = nybörjare, 2 = van, 3 = mycket van. */
export type Level = 1 | 2 | 3;

/** Rörelsemönster. Används för att byta övning mot en likvärdig. */
export type Pattern =
  | "knaboj"
  | "hoft"
  | "enben"
  | "press"
  | "drag"
  | "bal"
  | "hopp"
  | "kast"
  | "snabblyft"
  | "rorlighet"
  | "kondition"
  | "axel"
  | "landning"
  | "baksida"
  | "ljumske"
  | "fotled"
  | "vad"
  | "komplex";

export type Exercise = {
  /** Unik och får aldrig ändras – sparas i spelarens pass. */
  slug: string;
  name: string;
  category: Category;
  pattern: Pattern;
  needs: Equipment;
  level: Level;
  /** reps, sekunder eller minuter per set. */
  unit: "reps" | "sek" | "min";
  /** Görs per sida (ben/arm). */
  perSide?: boolean;
  /** Går att lägga på vikt (vikt loggas). */
  loadable: boolean;
  /** Kompletterande övning: väljs inte automatiskt i passförslagen, men går att byta till. */
  accessory?: boolean;
  /** Tung belastning på underkroppen – undviks samma dag som tuff planträning. */
  heavyLowerBody?: boolean;
  /** Kort instruktion, 1–2 meningar. */
  instruction: string;
  /** Vanliga fel. */
  mistakes: string[];
  /** Varför övningen hjälper en handbollsspelare. */
  why: string;
  /** Länk till en film (YouTube, Instagram, TikTok …), läggs till av tränaren/admin. */
  video?: string;
};

export const EQUIPMENT_RANK: Record<Equipment, number> = { kroppsvikt: 0, hemma: 1, gym: 2 };

export const EQUIPMENT_LABEL: Record<Equipment, string> = {
  gym: "Fullt gym",
  hemma: "Hemma (band och hantlar)",
  kroppsvikt: "Bara kroppsvikt",
};

export const CATEGORY_LABEL: Record<Category, string> = {
  underkropp: "Underkropp",
  overkropp: "Överkropp",
  bal: "Bål",
  explosivt: "Explosivt",
  rorlighet: "Rörlighet",
  kondition: "Kondition",
  skadeforebyggande: "Skadeförebyggande",
};

export const LEVEL_LABEL: Record<Level, string> = { 1: "Nybörjare", 2: "Van", 3: "Mycket van" };
