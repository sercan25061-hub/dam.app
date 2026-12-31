import fs from "node:fs";

const URL = "https://www.doviz.com/akaryakit-fiyatlari/sakarya/karasu";
const OUT_FILE = "fuel-price.json";

function parseTrPrice(raw) {
  if (!raw) return NaN;
  const cleaned = raw
    .replace(/[^\d.,]/g, "")
    .replace(/\./g, "")
    .replace(",", ".");
  return Number(cleaned);
}

async function main() {
  const res = await fetch(URL, {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; dam.app fuel-price bot)",
      "Accept-Language": "tr-TR,tr;q=0.9",
    },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} while fetching ${URL}`);
  }
  const html = await res.text();

  // Match the Shell table row containing gasoline, diesel, LPG, and date
  const rowRegex =
    /<span>\s*Shell\s*<\/span>\s*<\/td>\s*<td[^>]*>\s*([^<]+)\s*<\/td>\s*<td[^>]*>\s*([^<]+)\s*<\/td>\s*<td[^>]*>\s*([^<]+)\s*<\/td>[\s\S]*?<span>\s*(\d{2}\.\d{2}\.\d{4})\s*<\/span>/i;
  const m = html.match(rowRegex);
  if (!m) {
    throw new Error("Could not find Shell fuel price row on doviz.com");
  }

  const gasoline = parseTrPrice(m[1]);
  const diesel = parseTrPrice(m[2]);
  const lpg = parseTrPrice(m[3]);
  const date = m[4].trim();

  if (!(diesel > 20 && diesel < 500)) {
    throw new Error(`Parsed diesel price out of range: ${m[2]} -> ${diesel}`);
  }

  const data = {
    city: "Sakarya / Karasu",
    brand: "Shell",
    diesel: Number(diesel.toFixed(2)),
    gasoline: Number.isFinite(gasoline) ? Number(gasoline.toFixed(2)) : null,
    lpg: Number.isFinite(lpg) ? Number(lpg.toFixed(2)) : null,
    date,
    updatedAt: new Date().toISOString(),
    source: "doviz.com",
  };

  // Avoid noisy commits when nothing changed except updatedAt
  if (fs.existsSync(OUT_FILE)) {
    try {
      const prev = JSON.parse(fs.readFileSync(OUT_FILE, "utf8"));
      if (
        prev.diesel === data.diesel &&
        prev.gasoline === data.gasoline &&
        prev.lpg === data.lpg &&
        prev.date === data.date
      ) {
        console.log(`Unchanged: Shell Karasu diesel=${data.diesel} TL/L (${data.date})`);
        return;
      }
    } catch {
      // Overwrite invalid previous file
    }
  }

  fs.writeFileSync(OUT_FILE, JSON.stringify(data, null, 2) + "\n", "utf8");
  console.log(`Updated ${OUT_FILE}: Shell Karasu diesel=${data.diesel} TL/L (${data.date})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
