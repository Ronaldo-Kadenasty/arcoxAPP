import React, { useState, useEffect, useContext } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Dimensions, Alert } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Image } from 'expo-image';
import { Context as AuthContext } from '../context/AuthContext';
import NetInfo from '@react-native-community/netinfo';
import api, { authHeaders, getAssetUrl } from '../services/api';
import { getCategories, replaceCategories } from '../db/database';
import colors from '../theme/colors';

const CategoriesScreen = () => {
  const { state } = useContext(AuthContext);
  const [categories, setCategories] = useState([]);
  const navigation = useNavigation();

  const loadCategories = async () => {
    try {
      const localCategories = await getCategories();
      setCategories(localCategories);
    } catch (error) {
      console.error('Error al cargar categorías desde la base de datos', error);
    }
  };

  const fetchCategories = async () => {
    try {
      const response = await api.get('/categories', {
        headers: authHeaders(state.token),
      });
      const fetchedCategories = response.data.data || [];
      setCategories(fetchedCategories);
      await replaceCategories(fetchedCategories);
    } catch (error) {
      console.error('Error al obtener categorías de la API', error);
      Alert.alert('Error', 'No se pudieron obtener las categorías. Verifique su conexión a Internet.');
    }
  };

  useEffect(() => {
    const checkConnectivityAndFetch = async () => {
      const state = await NetInfo.fetch();
      if (state.isConnected) {
        fetchCategories();
      } else {
        console.log("NO hay conexión")
        //Alert.alert('Sin conexión', 'No se pudo conectar a Internet. Mostrando categorías almacenadas.');
      }
    };

    loadCategories();
    checkConnectivityAndFetch();
  }, [state.token]);

  const navigateToProductsByCategory = (categoryName) => {
    try {
      navigation.navigate('Home', {
        screen: 'Productos',
        params: { category: categoryName },
      });
    } catch (error) {
      console.error('Error al navegar a la pantalla de productos', error);
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
    >
      {categories.map((category) => (
        <TouchableOpacity
          key={category.id}
          activeOpacity={0.8}
          style={styles.category}
          onPress={() => navigateToProductsByCategory(category.name)}
        >
          <Image
            source={
              category.image
                ? { uri: getAssetUrl(category.image) }
                : require('../assets/placeholder.png')
            }
            placeholder={require('../assets/placeholder.png')}
            cachePolicy="disk"
            contentFit="cover"
            style={styles.image}
          />
          <Text style={styles.name} numberOfLines={2}>
            {category.name}
          </Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingBottom: 24,
  },
  category: {
    margin: 8,
    padding: 10,
    alignItems: 'center',
    width: Dimensions.get('window').width / 2 - 20,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  image: {
    width: Dimensions.get('window').width / 2 - 44,
    height: Dimensions.get('window').width / 2 - 44,
    borderRadius: 8,
  },
  name: {
    marginTop: 10,
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
    marginBottom: 4,
  },
});

export default CategoriesScreen;
