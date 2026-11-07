// mobile/src/components/ErrorBoundary.js
// ─────────────────────────────────────────────────────────────
// Catches render errors and shows the fallback screen from client/src/main.jsx: logo,
// "Something went wrong" and a "Reload App" button that restarts the JS app.
// ─────────────────────────────────────────────────────────────
import { Component } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { reloadAppAsync } from 'expo';
import { colors, em, fonts, textReset } from '../theme';

const LOGO = require('../../assets/images/circle-logo.png');

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('Uncaught render error:', error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <View style={styles.screen}>
        <Image source={LOGO} style={styles.logo} />
        <Text style={styles.title}>Something went wrong</Text>
        <Pressable onPress={() => reloadAppAsync()} style={styles.button}>
          <Text style={styles.buttonText}>Reload App</Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
    padding: 24,
    backgroundColor: colors.bg,
  },
  logo: { width: 72, height: 72 },
  // h1: the global heading font (Bebas Neue) with the inline size and weight
  title: {
    ...textReset,
    fontFamily: fonts.display,
    fontWeight: '600',
    fontSize: 22,
    lineHeight: 22 * 1.1,
    letterSpacing: em(0.03, 22),
    color: colors.accent,
    textAlign: 'center',
  },
  button: {
    marginTop: 8,
    paddingVertical: 12,
    paddingHorizontal: 28,
    borderRadius: 12,
    backgroundColor: colors.accent,
  },
  // A <button> does not inherit the page font, so the web renders it in the system font.
  buttonText: {
    ...textReset,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: em(0.04, 15),
    color: colors.onAccent,
  },
});
