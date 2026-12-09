import * as SQLite from 'expo-sqlite';

const DB_NAME = 'arcox.db';
const db = SQLite.openDatabase(DB_NAME);

const executeSql = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.transaction(
      (tx) => {
        tx.executeSql(
          sql,
          params,
          (_, result) => resolve(result),
          (_, error) => {
            reject(error);
            return false;
          }
        );
      },
      (txError) => reject(txError)
    );
  });

const ensureProductsTable = () =>
  executeSql(
    `CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY,
      name TEXT,
      description TEXT,
      stock INTEGER,
      barcode TEXT,
      price REAL,
      image TEXT,
      category_id INTEGER,
      category_name TEXT
    )`
  );

const ensureCategoriesTable = () =>
  executeSql(
    `CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      description TEXT,
      image TEXT
    )`
  );

const ensureClientsTable = () =>
  executeSql(
    `CREATE TABLE IF NOT EXISTS clients (
      id INTEGER PRIMARY KEY,
      name TEXT,
      business TEXT,
      address TEXT,
      phone TEXT,
      email TEXT
    )`
  );

const ensureSalesTable = () =>
  executeSql(
    `CREATE TABLE IF NOT EXISTS sales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      data TEXT,
      status INTEGER
    )`
  );

export const replaceProducts = (products = []) =>
  new Promise((resolve, reject) => {
    db.transaction(
      (tx) => {
        tx.executeSql('DROP TABLE IF EXISTS products');
        tx.executeSql(
          `CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY,
            name TEXT,
            description TEXT,
            stock INTEGER,
            barcode TEXT,
            price REAL,
            image TEXT,
            category_id INTEGER,
            category_name TEXT
          )`
        );
        products.forEach((product) => {
          tx.executeSql(
            `INSERT INTO products
              (id, name, description, stock, barcode, price, image, category_id, category_name)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              product.old_product_id,
              product.name,
              product.description,
              product.stock,
              product.barcode,
              product.price,
              product.image,
              product.category_id,
              product.category ? product.category.name : '',
            ]
          );
        });
      },
      (error) => reject(error),
      () => resolve()
    );
  });

export const getAllProducts = async () => {
  await ensureProductsTable();
  const { rows } = await executeSql('SELECT * FROM products');
  return rows._array;
};

export const getProductsInStock = async (categoryName) => {
  await ensureProductsTable();
  const query = categoryName
    ? 'SELECT * FROM products WHERE category_name = ? AND stock > 0'
    : 'SELECT * FROM products WHERE stock > 0';
  const params = categoryName ? [categoryName] : [];
  const { rows } = await executeSql(query, params);
  return rows._array;
};

export const getProductByBarcode = async (barcode) => {
  await ensureProductsTable();
  const { rows } = await executeSql(
    'SELECT * FROM products WHERE barcode = ?',
    [barcode]
  );
  return rows.length > 0 ? rows.item(0) : null;
};

export const decrementProductsStock = (products = []) =>
  new Promise((resolve, reject) => {
    db.transaction(
      (tx) => {
        products.forEach((product) => {
          const productId = product.id ?? product.product_id;
          const quantity = Number(product.quantity) || 0;
          if (productId == null || quantity <= 0) return;
          tx.executeSql(
            'UPDATE products SET stock = MAX(stock - ?, 0) WHERE id = ?',
            [quantity, productId]
          );
        });
      },
      (error) => reject(error),
      () => resolve()
    );
  });

export const replaceCategories = (categories = []) =>
  new Promise((resolve, reject) => {
    db.transaction(
      (tx) => {
        tx.executeSql('DROP TABLE IF EXISTS categories');
        tx.executeSql(
          `CREATE TABLE IF NOT EXISTS categories (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT,
            description TEXT,
            image TEXT
          )`
        );
        categories.forEach((category) => {
          if (category.id != null) {
            tx.executeSql(
              'INSERT INTO categories (id, name, description, image) VALUES (?, ?, ?, ?)',
              [
                category.id,
                category.name ?? '',
                category.description ?? '',
                category.image ?? '',
              ]
            );
          } else {
            tx.executeSql(
              'INSERT INTO categories (name, description, image) VALUES (?, ?, ?)',
              [
                category.name ?? '',
                category.description ?? '',
                category.image ?? '',
              ]
            );
          }
        });
      },
      (error) => reject(error),
      () => resolve()
    );
  });

export const getCategories = async () => {
  await ensureCategoriesTable();
  const { rows } = await executeSql('SELECT * FROM categories');
  return rows._array;
};

export const replaceClients = (clients = []) =>
  new Promise((resolve, reject) => {
    db.transaction(
      (tx) => {
        tx.executeSql('DROP TABLE IF EXISTS clients');
        tx.executeSql(
          `CREATE TABLE IF NOT EXISTS clients (
            id INTEGER PRIMARY KEY,
            name TEXT,
            business TEXT,
            address TEXT,
            phone TEXT,
            email TEXT
          )`
        );
        clients.forEach((client) => {
          const businessName =
            client.business || client.bussiness || client.store_name || '';
          tx.executeSql(
            'INSERT INTO clients (id, name, business, address, phone, email) VALUES (?, ?, ?, ?, ?, ?)',
            [
              client.id,
              client.name ?? '',
              businessName,
              client.address ?? '',
              client.phone ?? '',
              client.email ?? '',
            ]
          );
        });
      },
      (error) => reject(error),
      () => resolve()
    );
  });

export const getClients = async () => {
  await ensureClientsTable();
  const { rows } = await executeSql('SELECT * FROM clients');
  return rows._array;
};

export const getClientById = async (clientId) => {
  const numericId = Number(clientId);
  if (!Number.isFinite(numericId)) {
    return null;
  }
  await ensureClientsTable();
  const { rows } = await executeSql('SELECT * FROM clients WHERE id = ?', [
    numericId,
  ]);
  return rows.length > 0 ? rows.item(0) : null;
};

export const insertSale = async (saleData, status = 0) => {
  await ensureSalesTable();
  const result = await executeSql(
    'INSERT INTO sales (data, status) VALUES (?, ?)',
    [JSON.stringify(saleData), status]
  );
  return result.insertId;
};

export const getAllSalesParsed = async () => {
  await ensureSalesTable();
  const { rows } = await executeSql('SELECT * FROM sales');
  return rows._array
    .filter((row) => typeof row.data === 'string')
    .map((row) => {
      try {
        const parsed = JSON.parse(row.data);
        return {
          ...parsed,
          id: row.id,
          status: row.status,
        };
      } catch (e) {
        console.error(`Error parsing JSON from row id ${row.id}:`, e);
        return null;
      }
    })
    .filter((item) => item !== null);
};

export const getPendingSalesRaw = async () => {
  await ensureSalesTable();
  const { rows } = await executeSql('SELECT * FROM sales WHERE status = 0');
  return rows._array;
};

export const getActiveSalesRaw = async () => {
  await ensureSalesTable();
  const { rows } = await executeSql(
    'SELECT * FROM sales WHERE status IN (0, 1)'
  );
  return rows._array;
};

export const getPendingSalesCount = async () => {
  await ensureSalesTable();
  const { rows } = await executeSql(
    'SELECT COUNT(*) AS count FROM sales WHERE status = 0'
  );
  return rows.length > 0 ? rows.item(0).count : 0;
};

export const getAllSalesCount = async () => {
  await ensureSalesTable();
  const { rows } = await executeSql('SELECT COUNT(*) AS count FROM sales');
  return rows.length > 0 ? rows.item(0).count : 0;
};

export const updateSaleStatus = async (saleId, status) => {
  await ensureSalesTable();
  const result = await executeSql('UPDATE sales SET status = ? WHERE id = ?', [
    status,
    saleId,
  ]);
  return result.rowsAffected;
};

export const cancelSaleAndRestoreStock = (saleId, products = []) =>
  new Promise((resolve, reject) => {
    let cancelled = false;
    db.transaction(
      (tx) => {
        tx.executeSql(
          'UPDATE sales SET status = 3 WHERE id = ? AND status != 3',
          [saleId],
          (_, { rowsAffected }) => {
            if (rowsAffected > 0) {
              cancelled = true;
              products.forEach((product) => {
                const productId = product.product_id ?? product.id;
                const quantity = Number(product.quantity) || 0;
                if (productId == null || quantity <= 0) return;
                tx.executeSql(
                  'UPDATE products SET stock = stock + ? WHERE id = ?',
                  [quantity, productId]
                );
              });
            }
          }
        );
      },
      (error) => reject(error),
      () => resolve({ cancelled })
    );
  });

export const deleteAllSales = async () => {
  await ensureSalesTable();
  const result = await executeSql('DELETE FROM sales');
  return result.rowsAffected;
};
