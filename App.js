import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { WebView } from 'react-native-webview';
import { FILTER_SCRIPT } from './filter';

const FOLLOWING_URL = 'https://www.instagram.com/?variant=following';

// Algorithm-only pages: never load them, even from a pasted link.
function isBlocked(url) {
  try {
    const { hostname, pathname } = new URL(url);
    if (!hostname.endsWith('instagram.com')) return false;
    return /^\/reels(\/|$)(?!audio)/.test(pathname) || /^\/explore\/?$/.test(pathname) || /^\/explore\/(?!search|tags|locations)/.test(pathname);
  } catch {
    return false;
  }
}

export default function App() {
  const webRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [hiddenCount, setHiddenCount] = useState(0);

  const goHome = () => {
    webRef.current?.injectJavaScript(`window.location.replace(${JSON.stringify(FOLLOWING_URL)}); true;`);
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <StatusBar style="dark" />
        <View style={styles.header}>
          <Text style={styles.title}>Following</Text>
          <Text style={styles.subtitle}>
            {hiddenCount > 0 ? `${hiddenCount} suggested hidden` : 'Newest first · no algorithm'}
          </Text>
          <Pressable onPress={goHome} style={styles.button} hitSlop={10}>
            <Text style={styles.buttonText}>Feed</Text>
          </Pressable>
        </View>

        <WebView
          ref={webRef}
          source={{ uri: FOLLOWING_URL }}
          // Runs before Instagram's own code on every page load.
          injectedJavaScriptBeforeContentLoaded={FILTER_SCRIPT}
          injectedJavaScript={FILTER_SCRIPT}
          onMessage={(e) => {
            try {
              const msg = JSON.parse(e.nativeEvent.data);
              if (msg.type === 'hidden') setHiddenCount((n) => n + msg.data);
            } catch {}
          }}
          onShouldStartLoadWithRequest={(req) => {
            if (isBlocked(req.url)) {
              goHome();
              return false;
            }
            return true;
          }}
          onLoadStart={() => setLoading(true)}
          onLoadEnd={() => setLoading(false)}
          // Stay logged in between launches.
          sharedCookiesEnabled
          thirdPartyCookiesEnabled
          domStorageEnabled
          pullToRefreshEnabled
          allowsBackForwardNavigationGestures
          allowsInlineMediaPlayback
          // Videos don't autoplay with sound, like the old app.
          mediaPlaybackRequiresUserAction
          style={styles.web}
        />
        {loading && (
          <View style={styles.loader} pointerEvents="none">
            <ActivityIndicator />
          </View>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#dbdbdb',
  },
  title: { fontSize: 20, fontWeight: '700', color: '#262626' },
  subtitle: { flex: 1, marginLeft: 10, fontSize: 12, color: '#8e8e8e' },
  button: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: '#efefef' },
  buttonText: { fontWeight: '600', color: '#262626' },
  web: { flex: 1 },
  loader: { position: 'absolute', top: 70, left: 0, right: 0, alignItems: 'center' },
});
