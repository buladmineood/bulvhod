// Каквото общите правила очакват от браузъра, а на телефона го няма. Зарежда се преди всичко друго.
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';

if (Platform.OS !== 'web') {
  const c = globalThis.crypto ?? {};
  if (!c.getRandomValues || !c.randomUUID) {
    Object.defineProperty(globalThis, 'crypto', { configurable: true, value: { getRandomValues: (x) => Crypto.getRandomValues(x), randomUUID: () => Crypto.randomUUID() } });
  }
}
