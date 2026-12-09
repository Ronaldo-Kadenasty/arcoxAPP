import createDataContext from './createDataContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api, { authHeaders } from '../services/api';
import {
  replaceProducts,
  replaceCategories,
  replaceClients,
} from '../db/database';

const SESSION_KEYS = [
  'token',
  'timestamp',
  'sellerId',
  'name',
  'udvId',
  'maxDiscount',
  'email',
];

const clearSessionStorage = async () => {
  await AsyncStorage.multiRemove(SESSION_KEYS);
};

const fetchCategories = async (token) => {
  try {
    const response = await api.get('/categories', {
      headers: authHeaders(token),
    });
    await replaceCategories(response.data.data || []);
  } catch (error) {
    console.error(error);
    throw error;
  }
};

const fetchClients = async (token) => {
  try {
    const response = await api.get('/clients', {
      headers: authHeaders(token),
    });
    await replaceClients(response.data.data || []);
  } catch (error) {
    console.error(error);
    throw error;
  }
};

const authReducer = (state, action) => {
  switch (action.type) {
    case 'signout':
      return {
        token: null,
        email: '',
        name: '',
        sellerId: null,
        udvId: null,
        maxDiscount: null,
        errorMessage: '',
        isLoading: false,
      };
    case 'signin':
    case 'signup':
      return {
        ...state,
        name: action.payload.name,
        sellerId: action.payload.sellerId,
        udvId: action.payload.udvId,
        token: action.payload.token,
        maxDiscount: action.payload.maxDiscount,
        email: action.payload.email,
        errorMessage: '',
        isLoading: false,
      };
    case 'restore_token':
      return {
        ...state,
        token: action.payload.token,
        timestamp: action.payload.timestamp,
        name: action.payload.name,
        email: action.payload.email,
        sellerId: action.payload.sellerId,
        udvId: action.payload.udvId,
        maxDiscount: action.payload.maxDiscount,
        errorMessage: '',
        isLoading: false,
      };
    case 'set_loading':
      return { ...state, isLoading: action.payload };
    case 'add_error':
      return { ...state, errorMessage: action.payload, isLoading: false };
    default:
      return state;
  }
};

const signup = (dispatch) => {
  return ({ email, password }) => {
    console.log('Signup');
  };
};

const signin = (dispatch) => {
  return async ({ email, password }) => {
    try {
      const response = await api.post('/login', { email, password });
      const token = response.data.data.token;
      const seller = response.data.data.seller;
      const timestamp = new Date().getTime();

      if (token && seller) {
        await AsyncStorage.multiSet([
          ['token', token],
          ['timestamp', JSON.stringify(timestamp)],
          ['sellerId', String(seller.id)],
          ['name', seller.name ?? ''],
          ['udvId', String(seller.udv.id)],
          ['maxDiscount', String(seller.udv.max_discount_for_products)],
          ['email', email ?? ''],
        ]);

        await replaceProducts(seller.udv.products || []);

        dispatch({
          type: 'signin',
          payload: {
            name: seller.name,
            sellerId: seller.id,
            udvId: seller.udv.id,
            token,
            maxDiscount: seller.udv.max_discount_for_products,
            email,
          },
        });

        await fetchCategories(token);
        await fetchClients(token);
      } else {
        console.error('Received undefined token from the server.');
      }
    } catch (error) {
      let errorMessage = 'Error al iniciar sesión. Verifica tus credenciales.';
      if (error.response && error.response.status === 404) {
        errorMessage =
          'Usuario no encontrado. Verifica tu correo electrónico y contraseña.';
      }
      dispatch({ type: 'add_error', payload: errorMessage });
      throw error;
    }
  };
};

const signout = (dispatch) => {
  return async () => {
    await clearSessionStorage();
    dispatch({ type: 'signout' });
  };
};

const tryLocalSignin = (dispatch) => async () => {
  dispatch({ type: 'set_loading', payload: true });

  try {
    const entries = await AsyncStorage.multiGet(SESSION_KEYS);
    const stored = Object.fromEntries(entries);
    const { token, timestamp, name, email, sellerId, udvId, maxDiscount } =
      stored;
    const currentTime = new Date().getTime();

    if (token && timestamp) {
      const parsedTimestamp = JSON.parse(timestamp);
      const tokenAge = (currentTime - parsedTimestamp) / 1000 / 60 / 60;
      if (tokenAge < 12) {
        dispatch({
          type: 'restore_token',
          payload: {
            token,
            timestamp: parsedTimestamp,
            name: name || '',
            email: email || '',
            sellerId: sellerId ? Number(sellerId) : null,
            udvId: udvId ? Number(udvId) : null,
            maxDiscount: maxDiscount ? Number(maxDiscount) : 0,
          },
        });
      } else {
        await clearSessionStorage();
        dispatch({ type: 'set_loading', payload: false });
      }
    } else {
      dispatch({ type: 'set_loading', payload: false });
    }
  } catch (err) {
    console.error('Error restoring token:', err);
    dispatch({ type: 'set_loading', payload: false });
  }
};

export const { Provider, Context } = createDataContext(
  authReducer,
  { signin, signout, signup, tryLocalSignin },
  {
    token: null,
    email: '',
    name: '',
    sellerId: null,
    udvId: null,
    maxDiscount: null,
    errorMessage: '',
    isLoading: true,
  }
);
