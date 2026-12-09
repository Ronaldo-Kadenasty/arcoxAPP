import React from 'react';
import {
  TouchableOpacity,
  Text,
  View,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import colors from '../../theme/colors';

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
        activeOpacity={0.75}
        style={[
          styles.button,
          isOutline && styles.outlineButton,
          isClear && styles.clearButton,
          !isOutline && !isClear && styles.solidButton,
          disabled && styles.disabledButton,
          buttonStyle,
        ]}
      >
        {loading ? (
          <ActivityIndicator
            color={isOutline || isClear ? colors.primary : colors.surface}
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
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  solidButton: {
    backgroundColor: colors.primary,
  },
  outlineButton: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  clearButton: {
    backgroundColor: 'transparent',
  },
  disabledButton: {
    opacity: 0.5,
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
    color: colors.surface,
  },
  outlineTitle: {
    color: colors.primary,
  },
  clearTitle: {
    color: colors.primary,
  },
  iconLeft: {
    marginRight: 8,
  },
  iconRight: {
    marginLeft: 8,
  },
});

export default AppButton;
