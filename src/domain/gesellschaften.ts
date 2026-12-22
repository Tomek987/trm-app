import type { Sparte } from './types';

/** Gängige Versicherer und Assekuradeure in Deutschland. Kein amtliches Verzeichnis; andere Namen sind frei eintippbar. */
export const VERSICHERER: string[] = `AachenMünchener|ADAC|Adam Riese|Adcuri|ADLER|Admiral Direkt|Advigon|ADVOCARD|AIG|Allcura|Allianz|Allianz Direct|Allianz Trade|Allrecht|Alte Leipziger|Alte Oldenburger|Ammerländer|andsafe|ARAG|asspario|Athora|AUXILIA|AXA|AXA XL|Baloise|Barmenia|BarmeniaGothaer|Basler|Bavaria Direkt|Bayerische Beamtenkrankenkasse|Bayerische Hausbesitzer|Bayerischer Versicherungsverband|Berkley|BGV Badische Versicherungen|Bruderhilfe|Canada Life|Cardif|Central|CG Car-Garantie|Chubb|Coface|Concordia|Condor|Continentale|Cosmos Direkt|Credit Life|D.A.S.|DA Direkt|DBV|Debeka|degenia|Delvag|Deurag|Deutsche Ärzteversicherung|Deutsche Lebensversicherung|Deutscher Ring|DEVK|Dialog|Die Bayerische|Die Haftpflichtkasse|DKV|DMB Rechtsschutz|Docura|DOMCURA|Dortmunder Lebensversicherung|ELEMENT|ELVIA|Envivas|ERGO|ERGO Direkt|ERGO Vorsorge|Europ Assistance|EUROPA|Fahrlehrerversicherung|Familienfürsorge|Feuersozietät|FRIDAY|FWU|Gartenbau-Versicherung|Generali|Getsafe|GEV Grundeigentümer|Gothaer|GVO|GVV|Hallesche|Hamburger Feuerkasse|Hannoversche|HanseMerkur|HDI|HDI Global|Heidelberger Leben|Helvetia|Hiscox|HUK-COBURG|HUK24|Ideal|INTER|InterRisk|Itzehoer|Janitos|K&M Konzept und Marketing|KRAVAG|Landesschadenhilfe|Lemonade|Liberty Specialty Markets|Lippische|Lloyd's|LV 1871|LVM|Mannheimer|Markel|Mecklenburgische|MSIG|Münchener Verein|Mylife|Neodigital|NEUE LEBEN|Nexible|NRV|NÜRNBERGER|NV-Versicherungen|OCC|Öffentliche Braunschweig|Öffentliche Oldenburg|Öffentliche Sachsen-Anhalt (ÖSA)|Oldenburgische Landesbrandkasse|ÖRAG|Ostangler|Ostfriesische Landschaftliche Brandkasse|Ottonova|Pangaea Life|PB Versicherung|PrismaLife|Provinzial|Provinzial Nord|Provinzial Rheinland|QBE|R+V|R+V24|Rheinland|Rhion|ROLAND|Saarland Versicherungen|Schleswiger|Schwarzmeer und Ostsee (SOVAG)|SDK Süddeutsche Krankenversicherung|SIGNAL IDUNA|Sparkassen DirektVersicherung (S-Direkt)|Sparkassen-Versicherung Sachsen|Standard Life|Stuttgarter|Süddeutsche Lebensversicherung|SV SparkassenVersicherung|Swiss Life|Swiss Re Corporate Solutions|Targo Versicherung|Tokio Marine HCC|Uelzener|Union Krankenversicherung (UKV)|uniVersa|Vereinigte Hagel|Verka|Versicherer im Raum der Kirchen (VRK)|Versicherungskammer Bayern|Verti|VGH|VHV|Volksfürsorge|Volkswohl Bund|VPV|Waldenburger|Wertgarantie|WGV|Württembergische|Würzburger|WWK|Zurich|Zurich Deutscher Herold`.split('|');

/** Eigener Satz einer Gesellschaft in einer Sparte; Basis und Steuer bleiben die der Sparte. */
export interface Sondersatz { gesellschaft: string; sparteId: string; satz: number }

export function normal(s: string): string {
  return s.toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
}

export function sondersatzFuer(liste: Sondersatz[], sparteId: string, gesellschaft: string): number | undefined {
  const g = normal(gesellschaft);
  return g ? liste.find((x) => x.sparteId === sparteId && normal(x.gesellschaft) === g)?.satz : undefined;
}

export function satzFuer(s: Sparte, gesellschaft: string, liste: Sondersatz[]): number {
  return sondersatzFuer(liste, s.id, gesellschaft) ?? s.satz;
}

/** Namen, die mit der Eingabe beginnen, vor solchen, bei denen ein späteres Wort so beginnt. Bereits benutzte zuerst. */
export function vorschlaege(eingabe: string, benutzt: string[]): string[] {
  const q = normal(eingabe);
  if (!q) return [];
  const namen = new Map<string, string>();
  for (const n of [...benutzt, ...VERSICHERER]) if (n.trim() && !namen.has(normal(n))) namen.set(normal(n), n.trim());
  const eigene = new Set(benutzt.map(normal));
  const rang = (k: string) => (k.startsWith(q) ? 0 : k.split(/[^a-z0-9]+/).some((w) => w.startsWith(q)) ? 2 : 9) - (eigene.has(k) ? 1 : 0);
  return [...namen].filter(([k]) => rang(k) < 8).sort(([a], [b]) => rang(a) - rang(b) || a.localeCompare(b, 'de')).map(([, n]) => n);
}
