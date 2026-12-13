DROP TABLE IF EXISTS orders, products, accounts, posts;

CREATE TABLE products (
  id    SERIAL PRIMARY KEY,
  name  TEXT NOT NULL,
  stock INT  NOT NULL CHECK (stock >= 0)
);
CREATE TABLE orders (
  id         SERIAL PRIMARY KEY,
  product_id INT NOT NULL REFERENCES products(id),
  user_id    INT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE accounts (
  id      SERIAL PRIMARY KEY,
  balance INT NOT NULL CHECK (balance >= 0)
);
CREATE TABLE posts (
  id    SERIAL PRIMARY KEY,
  title TEXT NOT NULL
);
ALTER TABLE posts ADD COLUMN version INT NOT NULL DEFAULT 1;

INSERT INTO products (name, stock) VALUES ('Ban phim co', 5);
INSERT INTO accounts (balance) VALUES (1000), (1000);
INSERT INTO posts (title) VALUES ('Tieu de goc');
