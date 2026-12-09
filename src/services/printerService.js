import {
  Platform,
  PermissionsAndroid,
  NativeModules,
  Linking,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  buildEscPosBase64Chunks,
  extractPlainTextFromTicketUrl,
} from './escposFormatter';

const PRINTER_CONFIG_KEY = '@arcox_printer_config';

const DEFAULT_CONFIG = {
  address: null,
  name: null,
  paperWidth: 58,
  mode: 'bluetooth', // 'bluetooth' | 'rawbt'
};

let cachedBluetoothModule = null;
let isDiscovering = false;

const getBluetoothModule = () => {
  if (Platform.OS !== 'android') {
    return null;
  }
  if (!NativeModules || !NativeModules.RNBluetoothClassic) {
    return null;
  }
  if (!cachedBluetoothModule) {
    try {
      const mod = require('react-native-bluetooth-classic');
      cachedBluetoothModule = mod.default || mod;
    } catch (error) {
      console.warn('react-native-bluetooth-classic no disponible:', error);
      return null;
    }
  }
  return cachedBluetoothModule;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const normalizeDevice = (device) => ({
  name: device?.name || 'Dispositivo sin nombre',
  address: device?.address || device?.id || '',
  bonded: Boolean(device?.bonded),
});

const PrinterService = {
  isNativeBluetoothAvailable() {
    return Boolean(getBluetoothModule());
  },

  async getConfig() {
    try {
      const raw = await AsyncStorage.getItem(PRINTER_CONFIG_KEY);
      if (!raw) return { ...DEFAULT_CONFIG };
      return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
    } catch (error) {
      console.error('Error loading printer config:', error);
      return { ...DEFAULT_CONFIG };
    }
  },

  async saveConfig(partialConfig) {
    const current = await this.getConfig();
    const updated = { ...current, ...partialConfig };
    await AsyncStorage.setItem(PRINTER_CONFIG_KEY, JSON.stringify(updated));
    return updated;
  },

  async clearSavedPrinter() {
    return this.saveConfig({ address: null, name: null });
  },

  async hasPermissions() {
    if (Platform.OS !== 'android') return true;
    try {
      if (Platform.Version >= 31) {
        const [connectOk, scanOk] = await Promise.all([
          PermissionsAndroid.check(
            PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT
          ),
          PermissionsAndroid.check(
            PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN
          ),
        ]);
        return connectOk && scanOk;
      }
      return await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
      );
    } catch (e) {
      return false;
    }
  },

  async requestPermissions() {
    if (Platform.OS !== 'android') return true;

    if (Platform.Version >= 31) {
      const results = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
      ]);

      return (
        results[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT] ===
          PermissionsAndroid.RESULTS.GRANTED &&
        results[PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN] ===
          PermissionsAndroid.RESULTS.GRANTED
      );
    }

    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      {
        title: 'Permiso de Bluetooth',
        message:
          'Arcox Ventas necesita acceso para buscar y conectar impresoras Bluetooth.',
        buttonPositive: 'Permitir',
        buttonNegative: 'Cancelar',
      }
    );

    return granted === PermissionsAndroid.RESULTS.GRANTED;
  },

  async ensureBluetoothReady() {
    const bt = getBluetoothModule();
    if (!bt) {
      throw new Error(
        'Bluetooth nativo no está disponible en Expo Go. Compila un APK/Dev Client o cambia temporalmente a modo RawBT.'
      );
    }

    const granted = await this.requestPermissions();
    if (!granted) {
      throw new Error(
        'Se requieren permisos de Bluetooth para conectar con la impresora.'
      );
    }

    const available = await bt.isBluetoothAvailable();
    if (!available) {
      throw new Error('Este dispositivo no cuenta con soporte Bluetooth.');
    }

    let enabled = await bt.isBluetoothEnabled();
    if (!enabled) {
      try {
        enabled = await bt.requestBluetoothEnabled();
      } catch (e) {
        enabled = false;
      }
    }

    if (!enabled) {
      throw new Error(
        'Activa el Bluetooth del teléfono para conectar la impresora.'
      );
    }

    return bt;
  },

  async getBondedDevices() {
    const bt = await this.ensureBluetoothReady();
    const devices = await bt.getBondedDevices();
    return (devices || []).map(normalizeDevice);
  },

  async discoverDevices() {
    const bt = await this.ensureBluetoothReady();
    isDiscovering = true;
    try {
      const devices = await bt.startDiscovery();
      return (devices || []).map(normalizeDevice);
    } finally {
      isDiscovering = false;
    }
  },

  async cancelDiscovery() {
    if (!isDiscovering) return;
    const bt = getBluetoothModule();
    if (!bt) {
      isDiscovering = false;
      return;
    }
    const permitted = await this.hasPermissions();
    if (!permitted) {
      isDiscovering = false;
      return;
    }
    try {
      await bt.cancelDiscovery();
    } catch (e) {
      // Ignorar si no había escaneo activo
    } finally {
      isDiscovering = false;
    }
  },

  async isDeviceConnected(address) {
    const bt = getBluetoothModule();
    if (!bt || !address) return false;
    try {
      return await bt.isDeviceConnected(address);
    } catch (e) {
      return false;
    }
  },

  async connectToPrinter(address, name) {
    const bt = await this.ensureBluetoothReady();
    if (!address) {
      throw new Error('Selecciona una impresora Bluetooth primero.');
    }

    let device = null;
    try {
      const alreadyConnected = await bt.isDeviceConnected(address);
      if (alreadyConnected) {
        device = await bt.getConnectedDevice(address);
      }
    } catch (e) {
      device = null;
    }

    if (!device) {
      try {
        device = await bt.connectToDevice(address, {
          CONNECTOR_TYPE: 'rfcomm',
          DELIMITER: '\n',
        });
      } catch (primaryError) {
        // Muchas impresoras térmicas portátiles requieren socket RFCOMM inseguro
        device = await bt.connectToDevice(address, {
          CONNECTOR_TYPE: 'rfcomm',
          SECURE_SOCKET: false,
          DELIMITER: '\n',
        });
      }
    }

    await this.saveConfig({
      address,
      name: name || device?.name || 'Impresora Bluetooth',
    });

    return device;
  },

  async disconnectPrinter(address) {
    const bt = getBluetoothModule();
    if (!bt) return;
    const config = await this.getConfig();
    const targetAddress = address || config.address;
    if (!targetAddress) return;

    try {
      await bt.disconnectFromDevice(targetAddress);
    } catch (e) {
      console.warn('Error disconnecting printer:', e);
    }
  },

  async printPlainText(plainText) {
    const config = await this.getConfig();
    if (!config.address) {
      throw new Error(
        'No hay impresora Bluetooth configurada. Ve a Cuenta → Impresora Bluetooth para conectarla.'
      );
    }

    const device = await this.connectToPrinter(config.address, config.name);
    const chunks = buildEscPosBase64Chunks(plainText, {
      feedLines: 4,
      cut: true,
    });

    for (let i = 0; i < chunks.length; i++) {
      await device.write(chunks[i], 'base64');
      if (i < chunks.length - 1) {
        await sleep(25);
      }
    }

    return true;
  },

  async printFromTicketUrl(ticketUrl) {
    if (!ticketUrl) {
      throw new Error('No hay ticket disponible para imprimir.');
    }

    const config = await this.getConfig();

    // Respaldo seleccionable por configuración sin recompilar el APK
    if (config.mode === 'rawbt') {
      await Linking.openURL(ticketUrl);
      return { mode: 'rawbt' };
    }

    const plainText = extractPlainTextFromTicketUrl(ticketUrl);
    await this.printPlainText(plainText);
    return { mode: 'bluetooth' };
  },

  async printTestPage() {
    const config = await this.getConfig();
    const lineWidth = config.paperWidth === 80 ? 42 : 32;
    const sep = '='.repeat(lineWidth);
    const text = [
      'DISTRIBUIDORA ARCOX',
      'Prueba de Impresion Bluetooth',
      sep,
      `Impresora: ${config.name || 'Desconocida'}`,
      `MAC: ${config.address || '-'}`,
      `Fecha: ${new Date().toLocaleString()}`,
      `Papel: ${config.paperWidth} mm`,
      sep,
      'Acentos: áéíóú ÁÉÍÓÚ ñÑ ¡¿',
      'Total prueba: $123.45',
      sep,
      'Conexion exitosa!',
    ].join('\n');

    return this.printPlainText(text);
  },
};

export default PrinterService;
