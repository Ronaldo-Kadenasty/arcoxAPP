import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import PrinterService from '../services/printerService';
import colors from '../theme/colors';

const PrinterManagerModal = ({ visible, onClose, onConfigUpdated }) => {
  const [config, setConfig] = useState({
    address: null,
    name: null,
    paperWidth: 58,
    mode: 'bluetooth',
  });
  const [isConnected, setIsConnected] = useState(false);
  const [bondedDevices, setBondedDevices] = useState([]);
  const [discoveredDevices, setDiscoveredDevices] = useState([]);
  const [loadingBonded, setLoadingBonded] = useState(false);
  const [discovering, setDiscovering] = useState(false);
  const [connectingAddress, setConnectingAddress] = useState(null);
  const [printingTest, setPrintingTest] = useState(false);

  const nativeAvailable = PrinterService.isNativeBluetoothAvailable();

  const refreshState = async () => {
    const saved = await PrinterService.getConfig();
    setConfig(saved);
    if (onConfigUpdated) onConfigUpdated(saved);

    if (nativeAvailable && saved.address) {
      const connected = await PrinterService.isDeviceConnected(saved.address);
      setIsConnected(connected);
    } else {
      setIsConnected(false);
    }

    if (nativeAvailable && saved.mode === 'bluetooth') {
      loadBondedDevices();
    }
  };

  useEffect(() => {
    if (visible) {
      refreshState();
    } else if (discovering) {
      PrinterService.cancelDiscovery();
      setDiscovering(false);
    }
  }, [visible]);

  useEffect(() => {
    return () => {
      PrinterService.cancelDiscovery();
    };
  }, []);

  const loadBondedDevices = async () => {
    setLoadingBonded(true);
    try {
      const devices = await PrinterService.getBondedDevices();
      setBondedDevices(devices);
    } catch (error) {
      Alert.alert('Bluetooth', error.message || 'No se pudieron listar dispositivos.');
    } finally {
      setLoadingBonded(false);
    }
  };

  const handleDiscover = async () => {
    if (discovering) {
      await PrinterService.cancelDiscovery();
      setDiscovering(false);
      return;
    }

    setDiscovering(true);
    setDiscoveredDevices([]);
    try {
      const found = await PrinterService.discoverDevices();
      setDiscoveredDevices(found);
    } catch (error) {
      Alert.alert('Escaneo Bluetooth', error.message || 'Error al buscar dispositivos.');
    } finally {
      setDiscovering(false);
    }
  };

  const handleConnect = async (device) => {
    setConnectingAddress(device.address);
    try {
      await PrinterService.connectToPrinter(device.address, device.name);
      const updated = await PrinterService.getConfig();
      setConfig(updated);
      setIsConnected(true);
      if (onConfigUpdated) onConfigUpdated(updated);
      Alert.alert('Impresora conectada', `${device.name} quedó configurada como predeterminada.`);
    } catch (error) {
      setIsConnected(false);
      Alert.alert(
        'No se pudo conectar',
        error.message || 'Verifica que la impresora esté encendida y cerca del teléfono.'
      );
    } finally {
      setConnectingAddress(null);
    }
  };

  const handleDisconnect = async () => {
    await PrinterService.disconnectPrinter(config.address);
    setIsConnected(false);
  };

  const handleForgetPrinter = async () => {
    await PrinterService.disconnectPrinter(config.address);
    const updated = await PrinterService.clearSavedPrinter();
    setConfig(updated);
    setIsConnected(false);
    if (onConfigUpdated) onConfigUpdated(updated);
  };

  const handleModeChange = async (mode) => {
    const updated = await PrinterService.saveConfig({ mode });
    setConfig(updated);
    if (onConfigUpdated) onConfigUpdated(updated);
    if (mode === 'bluetooth' && nativeAvailable) {
      loadBondedDevices();
    }
  };

  const handlePaperWidthChange = async (paperWidth) => {
    const updated = await PrinterService.saveConfig({ paperWidth });
    setConfig(updated);
    if (onConfigUpdated) onConfigUpdated(updated);
  };

  const handleTestPrint = async () => {
    setPrintingTest(true);
    try {
      await PrinterService.printTestPage();
      setIsConnected(true);
      Alert.alert('Prueba enviada', 'El ticket de prueba se envió a la impresora.');
    } catch (error) {
      Alert.alert('Error de impresión', error.message || 'No se pudo imprimir la prueba.');
    } finally {
      setPrintingTest(false);
    }
  };

  const renderDeviceRow = (device) => {
    const isCurrent = config.address === device.address;
    const isBusy = connectingAddress === device.address;

    return (
      <View
        key={device.address}
        style={[styles.deviceRow, isCurrent && styles.deviceRowSelected]}
      >
        <View style={styles.deviceInfo}>
          <Text style={styles.deviceName} numberOfLines={1}>
            {device.name}
          </Text>
          <Text style={styles.deviceAddress}>{device.address}</Text>
        </View>
        <TouchableOpacity
          style={[
            styles.connectBtn,
            isCurrent && isConnected && styles.connectedBtn,
          ]}
          disabled={isBusy}
          onPress={() => handleConnect(device)}
        >
          {isBusy ? (
            <ActivityIndicator size="small" color={colors.surface} />
          ) : (
            <Text style={styles.connectBtnText}>
              {isCurrent && isConnected ? 'Conectada' : 'Conectar'}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Impresora Bluetooth</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <MaterialCommunityIcons
              name="close"
              size={26}
              color={colors.surface}
            />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          {/* Selector de modo de impresión */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Modo de impresión</Text>
            <View style={styles.segmentRow}>
              <TouchableOpacity
                style={[
                  styles.segmentBtn,
                  config.mode === 'bluetooth' && styles.segmentBtnActive,
                ]}
                onPress={() => handleModeChange('bluetooth')}
              >
                <MaterialCommunityIcons
                  name="bluetooth"
                  size={18}
                  color={
                    config.mode === 'bluetooth'
                      ? colors.surface
                      : colors.primary
                  }
                />
                <Text
                  style={[
                    styles.segmentText,
                    config.mode === 'bluetooth' && styles.segmentTextActive,
                  ]}
                >
                  Bluetooth interno
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.segmentBtn,
                  config.mode === 'rawbt' && styles.segmentBtnActive,
                ]}
                onPress={() => handleModeChange('rawbt')}
              >
                <MaterialCommunityIcons
                  name="printer-wireless"
                  size={18}
                  color={
                    config.mode === 'rawbt' ? colors.surface : colors.primary
                  }
                />
                <Text
                  style={[
                    styles.segmentText,
                    config.mode === 'rawbt' && styles.segmentTextActive,
                  ]}
                >
                  RawBT (respaldo)
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {!nativeAvailable && config.mode === 'bluetooth' ? (
            <View style={styles.warningCard}>
              <MaterialCommunityIcons
                name="information-outline"
                size={22}
                color={colors.warning}
              />
              <Text style={styles.warningText}>
                Bluetooth nativo requiere un APK compilado en EAS (o Dev Client).
                En Expo Go puedes usar temporalmente el modo RawBT (respaldo).
              </Text>
            </View>
          ) : null}

          {config.mode === 'bluetooth' ? (
            <>
              {/* Impresora guardada */}
              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.sectionTitle}>Impresora predeterminada</Text>
                  <View
                    style={[
                      styles.statusBadge,
                      {
                        backgroundColor: isConnected
                          ? colors.successLight
                          : colors.background,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusBadgeText,
                        {
                          color: isConnected
                            ? colors.success
                            : colors.textMuted,
                        },
                      ]}
                    >
                      {isConnected ? 'Conectada' : 'Desconectada'}
                    </Text>
                  </View>
                </View>

                {config.address ? (
                  <>
                    <Text style={styles.savedName}>{config.name}</Text>
                    <Text style={styles.savedAddress}>{config.address}</Text>

                    <View style={styles.savedActionsRow}>
                      <TouchableOpacity
                        style={styles.actionPrimary}
                        onPress={handleTestPrint}
                        disabled={printingTest}
                      >
                        {printingTest ? (
                          <ActivityIndicator size="small" color={colors.surface} />
                        ) : (
                          <Text style={styles.actionPrimaryText}>
                            Imprimir prueba
                          </Text>
                        )}
                      </TouchableOpacity>

                      {isConnected ? (
                        <TouchableOpacity
                          style={styles.actionOutline}
                          onPress={handleDisconnect}
                        >
                          <Text style={styles.actionOutlineText}>
                            Desconectar
                          </Text>
                        </TouchableOpacity>
                      ) : (
                        <TouchableOpacity
                          style={styles.actionOutline}
                          onPress={() =>
                            handleConnect({
                              address: config.address,
                              name: config.name,
                            })
                          }
                        >
                          <Text style={styles.actionOutlineText}>Conectar</Text>
                        </TouchableOpacity>
                      )}
                    </View>

                    <TouchableOpacity
                      style={styles.forgetBtn}
                      onPress={handleForgetPrinter}
                    >
                      <Text style={styles.forgetBtnText}>
                        Olvidar impresora guardada
                      </Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <Text style={styles.emptyText}>
                    Aún no has seleccionado una impresora. Elige una de la lista
                    de emparejadas abajo.
                  </Text>
                )}
              </View>

              {/* Ancho de papel */}
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Ancho de papel</Text>
                <View style={styles.segmentRow}>
                  {[58, 80].map((width) => (
                    <TouchableOpacity
                      key={width}
                      style={[
                        styles.segmentBtn,
                        config.paperWidth === width && styles.segmentBtnActive,
                      ]}
                      onPress={() => handlePaperWidthChange(width)}
                    >
                      <Text
                        style={[
                          styles.segmentText,
                          config.paperWidth === width &&
                            styles.segmentTextActive,
                        ]}
                      >
                        {width} mm
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Dispositivos emparejados */}
              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.sectionTitle}>
                    Dispositivos emparejados
                  </Text>
                  <TouchableOpacity
                    onPress={loadBondedDevices}
                    disabled={loadingBonded || !nativeAvailable}
                  >
                    {loadingBonded ? (
                      <ActivityIndicator size="small" color={colors.primary} />
                    ) : (
                      <Text style={styles.linkText}>Actualizar</Text>
                    )}
                  </TouchableOpacity>
                </View>

                {bondedDevices.length > 0 ? (
                  bondedDevices.map(renderDeviceRow)
                ) : (
                  <Text style={styles.emptyText}>
                    No hay dispositivos emparejados visibles. Empareja tu
                    impresora en Ajustes de Android o usa el escaneo abajo.
                  </Text>
                )}
              </View>

              {/* Escaneo de dispositivos cercanos */}
              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.sectionTitle}>Dispositivos cercanos</Text>
                  <TouchableOpacity
                    style={styles.scanBtn}
                    onPress={handleDiscover}
                    disabled={!nativeAvailable}
                  >
                    {discovering ? (
                      <ActivityIndicator size="small" color={colors.surface} />
                    ) : (
                      <Text style={styles.scanBtnText}>Buscar</Text>
                    )}
                  </TouchableOpacity>
                </View>

                {discoveredDevices.length > 0 ? (
                  discoveredDevices.map(renderDeviceRow)
                ) : (
                  <Text style={styles.emptyText}>
                    {discovering
                      ? 'Buscando impresoras Bluetooth cercanas...'
                      : 'Pulsa "Buscar" para detectar impresoras encendidas cercanas.'}
                  </Text>
                )}
              </View>
            </>
          ) : (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Modo RawBT activo</Text>
              <Text style={styles.emptyText}>
                Los tickets se enviarán a la aplicación externa RawBT como
                respaldo. Puedes volver a Bluetooth interno en cualquier momento.
              </Text>
            </View>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  headerTitle: {
    color: colors.surface,
    fontSize: 18,
    fontWeight: '700',
  },
  closeBtn: {
    padding: 4,
  },
  content: {
    padding: 14,
    paddingBottom: 32,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  warningCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.warningLight,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.warning,
  },
  warningText: {
    flex: 1,
    fontSize: 13,
    color: colors.text,
    marginLeft: 10,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 6,
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
    marginHorizontal: 3,
  },
  segmentBtnActive: {
    backgroundColor: colors.primary,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
    marginLeft: 6,
  },
  segmentTextActive: {
    color: colors.surface,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  savedName: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
  },
  savedAddress: {
    fontSize: 13,
    color: colors.textMuted,
    marginBottom: 12,
  },
  savedActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  actionPrimary: {
    flex: 1,
    backgroundColor: colors.primary,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    marginRight: 8,
  },
  actionPrimaryText: {
    color: colors.surface,
    fontWeight: '700',
    fontSize: 14,
  },
  actionOutline: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: colors.primary,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  actionOutlineText: {
    color: colors.primary,
    fontWeight: '700',
    fontSize: 14,
  },
  forgetBtn: {
    marginTop: 10,
    alignItems: 'center',
    paddingVertical: 6,
  },
  forgetBtnText: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: '600',
  },
  deviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 8,
    backgroundColor: colors.background,
  },
  deviceRowSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  deviceInfo: {
    flex: 1,
    marginRight: 10,
  },
  deviceName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  deviceAddress: {
    fontSize: 12,
    color: colors.textMuted,
  },
  connectBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    minWidth: 88,
    alignItems: 'center',
  },
  connectedBtn: {
    backgroundColor: colors.success,
  },
  connectBtnText: {
    color: colors.surface,
    fontWeight: '700',
    fontSize: 13,
  },
  scanBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 8,
    minWidth: 74,
    alignItems: 'center',
  },
  scanBtnText: {
    color: colors.surface,
    fontWeight: '700',
    fontSize: 13,
  },
  linkText: {
    color: colors.primary,
    fontWeight: '700',
    fontSize: 14,
  },
  emptyText: {
    fontSize: 14,
    color: colors.textMuted,
  },
});

export default PrinterManagerModal;
