import React, { useState, useContext, useEffect } from 'react';
import { Text, View, StyleSheet, TouchableOpacity, TextInput, Modal, FlatList, Alert, Keyboard, Linking } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { CartContext } from '../context/CartContext';
import { ProductsContext } from '../context/ProductsContext';
import { Context as AuthContext } from '../context/AuthContext';
import sellAndUdvProductsService from '../services/sellAndUdvProductsService';
import AsyncStorage from '@react-native-async-storage/async-storage';
import TicketService from '../services/ticketService';
import PrinterService from '../services/printerService';
import PrinterManagerModal from '../components/PrinterManagerModal';
import { getClients } from '../db/database';
import { formatClientLabel } from '../services/clientService';
import ClientPickerModal from '../components/ClientPickerModal';
import ClientQrScannerModal from '../components/ClientQrScannerModal';
import colors from '../theme/colors';

const CartScreen = () => {
  const {
    cartItems,
    selectedClient,
    setSelectedClient,
    clearSelectedClient,
    removeFromCart,
    clearCart,
    removeFromCartItem,
    updateCartItemDiscount,
  } = useContext(CartContext);
  const { state } = useContext(AuthContext);
  const [cashValue, setCashValue] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [showPrinting, setShowPrinting] = useState(false);
  const [showNegociate, setNegociate] = useState(false);
  const [clients, setClients] = useState([]);
  const [showClientPicker, setShowClientPicker] = useState(false);
  const [showQrScanner, setShowQrScanner] = useState(false);
  const [showPrinterModal, setShowPrinterModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [discount, setDiscount] = useState(0);
  const [change, setChange] = useState('');
  const [maxDiscount, setMaxDiscount] = useState('');
  const [lastTicket, setLastTIcket] = useState();
  const { soldProducts, addSoldProduct, removeSoldProduct } = useContext(ProductsContext);

  const setContext = async () => {
    let local = await AsyncStorage.getItem('maxDiscount')
    console.log(local)
    setMaxDiscount(local);
  }

  const handleDiscountInputSubmit = () => {
    Keyboard.dismiss();
  };

  const handleDiscountChange = (discount) => {
    const parsedDiscount = parseFloat(discount);

    if (!isNaN(parsedDiscount) && parsedDiscount >= 0 && parsedDiscount >= selectedItem.price - parseFloat(maxDiscount)) {
      setDiscount(parsedDiscount);

      const newPrice = parsedDiscount;
      const updatedItem = { ...selectedItem, newPrice };
      setSelectedItem(updatedItem);

      updateCartItemDiscount(selectedItem, selectedItem.price - newPrice);
    } else {
      setDiscount(0);
      //Alert.alert('Error', 'Descuento no válido.');
    }
  };
  const handleRemoveFromCart = (item) => {
    removeFromCartItem(item);
  };
  const handleNegociateFromCart = (item) => {
    setSelectedItem(item);
    setNegociate(true);
  };
  const loadClients = async () => {
    try {
      const loadedClients = await getClients();
      setClients(loadedClients);
    } catch (error) {
      console.error('Error loading clients', error);
      Alert.alert('Error', 'No se pudieron cargar los clientes.');
    }
  };
  useEffect(() => {
    loadClients();
    setContext();
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      loadClients();
    }, [])
  );

  const handleClearCart = () => {
    clearCart();
  };

  const debounce = (func, delay) => {
    let timeoutId;
    return function (...args) {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => func.apply(this, args), delay);
    };
  };
  const debouncedHandleDiscountChange = debounce(handleDiscountChange, 500);

  const handleSellProducts = async () => {
    console.log(cashValue)
    console.log(calculateTotal())
    if (Number(cashValue) >= calculateTotal()) {

      //const response = await sellAndUdvProductsService(cartItems, state.sellerId, state.udvId, cashValue,(cashValue - calculateTotal()).toFixed(2),state.token,client);
      setShowModal(true);
      // clearCart();
    }
    else {
      alert(`Ingrese una cantidad de efectivo superior a la compra `);
      return;

    }

    //console.log(response); // do something with the response
  };

  const printTicketSafely = async (ticketUrl) => {
    try {
      await PrinterService.printFromTicketUrl(ticketUrl);
    } catch (err) {
      console.error('Error printing sale ticket:', err);
      Alert.alert(
        'Error de impresión',
        err.message || 'No se pudo imprimir el ticket. Puedes reintentar con "Reimprimir último ticket".',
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

  const handlePrintVenta = async (sale_code) => {
    const seller = await AsyncStorage.getItem('name');
    // const route = `Ruta ${state.udvId}`;
    const route = `Ruta ${await AsyncStorage.getItem('udvId')}`;
    let total = +calculateTotal();
    const cashReceived = +cashValue;
    const change = +(cashValue - calculateTotal());

    const ticketUrl = TicketService.generateVentaTicket(seller, route, cartItems, total, cashReceived, change, sale_code);
    setLastTIcket(ticketUrl);
    await printTicketSafely(ticketUrl);
    // Respaldo RawBT anterior:
    // Linking.openURL(ticketUrl)
    //   .catch(err => console.error("Failed to open URL:", err));
  };
  const handleRePrintVenta = async () => {
    if (!lastTicket) {
      Alert.alert('Sin ticket reciente', 'Aún no hay un ticket generado en esta sesión.');
      return;
    }

    await printTicketSafely(lastTicket);
    // Respaldo RawBT anterior:
    // Linking.openURL(lastTicket)
    //   .catch(err => console.error("Failed to open URL:", err));
  };
  const handleSell = async () => {
    try {
      setShowPrinting(true);
      setShowModal(false);
      const response = await sellAndUdvProductsService(
        cartItems,
        await AsyncStorage.getItem('sellerId'),
        await AsyncStorage.getItem('udvId'),
        cashValue,
        (cashValue - calculateTotal()).toFixed(2),
        await AsyncStorage.getItem('token'),
        selectedClient ? selectedClient.id : null
      );
      //await printToImage();
      console.log('en el carrito')
      console.log(response)
      await handlePrintVenta(response.saleResponse);
      cartItems.forEach((item) => {
        addSoldProduct(item, item.quantity);
      });
      setCashValue('');
      clearCart();
      setShowPrinting(false);
    } catch (error) {
      setShowPrinting(false);
      console.error('Error selling products', error);
      Alert.alert('Error', 'Ocurrió un error al finalizar la compra.');
    }
  };
  const calculateTotal = () => {
    let total = 0;
    cartItems.forEach((item) => {
      let discount = 0;
      if (item.discount) {
        discount = item.discount;
      }
      total += item.quantity * (item.price - discount);
    });
    return total.toFixed(2);
  };


  const renderItem = ({ item }) => (
    <View style={styles.cartItem} key={item.id}>
      <View style={styles.itemDetails}>
        <Text style={styles.itemPieces}>{`Pz: ${item.quantity}`}</Text>
        <Text style={styles.itemName} numberOfLines={1} ellipsizeMode="tail">
          {item.name}
        </Text>
        <Text style={item.discount > 0 ? styles.itemPriceCanceled : styles.itemPrice}>{`$${item.price}`}</Text>
        <Text style={styles.itemPrice}>{`$${item.discount ? item.price - item.discount : '--'}`}</Text>
      </View>

      <View style={styles.buttonContainer}>
        <TouchableOpacity style={styles.removeItemButton} onPress={() => handleRemoveFromCart(item)}>
          <Text style={styles.removeItemButtonText}>Eliminar</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.negociateItemButton} onPress={() => handleNegociateFromCart(item)}>
          <Text style={styles.negociateItemButtonText}>Editar</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>

      <View style={[styles.clientCard, selectedClient && styles.clientCardActive]}>
        <View style={styles.clientCardHeader}>
          <View style={styles.clientLabelRow}>
            <MaterialCommunityIcons
              name={selectedClient ? 'account-check' : 'account-outline'}
              size={20}
              color={selectedClient ? colors.primary : colors.textMuted}
            />
            <View style={styles.clientTextBlock}>
              <Text style={styles.clientCaption}>
                {selectedClient ? `Cliente #${selectedClient.id}` : 'Cliente (opcional)'}
              </Text>
              <Text style={styles.clientNameText} numberOfLines={1}>
                {formatClientLabel(selectedClient)}
              </Text>
            </View>
          </View>
          {selectedClient ? (
            <TouchableOpacity
              onPress={clearSelectedClient}
              style={styles.clearClientBtn}
            >
              <MaterialCommunityIcons
                name="close-circle"
                size={22}
                color={colors.textMuted}
              />
            </TouchableOpacity>
          ) : null}
        </View>
        <View style={styles.clientActionsRow}>
          <TouchableOpacity
            style={styles.clientQrButton}
            onPress={() => setShowQrScanner(true)}
          >
            <MaterialCommunityIcons
              name="qrcode-scan"
              size={18}
              color={colors.surface}
            />
            <Text style={styles.clientQrButtonText}>Escanear QR</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.clientSearchButton}
            onPress={() => setShowClientPicker(true)}
          >
            <MaterialCommunityIcons
              name="account-search"
              size={18}
              color={colors.primary}
            />
            <Text style={styles.clientSearchButtonText}>Buscar</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.totalSection}>
        <Text style={styles.totalText}>{`Total: $${calculateTotal()}`}</Text>
        <View style={styles.totalButtonContainer}>
          <TextInput
            style={styles.cashValueInput}
            placeholder="Efectivo ($)"
            keyboardType="numeric"
            placeholderTextColor={colors.textMuted}
            value={cashValue}
            onChangeText={(value) => setCashValue(value)}
          />
          <TouchableOpacity style={styles.finishBuyButton} onPress={handleSellProducts}>
            <Text style={styles.finishBuyButtonText}>Finalizar Compra</Text>
          </TouchableOpacity>
        </View>
      </View>
      {cartItems.length > 0 ? (
        <>
          <View style={styles.listWrapper}>
            <FlatList
              data={cartItems}
              renderItem={renderItem}
              keyExtractor={(item) => item.id.toString()}
              contentContainerStyle={styles.listContent}
            />
          </View>

          <TouchableOpacity style={styles.clearCartButton} onPress={handleClearCart}>
            <Text style={styles.clearCartButtonText}>Limpiar Carrito</Text>
          </TouchableOpacity>
        </>
      ) : (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyCartText}>Carrito Vacío.</Text>
          <TouchableOpacity
            style={[
              styles.clearCartButton,
              !lastTicket && styles.disabledButton,
            ]}
            onPress={handleRePrintVenta}
          >
            <Text style={styles.clearCartButtonText}>Reimprimir último ticket</Text>
          </TouchableOpacity>
        </View>
      )}

      <Modal
        animationType="slide"
        transparent={true}
        visible={showNegociate}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            {selectedItem && (
              <>
                <Text style={styles.modalTitle}>Negociar: {selectedItem.name}</Text>
                <Text style={styles.modalText}>Precio actual: ${selectedItem.price}</Text>
                <Text style={styles.modalText}>Máximo descuento: ${maxDiscount}</Text>
                <Text style={styles.modalHighlight}>
                  Nuevo Precio: ${selectedItem.newPrice ?? selectedItem.price}
                </Text>
                <Text style={styles.modalLabel}>Ingrese nuevo precio</Text>
                <TextInput
                  style={styles.quantityInput}
                  keyboardType="numeric"
                  value={String(discount)}
                  onChangeText={(discount) => debouncedHandleDiscountChange(discount)}
                  onSubmitEditing={handleDiscountInputSubmit}
                />
              </>
            )}

            <TouchableOpacity style={styles.closeModalButton} onPress={() => { setNegociate(false); }}>
              <Text style={styles.closeModalButtonText}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      <Modal
        animationType="slide"
        transparent={true}
        visible={showModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Detalles de la compra</Text>
            <View style={styles.summaryRow}>
              <Text style={styles.modalText}>Cliente:</Text>
              <Text style={styles.modalValue} numberOfLines={1}>
                {formatClientLabel(selectedClient)}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.modalText}>Total:</Text>
              <Text style={styles.modalValue}>${calculateTotal()}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.modalText}>Efectivo recibido:</Text>
              <Text style={styles.modalValue}>${cashValue}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.modalText}>Cambio:</Text>
              <Text style={styles.modalHighlight}>
                ${(cashValue - calculateTotal()).toFixed(2)}
              </Text>
            </View>
            <TouchableOpacity style={styles.printReceiptButton} onPress={() => handleSell()}>
              <Text style={styles.printReceiptButtonText}>Finalizar e Imprimir</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.closeModalButton} onPress={() => setShowModal(false)}>
              <Text style={styles.closeModalButtonText}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      <Modal
        animationType="fade"
        transparent={true}
        visible={showPrinting}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Imprimiendo...</Text>
          </View>
        </View>
      </Modal>
      <ClientPickerModal
        visible={showClientPicker}
        clients={clients}
        selectedClient={selectedClient}
        token={state.token}
        onClose={() => setShowClientPicker(false)}
        onSelectClient={setSelectedClient}
        onClientsSynced={setClients}
      />

      {showQrScanner ? (
        <ClientQrScannerModal
          visible={showQrScanner}
          token={state.token}
          onClose={() => setShowQrScanner(false)}
          onSelectClient={setSelectedClient}
          onClientsSynced={setClients}
          onFallbackToSearch={() => setShowClientPicker(true)}
        />
      ) : null}

      {showPrinterModal ? (
        <PrinterManagerModal
          visible={showPrinterModal}
          onClose={() => setShowPrinterModal(false)}
        />
      ) : null}
    </View>
  );
};
const styles = StyleSheet.create({
  clientCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    elevation: 1,
  },
  clientCardActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  clientCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  clientLabelRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  clientTextBlock: {
    flex: 1,
    marginLeft: 8,
  },
  clientCaption: {
    fontSize: 12,
    color: colors.textMuted,
    fontWeight: '600',
  },
  clientNameText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  clearClientBtn: {
    padding: 4,
    marginLeft: 6,
  },
  clientActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  clientQrButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginRight: 8,
  },
  clientQrButtonText: {
    color: colors.surface,
    fontWeight: '700',
    fontSize: 14,
    marginLeft: 6,
  },
  clientSearchButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.primary,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  clientSearchButtonText: {
    color: colors.primary,
    fontWeight: '700',
    fontSize: 14,
    marginLeft: 6,
  },
  container: {
    flex: 1,
    padding: 12,
    backgroundColor: colors.background,
  },
  listWrapper: {
    flex: 1,
    marginTop: 10,
  },
  listContent: {
    paddingBottom: 12,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cartItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.surface,
    elevation: 1,
  },
  itemDetails: {
    flex: 1,
    flexDirection: 'column',
    marginRight: 10,
  },
  itemName: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  itemPrice: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.success,
  },
  itemPriceCanceled: {
    fontSize: 15,
    color: colors.danger,
    textDecorationLine: 'line-through',
  },
  itemPieces: {
    fontSize: 14,
    color: colors.textMuted,
  },
  buttonContainer: {
    flexDirection: 'column',
    alignItems: 'flex-end',
  },
  removeItemButton: {
    backgroundColor: colors.danger,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginBottom: 6,
    minWidth: 82,
    alignItems: 'center',
  },
  negociateItemButton: {
    backgroundColor: colors.warning,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    minWidth: 82,
    alignItems: 'center',
  },
  removeItemButtonText: {
    color: colors.surface,
    fontWeight: '600',
  },
  negociateItemButtonText: {
    color: colors.surface,
    fontWeight: '600',
  },
  clearCartButton: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 12,
    paddingHorizontal: 20,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 4,
    borderRadius: 10,
  },
  disabledButton: {
    opacity: 0.5,
  },
  clearCartButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  emptyCartText: {
    fontSize: 17,
    color: colors.textMuted,
    textAlign: 'center',
    marginBottom: 14,
  },
  totalSection: {
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.surface,
    elevation: 2,
  },
  totalText: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 12,
  },
  totalButtonContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cashValueInput: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.background,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: colors.text,
    marginRight: 10,
  },
  finishBuyButton: {
    backgroundColor: colors.primary,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  finishBuyButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.surface,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 22,
    alignItems: 'center',
    elevation: 6,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 16,
    color: colors.text,
  },
  summaryRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  modalText: {
    fontSize: 16,
    color: colors.textMuted,
    marginBottom: 6,
    textAlign: 'center',
  },
  modalValue: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  modalHighlight: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.success,
    marginBottom: 10,
  },
  modalLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
    marginTop: 6,
    marginBottom: 8,
  },
  quantityInput: {
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.background,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    width: 140,
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
    marginBottom: 14,
  },
  printReceiptButton: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 20,
    marginTop: 12,
    width: '100%',
  },
  printReceiptButtonText: {
    color: colors.surface,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  closeModalButton: {
    backgroundColor: colors.background,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 20,
    marginTop: 10,
    width: '100%',
    borderWidth: 1,
    borderColor: colors.border,
  },
  closeModalButtonText: {
    color: colors.text,
    fontWeight: '700',
    fontSize: 16,
    textAlign: 'center',
  },
});
export default CartScreen;