// 아주 단순한 파일 기반 로컬 저장 (데모용). 실서비스면 DB로 교체.
const fs = require("fs");
const path = require("path");

const DIR = path.join(__dirname, "data");
if (!fs.existsSync(DIR)) fs.mkdirSync(DIR, { recursive: true });

function file(name) { return path.join(DIR, name); }

function load(name, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file(name), "utf8"));
  } catch {
    return fallback;
  }
}
function save(name, data) {
  fs.writeFileSync(file(name), JSON.stringify(data, null, 2), "utf8");
}

// users: { [email]: { email, passwordHash, firstName, lastName, personId } }
const users = load("users.json", {});
// bookings: [ { pnr, email, ... } ]
const bookings = load("bookings.json", []);

module.exports = {
  users,
  bookings,
  persistUsers: () => save("users.json", users),
  persistBookings: () => save("bookings.json", bookings),
};
