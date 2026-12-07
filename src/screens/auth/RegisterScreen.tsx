import React, { useState, useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  KeyboardAvoidingView, Platform, ActivityIndicator, Keyboard, Modal, TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AuthStackParamList } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { useConfig } from '../../context/ConfigContext';
import Toast from 'react-native-toast-message';
import { Ionicons } from '@expo/vector-icons';

type Props = {
  navigation: NativeStackNavigationProp<AuthStackParamList, 'Register'>;
};

const C = {
  bg: '#FFFFFF', surface: '#F7F8FA', inputBorder: '#E8EAF0',
  inputBorderFocus: '#2563EB', primary: '#1D4ED8', primaryLight: '#EEF2FF',
  text: '#0F172A', textSub: '#64748B', placeholder: '#94A3B8',
  separator: '#E2E8F0', link: '#2563EB',
};

// ─── Field ────────────────────────────────────────────────
interface FieldProps {
  label: string; placeholder: string; value: string;
  onChangeText: (v: string) => void;
  icon?: keyof typeof Ionicons.glyphMap;
  keyboardType?: any; autoCapitalize?: any;
  secureTextEntry?: boolean; maxLength?: number; editable?: boolean;
}

const Field: React.FC<FieldProps> = ({ label, placeholder, value, onChangeText, icon, keyboardType = 'default', autoCapitalize = 'sentences', secureTextEntry = false, maxLength, editable = true }) => {
  const [focused, setFocused] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  return (
    <View style={fS.wrapper}>
      <Text style={fS.label}>{label}</Text>
      <View style={[fS.box, focused && fS.boxFocused]}>
        {icon && <Ionicons name={icon} size={18} color={focused ? C.primary : C.placeholder} style={fS.icon} />}
        <TextInput
          style={fS.input} placeholder={placeholder} placeholderTextColor={C.placeholder}
          value={value} onChangeText={onChangeText} keyboardType={keyboardType}
          autoCapitalize={autoCapitalize} secureTextEntry={secureTextEntry && !showPwd}
          maxLength={maxLength} editable={editable}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        />
        {secureTextEntry && (
          <TouchableOpacity onPress={() => setShowPwd(p => !p)} style={fS.eyeBtn}>
            <Ionicons name={showPwd ? 'eye-off-outline' : 'eye-outline'} size={18} color={C.placeholder} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const fS = StyleSheet.create({
  wrapper: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '500', color: C.text, marginBottom: 8 },
  box: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface, borderWidth: 1.5, borderColor: C.inputBorder, borderRadius: 14, paddingHorizontal: 14, minHeight: 52 },
  boxFocused: { borderColor: C.inputBorderFocus, backgroundColor: '#FAFBFF' },
  icon: { marginRight: 10 },
  input: { flex: 1, fontSize: 15, color: C.text, paddingVertical: 14 },
  eyeBtn: { padding: 4 },
});

// ─── CustomSelect ─────────────────────────────────────────
interface SelectProps {
  label: string; value: string; placeholder: string;
  options: { label: string; value: string | number }[];
  onSelect: (v: any) => void; disabled?: boolean;
}

const CustomSelect: React.FC<SelectProps> = ({ label, value, placeholder, options, onSelect, disabled = false }) => {
  const [open, setOpen] = useState(false);
  const selectedLabel = options.find(o => String(o.value) === String(value))?.label || placeholder;
  const hasValue = value !== '' && String(value) !== '0';
  return (
    <View style={sS.wrapper}>
      <Text style={fS.label}>{label}</Text>
      <TouchableOpacity style={[sS.box, disabled && { opacity: 0.5 }]} onPress={() => !disabled && setOpen(true)} activeOpacity={0.75}>
        <Text style={[sS.text, !hasValue && { color: C.placeholder }]}>{selectedLabel}</Text>
        <Ionicons name="chevron-down" size={16} color={C.placeholder} />
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity style={sS.overlay} activeOpacity={1} onPress={() => setOpen(false)}>
          <View style={sS.sheet}>
            <View style={sS.handle} />
            <View style={sS.sheetHeader}>
              <Text style={sS.sheetTitle}>{label}</Text>
              <TouchableOpacity onPress={() => setOpen(false)}><Ionicons name="close" size={22} color={C.text} /></TouchableOpacity>
            </View>
            <ScrollView>
              {options.map(opt => {
                const active = String(opt.value) === String(value);
                return (
                  <TouchableOpacity key={String(opt.value)} style={[sS.option, active && sS.optionActive]} onPress={() => { onSelect(opt.value); setOpen(false); }}>
                    <Text style={[sS.optionText, active && { color: C.primary, fontWeight: '600' }]}>{opt.label}</Text>
                    {active && <Ionicons name="checkmark" size={18} color={C.primary} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const sS = StyleSheet.create({
  wrapper: { marginBottom: 16 },
  box: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: C.surface, borderWidth: 1.5, borderColor: C.inputBorder, borderRadius: 14, paddingHorizontal: 14, minHeight: 52 },
  text: { fontSize: 15, color: C.text, flex: 1 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '70%', paddingBottom: 32 },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: C.separator, alignSelf: 'center', marginTop: 12, marginBottom: 4 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: C.separator },
  sheetTitle: { fontSize: 17, fontWeight: '600', color: C.text },
  option: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: C.separator },
  optionActive: { backgroundColor: C.primaryLight },
  optionText: { fontSize: 15, color: C.text, flex: 1 },
});

interface RegistrationFormData {
  nom: string;
  prenom: string;
  telephone: string;
  password: string;
  password_confirmation: string;
  type_permis: 'permis_a' | 'permis_b';
  centre_examen_id: number;
  code_parrainage: string;
}

const TOTAL_STEPS = 8;

const RegisterScreen: React.FC<Props> = ({ navigation }) => {
  const { envoyerOtpTelephone } = useAuth();
  const { centresExamen, getDefaultParrainageCode: configNoCode } = useConfig();

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState<RegistrationFormData>({
    nom: '',
    prenom: '',
    telephone: '',
    password: '',
    password_confirmation: '',
    type_permis: 'permis_b',
    centre_examen_id: 0,
    code_parrainage: '',
  });

  const activeCentres = useMemo(() => centresExamen?.filter((c: any) => c?.active) || [], [centresExamen]);
  const centreOptions = useMemo(() => [
    { label: "Choisir un centre d'examen", value: 0 },
    ...activeCentres.map((c: any) => ({ label: `${c.nom}${c.ville ? ` · ${c.ville}` : ''}`, value: c.id })),
  ], [activeCentres]);
  const permisOptions = [{ label: 'A — Moto', value: 'permis_a' }, { label: 'B — Voiture', value: 'permis_b' }];

  const update = <K extends keyof RegistrationFormData>(key: K, value: RegistrationFormData[K]) => {
    setFormData(current => ({ ...current, [key]: value }));
  };

  const noCodeHelper = async (setter: (v: string) => void) => {
    try {
      const fn = configNoCode;
      const code = await fn?.();
      if (code) { setter(code); Toast.show({ type: 'info', text1: 'Code appliqué' }); }
      else Toast.show({ type: 'error', text1: 'Code introuvable' });
    } catch { Toast.show({ type: 'error', text1: 'Code introuvable' }); }
  };

  const validateStep = (): boolean => {
    const errorByStep: Record<number, string> = {
      1: formData.prenom.trim() ? '' : 'Le prénom est requis',
      2: formData.nom.trim() ? '' : 'Le nom est requis',
      3: formData.telephone.length === 9 ? '' : 'Entrez un numéro WhatsApp valide de 9 chiffres',
      4: formData.password.length >= 6 ? '' : 'Le mot de passe doit contenir au moins 6 caractères',
      5: formData.password === formData.password_confirmation ? '' : 'Les mots de passe ne correspondent pas',
      6: '',
      7: formData.centre_examen_id > 0 ? '' : "Sélectionnez un centre d'examen",
      8: formData.code_parrainage.trim() ? '' : 'Le code de parrainage est requis',
    };
    const error = errorByStep[step];
    if (error) {
      Toast.show({ type: 'error', text1: error });
      return false;
    }
    return true;
  };

  const handleContinue = async () => {
    if (!validateStep()) return;
    Keyboard.dismiss();

    if (step < TOTAL_STEPS) {
      setStep(current => current + 1);
      return;
    }

    setLoading(true);
    try {
      const otpSent = await envoyerOtpTelephone(formData.telephone, 'inscription');
      if (otpSent) {
        navigation.navigate('OtpVerification', {
          mode: 'telephone_registration',
          telephone: formData.telephone,
          registrationData: formData,
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    if (step > 1) setStep(current => current - 1);
    else navigation.goBack();
  };

  const renderCurrentField = () => {
    switch (step) {
      case 1:
        return <Field label="Prénom" placeholder="Ex: Fongang" value={formData.prenom} onChangeText={v => update('prenom', v)} autoCapitalize="words" editable={!loading} />;
      case 2:
        return <Field label="Nom" placeholder="Ex: Wilfried" value={formData.nom} onChangeText={v => update('nom', v)} autoCapitalize="words" editable={!loading} />;
      case 3:
        return (
          <>
            <Field label="Numéro WhatsApp" placeholder="6 XX XX XX XX" value={formData.telephone} onChangeText={v => update('telephone', v.replace(/\D/g, '').slice(0, 9))} icon="logo-whatsapp" keyboardType="phone-pad" autoCapitalize="none" maxLength={9} editable={!loading} />
            <Text style={s.fieldHint}>Utilisez le numéro associé à votre compte WhatsApp. Nous y enverrons un code.</Text>
          </>
        );
      case 4:
        return <Field label="Mot de passe" placeholder="Au moins 6 caractères" value={formData.password} onChangeText={v => update('password', v)} icon="lock-closed-outline" secureTextEntry editable={!loading} />;
      case 5:
        return <Field label="Confirmer le mot de passe" placeholder="Saisissez-le à nouveau" value={formData.password_confirmation} onChangeText={v => update('password_confirmation', v)} icon="lock-closed-outline" secureTextEntry editable={!loading} />;
      case 6:
        return <CustomSelect label="Catégorie de permis" value={formData.type_permis} placeholder="Choisir" options={permisOptions} onSelect={v => update('type_permis', v)} disabled={loading} />;
      case 7:
        return <CustomSelect label="Centre d'examen" value={String(formData.centre_examen_id)} placeholder="Choisir un centre" options={centreOptions} onSelect={v => update('centre_examen_id', Number(v))} disabled={loading} />;
      default:
        return (
          <>
            <Field label="Code de parrainage" placeholder="Ex: PROMO2024" value={formData.code_parrainage} onChangeText={v => update('code_parrainage', v.toUpperCase())} icon="gift-outline" autoCapitalize="characters" editable={!loading} />
            <TouchableOpacity onPress={() => noCodeHelper(v => update('code_parrainage', v))} disabled={loading} style={s.noCodeBtn}>
              <Text style={s.noCodeTxt}>Je n'ai pas de code</Text>
            </TouchableOpacity>
          </>
        );
    }
  };

  const stepTitle = [
    'Quel est votre prénom ?',
    'Quel est votre nom ?',
    'Votre numéro WhatsApp',
    'Choisissez un mot de passe',
    'Confirmez votre mot de passe',
    'Quel permis préparez-vous ?',
    'Choisissez votre centre',
    'Votre code de parrainage',
  ][step - 1];
  const encouragement = [
    'Cela ne prend que quelques instants. Commençons !',
    'Très bien, votre inscription avance.',
    'Parfait ! Ce numéro WhatsApp sécurisera votre compte.',
    'Vous avancez bien, choisissez un mot de passe sûr.',
    'Encore une petite confirmation et ce sera fait.',
    "C'est presque fini ! Choisissez votre permis.",
    `Plus que ${TOTAL_STEPS - step + 1} petites étapes, vous y êtes presque !`,
    'Dernière étape ! Votre code WhatsApp arrive juste après.',
  ][step - 1];

  if (!centresExamen) {
    return (
      <SafeAreaView style={s.container}>
        <View style={s.center}>
          <ActivityIndicator size="large" color={C.primary} />
          <Text style={s.loadingTxt}>Chargement…</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

          <TouchableOpacity onPress={handleBack} disabled={loading} style={s.back}>
            <Ionicons name="arrow-back" size={20} color={C.text} />
            <Text style={s.backLabel}>{step === 1 ? "S'inscrire" : 'Étape précédente'}</Text>
          </TouchableOpacity>

          <View style={s.progressHeader}>
            <Text style={s.progressLabel}>Étape {step} sur {TOTAL_STEPS}</Text>
            <View style={s.progressTrack}>
              <View style={[s.progressFill, { width: `${(step / TOTAL_STEPS) * 100}%` }]} />
            </View>
          </View>

          <View style={s.stepHero}>
            <View style={s.methodBadge}>
              <Ionicons name="logo-whatsapp" size={14} color={C.primary} />
              <Text style={s.methodBadgeText}>Inscription par WhatsApp</Text>
            </View>
            <Text style={s.stepTitle}>{stepTitle}</Text>
            <Text style={s.encouragement}>{encouragement}</Text>
          </View>

          {renderCurrentField()}

          <TouchableOpacity
            style={[s.cta, loading && { opacity: 0.7 }]}
            onPress={handleContinue}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? <ActivityIndicator color="#fff" /> : (
              <>
                <Text style={s.ctaLabel}>
                  {step === TOTAL_STEPS ? 'Recevoir mon code WhatsApp' : 'Continuer'}
                </Text>
                <Ionicons
                  name={step === TOTAL_STEPS ? 'logo-whatsapp' : 'arrow-forward'}
                  size={18}
                  color="#fff"
                  style={{ marginLeft: 6 }}
                />
              </>
            )}
          </TouchableOpacity>

          <View style={s.loginRow}>
            <Text style={s.loginTxt}>Déjà un compte ?</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Login')} disabled={loading}>
              <Text style={s.loginLink}> Se connecter</Text>
            </TouchableOpacity>
          </View>

          <View style={{ height: 32 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingTxt: { fontSize: 14, color: C.textSub, marginTop: 12 },
  scroll: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 12, paddingBottom: 24 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 20 },
  backLabel: { fontSize: 16, fontWeight: '600', color: C.text },
  progressHeader: { marginBottom: 28 },
  progressLabel: { fontSize: 13, fontWeight: '600', color: C.textSub, marginBottom: 8 },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: C.separator, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3, backgroundColor: C.primary },
  stepHero: { marginBottom: 24 },
  stepTitle: { fontSize: 24, fontWeight: '800', color: C.text, letterSpacing: -0.3, marginTop: 8 },
  encouragement: { fontSize: 14, color: C.textSub, lineHeight: 21, marginTop: 8 },
  methodBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: C.primaryLight, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  methodBadgeText: { fontSize: 12, fontWeight: '600', color: C.primary },
  fieldHint: { fontSize: 12, color: C.textSub, lineHeight: 18, marginTop: -8, marginBottom: 16 },
  noCodeBtn: { alignSelf: 'flex-end', marginTop: -8, marginBottom: 16 },
  noCodeTxt: { fontSize: 13, color: C.link, fontWeight: '500' },
  cta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: C.primary, borderRadius: 16, height: 56, marginTop: 8, shadowColor: C.primary, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.35, shadowRadius: 12, elevation: 6 },
  ctaLabel: { fontSize: 16, fontWeight: '700', color: '#fff' },
  loginRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 24 },
  loginTxt: { fontSize: 14, color: C.textSub },
  loginLink: { fontSize: 14, color: C.link, fontWeight: '600' },
});

export default RegisterScreen;