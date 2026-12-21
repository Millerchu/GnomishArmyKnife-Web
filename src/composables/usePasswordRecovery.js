import {computed, reactive, ref} from 'vue'
import {
  confirmPasswordResetApi,
  getPasswordResetCapabilitiesApi,
  sendPasswordResetCodeApi,
  requestAdminPasswordResetApi
} from '@/api/auth'
import useCooldown from '@/composables/useCooldown'
import {encryptPasswordByPublicKey} from '@/utils/rsaEncrypt'
import {unwrapResponse} from '@/utils/unwrapResponse'

export default function usePasswordRecovery({form, refreshCaptcha, publicKey, loadPublicKey}) {
  const stage = ref('')
  const loading = ref(false)
  const emailEnabled = ref(true)
  const adminEnabled = ref(true)
  const maskedTarget = ref('')
  const resendRequested = ref(false)
  const notice = ref('')
  const error = ref('')
  const fields = reactive({code: '', password: '', confirmation: '', contactNote: ''})
  const cooldown = useCooldown()
  const remainingSeconds = cooldown.remainingSeconds
  const showCaptcha = computed(() => ['forgot-initiate', 'forgot-admin-assist'].includes(stage.value)
    || (stage.value === 'forgot-verify' && resendRequested.value))

  async function open() {
    stage.value = 'forgot-initiate'
    form.password = ''
    notice.value = ''
    error.value = ''
    loading.value = true
    try {
      const capabilities = unwrapResponse(await getPasswordResetCapabilitiesApi())
      emailEnabled.value = capabilities.enabledChannels.includes('EMAIL')
      adminEnabled.value = capabilities.adminAssistEnabled
      if (!emailEnabled.value && adminEnabled.value) stage.value = 'forgot-admin-assist'
    } catch (failure) {
      error.value = message(failure, '暂时无法读取找回方式，请稍后重试')
    } finally {
      await refreshChallenge()
      loading.value = false
    }
  }

  async function returnToLogin(success = '') {
    stage.value = ''
    notice.value = success
    error.value = ''
    maskedTarget.value = ''
    resendRequested.value = false
    fields.code = ''
    fields.password = ''
    fields.confirmation = ''
    fields.contactNote = ''
    await refreshChallenge()
  }

  async function openAdminAssist(tip = '') {
    if (!adminEnabled.value) return
    stage.value = 'forgot-admin-assist'
    notice.value = typeof tip === 'string' ? tip : ''
    error.value = ''
    fields.code = ''
    fields.password = ''
    fields.confirmation = ''
    await refreshChallenge()
  }

  async function requestResend() {
    if (remainingSeconds.value || loading.value) return
    resendRequested.value = true
    error.value = ''
    await refreshChallenge()
  }

  async function refreshChallenge() {
    form.captcha = ''
    try {
      await refreshCaptcha()
    } catch {
      if (!error.value) error.value = '图形验证码加载失败，请点击刷新验证码'
    }
  }

  async function submit() {
    if (loading.value) return
    error.value = ''
    if (!form.username) {
      error.value = '请输入用户名'
      return
    }
    if (showCaptcha.value && form.captcha.length !== 4) {
      error.value = '请输入 4 位图形验证码'
      return
    }
    loading.value = true
    let requiresFreshCaptcha = showCaptcha.value
    try {
      if (stage.value === 'forgot-admin-assist') {
        const result = unwrapResponse(await requestAdminPasswordResetApi({
          username: form.username, captcha: form.captcha, contactNote: fields.contactNote
        }))
        stage.value = 'forgot-admin-notified'
        notice.value = result.tip
        requiresFreshCaptcha = false
      } else if (showCaptcha.value) {
        const result = unwrapResponse(await sendPasswordResetCodeApi({
          username: form.username, captcha: form.captcha, channelType: 'EMAIL'
        }))
        if (result.nextStep === 'VERIFY_CODE') {
          stage.value = 'forgot-verify'
          maskedTarget.value = result.maskedTarget
          fields.code = ''
          resendRequested.value = false
          cooldown.start(result.cooldownSeconds)
          notice.value = ''
          requiresFreshCaptcha = false
        } else if (adminEnabled.value) {
          await openAdminAssist(result.tip)
          requiresFreshCaptcha = false
        } else {
          notice.value = result.tip
        }
      } else {
        await confirm()
      }
    } catch (failure) {
      error.value = message(failure, '操作失败，请稍后重试')
    } finally {
      if (requiresFreshCaptcha) await refreshChallenge()
      loading.value = false
    }
  }

  async function confirm() {
    if (!/^[0-9]{6}$/.test(fields.code)) {
      error.value = '请输入 6 位邮箱验证码'
      return
    }
    if (fields.password.length < 6 || fields.password !== fields.confirmation) {
      error.value = '请输入至少 6 位的新密码，并确认两次输入一致'
      return
    }
    if (!publicKey.value) await loadPublicKey()
    const send = () => confirmPasswordResetApi({
      username: form.username,
      channelType: 'EMAIL',
      verificationCode: fields.code,
      encryptedNewPassword: encryptPasswordByPublicKey(fields.password, publicKey.value)
    })
    try {
      await send()
    } catch (failure) {
      const code = failure?.response?.data?.code ?? failure?.code
      if (code !== 'PASSWORD_DECRYPT_FAILED') throw failure
      await loadPublicKey()
      await send()
    }
    await returnToLogin('密码已重置，请使用新密码登录')
  }

  function message(failure, fallback) {
    return failure?.response?.data?.message || fallback
  }

  return {
    stage, loading, emailEnabled, adminEnabled, maskedTarget, resendRequested, remainingSeconds,
    showCaptcha, notice, error, fields, open, returnToLogin, openAdminAssist, requestResend, refreshChallenge, submit
  }
}
