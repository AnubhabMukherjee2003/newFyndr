import React from 'react';
import { View, ScrollView, StyleSheet, ViewStyle, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView, Edge, useSafeAreaInsets } from 'react-native-safe-area-context';
import Background from './Background';

type Props = {
  children: React.ReactNode;
  scroll?: boolean;
  edges?: Edge[];
  style?: ViewStyle | ViewStyle[];
  contentContainerStyle?: ViewStyle | ViewStyle[];
  keyboardAware?: boolean;
  keyboardOffset?: number;
};

export default function Screen({ children, scroll = false, edges = ['top'], style, contentContainerStyle, keyboardAware = true, keyboardOffset = 0 }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <Background>
      <SafeAreaView edges={edges} style={styles.safe}>
        {keyboardAware ? (
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={keyboardOffset}
          >
            {scroll ? (
              <ScrollView
                contentContainerStyle={[
                  styles.contentContainer,
                  { paddingBottom: Math.max(24, insets.bottom) },
                  contentContainerStyle,
                ]}
                keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
                keyboardShouldPersistTaps="handled"
              >
                {children}
              </ScrollView>
            ) : (
              <View style={[styles.content, style]}>{children}</View>
            )}
          </KeyboardAvoidingView>
        ) : (
          <>
            {scroll ? (
              <ScrollView
                contentContainerStyle={[
                  styles.contentContainer,
                  { paddingBottom: Math.max(24, insets.bottom) },
                  contentContainerStyle,
                ]}
                keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
                keyboardShouldPersistTaps="handled"
              >
                {children}
              </ScrollView>
            ) : (
              <View style={[styles.content, style]}>{children}</View>
            )}
          </>
        )}
      </SafeAreaView>
    </Background>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  content: { flex: 1 },
  contentContainer: { paddingBottom: 24 },
});
