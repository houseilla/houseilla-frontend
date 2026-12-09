import { ref } from 'vue';
import { authService } from '@/services/authService';
import type { OtpRequest, AuthVerificationResponse } from '@/models/auth';

export type OtpFlowStatus = 'IDLE' | 'SENT' | 'VERIFIED' | 'LOCKED';

export function useOtpVerification() {
  const otpStatus = ref<OtpFlowStatus>('IDLE');
  const failedAttempts = ref<number>(0);
  const isSendingOtp = ref<boolean>(false);
  const isVerifyingOtp = ref<boolean>(false);
  const authError = ref<boolean>(false);
  const authErrorMessage = ref<string>('');

  const authForm = ref<OtpRequest>({
    phone: '',
    email: '',
    otpCode: ''
  });

  const isPhoneValid = () => /^\d{10}$/.test(authForm.value.phone.trim());
  const isEmailValid = () => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(authForm.value.email.trim());
  const isOtpValid = () => /^\d{6}$/.test(authForm.value.otpCode.trim());

  const generateUserLockKey = (): string => {
    const cleanedPhone = authForm.value.phone.trim();
    const cleanedEmail = authForm.value.email.trim().toLowerCase();
    return `auth_lock_${cleanedPhone}_${btoa(cleanedEmail).replace(/=/g, '')}`;
  };

  const checkLockConstraints = (): boolean => {
    const lockKey = generateUserLockKey();
    const cachedLockData = localStorage.getItem(lockKey);
    if (cachedLockData) {
      const lockDetails = JSON.parse(cachedLockData);
      const activeTimeRemaining = lockDetails.lockUntil - Date.now();
      if (activeTimeRemaining > 0) {
        otpStatus.value = 'LOCKED';
        authError.value = true;
        const hoursRemaining = Math.ceil(activeTimeRemaining / (1000 * 60 * 60));
        authErrorMessage.value = `Too many incorrect attempts. This profile remains locked for the next ${hoursRemaining} hours.`;
        return true;
      }
      localStorage.removeItem(lockKey);
    }
    return false;
  };

  const sendOtp = async (): Promise<boolean> => {
    authError.value = false;
    authErrorMessage.value = '';

    if (!isPhoneValid() || !isEmailValid()) {
      authError.value = true;
      authErrorMessage.value = 'Please enter a valid 10-digit mobile number and email address.';
      return false;
    }
    if (checkLockConstraints()) return false;

    isSendingOtp.value = true;
    try {
      const data = await authService.sendOtp(authForm.value);
      if (data.success) {
        failedAttempts.value = 0;
        otpStatus.value = 'SENT';
        return true;
      }
      authError.value = true;
      authErrorMessage.value = data.message || 'Failed to send OTP. Please try again.';
      return false;
    } catch {
      authError.value = true;
      authErrorMessage.value = 'Cannot connect to backend authentication server.';
      return false;
    } finally {
      isSendingOtp.value = false;
    }
  };

  const verifyOtp = async (): Promise<AuthVerificationResponse | null> => {
    authError.value = false;
    authErrorMessage.value = '';

    if (!isOtpValid()) {
      authError.value = true;
      authErrorMessage.value = 'Please enter a valid 6-digit numeric OTP.';
      return null;
    }
    if (checkLockConstraints()) return null;

    isVerifyingOtp.value = true;
    try {
      const data = await authService.verifyOtp(authForm.value);
      if (data.success) {
        otpStatus.value = 'VERIFIED';
        failedAttempts.value = 0;
        localStorage.removeItem(generateUserLockKey());
        return data;
      }
      authError.value = true;
      authErrorMessage.value = data.message || 'Invalid verification code.';
      return null;
    } catch (error: any) {
      authError.value = true;
      if (error.response?.status === 401) {
        failedAttempts.value++;
        if (failedAttempts.value >= 3) {
          otpStatus.value = 'LOCKED';
          localStorage.setItem(
            generateUserLockKey(),
            JSON.stringify({ lockUntil: Date.now() + 24 * 60 * 60 * 1000 })
          );
          authErrorMessage.value = 'Too many incorrect attempts. This profile has been locked for 24 hours.';
        } else {
          const serverMessage = error.response.data?.message || 'The verification code entered is incorrect.';
          authErrorMessage.value = `${serverMessage} ${3 - failedAttempts.value} attempts remaining.`;
        }
      } else {
        authErrorMessage.value = 'Failed to process verification code validation.';
      }
      return null;
    } finally {
      isVerifyingOtp.value = false;
    }
  };

  return {
    authForm,
    otpStatus,
    isSendingOtp,
    isVerifyingOtp,
    authError,
    authErrorMessage,
    isPhoneValid,
    isEmailValid,
    isOtpValid,
    sendOtp,
    verifyOtp
  };
}