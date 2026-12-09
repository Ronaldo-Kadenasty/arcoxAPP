import {sellProductsService} from './sellerService';
import updateUdvProductsService from './updateUdvProductsService';

const sellAndUdvProductsService = async (products, sellerId, udvId, cashr, changer, token, clientId = null) => {
  try {
    const saleResponse = await sellProductsService(products, sellerId, udvId, cashr, changer, token, clientId);

    console.log('en el midle');
    console.log(saleResponse)
   // const udvResponse = await updateUdvProductsService(udvId, products, token);
    //return { saleResponse, udvResponse };
    return { saleResponse};

  } catch (error) {
    console.error(error);
    throw error;
  }
};

export default sellAndUdvProductsService;