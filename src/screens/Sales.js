import React, { useState, useEffect, useContext } from 'react';
import { View, Text, FlatList, TouchableOpacity, Alert, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { ProductsContext } from '../context/ProductsContext';
import {
  getAllSalesParsed,
  cancelSaleAndRestoreStock,
  getClients,
} from '../db/database';
import { formatClientLabel } from '../services/clientService';
import colors from '../theme/colors';


const SalesAdminScreen = () => {
  const [sales, setSales] = useState([]);
  const [clientsById, setClientsById] = useState({});
  const { removeSoldProduct } = useContext(ProductsContext);
  const fetchSales = async () => {
    try {
      const [parsedSales, loadedClients] = await Promise.all([
        getAllSalesParsed(),
        getClients(),
      ]);
      const map = {};
      loadedClients.forEach((c) => {
        map[c.id] = c;
      });
      setClientsById(map);
      setSales(parsedSales);
    } catch (error) {
      console.error('Error processing sales:', error);
    }
  };
// const fetchSales = async () => {
//   try {
//     await new Promise((resolve, reject) => {
//       db.transaction((tx) => {
//         tx.executeSql(
//           'SELECT * FROM sales WHERE status = 0',
//           [],
//           async (_, { rows }) => {
//             const sales = rows._array;
//             console.log(JSON.parse(sales[1].data)); 
//             setSales(JSON.parse(sales.data));
            

  
//             resolve(); // Resolve the Promise after processing all sales
//           },
//           (_, error) => {
//             reject(error);
//           }
//         );
//       });
//     });

//   } catch (error) {
//     console.error('Error processing sales:', error);
//   }

// };
  useEffect(() => {
   
    fetchSales();
  
  }, []);
  useFocusEffect(
    React.useCallback(() => {
  
      fetchSales();
    
    }, [])
  );
  const confirmCancelSale = (saleCode) => {
    Alert.alert(
      'Cancelar Venta',
      `¿Estás seguro de cancelar la venta #${saleCode}?`,
      [
        { text: 'No', style: 'cancel' },
        { text: 'Sí', onPress: () => cancelSale(saleCode) },
      ]
    );
  };

  // const cancelSale = (saleCode) => {
  //   setSales((prevSales) => prevSales.filter(sale => sale.sale_code !== saleCode));
  // };
  // const cancelSale = (saleCode) => {
  //   const saleToCancel = sales.find(sale => sale.sale_code === saleCode);
  
  //   if (!saleToCancel) return;
  
  //   db.transaction((tx) => {
  //     tx.executeSql(
  //       'UPDATE sales SET status = 3 WHERE id = ?',
  //       [saleToCancel.id],
  //       () => {
  //         // Actualizamos el estado local después del éxito
  //         setSales((prevSales) =>
  //           prevSales.map((sale) =>
  //             sale.sale_code === saleCode ? { ...sale, status: 3 } : sale
  //           )
  //         );
  //       },
  //       (_, error) => {
  //         console.error('Error updating status to 3:', error);
  //       }
  //     );
  //   });
  // };
  const cancelSale = async (saleCode) => {
    const saleToCancel = sales.find((sale) => sale.sale_code === saleCode);
    if (!saleToCancel || saleToCancel.status === 3) return;

    try {
      const { cancelled } = await cancelSaleAndRestoreStock(
        saleToCancel.id,
        saleToCancel.products || []
      );

      if (cancelled) {
        (saleToCancel.products || []).forEach((product) => {
          removeSoldProduct(product.product_id);
        });

        setSales((prevSales) =>
          prevSales.map((sale) =>
            sale.sale_code === saleCode ? { ...sale, status: 3 } : sale
          )
        );
        Alert.alert(
          'Venta cancelada',
          'La venta fue cancelada y el stock se devolvió al inventario local.'
        );
      }
    } catch (error) {
      console.error('Error cancelling sale and restoring stock:', error);
      Alert.alert('Error', 'No se pudo cancelar la venta.');
    }
  };

  const getStatusMeta = (status) => {
    if (status === 3) {
      return { label: 'Cancelada', bg: colors.dangerLight, color: colors.danger };
    }
    if (status === 1) {
      return { label: 'Sincronizada', bg: colors.successLight, color: colors.success };
    }
    return { label: 'Pendiente', bg: colors.warningLight, color: colors.warning };
  };

  const renderSaleItem = ({ item }) => {
    const statusMeta = getStatusMeta(item.status);
    return (
      <View style={[styles.saleItem, item.status === 3 && styles.cancelledSale]}>
        <View style={styles.saleHeaderRow}>
          <Text style={styles.saleTitle}>Venta #{item.sale_code}</Text>
          <View style={[styles.statusPill, { backgroundColor: statusMeta.bg }]}>
            <Text style={[styles.statusPillText, { color: statusMeta.color }]}>
              {statusMeta.label}
            </Text>
          </View>
        </View>
        <Text style={styles.saleClient}>
          Cliente:{' '}
          {item.client_id
            ? formatClientLabel(
                clientsById[item.client_id] || { id: item.client_id }
              )
            : 'Venta anónima'}
        </Text>
        <Text style={styles.saleDetail}>Efectivo recibido: ${item.cash}</Text>
        <Text style={styles.saleDetail}>Cambio entregado: ${item.change}</Text>
        <Text style={styles.saleDetail}>
          Total antes de descuentos: ${item.total_before_discounts}
        </Text>
        <Text style={styles.saleDetail}>
          Total descuentos: ${(item.total_before_discounts - item.total).toFixed(2)}
        </Text>
        <Text style={styles.total}>Total final: ${item.total}</Text>
        <FlatList
          data={item.products}
          keyExtractor={(prod) => prod.product_id.toString()}
          renderItem={({ item: product }) => (
            <View style={styles.productItem}>
              <Text style={styles.productName}>{product.product_name}</Text>
              <Text style={styles.productMeta}>
                ID: {product.product_id} | Cantidad: {product.quantity} | Precio: ${product.price} | Descuento: ${product.discount}
              </Text>
            </View>
          )}
        />
        {item.status === 3 ? (
          <View style={styles.cancelledBadge}>
            <Text style={styles.cancelledBadgeText}>Venta Cancelada</Text>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => confirmCancelSale(item.sale_code)}
          >
            <Text style={styles.cancelButtonText}>Cancelar Venta</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={sales}
        keyExtractor={(item) => item.sale_code.toString()}
        renderItem={renderSaleItem}
        contentContainerStyle={styles.listContainer}
        ListEmptyComponent={
          <Text style={styles.emptyText}>Aún no hay ventas registradas.</Text>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: 10,
  },
  listContainer: {
    paddingVertical: 10,
    paddingBottom: 24,
  },
  emptyText: {
    textAlign: 'center',
    color: colors.textMuted,
    fontSize: 16,
    marginTop: 48,
  },
  saleItem: {
    backgroundColor: colors.surface,
    padding: 15,
    borderRadius: 12,
    marginVertical: 6,
    borderWidth: 1,
    borderColor: colors.border,
    elevation: 2,
  },
  saleHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  saleTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  saleDetail: {
    fontSize: 14,
    color: colors.textMuted,
    marginBottom: 2,
  },
  saleClient: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
    marginBottom: 6,
  },
  total: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginVertical: 6,
  },
  productItem: {
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  productName: {
    fontWeight: '600',
    color: colors.text,
  },
  productMeta: {
    fontSize: 13,
    color: colors.textMuted,
    marginTop: 2,
  },
  cancelButton: {
    backgroundColor: colors.danger,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 8,
    alignSelf: 'flex-end',
    marginTop: 12,
  },
  cancelButtonText: {
    color: colors.surface,
    fontWeight: '700',
  },
  cancelledSale: {
    backgroundColor: '#FFF5F5',
    borderColor: colors.danger,
    borderWidth: 1,
  },
  cancelledBadge: {
    backgroundColor: colors.textMuted,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignSelf: 'flex-end',
    marginTop: 12,
  },
  cancelledBadgeText: {
    color: colors.surface,
    fontWeight: '700',
  },
});

export default SalesAdminScreen;
