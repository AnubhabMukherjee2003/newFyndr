import React, {useCallback, useContext, useEffect, useRef} from 'react';
import {Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View, type ViewStyle} from 'react-native';
import {SafeAreaView, type Edge} from 'react-native-safe-area-context';
import {BottomTabBarHeightContext} from '@react-navigation/bottom-tabs';
import Background from './Background';

type Props = {
  children: React.ReactNode;
  scroll?: boolean;
  edges?: Edge[];
  style?: ViewStyle | ViewStyle[];
  contentContainerStyle?: ViewStyle | ViewStyle[];
};

const stackEdges: Edge[] = ['top', 'left', 'right', 'bottom'];
const tabEdges: Edge[] = ['top', 'left', 'right'];
const fieldGap = 16;

export default function Screen({children, scroll = false, edges, style, contentContainerStyle}: Props) {
  const tabHeight = useContext(BottomTabBarHeightContext);
  const scrollRef = useRef<ScrollView>(null);
  const contentRef = useRef<View>(null);
  const height = useRef(0);
  const offset = useRef(0);
  const frame = useRef<number | undefined>(undefined);

  // Android resizes the viewport. Reveal the focused field after the resized
  // layout arrives, including when focus moves while the IME is already open.
  const revealInput = useCallback(() => {
    if (Platform.OS !== 'android' || !Keyboard.isVisible()) return;
    if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      frame.current = undefined;
      const field = TextInput.State.currentlyFocusedInput();
      if (!field || !contentRef.current || !height.current) return;
      field.measureLayout(contentRef.current, (_x, top, _width, fieldHeight) => {
        if (!Keyboard.isVisible() || field !== TextInput.State.currentlyFocusedInput()) return;
        const visibleTop = offset.current;
        const visibleBottom = visibleTop + height.current;
        if (top < visibleTop + fieldGap) {
          scrollRef.current?.scrollTo({y: Math.max(0, top - fieldGap), animated: false});
        } else if (top + fieldHeight > visibleBottom - fieldGap) {
          scrollRef.current?.scrollTo({y: top + fieldHeight - height.current + fieldGap, animated: false});
        }
      });
    });
  }, []);

  useEffect(() => {
    if (!scroll || Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', revealInput);
    return () => {
      show.remove();
      if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    };
  }, [scroll, revealInput]);

  return <Background>
    <SafeAreaView edges={edges ?? (tabHeight == null ? stackEdges : tabEdges)} style={styles.flex}>
      {scroll ? (
        <ScrollView ref={scrollRef} innerViewRef={contentRef} style={[styles.flex, style]}
          contentContainerStyle={[styles.content, contentContainerStyle]}
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          contentInsetAdjustmentBehavior="never"
          keyboardShouldPersistTaps="handled" keyboardDismissMode="none"
          onFocus={revealInput}
          onLayout={event => { height.current = event.nativeEvent.layout.height; revealInput(); }}
          onScroll={event => { offset.current = event.nativeEvent.contentOffset.y; }}
          scrollEventThrottle={16}>
          {children}
        </ScrollView>
      ) : Platform.OS === 'ios' ? (
        <KeyboardAvoidingView behavior="padding" style={[styles.flex, style]}>{children}</KeyboardAvoidingView>
      ) : (
        <View style={[styles.flex, style]}>{children}</View>
      )}
    </SafeAreaView>
  </Background>;
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  content: {flexGrow: 1, paddingBottom: 24},
});
