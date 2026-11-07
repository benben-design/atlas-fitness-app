// mobile/src/hooks/useMinimizeOnBack.js
// ─────────────────────────────────────────────────────────────
// Android back on the screens where the web app minimizes (client/src/App.jsx back handler:
// sign in / sign up, onboarding and the active workout): the app goes to the background and
// keeps its state, instead of the navigator going back or Android closing the app.
// Active only while the screen is in front.
// ─────────────────────────────────────────────────────────────
import { useCallback } from 'react';
import { BackHandler } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { minimizeApp } from '../../modules/atlas-app';

export function useMinimizeOnBack() {
  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      minimizeApp();
      return true;
    });
    return () => subscription.remove();
  }, []));
}
