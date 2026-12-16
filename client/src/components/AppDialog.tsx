import React, {useState} from 'react';
import {Keyboard, Modal, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {colors, typography} from '../styles/theme';

type Choice = {
  text: string;
  style?: 'cancel' | 'destructive';
  onPress?: () => void;
};
type Prompt = {title: string; message: string; choices: Choice[]};

export function useAppDialog() {
  const [prompt, setPrompt] = useState<Prompt | null>(null);

  function showDialog(title: string, message: string, choices: Choice[] = [{text: 'OK'}]) {
    Keyboard.dismiss();
    setPrompt({title, message, choices});
  }

  function close(choice?: Choice) {
    setPrompt(null);
    choice?.onPress?.();
  }

  const dialog = prompt && (
    <Modal transparent animationType="fade" onRequestClose={() => close(prompt.choices.find(c => c.style === 'cancel') ??
      (prompt.choices.length === 1 ? prompt.choices[0] : undefined))}>
      <SafeAreaView style={styles.overlay}>
        <View style={styles.panel} accessibilityViewIsModal>
          <ScrollView bounces={false} contentContainerStyle={styles.content}>
            <Text accessibilityRole="header" style={styles.title}>{prompt.title}</Text>
            <Text style={styles.message}>{prompt.message}</Text>
            <View style={styles.actions}>
              {prompt.choices.map(choice => (
                <Pressable key={choice.text} accessibilityRole="button" accessibilityLabel={choice.text} onPress={() => close(choice)}
                  style={({pressed}) => [styles.button, choice.style === 'cancel' && styles.cancel,
                    choice.style === 'destructive' && styles.destructive, pressed && styles.pressed]}>
                  <Text style={styles.buttonText}>{choice.text}</Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
  return {showDialog, dialog};
}

const styles = StyleSheet.create({
  overlay: {flex: 1, backgroundColor: 'rgba(9, 6, 22, 0.78)', justifyContent: 'center', alignItems: 'center', padding: 20},
  panel: {width: '100%', maxWidth: 420, maxHeight: '100%', borderRadius: 24, borderWidth: 1,
    borderColor: '#655078', backgroundColor: colors.card, overflow: 'hidden'},
  content: {padding: 24, gap: 12},
  title: {fontFamily: typography.fonts.display, fontSize: 21, color: colors.textPrimary},
  message: {fontFamily: typography.fonts.regular, fontSize: 16, lineHeight: 24, color: colors.textSecondary},
  actions: {marginTop: 8, gap: 10},
  button: {minHeight: 48, borderRadius: 14, backgroundColor: '#7436A8', alignItems: 'center', justifyContent: 'center', padding: 12},
  cancel: {backgroundColor: 'transparent', borderWidth: 1, borderColor: '#746188'},
  destructive: {backgroundColor: '#893856'},
  pressed: {opacity: 0.75},
  buttonText: {fontFamily: typography.fonts.bold, fontSize: 15, color: colors.textPrimary, textAlign: 'center'},
});
