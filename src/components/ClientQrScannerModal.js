import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Camera, CameraType } from 'expo-camera';
import NetInfo from '@react-native-community/netinfo';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { getClientById } from '../db/database';
import { parseClientIdFromQr, syncClients } from '../services/clientService';
import colors from '../theme/colors';

const ClientQrScannerModal = ({
  visible,
  token,
  onClose,
  onSelectClient,
  onClientsSynced,
  onFallbackToSearch,
}) => {
  const [permission, requestPermission] = Camera.useCameraPermissions();
  const [isLookingUp, setIsLookingUp] = useState(false);
  const processingRef = useRef(false);

  useEffect(() => {
    if (visible) {
      processingRef.current = false;
      setIsLookingUp(false);
      if (permission && !permission.granted && permission.canAskAgain) {
        requestPermission();
      }
    }
  }, [visible]);

  const handleBarCodeScanned = async ({ data }) => {
    if (processingRef.current) return;
    processingRef.current = true;
    setIsLookingUp(true);

    try {
      const clientId = parseClientIdFromQr(data);
      if (!clientId) {
        Alert.alert(
          'Código QR no reconocido',
          'Este QR no corresponde a un identificador de cliente válido.',
          [
            {
              text: 'Buscar manual',
              onPress: () => {
                onClose();
                if (onFallbackToSearch) onFallbackToSearch();
              },
            },
            {
              text: 'Reintentar',
              onPress: () => {
                processingRef.current = false;
                setIsLookingUp(false);
              },
            },
          ]
        );
        return;
      }

      let client = await getClientById(clientId);

      // Si no está en SQLite local (ej. cliente recién creado hoy), refresca desde el servidor si hay red
      if (!client && token) {
        try {
          const netState = await NetInfo.fetch();
          if (netState.isConnected) {
            const refreshed = await syncClients(token);
            if (onClientsSynced) onClientsSynced(refreshed);
            client = await getClientById(clientId);
          }
        } catch (syncError) {
          console.error('Error syncing clients after QR miss:', syncError);
        }
      }

      if (client) {
        onSelectClient(client);
        onClose();
      } else {
        Alert.alert(
          'Cliente no encontrado',
          `No se encontró ningún cliente con el ID #${clientId}.`,
          [
            {
              text: 'Buscar manual',
              onPress: () => {
                onClose();
                if (onFallbackToSearch) onFallbackToSearch();
              },
            },
            {
              text: 'Reintentar',
              onPress: () => {
                processingRef.current = false;
                setIsLookingUp(false);
              },
            },
          ]
        );
      }
    } catch (error) {
      console.error('Error scanning client QR:', error);
      Alert.alert('Error', 'No se pudo procesar el código QR.', [
        {
          text: 'Reintentar',
          onPress: () => {
            processingRef.current = false;
            setIsLookingUp(false);
          },
        },
      ]);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Escanear QR de Cliente</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <MaterialCommunityIcons
              name="close"
              size={26}
              color={colors.surface}
            />
          </TouchableOpacity>
        </View>

        {!permission ? (
          <View style={styles.centered}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.messageText}>Solicitando permiso de cámara...</Text>
          </View>
        ) : !permission.granted ? (
          <View style={styles.centered}>
            <MaterialCommunityIcons
              name="camera-off"
              size={48}
              color={colors.textMuted}
            />
            <Text style={styles.messageText}>
              Se necesita acceso a la cámara para escanear el QR del cliente.
            </Text>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={requestPermission}
            >
              <Text style={styles.primaryBtnText}>Permitir Cámara</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={() => {
                onClose();
                if (onFallbackToSearch) onFallbackToSearch();
              }}
            >
              <Text style={styles.secondaryBtnText}>Buscar cliente manualmente</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.cameraWrapper}>
            <Camera
              style={StyleSheet.absoluteFillObject}
              type={CameraType.back}
              onBarCodeScanned={isLookingUp ? undefined : handleBarCodeScanned}
            />
            <View style={styles.overlay}>
              <View style={styles.scanFrame} />
              <Text style={styles.hintText}>
                {isLookingUp
                  ? 'Identificando cliente...'
                  : 'Apunta al código QR del cliente'}
              </Text>
              {isLookingUp ? (
                <ActivityIndicator
                  size="small"
                  color={colors.surface}
                  style={styles.loader}
                />
              ) : null}
            </View>
          </View>
        )}

        <View style={styles.footer}>
          <TouchableOpacity
            style={styles.footerSecondaryBtn}
            onPress={() => {
              onClose();
              if (onFallbackToSearch) onFallbackToSearch();
            }}
          >
            <MaterialCommunityIcons
              name="magnify"
              size={20}
              color={colors.primary}
            />
            <Text style={styles.footerSecondaryText}>Buscar por nombre</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.footerCloseBtn} onPress={onClose}>
            <Text style={styles.footerCloseText}>Cancelar</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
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
  centered: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  messageText: {
    fontSize: 16,
    color: colors.text,
    textAlign: 'center',
    marginVertical: 16,
  },
  primaryBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 10,
    marginBottom: 12,
  },
  primaryBtnText: {
    color: colors.surface,
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  secondaryBtnText: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: '600',
  },
  cameraWrapper: {
    flex: 1,
    position: 'relative',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  scanFrame: {
    width: 240,
    height: 240,
    borderWidth: 3,
    borderColor: '#38BDF8',
    borderRadius: 16,
    backgroundColor: 'transparent',
  },
  hintText: {
    color: colors.surface,
    fontSize: 16,
    fontWeight: '600',
    marginTop: 20,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  loader: {
    marginTop: 12,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    padding: 14,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  footerSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  footerSecondaryText: {
    color: colors.primary,
    fontWeight: '700',
    fontSize: 15,
    marginLeft: 6,
  },
  footerCloseBtn: {
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 10,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  footerCloseText: {
    color: colors.text,
    fontWeight: '700',
    fontSize: 15,
  },
});

export default ClientQrScannerModal;
