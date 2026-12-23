CREATE TABLE bhav (
  id        SERIAL PRIMARY KEY,
  item      TEXT NOT NULL,
  rate      NUMERIC(10,2) NOT NULL CHECK (rate > 0),
  party     TEXT NOT NULL,
  bhav_date DATE NOT NULL DEFAULT CURRENT_DATE
);