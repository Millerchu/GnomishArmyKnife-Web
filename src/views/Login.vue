<template>
  <div class="login-page">
    <div class="login-topbar">
      <ThemeToggle class="login-theme-toggle" />
    </div>

    <div class="page-shell" :class="{ 'page-shell-compact': !knowledgeTickerItems.length }">
      <section class="brand-hero">
        <div class="brand-header">
          <div class="brand-mark-wrap">
            <img class="brand-mark" src="/brand/gnomish-army-knife-mark.svg" alt="侏儒军刀" />
          </div>
          <div class="brand-copy">
            <p class="brand-kicker">Personal Toolkit Console</p>
            <h1 class="system-name">侏儒军刀</h1>
            <p class="system-subtitle">
              像一把幻想工程多功能军刀，把常用个人工具和逐步沉淀的经验入口收进同一个系统。
            </p>
          </div>
        </div>

        <div
          v-if="knowledgeTickerItems.length"
          class="ticker-panel"
          @mouseenter="pauseTicker"
          @mouseleave="resumeTicker"
          @focusin="pauseTicker"
          @focusout="resumeTicker"
        >
          <div class="ticker-head">
            <div class="ticker-label-group">
              <span class="ticker-live-dot" aria-hidden="true"></span>
              <p class="ticker-kicker">今日经验</p>
              <span class="ticker-hint">可复用做法</span>
            </div>
            <button type="button" class="ticker-switch" @click="showNextTicker">
              <svg class="ticker-switch-icon" viewBox="0 0 20 20" aria-hidden="true">
                <path
                  d="M15.6 10a5.6 5.6 0 1 1-1.35-3.65M15.6 4.4v2.9h-2.9"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.65"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
              <span>换一句</span>
            </button>
          </div>

          <Transition name="ticker-swap" mode="out-in">
            <div :key="tickerIndex" class="ticker-quote">
              <p class="ticker-slogan">“{{ activeTicker.slogan }}”</p>
            </div>
          </Transition>

          <div class="ticker-footer">
            <div class="ticker-meta">
              <span class="ticker-source">{{ activeTicker.title }}</span>
              <span class="ticker-counter">{{ tickerIndex + 1 }} / {{ knowledgeTickerItems.length }}</span>
            </div>

            <div class="ticker-dots" role="tablist" aria-label="今日经验切换">
              <button
                v-for="itemIndex in knowledgeTickerItems.length"
                :key="itemIndex"
                type="button"
                class="ticker-dot"
                :class="{ 'ticker-dot-active': tickerIndex === itemIndex - 1 }"
                :aria-label="`切换到第 ${itemIndex} 条经验`"
                :aria-current="tickerIndex === itemIndex - 1 ? 'true' : undefined"
                @click="selectTicker(itemIndex - 1)"
              />
            </div>
          </div>
        </div>
      </section>

      <section class="glass-box" :aria-busy="loading || initLoading || recovery.loading">
        <header class="card-head">
          <h2 class="title">{{ cardTitle }}</h2>
          <p v-if="cardSubtitle" class="card-subtitle">
            {{ cardSubtitle }}
          </p>
        </header>

        <Transition name="form-swap" mode="out-in">
          <form
            v-if="!forcePasswordChange && !recovery.stage"
            key="login-form"
            class="form"
            @submit.prevent="handleLogin"
          >
            <div class="credential-group">
              <div class="field-row">
                <label class="sr-only" for="login-username">用户名</label>
                <input
                  id="login-username"
                  v-model.trim="form.username"
                  class="input username-input"
                  name="username"
                  placeholder="用户名"
                  autocomplete="username"
                  :disabled="loading"
                />
              </div>

              <div class="password-field">
                <label class="sr-only" for="login-password">密码</label>
                <input
                  id="login-password"
                  v-model="form.password"
                  class="input password-input"
                  name="password"
                  :type="showPassword ? 'text' : 'password'"
                  placeholder="密码"
                  autocomplete="current-password"
                  :disabled="loading"
                />
                <button
                  class="password-toggle"
                  type="button"
                  tabindex="-1"
                  :disabled="loading"
                  :aria-label="showPassword ? '隐藏密码' : '显示密码'"
                  :title="showPassword ? '隐藏密码' : '显示密码'"
                  :aria-pressed="showPassword"
                  @mousedown.prevent
                  @click="showPassword = !showPassword"
                >
                  <svg v-if="showPassword" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="1.8"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                    <circle
                      cx="12"
                      cy="12"
                      r="3"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="1.8"
                    />
                  </svg>
                  <svg v-else viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      d="M10.4 6.2A9.9 9.9 0 0 1 12 6c6 0 9.5 6 9.5 6a16.8 16.8 0 0 1-3.3 3.9M6.2 8.1A16.5 16.5 0 0 0 2.5 12s3.5 6 9.5 6a9.6 9.6 0 0 0 3.7-.7M9.9 9.9a3 3 0 0 0 4.2 4.2M3.5 3.5l17 17"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="1.8"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                  </svg>
                </button>
              </div>
            </div>

            <div class="captcha-row">
              <label class="sr-only" for="login-captcha">验证码</label>
              <input
                id="login-captcha"
                v-model.trim="form.captcha"
                class="input captcha-input"
                name="captcha"
                maxlength="4"
                placeholder="验证码"
                autocomplete="off"
                autocapitalize="off"
                spellcheck="false"
                :disabled="loading || initLoading"
              />
              <button
                class="captcha-box"
                :class="{ 'captcha-box-loading': captchaRefreshing }"
                type="button"
                :disabled="loading || initLoading || captchaRefreshing"
                :aria-label="'刷新验证码'"
                :title="captchaImage ? '点击刷新验证码' : '验证码加载中'"
                @click="refreshCaptcha"
              >
                <img
                  v-if="captchaImage"
                  class="captcha-image"
                  :src="captchaImage"
                  alt="图形验证码"
                />
                <span v-else class="captcha-placeholder">刷新验证码</span>
                <span v-if="captchaImage" class="captcha-refresh-pill" aria-hidden="true">
                  <svg viewBox="0 0 20 20">
                    <path
                      d="M15.6 10a5.6 5.6 0 1 1-1.35-3.65M15.6 4.4v2.9h-2.9"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="1.8"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                  </svg>
                </span>
              </button>
            </div>

            <button class="recovery-link forgot-trigger" type="button"
                    :disabled="loading || initLoading || captchaRefreshing" @click="openRecovery">
              忘记密码？
            </button>

            <button class="btn" type="submit" :disabled="loading || initLoading">
              <span v-if="loading" class="btn-spinner" aria-hidden="true"></span>
              <span>{{ loading ? '登录中...' : '登录' }}</span>
            </button>
          </form>

          <form
            v-else-if="forcePasswordChange"
            key="password-form"
            class="form"
            @submit.prevent="handleRequiredPasswordChange"
          >
            <div class="credential-group">
              <input
                v-model="form.password"
                class="input group-divider-input"
                type="password"
                aria-label="当前密码"
                placeholder="当前密码"
                autocomplete="current-password"
                :disabled="loading"
              />
              <input
                v-model="form.newPassword"
                class="input group-divider-input"
                type="password"
                aria-label="新密码"
                placeholder="新密码（至少 6 位）"
                autocomplete="new-password"
                :disabled="loading"
              />
              <input
                v-model="form.confirmPassword"
                class="input"
                type="password"
                aria-label="确认新密码"
                placeholder="确认新密码"
                autocomplete="new-password"
                :disabled="loading"
              />
            </div>

            <button class="btn" type="submit" :disabled="loading || initLoading">
              <span v-if="loading" class="btn-spinner" aria-hidden="true"></span>
              <span>{{ loading ? '保存中...' : '保存新密码' }}</span>
            </button>

            <button
              class="secondary-btn"
              type="button"
              :disabled="loading"
              @click="cancelPasswordChange"
            >
              返回登录
            </button>
          </form>

          <form v-else :key="recovery.stage" class="form recovery-form" @submit.prevent="recovery.submit">
            <template v-if="recovery.stage !== 'forgot-admin-notified'">
              <input
                v-if="recovery.stage !== 'forgot-verify'"
                v-model.trim="form.username" class="input" aria-label="用户名" placeholder="用户名"
                autocomplete="username" maxlength="64" :disabled="recovery.loading"
              />

              <textarea
                v-if="recovery.stage === 'forgot-admin-assist'"
                v-model.trim="recovery.fields.contactNote" class="input recovery-note" rows="2" maxlength="120"
                placeholder="备注或联系方式（选填）" aria-label="备注或联系方式" :disabled="recovery.loading"
              ></textarea>

              <template v-if="recovery.stage === 'forgot-verify'">
                <div class="recovery-code-row">
                  <input
                    v-model.trim="recovery.fields.code" class="input" inputmode="numeric" maxlength="6"
                    autocomplete="one-time-code" aria-label="邮箱验证码" placeholder="6 位邮箱验证码"
                    :disabled="recovery.loading"
                  />
                  <button
                    v-if="!recovery.resendRequested" class="secondary-btn" type="button"
                    :disabled="recovery.loading || recovery.remainingSeconds > 0" @click="recovery.requestResend"
                  >
                    {{ recovery.remainingSeconds ? recovery.remainingSeconds + ' 秒后重发' : '重新发送' }}
                  </button>
                  <button
                    v-else class="secondary-btn" type="button" :disabled="recovery.loading"
                    @click="recovery.resendRequested = false"
                  >
                    取消重发
                  </button>
                </div>

                <div class="credential-group">
                  <input
                    v-model="recovery.fields.password" class="input group-divider-input" type="password"
                    aria-label="新密码" placeholder="新密码（至少 6 位）" autocomplete="new-password"
                    :disabled="recovery.loading"
                  />
                  <input
                    v-model="recovery.fields.confirmation" class="input" type="password"
                    aria-label="确认新密码" placeholder="确认新密码" autocomplete="new-password"
                    :disabled="recovery.loading"
                  />
                </div>
              </template>

              <div v-if="recovery.showCaptcha" class="captcha-row">
                <input
                  v-model.trim="form.captcha" class="input captcha-input" aria-label="图形验证码"
                  placeholder="图形验证码" maxlength="4" autocomplete="off" autocapitalize="off" spellcheck="false"
                  :disabled="recovery.loading || captchaRefreshing"
                />
                <button
                  class="captcha-box" type="button" aria-label="刷新验证码"
                  :disabled="recovery.loading || captchaRefreshing" @click="recovery.refreshChallenge"
                >
                  <img v-if="captchaImage" class="captcha-image" :src="captchaImage" alt="图形验证码" />
                  <span v-else class="captcha-placeholder">刷新验证码</span>
                </button>
              </div>

              <button class="btn" type="submit" :disabled="recovery.loading || captchaRefreshing
                || (!recovery.emailEnabled && !recovery.adminEnabled)">
                {{ recovery.loading ? '处理中...' : recoveryAction }}
              </button>

              <button
                v-if="recovery.adminEnabled && recovery.stage !== 'forgot-admin-assist'"
                type="button" class="recovery-link" :disabled="recovery.loading || captchaRefreshing"
                @click="recovery.openAdminAssist()"
              >
                邮箱无法接收？向管理员申请重置
              </button>
            </template>

            <button
              type="button" class="secondary-btn"
              :disabled="recovery.loading || captchaRefreshing" @click="recovery.returnToLogin()"
            >
              返回登录
            </button>
          </form>
        </Transition>

        <Transition name="alert-reveal">
          <p
            v-if="visibleError"
            id="login-error"
            class="error-tip"
            role="alert"
            aria-live="assertive"
          >
            <svg class="error-icon" viewBox="0 0 20 20" aria-hidden="true">
              <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" stroke-width="1.65" />
              <path
                d="M10 6.2v4.3m0 2.9h.01"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
              />
            </svg>
            <span>{{ visibleError }}</span>
          </p>
        </Transition>

        <p v-if="recovery.notice" class="recovery-status" role="status">{{ recovery.notice }}</p>

        <p v-if="!forcePasswordChange && !recovery.stage" class="tip">
          没有账号？
          <router-link to="/register">去注册</router-link>
        </p>
      </section>
    </div>
  </div>
</template>

<script>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import ThemeToggle from '@/components/ThemeToggle.vue'
import usePasswordRecovery from '@/composables/usePasswordRecovery'
import {
  changePasswordApi,
  getCaptchaApi,
  logoutApi,
  getPasswordPublicKeyApi,
  loginApi
} from '@/api/auth'
import { getPublicKnowledgeHighlights } from '@/api/knowledgeBase'
import { clearAuthState, readAuthState, writeAuthState } from '@/utils/authStorage'
import { buildKnowledgeTickerItems, getNextTickerIndex } from '@/utils/loginKnowledgeTicker'
import { encryptPasswordByPublicKey } from '@/utils/rsaEncrypt'

const TICKER_INTERVAL_MS = 6000

function unwrapData(res) {
  const payload = res?.data
  if (payload && typeof payload === 'object' && Object.prototype.hasOwnProperty.call(payload, 'data')) {
    return payload.data
  }
  return payload
}

export default {
  components: {
    ThemeToggle
  },
  setup() {
    const router = useRouter()

    const form = reactive({
      username: '',
      password: '',
      captcha: '',
      newPassword: '',
      confirmPassword: ''
    })

    const auth = readAuthState()
    const forcePasswordChange = ref(Boolean(auth.token && auth.user?.forceChangePassword))
    const loading = ref(false)
    const initLoading = ref(false)
    const captchaRefreshing = ref(false)
    const showPassword = ref(false)
    const captchaImage = ref('')
    const publicKey = ref('')
    const errorMessage = ref('')
    const knowledgeTickerItems = ref([])
    const tickerIndex = ref(0)
    const tickerPaused = ref(false)

    let tickerTimer = null

    const activeTicker = computed(() => {
      return knowledgeTickerItems.value[tickerIndex.value] || {
        title: '',
        slogan: ''
      }
    })

    const prefersReducedMotion = () => {
      try {
        return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
      } catch {
        return false
      }
    }

    const startTicker = () => {
      if (tickerTimer || tickerPaused.value || knowledgeTickerItems.value.length <= 1 || prefersReducedMotion()) {
        return
      }
      tickerTimer = window.setInterval(() => {
        tickerIndex.value = getNextTickerIndex(tickerIndex.value, knowledgeTickerItems.value.length)
      }, TICKER_INTERVAL_MS)
    }

    const stopTicker = () => {
      if (!tickerTimer) {
        return
      }
      window.clearInterval(tickerTimer)
      tickerTimer = null
    }

    const restartTicker = () => {
      stopTicker()
      startTicker()
    }

    const pauseTicker = () => {
      tickerPaused.value = true
      stopTicker()
    }

    const resumeTicker = () => {
      tickerPaused.value = false
      startTicker()
    }

    const showNextTicker = () => {
      tickerIndex.value = getNextTickerIndex(tickerIndex.value, knowledgeTickerItems.value.length)
      restartTicker()
    }

    const selectTicker = (index) => {
      if (index < 0 || index >= knowledgeTickerItems.value.length) {
        return
      }
      tickerIndex.value = index
      restartTicker()
    }

    const refreshCaptcha = async () => {
      if (captchaRefreshing.value) {
        return
      }
      captchaRefreshing.value = true
      form.captcha = ''
      try {
        const res = await getCaptchaApi()
        const payload = unwrapData(res) || {}
        captchaImage.value = payload.image || ''
      } catch (error) {
        captchaImage.value = ''
        throw error
      } finally {
        captchaRefreshing.value = false
      }
    }

    const loadPublicKey = async () => {
      const res = await getPasswordPublicKeyApi()
      const payload = unwrapData(res) || {}
      publicKey.value = payload.publicKey || ''
    }

    const recovery = reactive(usePasswordRecovery({form, refreshCaptcha, publicKey, loadPublicKey}))
    const openRecovery = () => {
      errorMessage.value = ''
      return recovery.open()
    }
    const visibleError = computed(() => recovery.stage ? recovery.error : errorMessage.value || recovery.error)
    const cardTitle = computed(() => {
      if (forcePasswordChange.value) return '修改密码'
      if (recovery.stage === 'forgot-admin-notified') return '申请已提交'
      if (recovery.stage === 'forgot-admin-assist') return '申请密码重置'
      return recovery.stage ? '找回密码' : '登录'
    })
    const cardSubtitle = computed(() => {
      if (forcePasswordChange.value) return '请修改当前密码后重新登录'
      if (recovery.stage === 'forgot-verify') {
        const target = recovery.maskedTarget
        const hint = target.toLowerCase().endsWith('@qq.com') ? '。已开启微信「QQ 邮箱提醒」时可在微信查看' : ''
        return `验证码已发送至 ${target}${hint}`
      }
      if (recovery.stage === 'forgot-initiate') return '输入账号和图形验证码获取安全邮箱验证码'
      if (recovery.stage === 'forgot-admin-assist') return '提交后请联系管理员核实身份'
      if (recovery.stage === 'forgot-admin-notified') return ''
      return '使用你的账号进入工作台'
    })
    const recoveryAction = computed(() => {
      if (recovery.stage === 'forgot-admin-assist') return '向管理员申请重置'
      return recovery.showCaptcha ? '发送邮箱验证码' : '重置密码'
    })

    const loadKnowledgeTicker = async () => {
      try {
        const res = await getPublicKnowledgeHighlights({ size: 6 })
        const payload = unwrapData(res) || []
        const list = Array.isArray(payload) ? payload : (payload.list || [])
        knowledgeTickerItems.value = buildKnowledgeTickerItems(list)
        tickerIndex.value = 0
        restartTicker()
      } catch (error) {
        console.error(error)
        knowledgeTickerItems.value = []
        stopTicker()
      }
    }

    const initLoginDependencies = async () => {
      initLoading.value = true
      errorMessage.value = ''
      try {
        await Promise.all([refreshCaptcha(), loadPublicKey(), loadKnowledgeTicker()])
      } catch (error) {
        console.error(error)
        errorMessage.value = '初始化失败，请刷新页面重试'
      } finally {
        initLoading.value = false
      }
    }

    const getLoginErrorMessage = (error) => {
      if (!error?.response) {
        return '网络异常，请检查网络后重试'
      }

      const data = error.response?.data || {}
      const code = (data.code || data.errorCode || '').toString().toUpperCase()
      const message = (
        data.message ||
        data.msg ||
        data.error ||
        ''
      ).toString()

      if (code) {
        if (code.includes('CAPTCHA')) {
          return '验证码错误或已过期'
        }
        if (code.includes('PASSWORD') || code.includes('CREDENTIAL')) {
          return '用户名或密码错误'
        }
        if (code.includes('DECRYPT')) {
          return '密码解密失败'
        }
      }

      const rawMessage = message.toLowerCase()

      if (rawMessage.includes('captcha') || rawMessage.includes('验证码')) {
        return '验证码错误或已过期'
      }

      if (
        rawMessage.includes('username') ||
        rawMessage.includes('password') ||
        rawMessage.includes('用户名') ||
        rawMessage.includes('密码') ||
        rawMessage.includes('credential')
      ) {
        return '用户名或密码错误'
      }

      if (rawMessage.includes('decrypt') || rawMessage.includes('解密')) {
        return '密码解密失败'
      }

      return message || '登录失败，请稍后重试'
    }

    const handleLogin = async () => {
      errorMessage.value = ''
      recovery.error = ''
      recovery.notice = ''

      if (!form.username) {
        errorMessage.value = '请输入用户名'
        return
      }

      if (!form.password) {
        errorMessage.value = '请输入密码'
        return
      }

      if (!form.captcha || form.captcha.length !== 4) {
        errorMessage.value = '请输入4位验证码'
        return
      }

      if (!publicKey.value) {
        errorMessage.value = '公钥未就绪，请刷新验证码后重试'
        return
      }

      if (loading.value) {
        return
      }

      loading.value = true

      try {
        const encryptedPassword = encryptPasswordByPublicKey(
          form.password,
          publicKey.value
        )

        const res = await loginApi({
          username: form.username,
          encryptedPassword,
          captcha: form.captcha
        })

        const { token, user } = unwrapData(res) || {}
        writeAuthState(localStorage, { token, user })

        if (user?.forceChangePassword) {
          forcePasswordChange.value = true
          form.password = ''
          form.captcha = ''
        } else {
          router.push('/home')
        }
      } catch (error) {
        console.error(error)
        errorMessage.value = getLoginErrorMessage(error)
        form.captcha = ''
        await refreshCaptcha().catch(() => { captchaImage.value = '' })
      } finally {
        loading.value = false
      }
    }

    const returnToLogin = async () => {
      clearAuthState()
      forcePasswordChange.value = false
      form.password = ''
      form.newPassword = ''
      form.confirmPassword = ''
      await initLoginDependencies()
    }

    const cancelPasswordChange = async () => {
      loading.value = true
      try {
        await logoutApi()
      } finally {
        loading.value = false
        await returnToLogin()
      }
    }

    const handleRequiredPasswordChange = async () => {
      if (loading.value) return
      errorMessage.value = ''
      if (!form.password || form.newPassword.length < 6 || form.newPassword !== form.confirmPassword) {
        errorMessage.value = '请输入当前密码和至少 6 位的新密码，并确认新密码一致'
        return
      }
      loading.value = true
      try {
        if (!publicKey.value) await loadPublicKey()
        await changePasswordApi({
          oldEncryptedPassword: encryptPasswordByPublicKey(form.password, publicKey.value),
          newEncryptedPassword: encryptPasswordByPublicKey(form.newPassword, publicKey.value)
        })
        await returnToLogin()
      } catch (error) {
        errorMessage.value = error?.response?.data?.message || '密码修改失败，请稍后重试'
      } finally {
        loading.value = false
      }
    }

    onMounted(() => {
      initLoginDependencies()
    })

    onBeforeUnmount(() => {
      stopTicker()
    })

    return {
      form,
      loading,
      initLoading,
      captchaRefreshing,
      showPassword,
      captchaImage,
      errorMessage,
      visibleError,
      cardTitle,
      cardSubtitle,
      recoveryAction,
      openRecovery,
      recovery,
      knowledgeTickerItems,
      tickerIndex,
      activeTicker,
      refreshCaptcha,
      handleLogin,
      handleRequiredPasswordChange,
      cancelPasswordChange,
      forcePasswordChange,
      showNextTicker,
      selectTicker,
      pauseTicker,
      resumeTicker
    }
  }
}
</script>

<style scoped>
.recovery-link {
  min-height: 36px;
  padding: 0 4px;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 13px;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}

.recovery-link:disabled {
  opacity: 0.55;
  cursor: default;
}

.forgot-trigger {
  align-self: flex-end;
}

.recovery-code-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 8px;
}

.recovery-code-row .secondary-btn {
  width: auto;
  white-space: nowrap;
}

.recovery-note {
  height: auto;
  min-height: 68px;
  padding-block: 10px;
  resize: vertical;
}

.recovery-status {
  margin: 12px 0 0;
  font-size: 13px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.login-page {
  --login-ease: cubic-bezier(0.22, 1, 0.36, 1);
  --login-control-height: 48px;
  --login-control-radius: 14px;
  --login-card-radius: 28px;
  --login-glass-surface: color-mix(in srgb, var(--theme-surface-strong) 86%, transparent);
  --login-secondary-surface: color-mix(in srgb, var(--theme-surface) 74%, transparent);
  --login-field-surface: color-mix(in srgb, var(--theme-field-surface) 90%, transparent);

  position: relative;
  height: 100%;
  min-height: 100vh;
  padding:
    max(28px, env(safe-area-inset-top, 0px))
    max(28px, env(safe-area-inset-right, 0px))
    max(28px, env(safe-area-inset-bottom, 0px))
    max(28px, env(safe-area-inset-left, 0px));
  display: flex;
  align-items: center;
  justify-content: center;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  -webkit-tap-highlight-color: transparent;
  background:
    radial-gradient(ellipse 70% 56% at 50% -8%, var(--theme-highlight-soft), transparent 72%);
}

.login-topbar {
  position: fixed;
  top: max(18px, env(safe-area-inset-top, 0px));
  right: max(22px, env(safe-area-inset-right, 0px));
  z-index: 10;
  display: flex;
  align-items: center;
}

.page-shell {
  width: min(1020px, 100%);
  display: grid;
  grid-template-columns: minmax(0, 1.06fr) minmax(376px, 420px);
  gap: clamp(32px, 5.2vw, 72px);
  align-items: center;
}

.page-shell-compact {
  width: min(920px, 100%);
}

/* 左侧品牌与经验展示区：保留通透呼吸感，避免多层毛玻璃叠加降低可读性 */
.brand-hero {
  display: flex;
  flex-direction: column;
  gap: 28px;
  color: var(--theme-text);
  animation: apple-materialize 240ms var(--login-ease) both;
}

.brand-header {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 18px;
}

.brand-mark-wrap {
  width: 76px;
  height: 76px;
  padding: 10px;
  border-radius: 22px;
  display: grid;
  place-items: center;
  background:
    linear-gradient(180deg, var(--theme-highlight-soft), transparent 52%),
    var(--login-secondary-surface);
  border: 1px solid color-mix(in srgb, var(--theme-border-strong) 82%, transparent);
  box-shadow:
    var(--theme-shadow-sm),
    inset 0 1px 0 var(--theme-highlight);
  backdrop-filter: blur(24px) saturate(165%);
  -webkit-backdrop-filter: blur(24px) saturate(165%);
}

.brand-mark {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: contain;
  filter: drop-shadow(0 8px 16px rgba(0, 0, 0, 0.2));
}

.brand-copy {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.brand-kicker {
  margin: 0;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.3;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  color: var(--theme-text-muted);
}

.system-name {
  margin: 0;
  font-size: clamp(2.25rem, 3.8vw, 3rem);
  font-weight: 700;
  line-height: 1.08;
  letter-spacing: -0.03em;
  font-optical-sizing: auto;
  color: var(--theme-text);
}

.system-subtitle {
  margin: 4px 0 0;
  max-width: 440px;
  font-size: 15.5px;
  font-weight: 420;
  line-height: 1.62;
  letter-spacing: -0.005em;
  color: var(--theme-text-soft);
  text-wrap: pretty;
}

/* 今日经验：次级磨砂材质，层级低于主登录卡片 */
.ticker-panel {
  padding: 20px 22px 18px;
  border-radius: 22px;
  border: 1px solid var(--theme-border);
  background:
    linear-gradient(180deg, var(--theme-highlight-soft), transparent 46%),
    var(--login-secondary-surface);
  box-shadow:
    var(--theme-shadow-sm),
    inset 0 1px 0 var(--theme-highlight-soft);
  backdrop-filter: blur(26px) saturate(165%);
  -webkit-backdrop-filter: blur(26px) saturate(165%);
}

.ticker-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.ticker-label-group {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.ticker-live-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--theme-accent);
  box-shadow: 0 0 0 3px var(--theme-accent-soft);
  flex-shrink: 0;
}

.ticker-kicker {
  margin: 0;
  font-size: 12.5px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--theme-text);
}

.ticker-hint {
  font-size: 12px;
  color: var(--theme-text-muted);
}

.ticker-switch {
  height: 30px;
  padding: 0 11px;
  border-radius: 999px;
  border: 1px solid var(--theme-border);
  background: var(--theme-control-surface);
  color: var(--theme-text-soft);
  font-size: 12.5px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  touch-action: manipulation;
  transition:
    background-color 140ms ease-out,
    border-color 140ms ease-out,
    color 140ms ease-out,
    transform 100ms ease-out;
}

@media (hover: hover) and (pointer: fine) {
  .ticker-switch:hover {
    background: var(--theme-surface-hover);
    border-color: color-mix(in srgb, var(--theme-accent) 36%, var(--theme-border));
    color: var(--theme-accent);
  }
}

.ticker-switch:active {
  transform: scale(0.95);
}

.ticker-switch-icon {
  width: 13px;
  height: 13px;
  flex-shrink: 0;
}

.ticker-quote {
  margin-top: 16px;
  min-height: 62px;
  display: flex;
  align-items: center;
}

.ticker-slogan {
  margin: 0;
  font-size: 18.5px;
  font-weight: 560;
  line-height: 1.56;
  letter-spacing: -0.012em;
  color: var(--theme-text);
  text-wrap: pretty;
}

.ticker-footer {
  margin-top: 16px;
  padding-top: 13px;
  border-top: 1px solid var(--theme-divider);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.ticker-meta {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  font-size: 12.5px;
  color: var(--theme-text-muted);
}

.ticker-source {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ticker-counter {
  font-variant-numeric: tabular-nums;
  opacity: 0.82;
  flex-shrink: 0;
}

.ticker-dots {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.ticker-dot {
  position: relative;
  width: 6px;
  height: 6px;
  padding: 0;
  border: none;
  border-radius: 999px;
  background: var(--theme-border-strong);
  cursor: pointer;
  touch-action: manipulation;
  transition:
    width 240ms var(--login-ease),
    background-color 160ms ease-out,
    transform 100ms ease-out;
}

/* 扩大不可见点击热区，符合 Apple 手势容差准则 */
.ticker-dot::after {
  content: '';
  position: absolute;
  inset: -8px -4px;
}

@media (hover: hover) and (pointer: fine) {
  .ticker-dot:hover {
    background: var(--theme-text-muted);
  }
}

.ticker-dot:active {
  transform: scale(0.9);
}

.ticker-dot-active {
  width: 18px;
  background: var(--theme-accent);
}

@media (hover: hover) and (pointer: fine) {
  .ticker-dot-active:hover {
    background: var(--theme-accent);
  }
}

/* 主登录毛玻璃卡片 */
.glass-box {
  width: 100%;
  padding: 32px 28px 26px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  border-radius: var(--login-card-radius);
  border: 1px solid var(--theme-border);
  background:
    linear-gradient(180deg, var(--theme-highlight-soft) 0%, transparent 40%),
    var(--login-glass-surface);
  color: var(--theme-text);
  box-shadow:
    var(--theme-shadow-md),
    inset 0 1px 0 var(--theme-highlight);
  backdrop-filter: blur(36px) saturate(185%);
  -webkit-backdrop-filter: blur(36px) saturate(185%);
  animation: apple-materialize 260ms var(--login-ease) both;
}

.card-head {
  margin-bottom: 22px;
}

.title {
  margin: 0;
  font-size: 26px;
  font-weight: 700;
  line-height: 1.16;
  letter-spacing: -0.025em;
  font-optical-sizing: auto;
  text-align: left;
  color: var(--theme-text);
}

.card-subtitle {
  margin: 6px 0 0;
  font-size: 14px;
  line-height: 1.48;
  color: var(--theme-text-muted);
}

.form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* Apple 分组凭据输入框：桌面与移动端统一语言 */
.credential-group {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: var(--login-control-radius);
  border: 1px solid var(--theme-border);
  background: var(--login-field-surface);
  box-shadow: inset 0 1px 0 var(--theme-highlight-soft);
  transition:
    border-color 150ms ease-out,
    box-shadow 150ms ease-out,
    background-color 150ms ease-out;
}

@media (hover: hover) and (pointer: fine) {
  .credential-group:hover {
    border-color: var(--theme-border-strong);
  }
}

.credential-group:focus-within {
  border-color: var(--theme-accent);
  box-shadow: 0 0 0 3.5px var(--theme-focus-ring);
}

.field-row,
.password-field {
  position: relative;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.input {
  width: 100%;
  min-height: var(--login-control-height);
  height: var(--login-control-height);
  padding: 0 14px;
  border: 1px solid var(--theme-border);
  border-radius: var(--login-control-radius);
  font-size: 15px;
  line-height: 1.35;
  text-align: left;
  outline: none;
  caret-color: var(--theme-accent);
  color: var(--theme-text);
  background: var(--login-field-surface);
  box-shadow: inset 0 1px 0 var(--theme-highlight-soft);
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  transition:
    background-color 140ms ease-out,
    border-color 140ms ease-out,
    box-shadow 140ms ease-out;
}

@media (hover: hover) and (pointer: fine) {
  .input:hover:not(:disabled):not(:focus) {
    border-color: var(--theme-border-strong);
  }
}

.input::placeholder {
  color: var(--theme-text-muted);
  opacity: 1;
}

.input:focus {
  border-color: var(--theme-accent);
  background: color-mix(in srgb, var(--login-field-surface) 88%, var(--theme-accent-soft));
  box-shadow: 0 0 0 3.5px var(--theme-focus-ring);
}

.input:focus-visible {
  outline: none;
}

.input:disabled {
  opacity: 0.62;
  cursor: not-allowed;
}

.input:-webkit-autofill,
.input:-webkit-autofill:hover,
.input:-webkit-autofill:focus {
  -webkit-text-fill-color: var(--theme-text);
  transition: background-color 9999s ease-out 0s;
}

/* 分组内输入框去掉独立边框与阴影，避免双层描边 */
.credential-group .input {
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
}

.credential-group .username-input,
.credential-group .group-divider-input {
  border-bottom: 1px solid var(--theme-divider);
}

.credential-group .input:focus {
  background: color-mix(in srgb, var(--theme-accent-soft) 52%, transparent);
  box-shadow: none;
}

.password-input {
  padding-right: 48px;
}

.password-toggle {
  position: absolute;
  top: 50%;
  right: 6px;
  width: 36px;
  height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: none;
  border-radius: 10px;
  color: var(--theme-text-muted);
  background: transparent;
  transform: translateY(-50%);
  cursor: pointer;
  touch-action: manipulation;
  transition:
    color 120ms ease-out,
    background-color 120ms ease-out,
    transform 100ms ease-out;
}

@media (hover: hover) and (pointer: fine) {
  .password-toggle:hover:not(:disabled) {
    color: var(--theme-text);
    background: var(--theme-control-surface);
  }
}

.password-toggle:active:not(:disabled) {
  color: var(--theme-accent);
  background: var(--theme-accent-soft);
  transform: translateY(-50%) scale(0.92);
}

.password-toggle svg {
  width: 19px;
  height: 19px;
  display: block;
}

.password-toggle:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.captcha-row {
  display: flex;
  gap: 10px;
  align-items: stretch;
}

.captcha-input {
  flex: 1;
  min-width: 0;
  letter-spacing: 0.16em;
  font-variant-numeric: tabular-nums;
}

.captcha-input::placeholder {
  letter-spacing: 0;
}

.captcha-box {
  position: relative;
  width: 122px;
  min-width: 116px;
  height: var(--login-control-height);
  padding: 3px;
  border: 1px solid var(--theme-border);
  border-radius: var(--login-control-radius);
  background: var(--theme-control-surface);
  color: var(--theme-text-soft);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  cursor: pointer;
  touch-action: manipulation;
  transition:
    border-color 140ms ease-out,
    background-color 140ms ease-out,
    transform 100ms ease-out,
    opacity 140ms ease-out;
}

@media (hover: hover) and (pointer: fine) {
  .captcha-box:hover:not(:disabled) {
    border-color: var(--theme-border-strong);
    background: var(--theme-surface-hover);
  }
}

.captcha-box:active:not(:disabled) {
  transform: scale(0.97);
}

.captcha-box-loading .captcha-image {
  opacity: 0.45;
}

.captcha-image {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 10px;
  object-fit: cover;
  transition: opacity 160ms ease-out;
}

.captcha-placeholder {
  font-size: 12.5px;
  font-weight: 550;
  letter-spacing: 0;
  color: var(--theme-text-muted);
}

.captcha-refresh-pill {
  position: absolute;
  right: 5px;
  bottom: 5px;
  width: 20px;
  height: 20px;
  border-radius: 999px;
  display: grid;
  place-items: center;
  background: rgba(16, 17, 22, 0.56);
  color: #ffffff;
  opacity: 0;
  transform: scale(0.86);
  pointer-events: none;
  transition: opacity 140ms ease-out, transform 140ms var(--login-ease);
}

.captcha-refresh-pill svg {
  width: 12px;
  height: 12px;
}

@media (hover: hover) and (pointer: fine) {
  .captcha-box:hover:not(:disabled) .captcha-refresh-pill {
    opacity: 1;
    transform: scale(1);
  }
}

.captcha-box:focus-visible .captcha-refresh-pill {
  opacity: 1;
  transform: scale(1);
}

/* Apple 系统蓝主操作按钮 */
.btn {
  width: 100%;
  min-height: 48px;
  padding: 0 18px;
  margin-top: 4px;
  border: none;
  border-radius: var(--login-control-radius);
  background: var(--theme-accent);
  color: var(--theme-on-accent);
  font-size: 16px;
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.01em;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  cursor: pointer;
  touch-action: manipulation;
  box-shadow:
    0 10px 24px -6px color-mix(in srgb, var(--theme-accent) 44%, transparent),
    inset 0 1px 0 rgba(255, 255, 255, 0.22);
  transition:
    background-color 140ms ease-out,
    box-shadow 140ms ease-out,
    transform 100ms ease-out,
    opacity 140ms ease-out;
}

@media (hover: hover) and (pointer: fine) {
  .btn:hover:not(:disabled) {
    background: var(--theme-accent-strong);
    box-shadow:
      0 12px 28px -6px color-mix(in srgb, var(--theme-accent) 52%, transparent),
      inset 0 1px 0 rgba(255, 255, 255, 0.24);
  }
}

.btn:active:not(:disabled) {
  background: var(--theme-accent-strong);
  transform: scale(0.985);
}

.btn-spinner {
  width: 15px;
  height: 15px;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.34);
  border-top-color: currentColor;
  animation: apple-spin 700ms linear infinite;
}

.secondary-btn {
  width: 100%;
  min-height: 44px;
  padding: 0 16px;
  border-radius: var(--login-control-radius);
  border: 1px solid var(--theme-border);
  background: var(--theme-control-surface);
  color: var(--theme-text-soft);
  font-size: 14.5px;
  font-weight: 550;
  cursor: pointer;
  touch-action: manipulation;
  transition:
    background-color 140ms ease-out,
    border-color 140ms ease-out,
    color 140ms ease-out,
    transform 100ms ease-out;
}

@media (hover: hover) and (pointer: fine) {
  .secondary-btn:hover:not(:disabled) {
    background: var(--theme-surface-hover);
    border-color: var(--theme-border-strong);
    color: var(--theme-text);
  }
}

.secondary-btn:active:not(:disabled) {
  transform: scale(0.985);
}

.captcha-box:disabled,
.btn:disabled,
.secondary-btn:disabled {
  cursor: not-allowed;
  opacity: 0.56;
}

.error-tip {
  margin: 14px 0 0;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid color-mix(in srgb, var(--theme-danger) 28%, transparent);
  background: var(--theme-danger-soft);
  color: var(--theme-danger);
  font-size: 13.5px;
  line-height: 1.46;
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.error-icon {
  width: 16px;
  height: 16px;
  margin-top: 1px;
  flex-shrink: 0;
}

.tip {
  margin: 18px 0 0;
  padding-top: 16px;
  border-top: 1px solid var(--theme-divider);
  font-size: 13.5px;
  line-height: 1.5;
  color: var(--theme-text-muted);
  text-align: center;
}

.tip a {
  margin-left: 4px;
  color: var(--theme-link);
  font-weight: 550;
  text-decoration: none;
  transition: color 140ms ease-out;
}

@media (hover: hover) and (pointer: fine) {
  .tip a:hover {
    color: var(--theme-link-hover);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
}

/* 克制、可中断的过渡动效（临界阻尼曲线，无夸张回弹，避免首帧不可见延迟） */
@keyframes apple-materialize {
  from {
    opacity: 0.35;
    transform: translateY(6px) scale(0.992);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@keyframes apple-spin {
  to {
    transform: rotate(360deg);
  }
}

.ticker-swap-enter-active,
.ticker-swap-leave-active {
  transition: opacity 220ms ease-out, transform 260ms var(--login-ease);
}

.ticker-swap-enter-from {
  opacity: 0;
  transform: translateY(5px);
}

.ticker-swap-leave-to {
  opacity: 0;
  transform: translateY(-5px);
}

.form-swap-enter-active,
.form-swap-leave-active {
  transition: opacity 180ms ease-out, transform 220ms var(--login-ease);
}

.form-swap-enter-from {
  opacity: 0;
  transform: translateY(6px);
}

.form-swap-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

.alert-reveal-enter-active,
.alert-reveal-leave-active {
  transition: opacity 180ms ease-out, transform 200ms var(--login-ease);
}

.alert-reveal-enter-from,
.alert-reveal-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

/* 平板与中等宽度适配 */
@media (max-width: 960px) {
  .page-shell,
  .page-shell-compact {
    width: min(560px, 100%);
    grid-template-columns: 1fr;
    gap: 24px;
  }

  .brand-header {
    flex-direction: row;
    align-items: center;
    gap: 16px;
  }

  .brand-mark-wrap {
    width: 64px;
    height: 64px;
    border-radius: 18px;
    flex-shrink: 0;
  }

  .system-name {
    font-size: 32px;
  }

  .system-subtitle {
    font-size: 14.5px;
  }
}

/* 移动端精炼登录体验 */
@media (max-width: 720px) {
  .login-page {
    --login-control-height: 48px;
    --login-card-radius: 26px;
    height: 100vh;
    height: 100dvh;
    min-height: 100vh;
    min-height: 100dvh;
    padding:
      max(18px, env(safe-area-inset-top, 0px))
      max(16px, env(safe-area-inset-right, 0px))
      max(20px, env(safe-area-inset-bottom, 0px))
      max(16px, env(safe-area-inset-left, 0px));
    align-items: flex-start;
    justify-content: flex-start;
  }

  .login-topbar {
    top: max(12px, env(safe-area-inset-top, 0px));
    right: max(14px, env(safe-area-inset-right, 0px));
  }

  .page-shell,
  .page-shell-compact {
    width: min(420px, 100%);
    margin-block: auto;
    margin-inline: auto;
    display: flex;
    flex-direction: column;
    gap: 0;
    align-items: stretch;
  }

  .brand-hero {
    padding: 8px 8px 20px;
    gap: 0;
  }

  .brand-header {
    justify-content: center;
    gap: 12px;
    text-align: left;
  }

  .brand-mark-wrap {
    width: 54px;
    height: 54px;
    padding: 7px;
    border-radius: 16px;
  }

  .brand-kicker,
  .system-subtitle,
  .ticker-panel {
    display: none;
  }

  .system-name {
    font-size: 28px;
    line-height: 1.08;
    letter-spacing: -0.025em;
  }

  .glass-box {
    padding: 24px 20px 20px;
    backdrop-filter: blur(28px) saturate(175%);
    -webkit-backdrop-filter: blur(28px) saturate(175%);
  }

  .card-head {
    margin-bottom: 18px;
  }

  .title {
    font-size: 26px;
  }

  .input {
    font-size: 16px;
    padding: 0 15px;
  }

  .password-input {
    padding-right: 52px;
  }

  .password-toggle {
    right: 2px;
    width: 44px;
    height: 44px;
  }

  .captcha-row {
    gap: 8px;
  }

  .captcha-box {
    width: 116px;
    min-width: 112px;
  }

  .btn {
    min-height: 50px;
    font-size: 16.5px;
  }

  .tip {
    margin-top: 14px;
    padding-top: 12px;
  }

  .tip a {
    display: inline-flex;
    min-height: 44px;
    align-items: center;
  }
}

/* 无障碍：降低透明度 */
@media (prefers-reduced-transparency: reduce) {
  .brand-mark-wrap,
  .ticker-panel,
  .glass-box {
    background: var(--theme-surface-raised);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }

  .credential-group,
  .input {
    background: var(--theme-field-surface);
  }

  .credential-group .input {
    background: transparent;
  }
}

/* 无障碍：增强对比度 */
@media (prefers-contrast: more) {
  .brand-mark-wrap,
  .ticker-panel,
  .glass-box,
  .credential-group,
  .input,
  .captcha-box,
  .ticker-switch,
  .secondary-btn {
    border-color: var(--theme-border-strong);
  }

  .glass-box,
  .ticker-panel {
    background: var(--theme-surface-raised);
  }

  .input::placeholder {
    color: var(--theme-text-soft);
  }
}

/* 无障碍：减弱动态效果 */
@media (prefers-reduced-motion: reduce) {
  .brand-hero,
  .glass-box {
    animation: none;
  }

  .credential-group,
  .input,
  .password-toggle,
  .captcha-box,
  .captcha-refresh-pill,
  .btn,
  .secondary-btn,
  .ticker-switch,
  .ticker-dot,
  .ticker-swap-enter-active,
  .ticker-swap-leave-active,
  .form-swap-enter-active,
  .form-swap-leave-active,
  .alert-reveal-enter-active,
  .alert-reveal-leave-active {
    transition: opacity 140ms linear, color 100ms linear, background-color 100ms linear, border-color 100ms linear;
  }

  .ticker-swap-enter-from,
  .ticker-swap-leave-to,
  .form-swap-enter-from,
  .form-swap-leave-to,
  .alert-reveal-enter-from,
  .alert-reveal-leave-to {
    transform: none;
  }

  .ticker-switch:active,
  .ticker-dot:active,
  .captcha-box:active:not(:disabled),
  .btn:active:not(:disabled),
  .secondary-btn:active:not(:disabled) {
    transform: none;
  }

  .password-toggle:active:not(:disabled) {
    transform: translateY(-50%);
  }
}
</style>
