import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { AppShell } from './src/app-shell';
import { AuthProvider } from './src/auth';
import { AppNavigator } from './src/navigation';

// Keep the logo splash up until the app says it is ready (navigation.tsx),
// so it is not just a flash on a fast terminal.
void SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ duration: 400, fade: true });

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <AuthProvider>
        <AppShell>
          <AppNavigator />
        </AppShell>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
