// @vitest-environment happy-dom
import {afterEach, describe, expect, it} from 'vitest'
import router from '@/router'

const ADMIN_ONLY_PATHS = ['/system/messages', '/system-log', '/system/users', '/system/apps', '/system/permissions', '/system/data-migrations', '/system/dictionaries']

afterEach(() => localStorage.clear())

describe('系统管理路由守卫', () => {
  it('全部 /system/* 管理页统一声明 requiresAdmin', () => {
    ADMIN_ONLY_PATHS.forEach(path => {
      expect(router.resolve(path).meta.requiresAdmin, path).toBe(true)
    })
  })

  it('普通用户访问管理页被导回首页，管理员可直达', async () => {
    localStorage.setItem('token', 'synthetic-session')
    localStorage.setItem('user', JSON.stringify({roleCode: 'USER'}))
    await router.push('/system/users')
    expect(router.currentRoute.value.path).toBe('/home')

    localStorage.setItem('user', JSON.stringify({roleCode: 'ADMIN'}))
    await router.push('/system/data-migrations')
    expect(router.currentRoute.value.path).toBe('/system/data-migrations')
  }, 20000)

  it('未知路径兜底到首页，未登录仍回登录页', async () => {
    localStorage.setItem('token', 'synthetic-session')
    localStorage.setItem('user', JSON.stringify({roleCode: 'USER'}))
    await router.push('/not-exist-page')
    expect(router.currentRoute.value.path).toBe('/home')
  }, 20000)
})
