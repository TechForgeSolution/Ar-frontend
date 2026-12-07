import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { WebView } from 'react-native-webview';

const SPOT_URL = 'https://cfpamnetwork.com/Pub/ar.mp4';

const SpotPublicitaireScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const [loading, setLoading] = useState(true);
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Retour" onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#172554" />
        </TouchableOpacity>
        <Text style={styles.title}>Spot Ange Raphaël</Text>
        <View style={styles.headerSpacer} />
      </View>
      <WebView source={{ uri: SPOT_URL }} style={styles.webview} allowsFullscreenVideo mediaPlaybackRequiresUserAction={false} onLoadStart={() => setLoading(true)} onLoadEnd={() => setLoading(false)} />
      {loading && <View pointerEvents="none" style={styles.loadingOverlay}><ActivityIndicator size="large" color="#2563EB" /><Text style={styles.loadingText}>Chargement de la vidéo...</Text></View>}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  header: { height: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E2E8F0' },
  backButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  title: { color: '#172554', fontSize: 17, fontWeight: '700' },
  headerSpacer: { width: 36 },
  webview: { flex: 1, backgroundColor: '#000000' },
  loadingOverlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  loadingText: { marginTop: 12, color: '#64748B', fontSize: 14 },
});

export default SpotPublicitaireScreen;
