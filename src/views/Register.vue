<template>
  <div class="login-page">
    <div class="glass-box">
      <h2 class="title">注册</h2>

      <form class="form" @submit.prevent="handleRegister">
        <input
          v-model.trim="form.username"
          class="input"
          placeholder="用户名（username）"
          maxlength="32"
          required
          :disabled="loading"
        />

        <input
          v-model="form.password"
          class="input"
          type="password"
          minlength="6"
          maxlength="64"
          placeholder="注册密码"
          autocomplete="new-password"
          required
          :disabled="loading"
        />

        <input
          v-model="form.confirmPassword"
          class="input"
          type="password"
          minlength="6"
          maxlength="64"
          placeholder="确认密码"
          required
          :disabled="loading"
        />

        <input
          v-model.trim="form.displayName"
          class="input"
          placeholder="昵称（displayName）"
          maxlength="32"
          :disabled="loading"
        />

        <input
          v-model.trim="form.phone"
          class="input"
          placeholder="手机号（phone）"
          maxlength="20"
          :disabled="loading"
        />

        <input
          v-model.trim="form.email"
          class="input"
          type="email"
          placeholder="邮箱（email）"
          maxlength="64"
          :disabled="loading"
        />

        <p class="fixed-tip">默认注册为普通用户，初始状态为启用</p>

        <button class="btn" type="submit" :disabled="loading">
          {{ loading ? '注册中...' : '注册' }}
        </button>
      </form>

      <p v-if="errorMessage" class="error-tip">{{ errorMessage }}</p>

      <p class="tip">
        已有账号？
        <router-link to="/login">去登录</router-link>
      </p>
    </div>
  </div>
</template>

<script>
import {reactive, ref} from 'vue'
import {useRouter} from 'vue-router'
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
  setup() {
    const router = useRouter()
    const loading = ref(false)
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

        alert('注册成功，请登录')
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
      errorMessage,
      handleRegister
    }
  }
}
</script>

<style scoped>
.login-page {
  width: 100%;
  min-height: 100vh;
  height: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 14px;
}

.glass-box {
  width: 100%;
  max-width: 460px;
  max-height: calc(100vh - 28px);
  overflow: auto;
  padding: 20px 18px;
  border-radius: 16px;
  background:
    linear-gradient(180deg, var(--theme-highlight-soft), transparent),
    var(--theme-surface-strong);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border: 1px solid var(--theme-border);
  box-shadow: var(--theme-shadow-md);
  text-align: center;
  color: var(--theme-text);
}

.title {
  font-size: 24px;
  margin-bottom: 14px;
}

.form {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.input {
  width: 100%;
  min-height: 38px;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--theme-border);
  font-size: 14px;
  outline: none;
  color: var(--theme-text);
  background: var(--theme-field-surface);
}

.input::placeholder {
  color: var(--theme-text-muted);
}

.fixed-tip {
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--theme-text-muted);
}

.btn {
  margin-top: 2px;
  min-height: 38px;
  background: linear-gradient(135deg, var(--theme-accent), var(--theme-accent-strong));
  color: var(--theme-on-accent);
  border: none;
  border-radius: 8px;
  font-size: 16px;
  cursor: pointer;
}

.btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.error-tip {
  margin: 12px 0 0;
  font-size: 13px;
  color: var(--theme-danger);
}

.tip {
  margin-top: 14px;
  font-size: 14px;
  color: var(--theme-text-soft);
}

.tip :deep(a) {
  color: var(--theme-link);
  text-decoration: underline;
}

@media (max-width: 480px) {
  .login-page {
    align-items: flex-start;
    padding: 18px 12px;
  }

  .glass-box {
    max-width: none;
    padding: 16px 14px;
    max-height: none;
  }

  .btn {
    width: 100%;
  }
}
</style>
