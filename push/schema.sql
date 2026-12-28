CREATE TABLE IF NOT EXISTS subs (id TEXT PRIMARY KEY, endpoint TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, lang TEXT NOT NULL, tz TEXT NOT NULL, updated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS slots (sub TEXT NOT NULL, tz TEXT NOT NULL, min INTEGER NOT NULL, dow INTEGER NOT NULL, k TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS slots_due ON slots (tz, min);
CREATE INDEX IF NOT EXISTS slots_sub ON slots (sub);
CREATE TABLE IF NOT EXISTS off_sent (day TEXT NOT NULL, who TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, who));

-- Sousto's shared foods: what people typed in, for everyone. skey is name + brand folded for search.
CREATE TABLE IF NOT EXISTS foods (
  id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT NOT NULL DEFAULT '', name TEXT NOT NULL, brand TEXT NOT NULL DEFAULT '', lang TEXT NOT NULL,
  kcal REAL NOT NULL, p REAL, c REAL, f REAL, fib REAL, sug REAL, salt REAL, serving REAL,
  skey TEXT NOT NULL, who TEXT NOT NULL, created INTEGER NOT NULL, hidden INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS foods_code ON foods (code);
CREATE INDEX IF NOT EXISTS foods_skey ON foods (skey);
CREATE TABLE IF NOT EXISTS food_sent (day TEXT NOT NULL, who TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, who));
-- "Report a mistake": one row per address and food (who = keyed hash of the address, see whoOf in worker.js).
CREATE TABLE IF NOT EXISTS food_reports (food INTEGER NOT NULL, who TEXT NOT NULL, why TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (food, who));
CREATE INDEX IF NOT EXISTS food_reports_who ON food_reports (who, created);

-- Backups with a code: the phone encrypts everything before it leaves, the server keeps only the
-- ciphertext under id = hash of a token derived from the code (the code itself never comes here).
-- Big backups are split into parts (a D1 row holds at most 2 MB). Untouched for 400 days: deleted.
CREATE TABLE IF NOT EXISTS backups (id TEXT PRIMARY KEY, parts INTEGER NOT NULL, size INTEGER NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS backup_parts (id TEXT NOT NULL, i INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (id, i));
CREATE TABLE IF NOT EXISTS bk_sent (day TEXT NOT NULL, who TEXT NOT NULL, n INTEGER NOT NULL, fresh INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, who));
