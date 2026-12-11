import { Tabs } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { NavBar } from '@/components/NavBar';
import { NavBarLockProvider } from '@/components/NavBarLock';
import { colors } from '@/constants/theme';

// New Plan's state (NewPlanProvider) comes from the root layout, shared with
// the Daily Rec page so its Start Planning opens the chat here.
export default function TabLayout() {
  return (
    <NavBarLockProvider>
      <StatusBar style="dark" />
      <Tabs
        tabBar={(props) => <NavBar {...props} />}
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: colors.white100 },
        }}>
        <Tabs.Screen name="index" />
        <Tabs.Screen name="planner" />
        <Tabs.Screen name="saved" />
        <Tabs.Screen name="account" />
      </Tabs>
    </NavBarLockProvider>
  );
}
