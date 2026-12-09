import React, { useState, useEffect, useContext } from 'react';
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
import TicketService from '../services/ticketService';
import PrinterService from '../services/printerService';
import PrinterManagerModal from '../components/PrinterManagerModal';
import { Context as AuthContext } from '../context/AuthContext';
import { ProductsContext } from '../context/ProductsContext';
import { deleteAllRecords } from '../services/sellerService';
import {
  getAllSalesParsed,
  getActiveSalesRaw,
  getAllSalesCount,
} from '../db/database';

const AdminReports = () => {
  const { state,signout } = useContext(AuthContext);
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [salesCount, setSalesCount] = useState([]);
  const [cartItems, setCartItems] = useState([]);
  const [cartItems2, setCartItems2] = useState([]);
  const [expensesValue, setExpensesValue] = useState('');
  const [localTicketRestockUrl, setLocalTicketRestockUrl] = useState('');
  const [localTicketCutUrl, setLocalTicketCutUrl] = useState('');
  const [showPrinterModal, setShowPrinterModal] = useState(false);
  const { soldProducts, addSoldProduct, removeSoldProduct, clearSoldProducts } = useContext(ProductsContext);
  useEffect(() => {
    if (authenticated) {
      fetchSalesCount();
      fetchSales();
      fetchSalesFull();
    }
  }, [authenticated]);

  useFocusEffect(
    React.useCallback(() => {
      if (authenticated) {
        fetchSalesCount();
        fetchSales();
        fetchSalesFull();
      }
    }, [authenticated])
  );

  const authenticate = () => {
    if (password === 'admin') {
      setAuthenticated(true);
      setPassword('');
    } else {
      Alert.alert('Contraseña incorrecta');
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
      if (item.status == 3) {
        total += item.total;
      }
    });
    return total.toFixed(2);
  };

  const printViaService = async (ticketUrl) => {
    try {
      await PrinterService.printFromTicketUrl(ticketUrl);
    } catch (err) {
      console.error('Error printing report ticket:', err);
      Alert.alert(
        'Error de impresión',
        err.message || 'No se pudo imprimir el reporte.',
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
    // Linking.openURL(ticketUrl).catch(err => console.error('Failed to open URL:', err));
  };

  const handlePrintReporteVentas = async () => {
    const ticketUrl = TicketService.generateReportTicket(state.name, cartItems2, +calculateTotal(), +expensesValue, +(calculateTotal() - expensesValue), +calculateTotalCanceled());
    setLocalTicketCutUrl(ticketUrl);
    await printViaService(ticketUrl);
    // Respaldo RawBT anterior:
    // Linking.openURL(ticketUrl).catch(err => console.error('Failed to open URL:', err));
  };

  const handlePrintReporteDescuentos = async () => {
    const ticketUrl = TicketService.generateReportDiscountsTicket(state.name, cartItems2, +calculateTotal(), +expensesValue, +(calculateTotal() - expensesValue));
    setLocalTicketCutUrl(ticketUrl);
    await printViaService(ticketUrl);
    // Respaldo RawBT anterior:
    // Linking.openURL(ticketUrl).catch(err => console.error('Failed to open URL:', err));
  };

  const handleSetClosedDayFalse = () => {
    if (localTicketRestockUrl && localTicketCutUrl) {
      Linking.openURL(localTicketRestockUrl).catch(err => console.error('Failed to open URL:', err));
      Linking.openURL(localTicketCutUrl).catch(err => console.error('Failed to open URL:', err));
    }
  };
  const signoutFunc = async () => {
    try {
      await deleteAllRecords();
      clearSoldProducts();
      await signout();
    } catch (error) {
      console.error('Error signing out:', error);
      Alert.alert('Error', 'No se pudo cerrar la sesión correctamente.');
    }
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
      const sales = await getActiveSalesRaw();
      setCartItems(sales);
    } catch (error) {
      console.error('Error processing sales:', error);
    }
  };

  const fetchSalesCount = async () => {
    try {
      const count = await getAllSalesCount();
      setSalesCount(count);
    } catch (error) {
      console.error('Error fetching sales count:', error);
    }
  };

  if (!authenticated) {
    return (
      <View style={styles.authContainer}>
        <View style={styles.authCard}>
          <MaterialCommunityIcons
            name="shield-lock-outline"
            size={44}
            color={colors.primary}
            style={styles.authIcon}
          />
          <Text style={styles.authTitle}>Acceso Administrador</Text>
          <TextInput
            placeholder="Contraseña"
            placeholderTextColor={colors.textMuted}
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            style={styles.input}
          />
          <AppButton
            title="Ingresar"
            onPress={authenticate}
            containerStyle={styles.authButton}
          />
        </View>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.headerContainer}>
        <Text style={styles.headerText}>Reportes</Text>
      </View>

      <View style={styles.section}>
        <AppButton
          title="Cerrar Sesión"
          type="solid"
          onPress={signoutFunc}
          containerStyle={styles.button}
          titleStyle={styles.signoutButtonTitle}
          icon={
            <MaterialCommunityIcons
              name="logout"
              size={22}
              color={colors.surface}
            />
          }
          buttonStyle={styles.signoutButton}
          loading={state.isLoading}
          loadingStyle={styles.loadingStyle}
        />
      </View>

      <AppCard title="Total de Ventas">
        <Text style={styles.salesCountText}>{salesCount}</Text>
      </AppCard>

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

      <View style={styles.section}>
        <AppButton
          title="Ticket Resurtido"
          type="outline"
          onPress={handlePrintResurtido}
          containerStyle={styles.button}
          icon={
            <MaterialCommunityIcons
              name="printer"
              size={22}
              color={colors.primary}
            />
          }
        />

        <AppButton
          title="Reporte de Ventas"
          type="outline"
          onPress={handlePrintReporteVentas}
          containerStyle={styles.button}
          icon={
            <MaterialCommunityIcons
              name="printer"
              size={22}
              color={colors.primary}
            />
          }
        />

        <AppButton
          title="Reporte de Descuentos"
          type="outline"
          onPress={handlePrintReporteDescuentos}
          containerStyle={styles.button}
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
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    color: colors.surface,
    fontSize: 22,
    fontWeight: '700',
  },
  section: {
    paddingHorizontal: 16,
    marginTop: 12,
  },
  signoutButton: {
    backgroundColor: colors.danger,
  },
  signoutButtonTitle: {
    fontSize: 16,
    color: colors.surface,
  },
  loadingStyle: {
    marginVertical: 2,
  },
  salesCountText: {
    fontSize: 32,
    fontWeight: '700',
    color: colors.primary,
    textAlign: 'center',
    marginVertical: 8,
  },
  button: {
    marginVertical: 6,
  },
  expensesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    marginHorizontal: 16,
    marginTop: 8,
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
  authContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    backgroundColor: colors.background,
  },
  authCard: {
    width: '100%',
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: colors.border,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    alignItems: 'center',
  },
  authIcon: {
    marginBottom: 10,
  },
  authTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 16,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    borderRadius: 10,
    width: '100%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 16,
    color: colors.text,
    marginBottom: 16,
  },
  authButton: {
    width: '100%',
  },
});

export default AdminReports;
