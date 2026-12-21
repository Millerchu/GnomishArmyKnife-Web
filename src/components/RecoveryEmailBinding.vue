<template>
  <section class="recovery-email" aria-label="安全邮箱" :aria-busy="loading || busy">
    <div class="recovery-email-heading">
      <strong>安全邮箱</strong>
      <span v-if="loading">正在读取验证状态</span>
      <span v-else-if="loadFailed">暂时无法读取验证状态</span>
      <span v-else-if="verified">已验证 {{ binding.maskedTarget }}</span>
      <span v-else>{{ target ? '未验证' : '未绑定' }}</span>
    </div>

    <p v-if="!loading && !loadFailed" class="recovery-email-copy">
      {{ binding?.channelEnabled
        ? '验证上方邮箱后可用它找回密码。QQ 邮箱可在微信开启「QQ 邮箱提醒」收码。'
        : '系统暂未启用邮箱验证码发送。' }}
    </p>

    <button v-if="loadFailed" type="button" class="action-btn" :disabled="disabled || loading" @click="loadBinding">
      重试
    </button>

    <div v-if="binding?.channelEnabled" class="recovery-email-actions">
      <button
        v-if="!verified" type="button" class="action-btn"
        :disabled="disabled || busy || !target || remainingSeconds > 0" @click="sendCode"
      >
        {{ remainingSeconds ? remainingSeconds + ' 秒后可重发' : '发送邮箱验证码' }}
      </button>
      <template v-if="sentTarget && sentTarget === target">
        <input
          v-model.trim="code" class="recovery-email-code" inputmode="numeric" maxlength="6"
          autocomplete="one-time-code" aria-label="邮箱验证码" placeholder="6 位邮箱验证码"
          :disabled="disabled || busy" @keydown.enter.prevent="verify"
        />
        <button
          type="button" class="action-btn"
          :disabled="disabled || busy || !/^[0-9]{6}$/.test(code)" @click="verify"
        >
          验证并保存邮箱
        </button>
      </template>
    </div>

    <p v-if="status" role="status" class="recovery-email-copy">{{ status }}</p>
    <p v-if="error" role="alert" class="recovery-email-error">{{ error }}</p>
  </section>
</template>

<script setup>
import {computed, onMounted, ref, watch} from 'vue'
import {getRecoveryBindingsApi, sendRecoveryBindingCodeApi, verifyRecoveryBindingApi} from '@/api/auth'
import useCooldown from '@/composables/useCooldown'
import {unwrapResponse} from '@/utils/unwrapResponse'

const props = defineProps({
  email: {type: String, default: ''},
  savedEmail: {type: String, default: ''},
  disabled: Boolean
})
const emit = defineEmits(['verified', 'busy'])
const binding = ref(null)
const loading = ref(false)
const busy = ref(false)
const loadFailed = ref(false)
const error = ref('')
const status = ref('')
const sentTarget = ref('')
const code = ref('')
const {remainingSeconds, start: startCooldown} = useCooldown()

const target = computed(() => props.email.trim().toLowerCase())
const verified = computed(() => binding.value?.verified && target.value === props.savedEmail.trim().toLowerCase())

watch(target, () => {
  code.value = ''
  status.value = ''
  error.value = ''
})

async function loadBinding() {
  loading.value = true
  loadFailed.value = false
  try {
    const items = unwrapResponse(await getRecoveryBindingsApi())
    binding.value = items.find(item => item.channelType === 'EMAIL') || null
  } catch {
    loadFailed.value = true
  } finally {
    loading.value = false
  }
}

async function sendCode() {
  if (props.disabled || busy.value || remainingSeconds.value || !target.value) return
  const targetIdentifier = target.value
  await run(async () => {
    const response = unwrapResponse(await sendRecoveryBindingCodeApi({channelType: 'EMAIL', targetIdentifier}))
    sentTarget.value = targetIdentifier
    startCooldown(response.cooldownSeconds)
    code.value = ''
    status.value = '验证码已发送，请查收邮件'
  }, '验证码发送失败，请稍后重试')
}

async function verify() {
  if (props.disabled || busy.value || sentTarget.value !== target.value || !/^[0-9]{6}$/.test(code.value)) return
  const targetIdentifier = target.value
  await run(async () => {
    binding.value = unwrapResponse(await verifyRecoveryBindingApi({
      channelType: 'EMAIL', targetIdentifier, verificationCode: code.value
    }))
    sentTarget.value = ''
    code.value = ''
    emit('verified', targetIdentifier)
    status.value = '安全邮箱已验证并保存'
  }, '验证失败，请稍后重试')
}

async function run(action, fallback) {
  busy.value = true
  emit('busy', true)
  error.value = ''
  status.value = ''
  try {
    await action()
  } catch (failure) {
    error.value = failure?.response?.data?.message || fallback
  } finally {
    busy.value = false
    emit('busy', false)
  }
}

onMounted(loadBinding)
</script>

<style scoped>
.recovery-email {
  grid-column: 1 / -1;
  display: grid;
  gap: 8px;
  min-width: 0;
}

.recovery-email-heading,
.recovery-email-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.recovery-email-heading span,
.recovery-email-copy,
.recovery-email-error {
  margin: 0;
  font-size: 13px;
  overflow-wrap: anywhere;
}

.recovery-email-copy {
  color: var(--theme-text-muted);
}

.recovery-email-error {
  color: var(--theme-danger, #c34447);
}

.recovery-email .action-btn {
  min-height: 38px;
  padding: 0 12px;
  border: 0;
  border-radius: 8px;
  background: var(--theme-control-surface);
  color: var(--theme-text);
  font: inherit;
  cursor: pointer;
}

.recovery-email .action-btn:disabled {
  opacity: 0.55;
  cursor: default;
}

.recovery-email-code {
  min-height: 38px;
  min-width: 0;
  width: 128px;
  padding: 0 10px;
  border: 1px solid var(--theme-border);
  border-radius: 8px;
  background: transparent;
  color: inherit;
  font: inherit;
}
</style>
