import {createRouter, createWebHistory} from 'vue-router'
import {readAuthState} from '@/utils/authStorage'
import {resolveNavigationTarget} from '@/utils/routeAccess'

const routes = [
    {path: '/ai-subscriptions', component: () => import('../views/AiSubscriptions.vue')},
    {path: '/growth-record', component: () => import('../views/GrowthRecords.vue')},
    {path: '/travel-record', component: () => import('../views/TravelRecords.vue')},
    {path: '/messages', component: () => import('../views/MessageCenter.vue')},
    {path: '/system/messages', meta: {requiresAdmin: true}, component: () => import('../views/MessageManagement.vue')},
    {path: '/system-log', meta: {requiresAdmin: true, showAdminDenied: true}, component: () => import('../views/SystemLog.vue')},
    {path: '/', redirect: '/login'}, // 打开直接进入登录页
    {path: '/login', component: () => import('../views/Login.vue')},
    {path: '/register', component: () => import('../views/Register.vue')},
    {path: '/star-interactive', component: () => import('../views/StarInteractive.vue')},
    {path: '/home', component: () => import('../views/Home.vue')},
    {path: '/calculator', component: () => import('../views/Calculator.vue')},
    {path: '/password-memo', component: () => import('../views/PasswordMemo.vue')},
    {path: '/todo-list', component: () => import('../views/TodoList.vue')},
    {path: '/fuel-stats', component: () => import('../views/FuelStats.vue')},
    {path: '/wow-character-stats', component: () => import('../views/WowCharacterStats.vue')},
    {path: '/personal-bills', component: () => import('../views/PersonalBills.vue')},
    {path: '/knowledge-base', component: () => import('../views/KnowledgeBase.vue')},
    {path: '/software-repo', component: () => import('../views/SoftwareRepo.vue')},
    {path: '/health', component: () => import('../views/HealthRecord.vue')},
    {path: '/work-log', component: () => import('../views/WorkLog.vue')},
    {path: '/instrument-practice', component: () => import('../views/InstrumentPractice.vue')},
    {path: '/system/users', meta: {requiresAdmin: true}, component: () => import('../views/UserManagement.vue')},
    {path: '/system/apps', meta: {requiresAdmin: true}, component: () => import('../views/AppManagement.vue')},
    {path: '/system/permissions', meta: {requiresAdmin: true}, component: () => import('../views/PermissionManagement.vue')},
    {path: '/system/data-migrations', meta: {requiresAdmin: true}, component: () => import('../views/DataMigration.vue')},
    {path: '/system/dictionaries', meta: {requiresAdmin: true}, component: () => import('../views/DataDictionary.vue')},
    // 未匹配路径统一回到首页，避免登录后渲染无导航白屏。
    {path: '/:pathMatch(.*)*', redirect: '/home'}
]

const router = createRouter({
    history: createWebHistory(),
    routes
})

router.beforeEach((to) => {
    const auth = readAuthState()
    const redirectPath = resolveNavigationTarget(to.path, auth)
    if (redirectPath && redirectPath !== to.path) return redirectPath
    if (to.meta.requiresAdmin && !to.meta.showAdminDenied && auth.user?.roleCode?.toUpperCase() !== 'ADMIN') return '/home'
    return true
})

export default router
