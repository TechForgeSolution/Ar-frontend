import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Linking, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest } from '../config/api';
import { useAuth } from '../context/AuthContext';

/**
 * Zone CFPAM du tableau de bord (100 % JavaScript, livrée par mise à jour OTA) :
 *  - bannière et liste des notifications envoyées par le CFPAM ;
 *  - « Mon matricule CFPAM » : l'élève voit ses frais, sa session et ses paiements, puis utilise son matricule
 *    comme code caisse (une seule fois, inscription payée) : le montant est crédité sur son solde.
 */

interface CfpamNotification {
  id: number;
  title: string;
  body: string;
  link?: string | null;
  banner_until?: string | null;
  created_at?: string;
}

interface Fee {
  label: string;
  amount: number;
  paid: number;
  remaining: number;
  due_date: string;
}

interface StudentInfo {
  matricule: string;
  full_name: string;
  entity: string;
  program: string;
  campaign: string;
  expected: number;
  paid: number;
  remaining: number;
  fees: Fee[];
  payment_deadline?: string | null;
  last_deadline?: string | null;
  exam_session?: string;
  exam_date?: string | null;
  registration_paid: boolean;
  used_here: boolean;
  used_by_me: boolean;
  offer: { montant: number };
}

const MATRICULE_KEY = 'cfpam_matricule';
const fcfa = (v: number) => `${Math.round(v).toLocaleString('fr-FR')} F`;
const date = (iso?: string | null) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR') : '');
const message = (error: any) =>
  error?.errors?.matricule?.[0] || error?.message || 'Le CFPAM est injoignable. Réessayez.';

export const CfpamPanel: React.FC<{ onCredited?: () => void }> = ({ onCredited }) => {
  const { token } = useAuth();
  const [banner, setBanner] = useState<CfpamNotification | null>(null);
  const [items, setItems] = useState<CfpamNotification[]>([]);
  const [showAll, setShowAll] = useState(false);
  const [matricule, setMatricule] = useState('');
  const [student, setStudent] = useState<StudentInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [redeeming, setRedeeming] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await apiRequest<{ data: { banner: CfpamNotification | null; items: CfpamNotification[] } }>(
        '/cfpam/notifications', { method: 'GET' }, token,
      );
      const data: any = response?.data ?? {};
      const hidden = data.banner ? await AsyncStorage.getItem(`cfpam_banner_${data.banner.id}`) : null;
      setBanner(data.banner && !hidden ? data.banner : null);
      setItems(data.items ?? []);
    } catch {
      // Le tableau de bord reste utilisable sans le CFPAM.
    }
    const saved = await AsyncStorage.getItem(MATRICULE_KEY);
    if (saved) setMatricule((current) => current || saved);
  }, [token]);

  useFocusEffect(useCallback(() => {
    load();
  }, [load]));

  const hideBanner = async () => {
    if (!banner) return;
    await AsyncStorage.setItem(`cfpam_banner_${banner.id}`, '1');
    setBanner(null);
  };

  const lookup = async () => {
    const value = matricule.trim().toUpperCase();
    if (!value) return;
    setLoading(true);
    try {
      const response = await apiRequest<{ data: StudentInfo }>(`/cfpam/matricule/${encodeURIComponent(value)}`, { method: 'GET' }, token);
      setStudent(response?.data ?? null);
      await AsyncStorage.setItem(MATRICULE_KEY, value);
    } catch (error) {
      setStudent(null);
      Alert.alert('Matricule CFPAM', message(error));
    } finally {
      setLoading(false);
    }
  };

  const redeem = async () => {
    if (!student) return;
    setRedeeming(true);
    try {
      const response = await apiRequest<{ message?: string }>(
        `/cfpam/matricule/${encodeURIComponent(student.matricule)}/redeem`, { method: 'POST' }, token,
      );
      Alert.alert('Matricule validé', response?.message ?? 'Montant crédité sur votre solde.');
      setStudent({ ...student, used_here: true, used_by_me: true });
      onCredited?.();
    } catch (error) {
      Alert.alert('Matricule CFPAM', message(error));
    } finally {
      setRedeeming(false);
    }
  };

  const open = (link?: string | null) => {
    if (link) Linking.openURL(link).catch(() => Alert.alert('Lien indisponible', 'Impossible d’ouvrir ce lien.'));
  };

  return (
    <View style={s.wrap}>
      {banner && (
        <TouchableOpacity style={s.banner} activeOpacity={banner.link ? 0.8 : 1} onPress={() => open(banner.link)}>
          <Ionicons name="megaphone-outline" size={20} color="#fff" />
          <View style={s.flex}>
            <Text style={s.bannerTitle}>{banner.title}</Text>
            <Text style={s.bannerBody}>{banner.body}</Text>
          </View>
          <TouchableOpacity onPress={hideBanner} hitSlop={10} accessibilityLabel="Masquer la bannière">
            <Ionicons name="close" size={18} color="#fff" />
          </TouchableOpacity>
        </TouchableOpacity>
      )}

      <View style={s.card}>
        <Text style={s.title}>Mon matricule CFPAM</Text>
        <Text style={s.hint}>Saisissez le matricule de votre reçu CFPAM pour voir vos paiements et débloquer vos cours.</Text>
        <View style={s.row}>
          <TextInput
            style={s.input}
            value={matricule}
            onChangeText={setMatricule}
            autoCapitalize="characters"
            autoCorrect={false}
            placeholder="Ex. AE26-AB12CD3"
            placeholderTextColor="#98A2B3"
            onSubmitEditing={lookup}
          />
          <TouchableOpacity style={s.button} onPress={lookup} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.buttonText}>Voir</Text>}
          </TouchableOpacity>
        </View>

        {student && (
          <View style={s.result}>
            <Text style={s.name}>{student.full_name}</Text>
            <Text style={s.muted}>{[student.entity, student.program, student.campaign].filter(Boolean).join(' · ')}</Text>
            {!!student.exam_session && (
              <Text style={s.muted}>Session d’examen : {student.exam_session}{student.exam_date ? ` (examen le ${date(student.exam_date)})` : ''}</Text>
            )}
            <View style={s.totals}>
              <Text style={s.total}>Payé {fcfa(student.paid)} / {fcfa(student.expected)}</Text>
              <Text style={[s.total, student.remaining > 0 ? s.due : s.ok]}>
                {student.remaining > 0 ? `Reste ${fcfa(student.remaining)}` : 'Tout est soldé'}
              </Text>
            </View>
            {student.fees.map((fee, index) => (
              <View key={`${fee.label}-${index}`} style={s.fee}>
                <Text style={s.feeLabel}>{fee.label}</Text>
                <Text style={[s.feeValue, fee.remaining > 0 ? s.due : s.ok]}>
                  {fee.remaining > 0 ? `${fcfa(fee.remaining)} avant le ${date(fee.due_date)}` : 'Payé'}
                </Text>
              </View>
            ))}
            {!!student.payment_deadline && student.remaining > 0 && (
              <Text style={s.muted}>À solder avant le {date(student.payment_deadline)}{student.last_deadline ? ` (dernier délai : ${date(student.last_deadline)})` : ''}.</Text>
            )}
            {student.used_by_me ? (
              <Text style={[s.muted, s.ok]}>Matricule déjà utilisé sur votre compte : le montant a été crédité.</Text>
            ) : student.used_here ? (
              <Text style={[s.muted, s.due]}>Ce matricule a déjà été utilisé sur un autre compte.</Text>
            ) : student.registration_paid ? (
              <TouchableOpacity style={[s.button, s.redeem]} onPress={redeem} disabled={redeeming}>
                {redeeming ? <ActivityIndicator color="#fff" /> : (
                  <Text style={s.buttonText}>Utiliser comme code caisse (+{fcfa(student.offer.montant)})</Text>
                )}
              </TouchableOpacity>
            ) : (
              <Text style={s.muted}>Votre matricule deviendra un code caisse dès que votre inscription sera payée au CFPAM.</Text>
            )}
          </View>
        )}
      </View>

      {items.length > 0 && (
        <View style={s.card}>
          <TouchableOpacity style={s.rowBetween} onPress={() => setShowAll(!showAll)}>
            <Text style={s.title}>Notifications CFPAM ({items.length})</Text>
            <Ionicons name={showAll ? 'chevron-up' : 'chevron-down'} size={18} color="#344054" />
          </TouchableOpacity>
          {(showAll ? items : items.slice(0, 2)).map((item) => (
            <TouchableOpacity key={item.id} style={s.notification} onPress={() => open(item.link)} activeOpacity={item.link ? 0.7 : 1}>
              <Text style={s.feeLabel}>{item.title}</Text>
              <Text style={s.muted}>{item.body}</Text>
              {!!item.created_at && <Text style={s.date}>{new Date(item.created_at).toLocaleDateString('fr-FR')}</Text>}
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
};

const s = StyleSheet.create({
  wrap: { gap: 12, marginBottom: 12 },
  flex: { flex: 1 },
  banner: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: '#142e75', borderRadius: 14, padding: 14 },
  bannerTitle: { color: '#fff', fontWeight: '700', fontSize: 15 },
  bannerBody: { color: '#E0E7FF', fontSize: 13, marginTop: 2 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#EAECF0' },
  title: { fontSize: 15, fontWeight: '700', color: '#101828' },
  hint: { fontSize: 12, color: '#667085', marginTop: 2, marginBottom: 10 },
  row: { flexDirection: 'row', gap: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  input: { flex: 1, height: 44, borderWidth: 1, borderColor: '#D0D5DD', borderRadius: 10, paddingHorizontal: 12, fontSize: 15, color: '#101828' },
  button: { height: 44, minWidth: 64, paddingHorizontal: 14, borderRadius: 10, backgroundColor: '#142e75', alignItems: 'center', justifyContent: 'center' },
  redeem: { marginTop: 10, backgroundColor: '#16A34A' },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 14, textAlign: 'center' },
  result: { marginTop: 12, gap: 4 },
  name: { fontSize: 16, fontWeight: '700', color: '#101828' },
  muted: { fontSize: 12, color: '#667085' },
  totals: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 6 },
  total: { fontSize: 13, fontWeight: '600', color: '#344054' },
  fee: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, paddingVertical: 4, borderTopWidth: 1, borderTopColor: '#F2F4F7' },
  feeLabel: { fontSize: 13, color: '#344054', fontWeight: '600', flexShrink: 1 },
  feeValue: { fontSize: 12, textAlign: 'right' },
  due: { color: '#B42318' },
  ok: { color: '#067647' },
  notification: { paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#F2F4F7', marginTop: 6 },
  date: { fontSize: 11, color: '#98A2B3', marginTop: 2 },
});
