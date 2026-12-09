import React from 'react';
import {
  TouchableOpacity,
  Text,
  View,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';

const AppButton = ({
  title,
  onPress,
  type = 'solid',
  icon,
  iconRight = false,
  containerStyle,
  buttonStyle,
  titleStyle,
  loading = false,
  loadingStyle,
  disabled = false,
}) => {
  const isOutline = type === 'outline';
  const isClear = type === 'clear';

  return (
    <View style={[styles.container, containerStyle]}>
      <TouchableOpacity
        onPress={onPress}
        disabled={disabled || loading}
        activeOpacity={0.7}
        style={[
          styles.button,
          isOutline && styles.outlineButton,
          isClear && styles.clearButton,
          !isOutline && !isClear && styles.solidButton,
          buttonStyle,
        ]}
      >
        {loading ? (
          <ActivityIndicator
            color={isOutline || isClear ? '#4285F4' : '#fff'}
            style={loadingStyle}
          />
        ) : (
          <View style={styles.content}>
            {icon && !iconRight ? <View style={styles.iconLeft}>{icon}</View> : null}
            <Text
              style={[
                styles.title,
                isOutline && styles.outlineTitle,
                isClear && styles.clearTitle,
                !isOutline && !isClear && styles.solidTitle,
                titleStyle,
              ]}
            >
              {title}
            </Text>
            {icon && iconRight ? <View style={styles.iconRight}>{icon}</View> : null}
          </View>
        )}
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
  button: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  solidButton: {
    backgroundColor: '#2089dc',
  },
  outlineButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#4285F4',
  },
  clearButton: {
    backgroundColor: 'transparent',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  solidTitle: {
    color: '#ffffff',
  },
  outlineTitle: {
    color: '#4285F4',
  },
  clearTitle: {
    color: '#2089dc',
  },
  iconLeft: {
    marginRight: 8,
  },
  iconRight: {
    marginLeft: 8,
  },
});

export default AppButton;
