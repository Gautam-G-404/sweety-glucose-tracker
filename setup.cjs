const fs = require("node:fs");
const secret = () => require("node:crypto").randomBytes(32).toString("hex");
const password = secret();
fs.writeFileSync(
  ".env",
  fs
    .readFileSync(".env.example", "utf8")
    .replaceAll("CHANGE_ME", password)
    .replace("POSTGRES_PASSWORD=", "POSTGRES_PASSWORD=" + password)
    .replace("JWT_SECRET=", "JWT_SECRET=" + secret()),
  { flag: "wx", mode: 0o600 },
);
