<template>
  <div class="login-page register-page">
    <div class="login-topbar">
      <ThemeToggle class="register-theme-toggle" />
    </div>

    <div class="register-shell">
      <header class="brand-header">
        <div class="brand-mark-wrap">
          <img class="brand-mark" src="/brand/gnomish-army-knife-mark.svg" alt="侏儒军刀" />
        </div>
        <div class="brand-copy">
          <h1 class="system-name">侏儒军刀</h1>
          <p class="system-subtitle">创建一个个人工作台账号，开始整理你的日常工具与记录。</p>
        </div>
      </header>

      <section class="glass-box" :aria-busy="loading">
        <header class="card-head">
          <h2 class="title">注册账号</h2>
          <p class="card-subtitle">默认注册为普通用户，初始状态为启用</p>
        </header>

        <form class="form" @submit.prevent="handleRegister">
          <div class="field-item">
            <label class="field-label" for="register-username">
              <span>用户名</span>
              <span class="field-required" aria-hidden="true">*</span>
            </label>
            <input
              id="register-username"
              v-model.trim="form.username"
              class="input"
              name="username"
              placeholder="设置登录用户名"
              autocomplete="username"
              maxlength="32"
              required
              :disabled="loading"
            />
          </div>

          <div class="field-grid-two">
            <div class="field-item">
              <label class="field-label" for="register-password">
                <span>登录密码</span>
                <span class="field-required" aria-hidden="true">*</span>
              </label>
              <div class="password-field">
                <input
                  id="register-password"
                  v-model="form.password"
                  class="input password-input"
                  name="password"
                  :type="showPassword ? 'text' : 'password'"
                  minlength="6"
                  maxlength="64"
                  placeholder="至少 6 位密码"
                  autocomplete="new-password"
                  required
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
                    <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.8" />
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

            <div class="field-item">
              <label class="field-label" for="register-confirm-password">
                <span>确认密码</span>
                <span class="field-required" aria-hidden="true">*</span>
              </label>
              <input
                id="register-confirm-password"
                v-model="form.confirmPassword"
                class="input"
                name="confirmPassword"
                :type="showPassword ? 'text' : 'password'"
                minlength="6"
                maxlength="64"
                placeholder="再次输入密码"
                autocomplete="new-password"
                required
                :disabled="loading"
              />
            </div>
          </div>

          <div class="field-item">
            <label class="field-label" for="register-display-name">
              <span>昵称</span>
              <span class="field-optional">选填</span>
            </label>
            <input
              id="register-display-name"
              v-model.trim="form.displayName"
              class="input"
              name="displayName"
              placeholder="工作台展示称呼"
              autocomplete="nickname"
              maxlength="32"
              :disabled="loading"
            />
          </div>

          <div class="field-grid-two">
            <div class="field-item">
              <label class="field-label" for="register-phone">
                <span>手机号</span>
                <span class="field-optional">选填</span>
              </label>
              <input
                id="register-phone"
                v-model.trim="form.phone"
                class="input"
                name="phone"
                type="tel"
                placeholder="常用手机号码"
                autocomplete="tel"
                maxlength="20"
                :disabled="loading"
              />
            </div>

            <div class="field-item">
              <label class="field-label" for="register-email">
                <span>邮箱</span>
                <span class="field-optional">选填</span>
              </label>
              <input
                id="register-email"
                v-model.trim="form.email"
                class="input"
                name="email"
                type="email"
                placeholder="用于通知或找回密码"
                autocomplete="email"
                maxlength="64"
                :disabled="loading"
              />
            </div>
          </div>

          <button class="btn" type="submit" :disabled="loading">
            <span v-if="loading" class="btn-spinner" aria-hidden="true"></span>
            <span>{{ loading ? '注册中...' : '创建账号' }}</span>
          </button>
        </form>

        <Transition name="alert-reveal">
          <p
            v-if="errorMessage"
            id="register-error"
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
            <span>{{ errorMessage }}</span>
          </p>
        </Transition>

        <p class="tip">
          已有账号？
          <router-link to="/login">去登录</router-link>
        </p>
      </section>
    </div>
  </div>
</template>

<script>
import {reactive, ref} from 'vue'
import {useRouter} from 'vue-router'
import ThemeToggle from '@/components/ThemeToggle.vue'
import {alertDialog} from '@/components/systemDialog'
import {getPasswordPublicKeyApi, registerApi} from '@/api/auth'
import {encryptPasswordByPublicKey} from '@/utils/rsaEncrypt'

function extractErrorMessage(error, fallback) {
  const data = error?.response?.data || {}
  return data.message || data.msg || fallback
}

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
    const loading = ref(false)
    const showPassword = ref(false)
    const errorMessage = ref('')

    const form = reactive({
      username: '',
      password: '',
      confirmPassword: '',
      displayName: '',
      phone: '',
      email: ''
    })

    const handleRegister = async () => {
      errorMessage.value = ''

      if (!form.username) {
        errorMessage.value = '请输入用户名'
        return
      }

      if (!form.password || form.password.length < 6) {
        errorMessage.value = '密码长度不能少于 6 位'
        return
      }

      if (form.password !== form.confirmPassword) {
        errorMessage.value = '两次输入的密码不一致'
        return
      }

      if (loading.value) {
        return
      }

      loading.value = true
      try {
        const keyRes = await getPasswordPublicKeyApi()
        const publicKey = (unwrapData(keyRes) || {}).publicKey || ''
        const encryptedPassword = encryptPasswordByPublicKey(form.password, publicKey)

        await registerApi({
          username: form.username,
          encryptedPassword,
          displayName: form.displayName,
          phone: form.phone,
          email: form.email
        })

        await alertDialog('注册成功，请使用新账号登录。', {
          title: '注册成功',
          tone: 'success',
          confirmText: '去登录'
        })
        router.push('/login')
      } catch (err) {
        console.error(err)
        errorMessage.value = extractErrorMessage(err, '注册失败，请检查输入')
      } finally {
        loading.value = false
      }
    }

    return {
      form,
      loading,
      showPassword,
      errorMessage,
      handleRegister
    }
  }
}
</script>

<style scoped>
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
    max(24px, env(safe-area-inset-right, 0px))
    max(28px, env(safe-area-inset-bottom, 0px))
    max(24px, env(safe-area-inset-left, 0px));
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

.register-shell {
  width: min(560px, 100%);
  display: flex;
  flex-direction: column;
  gap: 20px;
  animation: apple-materialize 240ms var(--login-ease) both;
}

.brand-header {
  display: flex;
  align-items: center;
  gap: 14px;
  color: var(--theme-text);
  padding-inline: 4px;
}

.brand-mark-wrap {
  width: 56px;
  height: 56px;
  flex-shrink: 0;
  padding: 8px;
  border-radius: 17px;
  display: grid;
  place-items: center;
  background: var(--login-secondary-surface);
  border: 1px solid color-mix(in srgb, var(--theme-border-strong) 82%, transparent);
  box-shadow:
    var(--theme-shadow-xs),
    inset 0 0.5px 0 var(--theme-highlight);
  backdrop-filter: blur(24px) saturate(165%);
  -webkit-backdrop-filter: blur(24px) saturate(165%);
}

.brand-mark {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: contain;
}

.brand-copy {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.system-name {
  margin: 0;
  font-size: 24px;
  font-weight: 700;
  line-height: 1.12;
  letter-spacing: var(--theme-tracking-display, -0.024em);
  color: var(--theme-text);
}

.system-subtitle {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.45;
  color: var(--theme-text-muted);
}

.glass-box {
  width: 100%;
  padding: 28px 28px 24px;
  display: flex;
  flex-direction: column;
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
}

.card-head {
  margin-bottom: 20px;
}

.title {
  margin: 0;
  font-size: 25px;
  font-weight: 700;
  line-height: 1.16;
  letter-spacing: -0.025em;
  color: var(--theme-text);
}

.card-subtitle {
  margin: 6px 0 0;
  font-size: 13.5px;
  line-height: 1.45;
  color: var(--theme-text-muted);
}

.form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.field-grid-two {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.field-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.field-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding-inline: 2px;
  font-size: 13px;
  font-weight: 500;
  line-height: 1.3;
  color: var(--theme-text-soft);
}

.field-required {
  color: var(--theme-danger);
  font-weight: 600;
}

.field-optional {
  font-size: 11.5px;
  font-weight: 400;
  color: var(--theme-text-muted);
}

.password-field {
  position: relative;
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
  outline: none;
  caret-color: var(--theme-accent);
  color: var(--theme-text);
  background: var(--login-field-surface);
  box-shadow: inset 0 0.5px 0 var(--theme-highlight-soft);
  transition:
    background-color 140ms ease-out,
    border-color 140ms ease-out,
    box-shadow 140ms ease-out;
}

.password-input {
  padding-right: 48px;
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

.input:disabled {
  opacity: 0.62;
  cursor: not-allowed;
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

.btn {
  width: 100%;
  min-height: 48px;
  padding: 0 18px;
  margin-top: 6px;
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
    inset 0 0.5px 0 rgba(255, 255, 255, 0.24);
  transition:
    background-color 140ms ease-out,
    box-shadow 140ms ease-out,
    transform 100ms ease-out,
    opacity 140ms ease-out;
}

@media (hover: hover) and (pointer: fine) {
  .btn:hover:not(:disabled) {
    background: var(--theme-accent-strong);
  }
}

.btn:active:not(:disabled) {
  background: var(--theme-accent-strong);
  transform: scale(0.985);
}

.btn:disabled {
  cursor: not-allowed;
  opacity: 0.56;
}

.btn-spinner {
  width: 15px;
  height: 15px;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.34);
  border-top-color: currentColor;
  animation: apple-spin 700ms linear infinite;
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

.tip :deep(a) {
  margin-left: 4px;
  color: var(--theme-link);
  font-weight: 500;
  text-decoration: none;
}

@media (hover: hover) and (pointer: fine) {
  .tip :deep(a:hover) {
    color: var(--theme-link-hover);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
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

@media (max-width: 720px) {
  .login-page {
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
  }

  .login-topbar {
    top: max(12px, env(safe-area-inset-top, 0px));
    right: max(14px, env(safe-area-inset-right, 0px));
  }

  .register-shell {
    margin-block: auto;
    gap: 16px;
  }

  .glass-box {
    padding: 24px 20px 20px;
    border-radius: 26px;
    backdrop-filter: blur(28px) saturate(175%);
    -webkit-backdrop-filter: blur(28px) saturate(175%);
  }

  .input {
    font-size: 16px;
  }

  .password-toggle {
    right: 2px;
    width: 44px;
    height: 44px;
  }

  .password-input {
    padding-right: 52px;
  }

  .btn {
    min-height: 50px;
    font-size: 16.5px;
  }

  .tip :deep(a) {
    display: inline-flex;
    min-height: 44px;
    align-items: center;
  }
}

@media (max-width: 560px) {
  .field-grid-two {
    grid-template-columns: 1fr;
    gap: 14px;
  }

  .system-subtitle {
    display: none;
  }
}

@media (prefers-reduced-transparency: reduce) {
  .brand-mark-wrap,
  .glass-box {
    background: var(--theme-surface-raised);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .register-shell {
    animation: none;
  }

  .input,
  .btn,
  .password-toggle,
  .alert-reveal-enter-active,
  .alert-reveal-leave-active {
    transition: opacity 140ms ease, color 120ms ease, background-color 120ms ease, border-color 120ms ease;
  }

  .alert-reveal-enter-from,
  .alert-reveal-leave-to,
  .btn:active:not(:disabled) {
    transform: none;
  }

  .password-toggle:active:not(:disabled) {
    transform: translateY(-50%);
  }
}
</style>
