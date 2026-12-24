const hindi = {
  पनीर: "paneer",
  टिक्का: "tikka",
  बटर: "butter",
  नान: "naan",
  दाल: "dal",
  मखनी: "makhani",
  वेज: "veg",
  बिरयानी: "biryani",
  मसाला: "masala",
  डोसा: "dosa",
  चाय: "chai",
  मैंगो: "mango",
  लस्सी: "lassi",
  गुलाब: "gulab",
  जामुन: "jamun",
  एक: "1",
  दो: "2",
  तीन: "3",
  चार: "4",
  पांच: "5",
  पाँच: "5",
  छह: "6",
  सात: "7",
  आठ: "8",
  नौ: "9",
  दस: "10",
  one: "1",
  two: "2",
  three: "3",
  four: "4",
  five: "5",
  six: "6",
  seven: "7",
  eight: "8",
  nine: "9",
  ten: "10",
  ek: "1",
  do: "2",
  teen: "3",
  char: "4",
  chai: "chai",
  tea: "chai",
  rice: "rice",
  nan: "naan",
  daal: "dal",
  roti: "roti",
  dosas: "dosa",
};
function tokens(str) {
  return str
    .toLowerCase()
    .replace(/[०-९]/g, (x) => String("०१२३४५६७८९".indexOf(x)))
    .replace(/(\d+)\s*x\s*/g, "$1 ")
    .split(/[^\p{L}\p{M}0-9]+/u)
    .filter(Boolean)
    .map((t) => (Object.hasOwn(hindi, t) ? hindi[t] : t));
}
// Character bigram nearest-neighbour classifier. Train on the available menu and unique aliases.
function vector(s) {
  let v = new Set();
  s = " " + s + " ";
  for (let i = 1; i < s.length; i++) v.add(s.slice(i - 1, i + 1));
  return v;
}
function cosine(a, b) {
  let n = 0;
  for (let t of a) if (b.has(t)) n++;
  return n / Math.sqrt(a.size * b.size);
}
export function predict(text, menu) {
  let names = menu.map((m) => tokens(m.name)),
    train = [];
  for (let [i, name] of names.entries()) {
    let add = (a) =>
      train.push({ id: menu[i].id, len: a.length, v: vector(a.join(" ")) });
    add(name);
    for (let word of name)
      if (
        word.length >= 3 &&
        names.filter((n) => n.includes(word)).length === 1
      )
        add([word]);
  }
  let words = tokens(text),
    cart = {},
    qty = 1;
  if (
    words.some((t) =>
      ["no", "without", "remove", "nahi", "नहीं", "cancel", "minus"].includes(t),
    )
  )
    return {};
  for (let i = 0; i < words.length; i++) {
    if (/^\d+$/.test(words[i])) {
      qty = +words[i];
      if (qty < 1 || qty > 50) return {};
      continue;
    }
    let best = 0,
      hit;
    for (let p of train) {
      let sample = words.slice(i, i + p.len);
      if (sample.length !== p.len || sample.some((t) => /^\d+$/.test(t)))
        continue;
      let score = cosine(vector(sample.join(" ")), p.v);
      if (
        score >= 0.74 &&
        (score > best || (score === best && p.len > hit.len))
      ) {
        hit = p;
        best = score;
      }
    }
    if (hit) {
      cart[hit.id] = (cart[hit.id] || 0) + qty;
      if (cart[hit.id] > 50) return {};
      qty = 1;
      i += hit.len - 1;
    }
  }
  return cart;
}
