import React, { useContext, useEffect, useState } from 'react';
import { View, TextInput, Text, StyleSheet, Alert, Linking } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AppButton from '../components/ui/AppButton';
import AppCard from '../components/ui/AppCard';
import { Context as AuthContext } from '../context/AuthContext';
import { processSales } from '../services/sellerService';
import { ProductsContext } from '../context/ProductsContext';
import TicketService from '../services/ticketService';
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


  useEffect(() => {
    fetchSalesCount();
    fetchSales();
    fetchSalesFull();
    loadProducts();
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      fetchSalesCount();
      fetchSales();
      fetchSalesFull();
      loadProducts();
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

  const handlePrintResurtido = () => {
    const ticketUrl = TicketService.generateTicket('resurtido', cartItems2);
    setLocalTicketRestockUrl(ticketUrl);
    Linking.openURL(ticketUrl)
      .catch(err => console.error("Failed to open URL:", err));
  };
  const handlePrintReporteVentas = () => {

   
    const ticketUrl = TicketService.generateReportTicket(state.name, cartItems2, +calculateTotal(), +expensesValue, +(calculateTotal() - expensesValue),+calculateTotalCanceled());
    setLocalTicketCutUrl(ticketUrl);
    Linking.openURL(ticketUrl)
      .catch(err => console.error("Failed to open URL:", err));
  };
  const handlePrintReporteDescuentos= () => {
    const ticketUrl = TicketService.generateReportDiscountsTicket(state.name, cartItems2, +calculateTotal(), +expensesValue, +(calculateTotal() - expensesValue));
    setLocalTicketCutUrl(ticketUrl);
    Linking.openURL(ticketUrl)
      .catch(err => console.error("Failed to open URL:", err));
  };
  const handlePrintCorte = () => {
    const ticketUrl = TicketService.generateCorteCajaTicket(state.name, cartItems, +calculateTotal(), +expensesValue, +(calculateTotal() - expensesValue));
    setLocalTicketCutUrl(ticketUrl);
    Linking.openURL(ticketUrl)
      .catch(err => console.error("Failed to open URL:", err));
  };

  const handleRestock = async () => {
    //await printToImage(restock);
    handlePrintResurtido();
    //clearSoldProducts();
  }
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
    <View style={styles.container}>
      <View style={{ height: 700 }}>
        <View style={styles.headerContainer}>
          <Text style={styles.headerText}>Mi Cuenta</Text>
          <Text style={styles.subheaderText}>{state.name}</Text>
          <Text style={[styles.subheaderText, { color: '#bbb' }]}>{state.email}</Text>
        </View>
        <View style={styles.buttonContainer}>
          <AppButton
            title="Cerrar Día"
            type="outline"
            onPress={handleSell}
            containerStyle={styles.button}
            titleStyle={styles.buttonTitle}
            icon={<MaterialCommunityIcons name="calendar-check" size={24} color="#4285F4" />}
            iconRight
          />
        </View>
        <View style={styles.headerContainer}>
          <Text style={styles.headerText}>Mi UDV</Text>
        </View>
        <View style={styles.tabContainer}>
          <Text>Gastos:</Text>
          <TextInput
            // style={styles.cashValueInput}
            placeholder="Ingrese sus Gastos"
            keyboardType='numeric'
            placeholderTextColor="black"
            value={expensesValue}
            onChangeText={(value) => setExpensesValue(value)}
          />
        </View>
        <AppCard title="Total de Ventas">
          <Text style={styles.salesCountText}>{salesCount}</Text>
        </AppCard>

        <AppButton
          title="Administrar Reportes"
          type="outline"
          onPress={() => navigation.navigate('AdminReports')}
          containerStyle={styles.button}
          titleStyle={styles.buttonTitle}
          icon={<MaterialCommunityIcons name="lock" size={24} color="#4285F4" />}
        />
        <AppButton
          title="Ticket Resurtido"
          type="outline"
          onPress={handlePrintResurtido}
          containerStyle={styles.button}
          titleStyle={styles.buttonTitle}
          icon={<MaterialCommunityIcons name="printer" size={24} color="#3F8FFF" />}
        />

      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  headerContainer: {
    backgroundColor: '#4285F4',
    height: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  subheaderText: {
    color: '#fff',
    fontSize: 16,
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    padding: 16,
  },
  button: {
    borderRadius: 8,
    borderColor: '#4285F4',
  },
  buttonTitle: {
    fontSize: 16,
    color: '#4285F4',
  },
  signoutButton: {
    backgroundColor: '#DB4437',
  },
  loadingStyle: {
    marginVertical: 2,
  },
  tabContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: '#eee',
    padding: 16,
  },
  tab: {
    alignItems: 'center',
  },
  tabText: {
    marginTop: 8,
    fontSize: 12,
    color: '#333',
  },
  salesCountText: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginVertical: 16,
  },
});

export default AccountScreen;
