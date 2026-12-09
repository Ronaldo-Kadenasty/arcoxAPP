import React, { useState, useContext, useEffect } from 'react';
import { FontAwesome } from '@expo/vector-icons';
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import AppInput from '../components/ui/AppInput';
import AppButton from '../components/ui/AppButton';
import { Context as AuthContext } from '../context/AuthContext';
import colors from '../theme/colors';

const Signin = ({ navigation }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { state, signin } = useContext(AuthContext);
  const [hidePassword, setHidePassword] = useState(true);

  useEffect(() => {
    if (state.errorMessage) {
      Alert.alert('Error de autenticación', state.errorMessage);
    }
  }, [state.errorMessage]);

  const handleSignin = async () => {
    try {
      await signin({ email, password });
    } catch (error) {
      // El error se maneja en el contexto, por lo que no es necesario hacer nada aquí
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.master}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.card}>
        <Image
          source={require('../assets/Logo1.jpg')}
          style={styles.logo}
          resizeMode="contain"
        />
        <Text style={styles.header}>Arcox Ventas</Text>
        <Text style={styles.subtitle}>Inicia sesión con tu cuenta de vendedor</Text>
        <AppInput
          placeholder="Correo Electrónico"
          onChangeText={setEmail}
          value={email}
          keyboardType="email-address"
          leftIcon={<FontAwesome name="envelope" size={20} color={colors.textMuted} />}
        />
        <AppInput
          placeholder="Contraseña"
          onChangeText={setPassword}
          value={password}
          leftIcon={<FontAwesome name="key" size={20} color={colors.textMuted} />}
          rightIcon={
            <TouchableOpacity onPress={() => setHidePassword(!hidePassword)}>
              <FontAwesome
                name={hidePassword ? 'eye-slash' : 'eye'}
                size={20}
                color={colors.textMuted}
              />
            </TouchableOpacity>
          }
          secureTextEntry={hidePassword}
        />
        <AppButton
          title="Ingresar"
          type="solid"
          onPress={handleSignin}
          containerStyle={styles.submitButton}
        />
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  master: {
    padding: 20,
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'stretch',
    justifyContent: 'center',
  },
  card: {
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
  },
  logo: {
    width: 120,
    height: 120,
    alignSelf: 'center',
    marginBottom: 12,
  },
  header: {
    fontSize: 30,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: 6,
    alignSelf: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: colors.textMuted,
    marginBottom: 24,
    textAlign: 'center',
  },
  submitButton: {
    marginTop: 8,
  },
});

export default Signin;
