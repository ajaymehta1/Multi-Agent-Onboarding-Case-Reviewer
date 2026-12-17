CREATE TABLE IF NOT EXISTS runs (
 id TEXT PRIMARY KEY,
 case_id TEXT NOT NULL,
 report TEXT NOT NULL CHECK(json_valid(report))
);
CREATE TABLE IF NOT EXISTS actions (
 run_id TEXT PRIMARY KEY REFERENCES runs(id),
 decision TEXT NOT NULL CHECK(decision IN ('Accepted','Escalated')),
 at TEXT NOT NULL
);
