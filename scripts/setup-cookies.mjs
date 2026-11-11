import fs from "fs";
import path from "path";

const inputArg = process.argv[2];
const defaultCandidates = inputArg
  ? [path.resolve(process.cwd(), inputArg)]
  : [
      path.join(process.cwd(), "cookies.txt"),
      path.join(process.cwd(), "cookies.json"),
      path.join(process.cwd(), ".bin", "cookies.txt"),
    ];

const sourceFile = defaultCandidates.find(
  (p) => fs.existsSync(p) && fs.statSync(p).isFile()
);

if (!sourceFile) {
  console.error(
    [
      "No cookies file found.",
      "",
      "Usage:",
      "  npm run setup:cookies -- path/to/cookies.txt",
      "",
      "Tip:",
      "  1. Open an Incognito/Private window and sign in to a dedicated YouTube account.",
      "  2. Export cookies.txt (or JSON cookies) and close the Incognito window.",
      "  3. Run: npm run setup:cookies -- path/to/cookies.txt",
    ].join("\n")
  );
  process.exit(1);
}

const raw = fs.readFileSync(sourceFile, "utf8");
const trimmed = raw.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();

let normalized = "";
if (trimmed.startsWith("[")) {
  const parsed = JSON.parse(trimmed);
  if (!Array.isArray(parsed)) {
    console.error("Expected a JSON array of cookie objects.");
    process.exit(1);
  }
  const lines = ["# Netscape HTTP Cookie File"];
  for (const item of parsed) {
    if (item && typeof item.domain === "string" && typeof item.name === "string") {
      let domain = item.domain.trim().replace(/[\t\r\n]/g, "");
      if (!domain) continue;
      if (item.hostOnly === false && !domain.startsWith(".")) {
        domain = `.${domain}`;
      }
      const includeSubdomains = domain.startsWith(".") ? "TRUE" : "FALSE";
      const cookiePath =
        typeof item.path === "string" && item.path.trim()
          ? item.path.trim().replace(/[\t\r\n]/g, "")
          : "/";
      const secure = item.secure ? "TRUE" : "FALSE";
      const expiry =
        typeof item.expirationDate === "number" && Number.isFinite(item.expirationDate)
          ? String(Math.max(0, Math.floor(item.expirationDate)))
          : "0";
      const name = item.name.replace(/[\t\r\n]/g, "");
      const value = String(item.value ?? "").replace(/[\t\r\n]/g, "");
      lines.push(
        `${domain}\t${includeSubdomains}\t${cookiePath}\t${secure}\t${expiry}\t${name}\t${value}`
      );
    }
  }
  normalized = `${lines.join("\n")}\n`;
} else {
  const hasHeader = /^#\s*(Netscape\s+)?HTTP\s+Cookie\s+File/im.test(trimmed);
  normalized = `${hasHeader ? trimmed : `# Netscape HTTP Cookie File\n${trimmed}`}\n`;
}

const destDir = path.join(process.cwd(), ".bin");
const destFile = path.join(destDir, "cookies.txt");
fs.mkdirSync(destDir, { recursive: true });
fs.writeFileSync(destFile, normalized, { encoding: "utf8", mode: 0o600 });

const base64Value = Buffer.from(normalized, "utf8").toString("base64");

console.log(`Saved validated Netscape cookies to: ${destFile}`);
console.log("");
console.log("Local dev is ready immediately (.bin/cookies.txt is auto-detected and git-ignored).");
console.log("");
console.log("For Vercel / Cloud deployment, add this Environment Variable:");
console.log(`YTDLP_COOKIES_BASE64=${base64Value}`);
