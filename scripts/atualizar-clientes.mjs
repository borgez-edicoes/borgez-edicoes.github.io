// =====================================================================
// Atualiza sozinho os números de seguidores/inscritos dos clientes no
// index.html, escolhendo sempre a MAIOR rede entre Instagram, TikTok e
// YouTube (pelo número de seguidores/inscritos).
//
// Como cada rede é buscada:
//  - YouTube: buscado ao vivo na página do canal (/about).
//  - TikTok:  buscado ao vivo na página do perfil.
//  - Instagram: o Instagram exige login para mostrar seguidores, então o
//    número fica guardado aqui embaixo, em "seguidores". Se quiser, é só
//    atualizar esse número na mão de vez em quando (ele é usado junto com
//    os do YouTube/TikTok na hora de escolher a maior rede).
//
// Roda sozinho toda segunda-feira pelo GitHub Actions
// (.github/workflows/atualizar-clientes.yml). Para rodar na mão:
//    node scripts/atualizar-clientes.mjs
// =====================================================================
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const INDEX = path.join(RAIZ, "index.html");

// Redes de cada cliente. Só tire a linha da rede que o cliente não tiver.
const CLIENTES = [
  {
    nome: "True Data Creators",
    instagram: { usuario: "truedatacreators", seguidores: 51700 },
    youtube: "truedatacreators",
  },
  {
    nome: "Kipins",
    instagram: { usuario: "kipins_", seguidores: 45900 },
    tiktok: "_kipins_",
    youtube: "kipins",
  },
  {
    nome: "PolitiFPS",
    instagram: { usuario: "politifps", seguidores: 13100 },
    tiktok: "politifps",
    youtube: "politifps",
  },
  {
    nome: "Eax Presidas",
    instagram: { usuario: "eax_presidas", seguidores: 10900 },
    tiktok: "eax_presidas",
    youtube: "EaxPresidas",
  },
  {
    nome: "Ami Adate",
    instagram: { usuario: "ami_adate", seguidores: 8105 },
    tiktok: "amiadate_",
    youtube: "ami_adate",
  },
  {
    nome: "ShauuTV",
    instagram: { usuario: "shauutv", seguidores: 1111 },
    tiktok: "shauutv",
    youtube: "ShauuTV",
  },
  {
    nome: "Leviking",
    instagram: { usuario: "levikingbr", seguidores: 671 },
    tiktok: "levikingbr",
    youtube: "levikingbr",
  },
  {
    nome: "Canal do Cartter",
    instagram: { usuario: "cartter.gg", seguidores: 1086 },
    tiktok: "cartter.gg",
    youtube: "CanaldoCartter",
  },
];

const NAVEGADOR =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const TEMPO = 25000;

// "19,1 mil" -> 19100 | "375" -> 375 | "1,2 mi" -> 1200000
function lerNumeroPt(texto) {
  const m = String(texto)
    .replace(/\u00a0/g, " ")
    .match(/([\d.,]+)\s*(mil|mi|milh(?:ão|ões)|milhões|k|m|bi|b)?/i);
  if (!m) return null;
  const sufixo = (m[2] || "").toLowerCase();
  let n;
  if (sufixo) {
    n = parseFloat(m[1].replace(/\./g, "").replace(",", "."));
    if (sufixo === "mil" || sufixo === "k") n *= 1e3;
    else if (sufixo === "mi" || sufixo === "m") n *= 1e6;
    else if (/milh|bi|b/.test(sufixo)) n *= 1e9;
  } else {
    n = parseFloat(m[1].replace(/[.,]/g, ""));
  }
  return Number.isFinite(n) ? Math.round(n) : null;
}

// 51700 -> "51,7 mil" | 1111 -> "1,1 mil" | 671 -> "671"
function formatarPt(n) {
  if (n < 1000) return String(n);
  const mil = (n / 1000).toFixed(1).replace(".", ",").replace(",0", "");
  return `${mil} mil`;
}

async function buscarYouTube(handle) {
  const r = await fetch(`https://www.youtube.com/@${encodeURIComponent(handle)}/about`, {
    headers: {
      "User-Agent": NAVEGADOR,
      "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
      Cookie: "CONSENT=YES+cb.20210328-17-p0.en+FX+000; SOCS=CAI",
    },
    signal: AbortSignal.timeout(TEMPO),
  });
  if (!r.ok) return null;
  const html = await r.text();
  const m =
    html.match(/"subscriberCountText":"([^"]+)"/) ||
    html.match(/"subscriberCountText":\{"simpleText":"([^"]+)"/);
  return m ? lerNumeroPt(m[1]) : null;
}

async function buscarTikTok(handle) {
  const r = await fetch(`https://www.tiktok.com/@${encodeURIComponent(handle)}`, {
    headers: {
      "User-Agent": NAVEGADOR,
      "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
    },
    signal: AbortSignal.timeout(TEMPO),
  });
  if (!r.ok) return null;
  const html = await r.text();
  const s = html.match(/"followerCount":(\d+)/);
  return s ? Number(s[1]) : null;
}

let html = await readFile(INDEX, "utf8");
let mudou = false;

for (const c of CLIENTES) {
  const atual = html.match(
    new RegExp(`\\{ nome: "${c.nome.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}", seguidores: "([^"]+)", link: "([^"]+)"`)
  );
  if (!atual) {
    console.log(`- ${c.nome}: não achei esse cliente no index.html, pulando.`);
    continue;
  }
  const atualSeguidores = atual[1];
  const atualLink = atual[2];

  const [yt, tt] = await Promise.all([
    c.youtube ? buscarYouTube(c.youtube).catch(() => null) : Promise.resolve(null),
    c.tiktok ? buscarTikTok(c.tiktok).catch(() => null) : Promise.resolve(null),
  ]);

  const candidatos = [];
  if (c.instagram) {
    candidatos.push({
      rede: "instagram",
      link: `https://www.instagram.com/${c.instagram.usuario}/`,
      n: c.instagram.seguidores,
    });
  }
  if (c.tiktok) {
    // Se a busca ao vivo falhar e o TikTok for o que está no site, mantém o valor atual.
    const n = tt ?? (atualLink.includes("tiktok.com") ? lerNumeroPt(atualSeguidores) : null);
    if (n) candidatos.push({ rede: "tiktok", link: `https://www.tiktok.com/@${c.tiktok}`, n });
  }
  if (c.youtube) {
    const n = yt ?? (atualLink.includes("youtube.com") ? lerNumeroPt(atualSeguidores) : null);
    if (n) candidatos.push({ rede: "youtube", link: `https://www.youtube.com/@${c.youtube}`, n });
  }
  if (!candidatos.length) {
    console.log(`- ${c.nome}: não consegui nenhum número, mantendo como está.`);
    continue;
  }

  const melhor = candidatos.sort((a, b) => b.n - a.n)[0];
  const novo = `{ nome: "${c.nome}", seguidores: "${formatarPt(melhor.n)}", link: "${melhor.link}"`;
  const antigo = `{ nome: "${c.nome}", seguidores: "${atualSeguidores}", link: "${atualLink}"`;
  const resumo = candidatos.map((x) => `${x.rede}=${formatarPt(x.n)}`).join(", ");
  if (novo !== antigo) {
    html = html.replace(antigo, novo);
    mudou = true;
    console.log(`- ${c.nome}: ${atualSeguidores} -> ${formatarPt(melhor.n)} (${melhor.rede}) [${resumo}]`);
  } else {
    console.log(`- ${c.nome}: sem mudança (${melhor.rede} ${formatarPt(melhor.n)}) [${resumo}]`);
  }
}

if (mudou) {
  await writeFile(INDEX, html, "utf8");
  console.log("index.html atualizado.");
} else {
  console.log("Nada mudou no index.html.");
}
