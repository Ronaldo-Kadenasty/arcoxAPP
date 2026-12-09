import React, { useMemo, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  matchesClientQuery,
  syncClients,
} from '../services/clientService';
import colors from '../theme/colors';

const ClientPickerModal = ({
  visible,
  clients,
  selectedClient,
  token,
  onClose,
  onSelectClient,
  onClientsSynced,
}) => {
  const [query, setQuery] = useState('');
  const [syncing, setSyncing] = useState(false);

  const filteredClients = useMemo(() => {
    return (clients || []).filter((client) => matchesClientQuery(client, query));
  }, [clients, query]);

  const handleRefresh = async () => {
    if (!token) return;
    try {
      const netState = await NetInfo.fetch();
      if (!netState.isConnected) {
        Alert.alert(
          'Sin conexión',
          'No hay conexión a Internet. Mostrando clientes guardados localmente.'
        );
        return;
      }
      setSyncing(true);
      const updated = await syncClients(token);
      if (onClientsSynced) onClientsSynced(updated);
    } catch (error) {
      console.error('Error refreshing clients:', error);
      Alert.alert('Error', 'No se pudo actualizar la lista de clientes.');
    } finally {
      setSyncing(false);
    }
  };

  const handleSelect = (client) => {
    setQuery('');
    onSelectClient(client);
    onClose();
  };

  const renderClientRow = ({ item }) => {
    const business = (item.business || item.bussiness || '').trim();
    const isSelected = selectedClient && selectedClient.id === item.id;
    const primaryTitle = business || item.name || `Cliente #${item.id}`;
    const secondaryName = business && item.name ? item.name : null;

    return (
      <TouchableOpacity
        style={[styles.clientRow, isSelected && styles.clientRowSelected]}
        activeOpacity={0.75}
        onPress={() => handleSelect(item)}
      >
        <View style={styles.clientInfo}>
          <View style={styles.titleRow}>
            <Text style={styles.clientTitle} numberOfLines={1}>
              {primaryTitle}
            </Text>
            <Text style={styles.clientIdBadge}>#{item.id}</Text>
          </View>
          {secondaryName ? (
            <Text style={styles.clientSubtext} numberOfLines={1}>
              {secondaryName}
            </Text>
          ) : null}
          {item.phone || item.address ? (
            <Text style={styles.clientMeta} numberOfLines={1}>
              {[item.phone, item.address].filter(Boolean).join(' • ')}
            </Text>
          ) : null}
        </View>
        <MaterialCommunityIcons
          name={isSelected ? 'check-circle' : 'chevron-right'}
          size={22}
          color={isSelected ? colors.primary : colors.textMuted}
        />
      </TouchableOpacity>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Seleccionar Cliente</Text>
          <View style={styles.headerActions}>
            <TouchableOpacity
              onPress={handleRefresh}
              disabled={syncing}
              style={styles.refreshBtn}
            >
              {syncing ? (
                <ActivityIndicator size="small" color={colors.surface} />
              ) : (
                <MaterialCommunityIcons
                  name="refresh"
                  size={22}
                  color={colors.surface}
                />
              )}
            </TouchableOpacity>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <MaterialCommunityIcons
                name="close"
                size={26}
                color={colors.surface}
              />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.searchContainer}>
          <MaterialCommunityIcons
            name="magnify"
            size={22}
            color={colors.textMuted}
            style={styles.searchIcon}
          />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar por tienda, nombre, tel o ID..."
            placeholderTextColor={colors.textMuted}
            value={query}
            onChangeText={setQuery}
            autoFocus={true}
          />
          {query.length > 0 ? (
            <TouchableOpacity onPress={() => setQuery('')}>
              <MaterialCommunityIcons
                name="close-circle"
                size={20}
                color={colors.textMuted}
              />
            </TouchableOpacity>
          ) : null}
        </View>

        <TouchableOpacity
          style={[
            styles.anonymousRow,
            !selectedClient && styles.clientRowSelected,
          ]}
          onPress={() => handleSelect(null)}
        >
          <View style={styles.anonymousLeft}>
            <MaterialCommunityIcons
              name="account-off-outline"
              size={22}
              color={colors.textMuted}
            />
            <Text style={styles.anonymousText}>
              Venta anónima (Público general)
            </Text>
          </View>
          {!selectedClient ? (
            <MaterialCommunityIcons
              name="check-circle"
              size={22}
              color={colors.primary}
            />
          ) : null}
        </TouchableOpacity>

        <FlatList
          data={filteredClients}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderClientRow}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              No se encontraron clientes con ese criterio.
            </Text>
          }
        />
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  refreshBtn: {
    padding: 6,
    marginRight: 8,
  },
  closeBtn: {
    padding: 4,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    margin: 12,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: colors.text,
    paddingVertical: 10,
  },
  anonymousRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    marginHorizontal: 12,
    marginBottom: 8,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  anonymousLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  anonymousText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
    marginLeft: 10,
  },
  listContent: {
    paddingHorizontal: 12,
    paddingBottom: 24,
  },
  clientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    padding: 12,
    marginBottom: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  clientRowSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  clientInfo: {
    flex: 1,
    marginRight: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  clientTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  clientIdBadge: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    marginLeft: 8,
  },
  clientSubtext: {
    fontSize: 14,
    color: colors.text,
    marginTop: 2,
  },
  clientMeta: {
    fontSize: 13,
    color: colors.textMuted,
    marginTop: 2,
  },
  emptyText: {
    textAlign: 'center',
    color: colors.textMuted,
    fontSize: 15,
    marginTop: 32,
  },
});

export default ClientPickerModal;
