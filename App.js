import * as React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, View } from 'react-native';
import Signin from './src/screens/Signin';
import CategoriesScreen from './src/screens/Categories';
import Tab3 from './src/screens/Account';
import Sales from './src/screens/Sales';
import Carrito from './src/screens/Profile';
import Productos from './src/screens/Products';
import AdminReports from './src/screens/AdminReports';
import {
  Provider as AuthProvider,
  Context as AuthContext,
} from './src/context/AuthContext.js';
import CartProvider from './src/context/CartContext';
import ProductsProvider from './src/context/ProductsContext';

const AuthStack = createNativeStackNavigator();
function AuthFlow() {
  return (
    <AuthStack.Navigator>
      <AuthStack.Screen
        options={{ headerShown: false }}
        name="Signin"
        component={Signin}
      />
      <AuthStack.Screen
        options={{ headerShown: false }}
        name="Signup"
        component={Signin}
      />
    </AuthStack.Navigator>
  );
}

const Tab = createBottomTabNavigator();
function HomeFlow() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => {
          let iconName;

          switch (route.name) {
            case 'Categorías':
              iconName = focused ? 'checkbox' : 'checkbox-outline';
              break;
            case 'Promociones':
              iconName = focused ? 'add-circle' : 'add-circle-outline';
              break;
            case 'Carrito':
              iconName = 'cart';
              break;
            case 'Productos':
              iconName = focused ? 'add-circle' : 'add-circle-outline';
              break;
            case 'Ventas':
              iconName = focused ? 'add-circle' : 'add-circle-outline';
              break;
            case 'Cuenta':
              iconName = 'settings-outline';
              break;
            default:
              iconName = 'ellipse-outline';
          }

          return <Ionicons name={iconName} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Categorías" component={CategoriesScreen} />
      <Tab.Screen name="Productos" component={Productos} />
      <Tab.Screen name="Carrito" component={Carrito} />
      <Tab.Screen name="Ventas" component={Sales} />
      <Tab.Screen name="Cuenta" component={Tab3} />
    </Tab.Navigator>
  );
}

const Stack = createNativeStackNavigator();
function App() {
  const { state, tryLocalSignin } = React.useContext(AuthContext);

  React.useEffect(() => {
    tryLocalSignin();
  }, []);

  if (state.isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator>
        {state.token === null ? (
          <Stack.Screen
            options={{ headerShown: false }}
            name="Auth"
            component={AuthFlow}
          />
        ) : (
          <>
            <Stack.Screen
              options={{ headerShown: false }}
              name="Home"
              component={HomeFlow}
            />
            <Stack.Screen
              options={{ headerShown: false }}
              name="AdminReports"
              component={AdminReports}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default () => {
  return (
    <AuthProvider>
      <CartProvider>
        <ProductsProvider>
          <App />
        </ProductsProvider>
      </CartProvider>
    </AuthProvider>
  );
};
