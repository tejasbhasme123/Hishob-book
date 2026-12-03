import { Picker, type PickerProps, type PickerItemProps } from '@react-native-picker/picker';
import { Children, cloneElement, isValidElement } from 'react';
import { Platform } from 'react-native';
import { useTheme } from '../theme';

export function ThemedPicker<T>({ style, children, ...props }: PickerProps<T>) {
  const { colors } = useTheme();
  return <Picker {...props} {...(Platform.OS === 'android' ? { mode: 'dropdown' as const, dropdownIconColor: colors.text, dropdownIconRippleColor: colors.greenSoft } : {})}
    {...(Platform.OS === 'ios' ? { itemStyle: { color: colors.text, backgroundColor: colors.card } } : {})}
    style={[{ color: colors.text, backgroundColor: colors.card, minHeight: 52, borderColor: colors.border, borderRadius: 12 }, style]}>
    {Children.map(children, (child) => isValidElement<PickerItemProps<T>>(child)
      ? cloneElement(child, { color: colors.text, style: { color: colors.text, backgroundColor: colors.card } }) : child)}
  </Picker>;
}