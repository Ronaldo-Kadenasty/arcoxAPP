import AsyncStorage from '@react-native-async-storage/async-storage';
import api, { authHeaders } from './api';
import {
  insertSale,
  decrementProductsStock,
  getPendingSalesRaw,
  updateSaleStatus,
  deleteAllSales,
} from '../db/database';

const deleteAllRecords = async () => {
  try {
    const rowsDeleted = await deleteAllSales();
    console.log(`Deleted ${rowsDeleted} records from sales.`);
    return rowsDeleted;
  } catch (error) {
    console.error('Error deleting records:', error);
    throw error;
  }
};

const processSales = async (token) => {
  const summary = { total: 0, synced: 0, failed: 0 };

  try {
    const sales = await getPendingSalesRaw();
    summary.total = sales.length;

    for (const sale of sales) {
      const { id, data } = sale;
      const parsedSale = JSON.parse(data);

      try {
        // TODO: Confirmar con el backend el valor definitivo para `sales.status` en POST /api/sale.
        // Temporalmente se envía 1 porque Laravel convierte "" a null y MySQL rechaza NULL en `status`.
        const payload = {
          ...parsedSale,
          status:
            parsedSale.status !== undefined &&
            parsedSale.status !== null &&
            parsedSale.status !== ''
              ? parsedSale.status
              : 1,
        };
        await api.post('/sale', payload, {
          headers: authHeaders(token),
        });
        await updateSaleStatus(id, 1);
        summary.synced += 1;
      } catch (error) {
        summary.failed += 1;
        const details = {
          id,
          url: error.config?.baseURL
            ? `${error.config.baseURL}${error.config.url}`
            : error.config?.url,
          status: error.response?.status,
          responseData: error.response?.data,
          sale_code: parsedSale.sale_code,
          seller_id: parsedSale.seller_id,
          udv_id: parsedSale.udv_id,
          productsCount: parsedSale.products?.length,
        };
        console.log('SELL ERROR DETAIL:', JSON.stringify(details));
        console.error(`POST request not successful on SELL (id ${id}):`, error.message);
      }
    }
  } catch (error) {
    console.error('Error processing sales:', error);
    throw error;
  }

  return summary;
};

const generateSaleCode = async (sellerId) => {
  const now = new Date();
  const datePart = `${now.getFullYear().toString().slice(-2)}${(
    now.getMonth() + 1
  )
    .toString()
    .padStart(2, '0')}${now.getDate().toString().padStart(2, '0')}`; // YYMMDD

  const key = `sale_counter_s${sellerId}_${datePart}`;
  let counter = 0;

  try {
    const storedValue = await AsyncStorage.getItem(key);
    counter = storedValue ? parseInt(storedValue, 10) : 0;
    counter += 1;
    await AsyncStorage.setItem(key, counter.toString());
  } catch (error) {
    console.error('Error accessing sale counter in AsyncStorage', error);
  }

  const counterPart = counter.toString().padStart(3, '0');
  return `V${sellerId}-${datePart}-${counterPart}`;
};

const sellProductsService = async (
  products,
  sellerId,
  udvId,
  cashr,
  changer,
  token,
  client
) => {
  const data = {
    sale_code: await generateSaleCode(sellerId),
    total_before_discounts: products.reduce(
      (acc, product) => acc + product.price * product.quantity,
      0
    ),
    total: products.reduce(
      (acc, product) =>
        acc +
        (product.price - (product.discount ? product.discount : 0)) *
          product.quantity,
      0
    ),
    items: products.length,
    cash: cashr,
    change: changer,
    discount_for_products: 0,
    give_away: false,
    discount_for_gift_products: 0,
    discount_for_purchase_quantity: 0,
    gift_products: 0,
    client_id: null,
    seller_id: sellerId,
    udv_id: udvId,
    // TODO: Confirmar con el backend el valor definitivo para `sales.status` en POST /api/sale.
    status: 1,
    products: products.map((product) => ({
      price: product.price - (product.discount ? product.discount : 0),
      quantity: product.quantity,
      product_id: product.id,
      product_name: product.name,
      discount: product.discount ? product.discount : 0,
    })),
  };

  await insertSale(data, 0);
  await decrementProductsStock(products);

  return data.sale_code;
};

export { sellProductsService, processSales, deleteAllRecords };
