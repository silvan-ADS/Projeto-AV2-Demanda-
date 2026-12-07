CREATE TABLE IF NOT EXISTS imports (
  id          SERIAL PRIMARY KEY,
  file_name   TEXT        NOT NULL,
  file_path   TEXT        NOT NULL,
  status      TEXT        NOT NULL DEFAULT 'pending',  -- pending | done
  mapping     JSONB       NOT NULL DEFAULT '{}'::jsonb, -- { "coluna_origem": "date|product|category|quantity|price|other|ignore" }
  rows_added  INTEGER     NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sales (
  id         SERIAL PRIMARY KEY,
  sale_date  DATE    NOT NULL,
  product    TEXT    NOT NULL,
  category   TEXT    NOT NULL DEFAULT 'Sem categoria',
  quantity   INTEGER NOT NULL CHECK (quantity >= 0),
  import_id  INTEGER REFERENCES imports(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_sales_date     ON sales (sale_date);
CREATE INDEX IF NOT EXISTS idx_sales_product  ON sales (product);
CREATE INDEX IF NOT EXISTS idx_sales_category ON sales (category);

CREATE TABLE IF NOT EXISTS forecasts (
  id         SERIAL PRIMARY KEY,
  params     JSONB       NOT NULL,
  result     JSONB       NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
