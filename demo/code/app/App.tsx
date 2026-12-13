import { DarkTheme, NavigationContainer, type Theme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React, { useEffect } from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppShell } from './components/AppShell';
import { ActiveOrderDock } from './food/components';
import { connectLive, disconnectLive } from './food/live';
import { startLiveActivitySync } from './food/liveActivity';
import { prefetchPhotos } from './food/photos';
import { initialOrderId, onPress } from './food/notifications';
import { CartScreen } from './food/screens/CartScreen';
import { CheckoutScreen } from './food/screens/CheckoutScreen';
import { FoodScreen } from './food/screens/FoodScreen';
import { ItemScreen } from './food/screens/ItemScreen';
import { OrderScreen } from './food/screens/OrderScreen';
import { OrdersScreen } from './food/screens/OrdersScreen';
import { SettingsScreen } from './food/screens/SettingsScreen';
import { VendorScreen } from './food/screens/VendorScreen';
import { activeOrders, hydrate, useFood } from './food/store';
import { ToastHost } from './food/ui';
import { navigationRef, openOrder, type RootStackParamList } from './navigation';
import { CalendarScreen } from './screens/CalendarScreen';
import { EventsScreen } from './screens/EventsScreen';
import { HomeScreen } from './screens/HomeScreen';
import { MapScreen } from './screens/MapScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { WelcomeScreen } from './screens/WelcomeScreen';
import { colors } from './theme';
import type { TabKey } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

const theme: Theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.background, card: colors.background, primary: colors.accentPink, text: colors.textPrimary, border: colors.outline },
};

function MainScreen() {
  const entered = useFood((s) => s.entered);
  const lang = useFood((s) => s.lang);
  const tab = useFood((s) => s.tab);
  const hasActive = useFood((s) => activeOrders(s.orders).length > 0);

  if (!entered) {
    return (
      <WelcomeScreen
        lang={lang}
        onLangChange={(l) => useFood.setState({ lang: l })}
        onContinueAsGuest={() => useFood.setState({ entered: true, tab: 'home' })}
      />
    );
  }

  const onTab = (next: TabKey) => useFood.setState({ tab: next, mapFocus: next === 'map' ? useFood.getState().mapFocus : null });

  return (
    <AppShell
      active={tab}
      onTabChange={onTab}
      fullBleed={tab === 'map'}
      badges={{ food: hasActive }}
      accessory={tab !== 'map' ? <ActiveOrderDock onPress={openOrder} /> : null}
    >
      {tab === 'home' && <HomeScreen />}
      {tab === 'events' && <EventsScreen />}
      {tab === 'food' && <FoodScreen />}
      {tab === 'map' && <MapScreen />}
      {tab === 'calendar' && <CalendarScreen />}
      {tab === 'profile' && <ProfileScreen onRegister={() => useFood.setState({ entered: false })} />}
    </AppShell>
  );
}

export default function App() {
  const hydrated = useFood((s) => s.hydrated);

  useEffect(() => {
    let alive = true;
    let stopLiveActivity: (() => void) | null = null;
    void hydrate().then(() => {
      if (!alive) return;
      connectLive();
      stopLiveActivity = startLiveActivitySync();
      prefetchPhotos();
    });
    const unsubscribe = onPress((id) => openOrder(id));
    void initialOrderId().then((id) => {
      if (id) setTimeout(() => openOrder(id), 600);
    });
    return () => {
      alive = false;
      unsubscribe();
      stopLiveActivity?.();
      disconnectLive();
    };
  }, []);

  if (!hydrated) return <View style={styles.boot} />;

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      <NavigationContainer ref={navigationRef} theme={theme}>
        <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background }, gestureEnabled: true }}>
          <Stack.Screen name="Main" component={MainScreen} />
          <Stack.Screen name="Vendor" component={VendorScreen} />
          <Stack.Screen
            name="Item"
            component={ItemScreen}
            // Card modal, nu formSheet: în formSheet, react-native-screens mută ScrollView-ul din foaie și conținutul dispărea.
            options={{ presentation: 'modal', contentStyle: { backgroundColor: '#111111' } }}
          />
          <Stack.Screen name="Cart" component={CartScreen} />
          <Stack.Screen name="Checkout" component={CheckoutScreen} />
          <Stack.Screen name="Order" component={OrderScreen} />
          <Stack.Screen name="Orders" component={OrdersScreen} />
          <Stack.Screen name="Settings" component={SettingsScreen} options={{ presentation: 'modal' }} />
        </Stack.Navigator>
      </NavigationContainer>
      <ToastHost />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  boot: { flex: 1, backgroundColor: colors.background },
});
