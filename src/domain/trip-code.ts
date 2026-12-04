/**
 * A Trip's 3-letter code, shown big on its poster and tile. It is suggested from the destination's
 * main airport (Mumbai → BOM) and follows the destination until the Trip creator types their own.
 * Used in the browser (live suggestion) and on the server (validation), so no server-only imports.
 */

export function isTripCode(value: string): boolean {
  return /^[A-Z]{3}$/.test(value);
}

/**
 * Places Thai groups often travel to, with English and Thai names, and their main airport.
 * A city with no airport of its own uses the one travellers fly into (Kyoto → KIX).
 */
const PLACES: ReadonlyArray<[code: string, names: ReadonlyArray<string>]> = [
  // Thailand
  ["BKK", ["bangkok", "กรุงเทพ", "กทม"]],
  ["CNX", ["chiang mai", "เชียงใหม่"]],
  ["CEI", ["chiang rai", "เชียงราย"]],
  ["HKT", ["phuket", "ภูเก็ต"]],
  ["KBV", ["krabi", "กระบี่", "phi phi", "พีพี", "ao nang", "อ่าวนาง"]],
  ["USM", ["samui", "สมุย", "koh tao", "เกาะเต่า", "phangan", "พะงัน"]],
  ["HDY", ["hat yai", "หาดใหญ่", "songkhla", "สงขลา"]],
  ["UTH", ["udon thani", "อุดร"]],
  ["KKC", ["khon kaen", "ขอนแก่น"]],
  ["UBP", ["ubon", "อุบล"]],
  ["URT", ["surat thani", "สุราษฎร์"]],
  ["TST", ["trang", "ตรัง"]],
  ["NST", ["nakhon si thammarat", "นครศรีธรรมราช"]],
  ["NNT", ["nan", "น่าน"]],
  ["PHS", ["phitsanulok", "พิษณุโลก"]],
  ["LOE", ["loei", "เลย"]],
  ["HHQ", ["hua hin", "หัวหิน"]],
  ["UTP", ["pattaya", "พัทยา"]],
  ["HGN", ["mae hong son", "แม่ฮ่องสอน", "pai", "ปาย"]],
  ["THS", ["sukhothai", "สุโขทัย"]],
  ["LPT", ["lampang", "ลำปาง"]],
  ["UNN", ["ranong", "ระนอง"]],
  ["BFV", ["buriram", "บุรีรัมย์"]],
  ["KOP", ["nakhon phanom", "นครพนม"]],
  ["SNO", ["sakon nakhon", "สกลนคร"]],
  ["PRH", ["phrae", "แพร่"]],
  ["TDX", ["trat", "ตราด", "koh chang", "เกาะช้าง", "koh kood", "เกาะกูด"]],
  ["CJM", ["chumphon", "ชุมพร"]],
  // East Asia
  ["HND", ["tokyo", "โตเกียว", "japan", "ญี่ปุ่น"]],
  ["KIX", ["osaka", "โอซาก้า", "โอซากะ", "kyoto", "เกียวโต", "nara", "นารา"]],
  ["CTS", ["sapporo", "ซัปโปโร", "hokkaido", "ฮอกไกโด"]],
  ["FUK", ["fukuoka", "ฟุกุโอกะ"]],
  ["NGO", ["nagoya", "นาโกย่า"]],
  ["OKA", ["okinawa", "โอกินาว่า"]],
  ["ICN", ["seoul", "โซล", "korea", "เกาหลี"]],
  ["PUS", ["busan", "ปูซาน"]],
  ["CJU", ["jeju", "เชจู"]],
  ["TPE", ["taipei", "ไทเป", "taiwan", "ไต้หวัน"]],
  ["KHH", ["kaohsiung", "เกาสง"]],
  ["HKG", ["hong kong", "ฮ่องกง"]],
  ["MFM", ["macau", "macao", "มาเก๊า"]],
  ["PVG", ["shanghai", "เซี่ยงไฮ้"]],
  ["PEK", ["beijing", "ปักกิ่ง", "china", "จีน"]],
  ["TFU", ["chengdu", "เฉิงตู"]],
  ["KMG", ["kunming", "คุนหมิง"]],
  ["CAN", ["guangzhou", "กวางโจว"]],
  ["SZX", ["shenzhen", "เซินเจิ้น"]],
  ["XIY", ["xi'an", "xian", "ซีอาน"]],
  ["CKG", ["chongqing", "ฉงชิ่ง"]],
  ["UBN", ["ulaanbaatar", "อูลานบาตอร์", "mongolia", "มองโกเลีย"]],
  // Southeast Asia
  ["SIN", ["singapore", "สิงคโปร์"]],
  ["KUL", ["kuala lumpur", "กัวลาลัมเปอร์", "malaysia", "มาเลเซีย"]],
  ["PEN", ["penang", "ปีนัง"]],
  ["LGK", ["langkawi", "ลังกาวี"]],
  ["BKI", ["kota kinabalu", "โกตากินาบาลู"]],
  ["DPS", ["bali", "บาหลี"]],
  ["CGK", ["jakarta", "จาการ์ตา"]],
  ["HAN", ["hanoi", "ฮานอย", "sapa", "ซาปา"]],
  ["SGN", ["ho chi minh", "saigon", "โฮจิมินห์", "ไซ่ง่อน"]],
  ["DAD", ["da nang", "danang", "ดานัง", "hoi an", "ฮอยอัน"]],
  ["PQC", ["phu quoc", "ฟูก๊วก"]],
  ["CXR", ["nha trang", "ญาจาง"]],
  ["VTE", ["vientiane", "เวียงจันทน์"]],
  ["LPQ", ["luang prabang", "หลวงพระบาง"]],
  ["PNH", ["phnom penh", "พนมเปญ"]],
  ["SAI", ["siem reap", "เสียมราฐ", "angkor", "นครวัด"]],
  ["RGN", ["yangon", "ย่างกุ้ง"]],
  ["MNL", ["manila", "มะนิลา"]],
  ["CEB", ["cebu", "เซบู"]],
  ["MPH", ["boracay", "โบราไกย์"]],
  // South Asia and the Middle East
  ["BOM", ["mumbai", "มุมไบ"]],
  ["DEL", ["delhi", "เดลี", "agra", "อักรา"]],
  ["BLR", ["bangalore", "bengaluru", "บังกาลอร์"]],
  ["CCU", ["kolkata", "โกลกาตา"]],
  ["MAA", ["chennai", "เจนไน"]],
  ["GOI", ["goa", "กัว"]],
  ["IXL", ["leh", "ladakh", "เลห์", "ลาดักห์"]],
  ["KTM", ["kathmandu", "กาฐมาณฑุ", "nepal", "เนปาล"]],
  ["PBH", ["bhutan", "ภูฏาน", "paro", "พาโร"]],
  ["CMB", ["colombo", "โคลัมโบ", "sri lanka", "ศรีลังกา"]],
  ["MLE", ["maldives", "มัลดีฟส์", "male"]],
  ["DXB", ["dubai", "ดูไบ"]],
  ["AUH", ["abu dhabi", "อาบูดาบี"]],
  ["DOH", ["doha", "โดฮา", "qatar", "กาตาร์"]],
  ["IST", ["istanbul", "อิสตันบูล", "turkey", "ตุรกี"]],
  ["NAV", ["cappadocia", "คัปปาโดเกีย"]],
  ["CAI", ["cairo", "ไคโร", "egypt", "อียิปต์"]],
  ["ALA", ["almaty", "อัลมาตี", "kazakhstan", "คาซัคสถาน"]],
  ["TBS", ["tbilisi", "ทบิลิซี", "georgia", "จอร์เจีย"]],
  // Europe
  ["LHR", ["london", "ลอนดอน", "england", "อังกฤษ"]],
  ["CDG", ["paris", "ปารีส", "france", "ฝรั่งเศส"]],
  ["FCO", ["rome", "โรม", "italy", "อิตาลี"]],
  ["MXP", ["milan", "มิลาน"]],
  ["VCE", ["venice", "เวนิส"]],
  ["FLR", ["florence", "ฟลอเรนซ์"]],
  ["BCN", ["barcelona", "บาร์เซโลนา"]],
  ["MAD", ["madrid", "มาดริด", "spain", "สเปน"]],
  ["AMS", ["amsterdam", "อัมสเตอร์ดัม", "netherlands", "เนเธอร์แลนด์"]],
  ["BER", ["berlin", "เบอร์ลิน", "germany", "เยอรมนี"]],
  ["MUC", ["munich", "มิวนิก"]],
  ["FRA", ["frankfurt", "แฟรงก์เฟิร์ต"]],
  ["ZRH", ["zurich", "ซูริก", "switzerland", "สวิตเซอร์แลนด์", "สวิส"]],
  ["GVA", ["geneva", "เจนีวา"]],
  ["VIE", ["vienna", "เวียนนา", "austria", "ออสเตรีย"]],
  ["PRG", ["prague", "ปราก", "czech", "เช็ก"]],
  ["BUD", ["budapest", "บูดาเปสต์", "hungary", "ฮังการี"]],
  ["ATH", ["athens", "เอเธนส์", "greece", "กรีซ"]],
  ["JTR", ["santorini", "ซานโตรินี"]],
  ["LIS", ["lisbon", "ลิสบอน", "portugal", "โปรตุเกส"]],
  ["KEF", ["reykjavik", "เรคยาวิก", "iceland", "ไอซ์แลนด์"]],
  ["HEL", ["helsinki", "เฮลซิงกิ", "finland", "ฟินแลนด์"]],
  ["RVN", ["rovaniemi", "โรวาเนียมิ", "lapland", "แลปแลนด์"]],
  ["ARN", ["stockholm", "สตอกโฮล์ม", "sweden", "สวีเดน"]],
  ["CPH", ["copenhagen", "โคเปนเฮเกน", "denmark", "เดนมาร์ก"]],
  ["OSL", ["oslo", "ออสโล", "norway", "นอร์เวย์"]],
  ["TOS", ["tromso", "tromsø", "ทรอมโซ"]],
  // The Americas and Oceania
  ["JFK", ["new york", "นิวยอร์ก"]],
  ["LAX", ["los angeles", "ลอสแองเจลิส", "แอลเอ"]],
  ["SFO", ["san francisco", "ซานฟรานซิสโก"]],
  ["LAS", ["las vegas", "ลาสเวกัส"]],
  ["SEA", ["seattle", "ซีแอตเทิล"]],
  ["ORD", ["chicago", "ชิคาโก"]],
  ["HNL", ["honolulu", "hawaii", "ฮาวาย", "โฮโนลูลู"]],
  ["YVR", ["vancouver", "แวนคูเวอร์"]],
  ["YYZ", ["toronto", "โตรอนโต", "canada", "แคนาดา"]],
  ["SYD", ["sydney", "ซิดนีย์", "australia", "ออสเตรเลีย"]],
  ["MEL", ["melbourne", "เมลเบิร์น"]],
  ["PER", ["perth", "เพิร์ท"]],
  ["BNE", ["brisbane", "บริสเบน"]],
  ["AKL", ["auckland", "โอ๊คแลนด์", "new zealand", "นิวซีแลนด์"]],
  ["ZQN", ["queenstown", "ควีนส์ทาวน์"]],
  ["CHC", ["christchurch", "ไครสต์เชิร์ช"]],
];

const isLatin = (name: string) => /^[a-z' ]+$/.test(name);
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Every name, longest first, so "chiang rai" wins over a shorter name inside it. */
const MATCHERS = PLACES.flatMap(([code, names]) =>
  names.map((name) => ({
    code,
    length: name.length,
    test: isLatin(name)
      ? (text: string) => new RegExp(`(^|[^a-z])${escape(name)}([^a-z]|$)`).test(text)
      : (text: string) => text.includes(name),
  })),
).sort((a, b) => b.length - a.length);

/** The suggested code for a destination, or null when there is nothing sensible to suggest. */
export function suggestTripCode(destination: string): string | null {
  const text = destination.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();
  if (!text) return null;
  const match = MATCHERS.find((m) => m.test(text));
  if (match) return match.code;
  const letters = text.replace(/[^a-z]/g, "");
  return letters.length >= 3 ? letters.slice(0, 3).toUpperCase() : null;
}

export type CodeState = { code: string; typed: boolean };

/**
 * The code after the destination changes: it follows the suggestion until the creator types
 * their own; a typed code stays. When nothing can be suggested, the last code stays.
 */
export function followDestination(state: CodeState, destination: string): CodeState {
  if (state.typed) return state;
  return { code: suggestTripCode(destination) ?? state.code, typed: false };
}
