import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import * as SecureStore from 'expo-secure-store';
import * as LocalAuthentication from 'expo-local-authentication';
import { User } from '../types';
import { apiRequest } from '../config/api';
import Toast from 'react-native-toast-message';

// ─── Types ────────────────────────────────────────────────

export interface LoginResult {
  success: boolean;
}

interface RegisterData {
  nom: string;
  prenom: string;
  telephone: string;
  otp_token: string;
  password: string;
  password_confirmation: string;
  date_naissance?: string;
  type_permis: string;
  centre_examen_id?: number;
  code_parrainage: string;
}

interface RegisterResult {
  success: boolean;
  token?: string;
  user?: User;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  // Classique
  login: (telephone: string, password: string) => Promise<LoginResult>;
  register: (data: RegisterData) => Promise<RegisterResult>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateUser: (user: User) => void;
  envoyerOtpTelephone: (telephone: string, purpose: 'inscription' | 'recuperation') => Promise<boolean>;
  verifierOtpTelephone: (telephone: string, purpose: 'inscription' | 'recuperation', code: string) => Promise<string | null>;
  reinitialiserMotDePasseTelephone: (telephone: string, verificationToken: string, password: string, passwordConfirmation: string) => Promise<boolean>;
  // Biométrie
  activerBiometrie: () => Promise<boolean>;
  loginBiometrie: () => Promise<boolean>;
  biometrieDisponible: boolean;
  biometrieActivee: boolean;
}

// ─── Clés SecureStore ─────────────────────────────────────
const KEY_TOKEN      = 'auth_token';
const KEY_BIO_ID     = 'bio_identifier';
const KEY_BIO_PWD    = 'bio_password';
const KEY_BIO_ACTIVE = 'biometrie_activee';

// ─── Contexte ─────────────────────────────────────────────

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user,                setUser]                = useState<User | null>(null);
  const [token,               setToken]               = useState<string | null>(null);
  const [isLoading,           setIsLoading]           = useState(true);
  const [biometrieDisponible, setBiometrieDisponible] = useState(false);
  const [biometrieActivee,    setBiometrieActivee]    = useState(false);

  useEffect(() => {
    verifierBiometrie();
    loadStoredAuth();
  }, []);

  // ── Biométrie ─────────────────────────────────────────
  const verifierBiometrie = async () => {
    const compatible = await LocalAuthentication.hasHardwareAsync();
    const enrolled   = await LocalAuthentication.isEnrolledAsync();
    setBiometrieDisponible(compatible && enrolled);
    const activee = await SecureStore.getItemAsync(KEY_BIO_ACTIVE);
    setBiometrieActivee(activee === 'true');
  };

  // ── Session stockée ───────────────────────────────────
  const loadStoredAuth = async () => {
    try {
      const storedToken = await SecureStore.getItemAsync(KEY_TOKEN);
      if (storedToken) {
        setToken(storedToken);
        await fetchUserProfile(storedToken);
      }
    } catch (error) {
      console.error('Erreur chargement auth:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchUserProfile = async (authToken: string) => {
    try {
      const response = await apiRequest<{ success: boolean; user: User }>(
        '/profil', { method: 'GET' }, authToken
      );
      if (response.success) {
        setUser(response.user);
      }
    } catch (error: any) {
      if (error.status === 401) await logout();
    }
  };

  const sauvegarderSession = async (newToken: string, newUser: User) => {
    await SecureStore.setItemAsync(KEY_TOKEN, newToken);
    setToken(newToken);
    setUser(newUser);
  };

  const sauvegarderCredentialsBio = async (identifier: string, password: string): Promise<void> => {
    try {
      await SecureStore.setItemAsync(KEY_BIO_ID,  identifier);
      await SecureStore.setItemAsync(KEY_BIO_PWD, password);
      const compatible = await LocalAuthentication.hasHardwareAsync();
      const enrolled   = await LocalAuthentication.isEnrolledAsync();
      if (compatible && enrolled) {
        await SecureStore.setItemAsync(KEY_BIO_ACTIVE, 'true');
        setBiometrieDisponible(true);
        setBiometrieActivee(true);
      }
    } catch { /* non bloquant */ }
  };

  const supprimerCredentialsBio = async (): Promise<void> => {
    try {
      await SecureStore.deleteItemAsync(KEY_BIO_ID);
      await SecureStore.deleteItemAsync(KEY_BIO_PWD);
    } catch { /* silencieux */ }
  };

  // =========================================================
  // LOGIN CLASSIQUE
  // =========================================================

  const login = async (telephone: string, password: string): Promise<LoginResult> => {
    try {
      const response = await apiRequest<{
        success: boolean;
        message: string;
        user?: User;
        token?: string;
      }>('/connexion', {
        method: 'POST',
        body: JSON.stringify({ telephone, password }),
      });

      // ── Succès ────────────────────────────────────────
      if (response.success && response.token && response.user) {
        await sauvegarderSession(response.token, response.user);
        await sauvegarderCredentialsBio(telephone, password);
        Toast.show({
          type: 'success',
          text1: 'Connexion réussie',
          text2: `Bienvenue ${response.user.prenom} !`,
        });
        return { success: true };
      }

      // ── Échec générique ───────────────────────────────
      Toast.show({
        type: 'error',
        text1: 'Échec de la connexion',
        text2: response.message || 'Identifiants incorrects',
      });
      return { success: false };

    } catch (error: any) {
      const msg = error?.errors
        ? Object.values(error.errors as Record<string, string[]>).flat().join('\n')
        : error?.message || 'Identifiants incorrects';
      Toast.show({ type: 'error', text1: 'Erreur de connexion', text2: msg });
      return { success: false };
    }
  };

  // =========================================================
  // REGISTER
  // =========================================================

  const register = async (data: RegisterData): Promise<RegisterResult> => {
    try {
      const response = await apiRequest<{
        success: boolean;
        message: string;
        errors?: Record<string, string[]>;
        user?: User;
        token?: string;
      }>('/inscription', {
        method: 'POST',
        body: JSON.stringify(data),
      });

      if (!response.success) {
        const msg = response.errors
          ? Object.values(response.errors).flat().join('\n')
          : response.message || "Échec de l'inscription";
        Toast.show({ type: 'error', text1: 'Échec', text2: msg });
        return { success: false };
      }

      if (response.token && response.user) {
        await sauvegarderSession(response.token, response.user);
        await sauvegarderCredentialsBio(data.telephone, data.password);
        Toast.show({
          type: 'success',
          text1: 'Inscription réussie',
          text2: `Bienvenue ${response.user.prenom} !`,
        });
        return { success: true, token: response.token, user: response.user };
      }
      Toast.show({ type: 'error', text1: "Échec de l'inscription", text2: 'Réponse inattendue du serveur.' });
      return { success: false };

    } catch (error: any) {
      const msg = error?.errors
        ? Object.values(error.errors as Record<string, string[]>).flat().join('\n')
        : error?.message || 'Erreur';
      Toast.show({ type: 'error', text1: "Erreur d'inscription", text2: msg });
      return { success: false };
    }
  };

  const envoyerOtpTelephone = async (
    telephone: string,
    purpose: 'inscription' | 'recuperation'
  ): Promise<boolean> => {
    try {
      const response = await apiRequest<{ success: boolean; message: string }>(
        '/otp/telephone/envoyer',
        { method: 'POST', body: JSON.stringify({ telephone, purpose }) }
      );
      if (!response.success) {
        Toast.show({ type: 'error', text1: 'Envoi impossible', text2: response.message });
        return false;
      }
      Toast.show({ type: 'success', text1: 'Code envoyé', text2: 'Consultez vos messages WhatsApp' });
      return true;
    } catch (error: any) {
      Toast.show({
        type: 'error',
        text1: 'Envoi impossible',
        text2: error?.message || 'Impossible d’envoyer le code sur WhatsApp.',
      });
      return false;
    }
  };

  const verifierOtpTelephone = async (
    telephone: string,
    purpose: 'inscription' | 'recuperation',
    code: string
  ): Promise<string | null> => {
    try {
      const response = await apiRequest<{
        success: boolean;
        message?: string;
        verification_token?: string;
      }>('/otp/telephone/verifier', {
        method: 'POST',
        body: JSON.stringify({ telephone, purpose, code }),
      });
      if (response.success && response.verification_token) {
        return response.verification_token;
      }
      Toast.show({ type: 'error', text1: 'Code invalide', text2: response.message || 'Code invalide ou expiré.' });
      return null;
    } catch (error: any) {
      Toast.show({
        type: 'error',
        text1: 'Vérification impossible',
        text2: error?.message || 'Le code est invalide ou expiré.',
      });
      return null;
    }
  };

  const reinitialiserMotDePasseTelephone = async (
    telephone: string,
    verificationToken: string,
    password: string,
    passwordConfirmation: string
  ): Promise<boolean> => {
    try {
      const response = await apiRequest<{ success: boolean; message: string }>(
        '/mot-de-passe/reinitialiser',
        {
          method: 'POST',
          body: JSON.stringify({
            telephone,
            verification_token: verificationToken,
            password,
            password_confirmation: passwordConfirmation,
          }),
        }
      );
      if (response.success) {
        Toast.show({ type: 'success', text1: 'Mot de passe modifié', text2: 'Vous pouvez vous connecter.' });
        return true;
      }
      Toast.show({ type: 'error', text1: 'Réinitialisation impossible', text2: response.message });
      return false;
    } catch (error: any) {
      Toast.show({
        type: 'error',
        text1: 'Réinitialisation impossible',
        text2: error?.message || 'Réessayez plus tard.',
      });
      return false;
    }
  };

  // =========================================================
  // BIOMÉTRIE
  // =========================================================

  const activerBiometrie = async (): Promise<boolean> => {
    if (!biometrieDisponible) {
      Toast.show({ type: 'error', text1: 'Biométrie non disponible sur cet appareil' });
      return false;
    }
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Confirmez votre identité pour activer la biométrie',
      cancelLabel: 'Annuler',
    });
    if (result.success) {
      await SecureStore.setItemAsync(KEY_BIO_ACTIVE, 'true');
      setBiometrieActivee(true);
      Toast.show({ type: 'success', text1: 'Biométrie activée' });
      return true;
    }
    return false;
  };

  const loginBiometrie = async (): Promise<boolean> => {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Utilisez votre empreinte digitale ou Face ID',
      cancelLabel: 'Annuler',
      fallbackLabel: 'Mot de passe',
    });

    if (!result.success) return false;

    const telephone = await SecureStore.getItemAsync(KEY_BIO_ID);
    const password   = await SecureStore.getItemAsync(KEY_BIO_PWD);

    if (!telephone || !password) {
      Toast.show({
        type: 'info',
        text1: 'Connexion manuelle requise',
        text2: 'Connectez-vous une fois avec votre mot de passe pour activer la biométrie',
      });
      return false;
    }

    try {
      const response = await apiRequest<{
        success: boolean;
        message: string;
        user?: User;
        token?: string;
      }>('/connexion', { method: 'POST', body: JSON.stringify({ telephone, password }) });

      if (response.success && response.token && response.user) {
        await sauvegarderSession(response.token, response.user);
        Toast.show({ type: 'success', text1: 'Connexion réussie', text2: `Bienvenue ${response.user.prenom} !` });
        return true;
      }

      await supprimerCredentialsBio();
      Toast.show({ type: 'error', text1: 'Identifiants invalides', text2: 'Veuillez vous reconnecter avec votre mot de passe' });
      return false;

    } catch (error: any) {
      Toast.show({ type: 'error', text1: 'Erreur de connexion', text2: error?.message || 'Vérifiez votre connexion internet' });
      return false;
    }
  };

  // =========================================================
  // LOGOUT
  // =========================================================

  const logout = async () => {
    try {
      if (token) await apiRequest('/deconnexion', { method: 'POST' }, token);
    } catch { /* silencieux */ } finally {
      await SecureStore.deleteItemAsync(KEY_TOKEN);
      setToken(null);
      setUser(null);
      Toast.show({ type: 'info', text1: 'À bientôt !' });
    }
  };

  const refreshUser = async () => { if (token) await fetchUserProfile(token); };
  const updateUser  = (u: User) => setUser(u);

  // =========================================================
  // PROVIDER
  // =========================================================

  return (
    <AuthContext.Provider
      value={{
        user, token, isLoading,
        isAuthenticated: !!user && !!token,
        login, register, logout, refreshUser, updateUser,
        envoyerOtpTelephone, verifierOtpTelephone, reinitialiserMotDePasseTelephone,
        activerBiometrie, loginBiometrie,
        biometrieDisponible, biometrieActivee,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};