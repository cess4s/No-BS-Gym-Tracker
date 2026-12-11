import notifee, { EventType } from '@notifee/react-native';
import { registerRootComponent } from 'expo';
import App from './App';
import { initDatabase } from './src/db/database';
import { handleNotifeeAction } from './src/utils/notifications';

notifee.onBackgroundEvent(async ({ type, detail }) => {
  if (type === EventType.ACTION_PRESS) {
    initDatabase();
    await handleNotifeeAction(detail.pressAction?.id);
  }
});

registerRootComponent(App);
