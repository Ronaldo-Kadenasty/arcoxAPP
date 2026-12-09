import React, { useState, useContext, useEffect } from 'react';
import { FontAwesome } from '@expo/vector-icons';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import AppInput from '../components/ui/AppInput';
import AppButton from '../components/ui/AppButton';
import { Context as AuthContext } from '../context/AuthContext';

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
    <View style={styles.master}>
      <Text style={styles.header}>Arcox Ventas</Text>
      <AppInput
        placeholder="Correo Electrónico"
        onChangeText={setEmail}
        value={email}
        keyboardType="email-address"
        leftIcon={<FontAwesome name="envelope" size={24} color="#333" />}
      />
      <AppInput
        placeholder="Contraseña"
        onChangeText={setPassword}
        value={password}
        leftIcon={<FontAwesome name="key" size={24} color="#333" />}
        rightIcon={
          <TouchableOpacity onPress={() => setHidePassword(!hidePassword)}>
            <FontAwesome
              name={hidePassword ? 'eye-slash' : 'eye'}
              size={24}
              color="#333"
            />
          </TouchableOpacity>
        }
        secureTextEntry={hidePassword}
      />
      <AppButton
        title="Ingresar"
        type="clear"
        onPress={handleSignin}
      />
      {/* <View style={styles.link}>
        <Text style={styles.text}>Dont have an account? </Text>
        <TouchableOpacity onPress={() => {}}>
          <Text style={styles.text}>Sign up Here.</Text>
        </TouchableOpacity>
      </View> */}
    </View>
  );
};

const styles = StyleSheet.create({
  master: {
    padding: 16,
    flex: 1,
    alignItems: 'stretch',
    justifyContent: 'center',
  },
  header: {
    fontSize: 32,
    marginBottom: 18,
    alignSelf: 'center',
  },
  text: {
    fontSize: 16,
    marginTop: 16,
  },
  link: {
    flexDirection: 'row',
    justifyContent: 'center',
  },
});

export default Signin;
