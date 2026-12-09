import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

const AppCard = ({ title, children, containerStyle }) => {
  return (
    <View style={[styles.card, containerStyle]}>
      {title ? (
        <>
          <Text style={styles.title}>{title}</Text>
          <View style={styles.divider} />
        </>
      ) : null}
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e1e8ee',
    padding: 15,
    margin: 15,
    marginBottom: 0,
    elevation: 1,
    shadowColor: 'rgba(0,0,0,0.2)',
    shadowOffset: { height: 0, width: 0 },
    shadowOpacity: 1,
    shadowRadius: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
    color: '#43484d',
    marginBottom: 12,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#bcbbc1',
    marginBottom: 12,
  },
});

export default AppCard;
