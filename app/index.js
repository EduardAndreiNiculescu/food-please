/**
 * Nibiru · React Native CLI (iOS).
 */
import { AppRegistry } from 'react-native';
import notifee from 'react-native-notify-kit';
import App from './src/App';
import { name as appName } from './app.json';

// Notificările apăsate cât aplicația e în fundal; navigarea se face la revenire (src/App.tsx).
notifee.onBackgroundEvent(async () => {});

AppRegistry.registerComponent(appName, () => App);
