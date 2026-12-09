import React, { useContext, useEffect, useState } from 'react';
import {
  View,
  TextInput,
  Text,
  StyleSheet,
  Alert,
  Linking,
  ScrollView,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AppButton from '../components/ui/AppButton';
import AppCard from '../components/ui/AppCard';
import colors from '../theme/colors';
import { Context as AuthContext } from '../context/AuthContext';
import { processSales } from '../services/sellerService';
import { ProductsContext } from '../context/ProductsContext';
import TicketService from '../services/ticketService';
import PrinterService from '../services/printerService';
import PrinterManagerModal from '../components/PrinterManagerModal';
import {
  getAllProducts,
  getAllSalesParsed,
  getPendingSalesRaw,
  getPendingSalesCount,
} from '../db/database';

const AccountScreen = ({ navigation }) => {
  const { state, signout } = useContext(AuthContext);
  const [salesCount, setSalesCount] = useState([]);
  const [cartItems, setCartItems] = useState([]);
  const [cartItems2, setCartItems2] = useState([]);
  const [expensesValue, setExpensesValue] = useState('');
  const [products, setProducts] = useState([]);
  const { soldProducts, addSoldProduct, removeSoldProduct, clearSoldProducts } = useContext(ProductsContext);
  const [closedDayButton, setClosedDayButton] = useState(false);
  const [localTicketRestockUrl, setLocalTicketRestockUrl] = useState('');
  const [localTicketCutUrl, setLocalTicketCutUrl] = useState('');
  const [showPrinterModal, setShowPrinterModal] = useState(false);
  const [printerConfig, setPrinterConfig] = useState({
    address: null,
    name: null,
    paperWidth: 58,
    mode: 'bluetooth',
  });

  const loadPrinterConfig = async () => {
    const cfg = await PrinterService.getConfig();
    setPrinterConfig(cfg);
  };

  useEffect(() => {
    fetchSalesCount();
    fetchSales();
    fetchSalesFull();
    loadProducts();
    loadPrinterConfig();
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      fetchSalesCount();
      fetchSales();
      fetchSalesFull();
      loadProducts();
      loadPrinterConfig();
    }, [])
  );

  const loadProducts = async () => {
    try {
      const items = await getAllProducts();
      setProducts(items);
    } catch (error) {
      console.error('Error loading products:', error);
    }
  };

  const calculateTotal = () => {
    let total = 0;
    cartItems.forEach((item) => {
      total += JSON.parse(item.data).total;
    });
    return total.toFixed(2);
  };
  const calculateTotalCanceled = () => {
    let total = 0;
    cartItems2.forEach((item) => {
      //const parsed = JSON.parse(item.data);
      if (item.status == 3) {
        total += item.total;
      }
    });
    return total.toFixed(2);
  };

  const handleSell = async () => {
    if (expensesValue === '') {
      Alert.alert('Gastos requeridos', 'Ingrese sus gastos antes de cerrar el día.');
      return;
    }

    try {
      const result = await processSales(state.token);

      if (result.failed > 0 && result.synced === 0) {
        Alert.alert(
          'Error de sincronización',
          `No se pudieron enviar las ventas (${result.failed} pendientes). Verifica tu conexión a Internet e intenta nuevamente.`
        );
        await fetchSalesCount();
        await fetchSales();
        await fetchSalesFull();
        return;
      }

      if (result.failed > 0) {
        Alert.alert(
          'Sincronización parcial',
          `Se enviaron ${result.synced} de ${result.total} ventas. ${result.failed} quedaron pendientes por error de conexión.`
        );
      } else {
        Alert.alert(
          'Día Cerrado',
          result.total > 0
            ? `Se sincronizaron ${result.synced} ventas correctamente.`
            : 'No había ventas pendientes por enviar.'
        );
      }

      await handlePrintCorte();

      await fetchSalesCount();
      await fetchSales();
      await fetchSalesFull();
      setExpensesValue('');

      await handleRestock();
    } catch (error) {
      console.error('Error closing day:', error);
      Alert.alert('Error', 'Ocurrió un error al cerrar el día. Intenta nuevamente.');
    }
  };

  const printViaService = async (ticketUrl) => {
    try {
      await PrinterService.printFromTicketUrl(ticketUrl);
    } catch (err) {
      console.error('Error printing ticket:', err);
      Alert.alert(
        'Error de impresión',
        err.message || 'No se pudo imprimir el ticket.',
        [
          {
            text: 'Configurar impresora',
            onPress: () => setShowPrinterModal(true),
          },
          { text: 'Cerrar', style: 'cancel' },
        ]
      );
    }
  };

  const handlePrintResurtido = async () => {
    const ticketUrl = TicketService.generateTicket('resurtido', cartItems2);
    setLocalTicketRestockUrl(ticketUrl);
    await printViaService(ticketUrl);
    // Respaldo RawBT anterior:
    // Linking.openURL(ticketUrl)
    //   .catch(err => console.error("Failed to open URL:", err));
  };
  const handlePrintReporteVentas = async () => {
    const ticketUrl = TicketService.generateReportTicket(state.name, cartItems2, +calculateTotal(), +expensesValue, +(calculateTotal() - expensesValue),+calculateTotalCanceled());
    setLocalTicketCutUrl(ticketUrl);
    await printViaService(ticketUrl);
    // Respaldo RawBT anterior:
    // Linking.openURL(ticketUrl)
    //   .catch(err => console.error("Failed to open URL:", err));
  };
  const handlePrintReporteDescuentos = async () => {
    const ticketUrl = TicketService.generateReportDiscountsTicket(state.name, cartItems2, +calculateTotal(), +expensesValue, +(calculateTotal() - expensesValue));
    setLocalTicketCutUrl(ticketUrl);
    await printViaService(ticketUrl);
    // Respaldo RawBT anterior:
    // Linking.openURL(ticketUrl)
    //   .catch(err => console.error("Failed to open URL:", err));
  };
  const handlePrintCorte = async () => {
    const ticketUrl = TicketService.generateCorteCajaTicket(state.name, cartItems, +calculateTotal(), +expensesValue, +(calculateTotal() - expensesValue));
    setLocalTicketCutUrl(ticketUrl);
    await printViaService(ticketUrl);
    // Respaldo RawBT anterior:
    // Linking.openURL(ticketUrl)
    //   .catch(err => console.error("Failed to open URL:", err));
  };

  const handleRestock = async () => {
    await handlePrintResurtido();
  };
  const fetchSalesFull = async () => {
    try {
      const parsedSales = await getAllSalesParsed();
      setCartItems2(parsedSales);
    } catch (error) {
      console.error('Error processing sales:', error);
    }
  };
  const fetchSales = async () => {
    try {
      const sales = await getPendingSalesRaw();
      setCartItems(sales);
    } catch (error) {
      console.error('Error processing sales:', error);
    }
  };

  const fetchSalesCount = async () => {
    try {
      const count = await getPendingSalesCount();
      setSalesCount(count);
    } catch (error) {
      console.error('Error fetching sales count:', error);
    }
  };

  const signoutFunc = async () => {
    //console.log(state)
    if (salesCount >= 1) {
      alert(`Primero debe cerrar las ventas del día`);
    }
    else {
      signout()
    }
  }

  const handleSetClosedDayTrue = () => {
    console.log("Si cerro sesión")
  };

  const handleSetClosedDayFalse = () => {
    if (localTicketRestockUrl && localTicketCutUrl) {
      Linking.openURL(localTicketRestockUrl)
        .catch(err => console.error("Failed to open URL:", err));

      Linking.openURL(localTicketCutUrl)
        .catch(err => console.error("Failed to open URL:", err));
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.headerContainer}>
        <Text style={styles.headerText}>Mi Cuenta</Text>
        <Text style={styles.subheaderText}>{state.name}</Text>
        <Text style={styles.emailText}>{state.email}</Text>
      </View>

      <View style={styles.section}>
        <AppButton
          title="Cerrar Día"
          type="solid"
          onPress={handleSell}
          containerStyle={styles.actionButton}
          icon={
            <MaterialCommunityIcons
              name="calendar-check"
              size={22}
              color={colors.surface}
            />
          }
          iconRight
        />
      </View>

      <View style={styles.subHeaderContainer}>
        <Text style={styles.subHeaderText}>Mi UDV</Text>
      </View>

      <View style={styles.expensesRow}>
        <Text style={styles.expensesLabel}>Gastos ($):</Text>
        <TextInput
          style={styles.expensesInput}
          placeholder="Ingrese sus Gastos"
          keyboardType="numeric"
          placeholderTextColor={colors.textMuted}
          value={expensesValue}
          onChangeText={(value) => setExpensesValue(value)}
        />
      </View>

      <AppCard title="Ventas Pendientes">
        <Text style={styles.salesCountText}>{salesCount}</Text>
      </AppCard>

      <View style={styles.actionsGroup}>
        <AppButton
          title={
            printerConfig.mode === 'rawbt'
              ? 'Impresora (Modo RawBT)'
              : printerConfig.name
              ? `Impresora: ${printerConfig.name}`
              : 'Impresora Bluetooth'
          }
          type="outline"
          onPress={() => setShowPrinterModal(true)}
          containerStyle={styles.actionButton}
          icon={
            <MaterialCommunityIcons
              name="bluetooth"
              size={22}
              color={colors.primary}
            />
          }
        />
        <AppButton
          title="Administrar Reportes"
          type="outline"
          onPress={() => navigation.navigate('AdminReports')}
          containerStyle={styles.actionButton}
          icon={
            <MaterialCommunityIcons
              name="lock"
              size={22}
              color={colors.primary}
            />
          }
        />
        <AppButton
          title="Ticket Resurtido"
          type="outline"
          onPress={handlePrintResurtido}
          containerStyle={styles.actionButton}
          icon={
            <MaterialCommunityIcons
              name="printer"
              size={22}
              color={colors.primary}
            />
          }
        />
      </View>

      {showPrinterModal ? (
        <PrinterManagerModal
          visible={showPrinterModal}
          onClose={() => setShowPrinterModal(false)}
          onConfigUpdated={setPrinterConfig}
        />
      ) : null}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingBottom: 32,
  },
  headerContainer: {
    backgroundColor: colors.primary,
    paddingVertical: 22,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    color: colors.surface,
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 4,
  },
  subheaderText: {
    color: colors.surface,
    fontSize: 16,
    fontWeight: '600',
  },
  emailText: {
    color: colors.primarySubtleText,
    fontSize: 14,
    marginTop: 2,
  },
  subHeaderContainer: {
    backgroundColor: colors.primaryLight,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  subHeaderText: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: '700',
  },
  section: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  actionsGroup: {
    paddingHorizontal: 16,
    marginTop: 8,
  },
  actionButton: {
    marginVertical: 6,
  },
  expensesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    marginHorizontal: 16,
    marginTop: 14,
    marginBottom: 6,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  expensesLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginRight: 12,
  },
  expensesInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 16,
    color: colors.text,
    backgroundColor: colors.background,
  },
  salesCountText: {
    fontSize: 32,
    fontWeight: '700',
    color: colors.primary,
    textAlign: 'center',
    marginVertical: 8,
  },
});

export default AccountScreen;
