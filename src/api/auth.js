import request from '@/api/request'

// 认证模块：验证码、公钥、登录和注册都从这里发起。
export function getCaptchaApi() {
  return request.get('/auth/captcha')
}

export function getPasswordPublicKeyApi() {
  return request.get('/auth/password-public-key')
}

export function loginApi(data) {
  return request.post('/auth/login', data)
}

export function registerApi(data) {
  return request.post('/auth/register', data)
}

export function logoutApi() {
  return request.post('/auth/logout')
}

// 个人中心自助读写当前登录用户资料，普通用户可用。
export function getMyProfileApi() {
  return request.get('/auth/profile')
}

export function updateMyProfileApi(data) {
  return request.put('/auth/profile', data)
}

export function changePasswordApi(data) {
  return request.post('/auth/change-password', data)
}

const CODE_SEND_TIMEOUT = 40000

export function getPasswordResetCapabilitiesApi() {
  return request.get('/auth/password-reset/capabilities')
}

export function sendPasswordResetCodeApi(data) {
  return request.post('/auth/password-reset/send-code', data, {timeout: CODE_SEND_TIMEOUT})
}

export function confirmPasswordResetApi(data) {
  return request.post('/auth/password-reset/confirm', data)
}

export function requestAdminPasswordResetApi(data) {
  return request.post('/auth/password-reset/admin-assist', data)
}

export function getRecoveryBindingsApi() {
  return request.get('/auth/recovery-bindings')
}

export function sendRecoveryBindingCodeApi(data) {
  return request.post('/auth/recovery-bindings/send-code', data, {timeout: CODE_SEND_TIMEOUT})
}

export function verifyRecoveryBindingApi(data) {
  return request.post('/auth/recovery-bindings/verify', data)
}
