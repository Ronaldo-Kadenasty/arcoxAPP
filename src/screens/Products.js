import React, { useContext, useEffect, useState, useMemo } from 'react';
import { Text, View, StyleSheet, TouchableOpacity, TextInput, FlatList, Alert } from 'react-native';
import { CartContext } from '../context/CartContext';
import { AntDesign } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { Image } from 'expo-image';
import { getAssetUrl } from '../services/api';
import { getProductsInStock } from '../db/database';
import { getCachedImage } from './utils/imageCache';
import colors from '../theme/colors';

// ✅ ProductItem actualizado con soporte offline
const ProductItem = React.memo(({ item, onAddToCart, onRemoveFromCart, onQuantityChange, getQuantityInCart }) => {
  const [imageUri, setImageUri] = useState(null);

  useEffect(() => {
    let isMounted = true;

    const loadImage = async () => {
      const remoteUri = getAssetUrl(item.image);
      if (!remoteUri) {
        if (isMounted) setImageUri(null);
        return;
      }

      const cachedUri = await getCachedImage(remoteUri, item.image);
      if (isMounted) {
        setImageUri(cachedUri);
      }
    };

    loadImage();

    return () => {
      isMounted = false;
    };
  }, [item.image]);

  return (
    <View style={styles.productContainer}>
      <View style={styles.container}>
        <Image
          style={styles.productImage}
          source={
            imageUri
              ? { uri: imageUri }
              : require('../assets/placeholder.png') // imagen de respaldo
          }
          contentFit="cover"
        />
        <Text style={styles.productPrice}>$ {item.price}</Text>
      </View>

      <View style={styles.productDetails}>
        <Text style={styles.productName}>{item.name}</Text>
        <Text style={styles.productDescription}>{item.description}</Text>
        <Text style={styles.productStock}>Bodega: {item.stock}</Text>
        <Text style={styles.productCategory}>Categoría: {item.category_name}</Text>
        <View style={styles.cartContainer}>
          <TouchableOpacity style={styles.addButton} onPress={() => onAddToCart(item)}>
            <Text style={styles.addButtonText}>+</Text>
          </TouchableOpacity>
          <View style={styles.totalContainer}>
            <TextInput
              style={styles.quantityInput}
              keyboardType="numeric"
              value={getQuantityInCart(item).toString()}
              onChangeText={(value) => onQuantityChange(item, Number(value))}
            />
            <Text style={styles.productName}>
              Sub: ${(item.price * getQuantityInCart(item)).toFixed(2)}
            </Text>
          </View>
          <TouchableOpacity style={styles.removeButton} onPress={() => onRemoveFromCart(item)}>
            <Text style={styles.removeButtonText}>-</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
});

const ProductListScreen = ({ route, navigation }) => {
  const [products, setProducts] = useState([]);
  const { cartItems, addToCart, removeFromCart, addOneToCart } = useContext(CartContext);
  const [searchText, setSearchText] = useState('');

  const loadProducts = async () => {
    try {
      const loadedProducts = await getProductsInStock(route.params?.category);
      setProducts(loadedProducts);
    } catch (error) {
      console.error('Error loading products', error);
      Alert.alert('Error', 'No se pudieron cargar los productos.');
    }
  };

  useEffect(() => {
    loadProducts();
  }, [route.params?.category]);

  useFocusEffect(
    React.useCallback(() => {
      loadProducts();
    }, [route.params?.category])
  );

  const handleResetCategory = () => {
    navigation.setParams({ category: undefined });
  };

  const handleAddToCart = (product) => {
    if (getQuantityInCart(product) >= product.stock) {
      alert(`No hay suficiente stock para ${product.name}.`);
      return;
    } else {
      addOneToCart(product);
    }
  };

  const handleQuantityChange = (product, quantity) => {
    if (quantity > product.stock) {
      alert(`No hay suficiente stock para ${product.name}.`);
      return;
    } else {
      addToCart(product, quantity);
    }
  };

  const getQuantityInCart = (product) => {
    const item = cartItems.find((item) => item.id === product.id);
    return item ? item.quantity : 0;
  };

  const filteredProducts = useMemo(() => {
    return products.filter((product) =>
      product.name.toLowerCase().includes(searchText.toLowerCase())
    );
  }, [products, searchText]);

  const renderItem = ({ item }) => (
    <ProductItem
      item={item}
      onAddToCart={handleAddToCart}
      onRemoveFromCart={removeFromCart}
      onQuantityChange={handleQuantityChange}
      getQuantityInCart={getQuantityInCart}
    />
  );

  return (
    <View style={styles.screen}>
      <View style={styles.inputContainer}>
        <View style={styles.searchRow}>
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar por nombre"
            placeholderTextColor={colors.textMuted}
            value={searchText}
            onChangeText={(text) => setSearchText(text)}
          />
          {searchText.length > 0 ? (
            <TouchableOpacity onPress={() => setSearchText('')} style={styles.clearIconBtn}>
              <AntDesign name="closecircle" size={24} color={colors.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>

        {route.params?.category && (
          <TouchableOpacity style={styles.resetButton} onPress={handleResetCategory}>
            <Text style={styles.resetButtonText}>
              Dejar de filtrar por: {route.params.category}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        style={styles.list}
        contentContainerStyle={styles.listContent}
        data={filteredProducts}
        renderItem={renderItem}
        keyExtractor={(item) => item.id.toString()}
        initialNumToRender={30}
        maxToRenderPerBatch={30}
        windowSize={5}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No se encontraron productos disponibles.</Text>
        }
      />
    </View>
  );
};


const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingVertical: 6,
    paddingBottom: 24,
  },
  emptyText: {
    textAlign: 'center',
    color: colors.textMuted,
    fontSize: 16,
    marginTop: 40,
  },
  productContainer: {
    flexDirection: 'row',
    padding: 12,
    marginHorizontal: 10,
    marginVertical: 6,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
  },
  container: {
    width: 140,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    paddingRight: 8,
  },
  productImage: {
    width: 130,
    height: 130,
    borderRadius: 8,
    backgroundColor: colors.background,
  },
  productPrice: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.primary,
    marginTop: 8,
  },
  productDetails: {
    flex: 1,
    paddingLeft: 8,
    justifyContent: 'space-between',
  },
  productName: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  productDescription: {
    fontSize: 14,
    color: colors.textMuted,
    marginTop: 2,
  },
  productStock: {
    fontSize: 14,
    color: colors.textMuted,
    marginTop: 4,
  },
  productCategory: {
    fontSize: 13,
    color: colors.textMuted,
    marginTop: 2,
  },
  cartContainer: {
    marginTop: 8,
  },
  totalContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 6,
  },
  resetButton: {
    backgroundColor: colors.primaryLight,
    paddingVertical: 6,
    paddingHorizontal: 12,
    alignSelf: 'center',
    marginTop: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  resetButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
  addButton: {
    backgroundColor: colors.success,
    paddingVertical: 10,
    borderRadius: 8,
    alignSelf: 'flex-end',
    width: 72,
  },
  removeButtonText: {
    color: colors.surface,
    fontWeight: '700',
    fontSize: 18,
    textAlign: 'center',
  },
  addButtonText: {
    color: colors.surface,
    fontWeight: '700',
    fontSize: 18,
    textAlign: 'center',
  },
  removeButton: {
    backgroundColor: colors.danger,
    paddingVertical: 10,
    borderRadius: 8,
    alignSelf: 'flex-end',
    width: 72,
  },
  quantityInput: {
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.background,
    borderRadius: 8,
    paddingVertical: 4,
    paddingHorizontal: 8,
    width: 64,
    fontSize: 20,
    fontWeight: '600',
    color: colors.text,
    textAlign: 'center',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  searchInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    fontSize: 16,
    color: colors.text,
  },
  clearIconBtn: {
    marginLeft: 8,
    padding: 4,
  },
  inputContainer: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
});

export default ProductListScreen;
