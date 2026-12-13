import { createNavigationContainerRef } from '@react-navigation/native';

export type RootStackParamList = {
  Main: undefined;
  Vendor: { id: string };
  Item: { vendorId: string; itemId: string };
  Cart: undefined;
  Checkout: undefined;
  Order: { id: string };
  Orders: undefined;
  Settings: undefined;
};

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

export function openScreen(name: 'Cart' | 'Orders'): void {
  if (navigationRef.isReady()) navigationRef.navigate(name);
}

export function openOrder(id: string): void {
  if (navigationRef.isReady()) navigationRef.navigate('Order', { id });
}
