import React, { useState, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  Image,
  TouchableOpacity,
  Alert,
  ScrollView,
  ActivityIndicator,
  SafeAreaView,
  StatusBar,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';

// ─── Utility helpers ───────────────────────────────────────────────────────────

const formatBytes = (bytes) => {
  if (!bytes || bytes === 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const getSavingsPercent = (original, compressed) => {
  if (!original || !compressed) return 0;
  return Math.round(((original - compressed) / original) * 100);
};

// FIX 2: Added explicit blob cleaning to prevent OOM native memory crashes
const getBlobSize = async (uri) => {
  const response = await fetch(uri);
  const blob = await response.blob();
  const size = blob.size;
  if (blob.close) blob.close(); 
  return size;
};

// ─── Compression engine ────────────────────────────────────────────────────────

const compressToTarget = async (uri, targetKB = 200) => {
  const targetBytes = targetKB * 1024;

  let resizeWidth;
  if (targetKB >= 2048)      resizeWidth = 2560;
  else if (targetKB >= 1024) resizeWidth = 1920;
  else if (targetKB >= 500)  resizeWidth = 1280;
  else if (targetKB >= 200)  resizeWidth = 1080;
  else if (targetKB >= 100)  resizeWidth = 800;
  else                       resizeWidth = 600;

  let quality = 0.92;
  let result = null;
  let lastSize = null;

  for (let attempt = 0; attempt < 6; attempt++) {
    result = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: resizeWidth } }],
      { compress: quality, format: ImageManipulator.SaveFormat.JPEG }
    );

    try {
      lastSize = await getBlobSize(result.uri);
    } catch {
      lastSize = null;
      break;
    }

    if (lastSize <= targetBytes) break;
    
    // FIX 1: Exit early if quality hits minimum capability floor to save UI thread
    if (quality <= 0.05) break;

    const ratio = targetBytes / lastSize;
    quality = Math.max(0.05, quality * ratio * 0.88);
  }

  return { uri: result.uri, size: lastSize };
};

const TARGETS = [
  { label: '< 2 MB',   kb: 2048, hint: 'Large portals' },
  { label: '< 1 MB',   kb: 1024, hint: 'Standard uploads' },
  { label: '< 500 KB', kb: 500,  hint: 'Most govt portals' },
  { label: '< 200 KB', kb: 200,  hint: 'Strict ID uploads' },
  { label: '< 100 KB', kb: 100,  hint: 'Email attachments' },
  { label: '< 50 KB',  kb: 50,   hint: 'Tiny profile pics' },
];

export default function App() {
  const [screen, setScreen] = useState('home');
  const [originalImage, setOriginalImage] = useState(null);
  const [compressedImage, setCompressedImage] = useState(null);
  const [selectedTarget, setSelectedTarget] = useState(TARGETS[2]);
  const [loading, setLoading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);

  const pickImage = async () => {
    try {
      let result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 1,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        let actualSize = asset.fileSize || 0;
        if (!actualSize) {
          try {
            actualSize = await getBlobSize(asset.uri);
          } catch {
            actualSize = 0;
          }
        }

        setOriginalImage({
          uri: asset.uri,
          size: actualSize,
          width: asset.width,
          height: asset.height,
        });
        setCompressedImage(null);
        setDownloaded(false);
        setScreen('home');
      }
    } catch (e) {
      Alert.alert('Error picking image', e.message);
    }
  };

  const runCompression = useCallback(async () => {
    if (!originalImage) return;
    setLoading(true);
    try {
      const output = await compressToTarget(originalImage.uri, selectedTarget.kb);
      setCompressedImage(output);
      setDownloaded(false);
      setScreen('result');
    } catch (e) {
      Alert.alert('Compression failed', e.message || 'Try a different image.');
    } finally {
      setLoading(false);
    }
  }, [originalImage, selectedTarget]);

  const downloadToGallery = async () => {
    if (!compressedImage) return;
    try {
      const { status } = await MediaLibrary.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Permission needed',
          'Go to Settings → Apps → TinyCompress → Permissions → Photos → Allow'
        );
        return;
      }
      const asset = await MediaLibrary.createAssetAsync(compressedImage.uri);
      await MediaLibrary.createAlbumAsync('TinyCompress', asset, false);
      setDownloaded(true);
      Alert.alert('✅ Saved!', 'Image saved to your gallery under "TinyCompress" album.');
    } catch (e) {
      Alert.alert('Save failed', e.message);
    }
  };

  const shareImage = async () => {
    if (!compressedImage) return;
    try {
      await Sharing.shareAsync(compressedImage.uri, {
        mimeType: 'image/jpeg',
        dialogTitle: 'Share your compressed image',
      });
    } catch (e) {
      Alert.alert('Error', e.message);
    }
  };

  const savings = compressedImage
    ? getSavingsPercent(originalImage?.size, compressedImage?.size)
    : 0;

  if (screen === 'home') {
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar barStyle="dark-content" />
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

          <View style={styles.header}>
            <Text style={styles.appName}>TinyCompress</Text>
            <Text style={styles.tagline}>Shrink images locally · No upload · No cloud</Text>
          </View>

          <TouchableOpacity style={styles.dropZone} onPress={pickImage} activeOpacity={0.75}>
            {originalImage ? (
              <Image source={{ uri: originalImage.uri }} style={styles.previewThumb} resizeMode="cover" />
            ) : (
              <View style={styles.dropZonePlaceholder}>
                <Text style={styles.dropZoneIcon}>🖼</Text>
                <Text style={styles.dropZoneTitle}>Tap to choose a photo</Text>
                <Text style={styles.dropZoneHint}>JPG, PNG, WEBP supported</Text>
              </View>
            )}
          </TouchableOpacity>

          {originalImage && (
            <View style={styles.fileInfoRow}>
              <Text style={styles.fileInfoLabel}>Original size</Text>
              <Text style={styles.fileInfoValue}>{formatBytes(originalImage.size)}</Text>
            </View>
          )}

          <Text style={styles.sectionLabel}>Target file size</Text>
          <View style={styles.targetGrid}>
            {TARGETS.map((t) => (
              <TouchableOpacity
                key={t.kb}
                style={[styles.targetCard, selectedTarget.kb === t.kb && styles.targetCardActive]}
                onPress={() => setSelectedTarget(t)}
                activeOpacity={0.7}
              >
                <Text style={[styles.targetLabel, selectedTarget.kb === t.kb && styles.targetLabelActive]}>
                  {t.label}
                </Text>
                <Text style={[styles.targetHint, selectedTarget.kb === t.kb && styles.targetHintActive]}>
                  {t.hint}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity
            style={[styles.compressBtn, (!originalImage || loading) && styles.compressBtnDisabled]}
            onPress={runCompression}
            disabled={!originalImage || loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.compressBtnText}>
                {originalImage ? `Compress to ${selectedTarget.label}` : 'Choose a photo first'}
              </Text>
            )}
          </TouchableOpacity>

          <Text style={styles.privacyNote}>
            🔒 Everything stays on your device. No files are uploaded anywhere.
          </Text>

        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        <TouchableOpacity style={styles.backBtn} onPress={() => setScreen('home')} activeOpacity={0.7}>
          <Text style={styles.backBtnText}>← Back</Text>
        </TouchableOpacity>

        <View style={styles.successBadge}>
          <Text style={styles.successBadgeText}>
            {savings >= 60 ? '🎉' : savings >= 30 ? '✅' : 'ℹ️'}{' '}
            {compressedImage?.size ? `Reduced by ${savings}%` : 'Compression done!'}
          </Text>
        </View>

        <View style={styles.previewRow}>
          <View style={styles.previewCol}>
            <Text style={styles.previewColLabel}>Before</Text>
            <Image source={{ uri: originalImage.uri }} style={styles.previewImg} resizeMode="cover" />
            <Text style={styles.previewSize}>{formatBytes(originalImage.size)}</Text>
          </View>
          <View style={styles.previewArrow}>
            <Text style={styles.previewArrowText}>→</Text>
          </View>
          <View style={styles.previewCol}>
            <Text style={styles.previewColLabel}>After</Text>
            <Image source={{ uri: compressedImage.uri }} style={styles.previewImg} resizeMode="cover" />
            <Text style={[styles.previewSize, styles.previewSizeGreen]}>
              {formatBytes(compressedImage.size)}
            </Text>
          </View>
        </View>

        {compressedImage.size != null && (
          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{formatBytes(originalImage.size - compressedImage.size)}</Text>
              <Text style={styles.statLabel}>Space saved</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{savings}%</Text>
              <Text style={styles.statLabel}>Size reduction</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{formatBytes(compressedImage.size)}</Text>
              <Text style={styles.statLabel}>Final size</Text>
            </View>
          </View>
        )}

        {compressedImage.size != null && compressedImage.size <= selectedTarget.kb * 1024 ? (
          <View style={styles.targetMetBanner}>
            <Text style={styles.targetMetText}>✓ Under {selectedTarget.label} — ready to upload!</Text>
          </View>
        ) : (
          <View style={styles.targetNotMetBanner}>
            <Text style={styles.targetNotMetText}>Try a smaller target or compress again.</Text>
          </View>
        )}

        <TouchableOpacity
          style={[styles.downloadBtn, downloaded && styles.downloadBtnDone]}
          onPress={downloaded ? undefined : downloadToGallery}
          activeOpacity={downloaded ? 1 : 0.85}
        >
          <Text style={styles.downloadBtnText}>
            {downloaded ? '✓ Saved to Gallery' : '⬇️ Download to Gallery'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.shareBtn} onPress={shareImage} activeOpacity={0.85}>
          <Text style={styles.shareBtnText}>🔗 Share Image</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.anotherBtn}
          // FIX 3: Reset current image pointers context completely before triggering pickImage
          onPress={() => {
            setCompressedImage(null);
            setOriginalImage(null);
            setScreen('home');
            pickImage();
          }}
          activeOpacity={0.7}
        >
          <Text style={styles.anotherBtnText}>Compress Another Image</Text>
        </TouchableOpacity>

        <View style={styles.supportBox}>
          <Text style={styles.supportTitle}>About TinyCompress</Text>
          <Text style={styles.supportText}>
            Hi! I'm a developer from Bhutan. I built TinyCompress to solve a
            problem I faced every day — strict file size limits on government
            portals. It's completely free, no ads, no cloud. If it helped you,
            a small coffee keeps it alive ☕
          </Text>
          <TouchableOpacity
            style={styles.coffeeBtn}
            onPress={() => Alert.alert('Thank you! ☕', 'Support link coming soon in the next update.')}
            activeOpacity={0.8}
          >
            <Text style={styles.coffeeBtnText}>☕ Buy Me a Coffee</Text>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

// ─── Styles ────────────────────────────────────────────────────────────────────

const BLUE        = '#007AFF';
const GREEN       = '#34C759';
const GRAY_BG     = '#F2F2F7';
const GRAY_BORDER = '#E5E5EA';
const GRAY_TEXT   = '#8E8E93';
const DARK        = '#1C1C1E';

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  scrollContent: { padding: 20, paddingBottom: 48 },

  header: { alignItems: 'center', marginTop: 16, marginBottom: 28 },
  appName: { fontSize: 30, fontWeight: '800', color: DARK, letterSpacing: -0.5 },
  tagline: { fontSize: 13, color: GRAY_TEXT, marginTop: 4, textAlign: 'center' },

  dropZone: {
    borderWidth: 2, borderColor: BLUE, borderStyle: 'dashed', borderRadius: 16,
    height: 180, overflow: 'hidden', marginBottom: 12,
    alignItems: 'center', justifyContent: 'center', backgroundColor: '#F0F6FF',
  },
  dropZonePlaceholder: { alignItems: 'center' },
  dropZoneIcon: { fontSize: 40, marginBottom: 10 },
  dropZoneTitle: { fontSize: 16, fontWeight: '600', color: BLUE },
  dropZoneHint: { fontSize: 13, color: GRAY_TEXT, marginTop: 4 },
  previewThumb: { width: '100%', height: '100%' },

  fileInfoRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    backgroundColor: GRAY_BG, borderRadius: 10,
    paddingHorizontal: 16, paddingVertical: 10, marginBottom: 24,
  },
  fileInfoLabel: { fontSize: 14, color: GRAY_TEXT },
  fileInfoValue: { fontSize: 14, fontWeight: '600', color: DARK },

  sectionLabel: {
    fontSize: 13, fontWeight: '600', color: GRAY_TEXT,
    marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.5,
  },
  targetGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 28 },
  // FIX 4: Explicit width percentages instead of flex: 1 rules to clear grid engine conflicts
  targetCard: {
    width: '47%', borderWidth: 1.5, borderColor: GRAY_BORDER,
    borderRadius: 12, padding: 12, backgroundColor: '#fff',
  },
  targetCardActive: { borderColor: BLUE, backgroundColor: '#EEF5FF' },
  targetLabel: { fontSize: 15, fontWeight: '700', color: DARK },
  targetLabelActive: { color: BLUE },
  targetHint: { fontSize: 12, color: GRAY_TEXT, marginTop: 2 },
  targetHintActive: { color: '#5A9BFF' },

  compressBtn: {
    backgroundColor: BLUE, borderRadius: 14,
    paddingVertical: 17, alignItems: 'center', marginBottom: 16,
  },
  compressBtnDisabled: { backgroundColor: '#B0C8FF' },
  compressBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  privacyNote: { textAlign: 'center', fontSize: 12, color: GRAY_TEXT, marginTop: 4 },

  backBtn: { marginTop: 12, marginBottom: 20 },
  backBtnText: { color: BLUE, fontSize: 16, fontWeight: '500' },

  successBadge: {
    backgroundColor: '#EAFAF1', borderRadius: 12, paddingVertical: 12,
    paddingHorizontal: 20, alignItems: 'center', marginBottom: 20,
    borderWidth: 1, borderColor: '#C7F0D8',
  },
  successBadgeText: { fontSize: 16, fontWeight: '600', color: '#1A7A3F' },

  previewRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  previewCol: { flex: 1, alignItems: 'center' },
  previewColLabel: {
    fontSize: 12, fontWeight: '600', color: GRAY_TEXT,
    marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5,
  },
  previewImg: { width: '100%', aspectRatio: 1, borderRadius: 12, backgroundColor: GRAY_BG },
  previewSize: { fontSize: 13, fontWeight: '600', color: DARK, marginTop: 6 },
  previewSizeGreen: { color: GREEN },
  previewArrow: { paddingHorizontal: 10 },
  previewArrowText: { fontSize: 22, color: GRAY_TEXT },

  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  statCard: {
    flex: 1, backgroundColor: GRAY_BG, borderRadius: 12,
    padding: 12, alignItems: 'center',
  },
  statValue: { fontSize: 15, fontWeight: '800', color: DARK, marginBottom: 2 },
  statLabel: { fontSize: 11, color: GRAY_TEXT, textAlign: 'center' },

  targetMetBanner: {
    backgroundColor: '#EAFAF1', borderRadius: 10, paddingVertical: 12,
    paddingHorizontal: 16, marginBottom: 20, borderWidth: 1, borderColor: '#C7F0D8',
  },
  targetMetText: { fontSize: 14, fontWeight: '600', color: '#1A7A3F', textAlign: 'center' },
  targetNotMetBanner: {
    backgroundColor: '#FFF5EC', borderRadius: 10, paddingVertical: 12,
    paddingHorizontal: 16, marginBottom: 20, borderWidth: 1, borderColor: '#FFD9B3',
  },
  targetNotMetText: { fontSize: 13, color: '#A85000', textAlign: 'center' },

  downloadBtn: {
    backgroundColor: GREEN, borderRadius: 14,
    paddingVertical: 17, alignItems: 'center', marginBottom: 12,
  },
  downloadBtnDone: { backgroundColor: '#A8D5B5' },
  downloadBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },

  shareBtn: {
    borderWidth: 1.5, borderColor: GREEN, borderRadius: 14,
    paddingVertical: 15, alignItems: 'center', marginBottom: 12,
  },
  shareBtnText: { color: GREEN, fontSize: 16, fontWeight: '600' },

  anotherBtn: {
    borderWidth: 1.5, borderColor: BLUE, borderRadius: 14,
    paddingVertical: 15, alignItems: 'center', marginBottom: 28,
  },
  anotherBtnText: { color: BLUE, fontSize: 16, fontWeight: '600' },

  supportBox: {
    backgroundColor: '#FFFBF0', borderRadius: 16, padding: 20,
    alignItems: 'center', borderWidth: 1, borderColor: '#FFE8A3',
  },
  supportTitle: { fontSize: 17, fontWeight: '700', color: DARK, marginBottom: 6 },
  supportText: {
    fontSize: 13, color: '#665500', textAlign: 'center', lineHeight: 20, marginBottom: 14,
  },
  coffeeBtn: {
    backgroundColor: '#FFDD57', borderRadius: 10, paddingVertical: 12, paddingHorizontal: 24,
  },
  coffeeBtnText: { fontSize: 15, fontWeight: '700', color: '#3D2800' },
});