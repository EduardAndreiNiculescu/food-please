// Puntea către codul nativ al aplicației (app/ios/Nibiru/NibiruNative.swift):
// Live Activity pentru comanda activă și vibrații scurte. Pe orice altceva decât iOS nu face nimic.
import { NativeModules, Platform, TurboModuleRegistry, type TurboModule } from 'react-native';

interface Spec extends TurboModule {
  liveActivity(json: string): void;
  haptic(kind: string): void;
}

let mod: Spec | null | undefined;

function native(): Spec | null {
  if (mod !== undefined) return mod;
  mod = null;
  if (Platform.OS !== 'ios') return mod;
  try {
    mod = TurboModuleRegistry.get<Spec>('NibiruNative') ?? (NativeModules.NibiruNative as Spec | undefined) ?? null;
  } catch {
    mod = (NativeModules.NibiruNative as Spec | undefined) ?? null;
  }
  return mod;
}

export type HapticKind = 'light' | 'medium' | 'select' | 'success' | 'warning' | 'error';

export function haptic(kind: HapticKind = 'light'): void {
  try {
    native()?.haptic(kind);
  } catch {
    // fără vibrație, nimic grav
  }
}

export function sendLiveActivity(json: string): void {
  try {
    native()?.liveActivity(json);
  } catch {
    // iOS vechi sau Live Activities oprite din Setări
  }
}
