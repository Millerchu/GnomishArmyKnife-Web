<template>
  <div class="permission-page standard-app-page">
    <AppPageHeader title="权限管理" @back="goBackHome">
      <span>用户 {{ pagination.total }}</span>
      <span>应用 {{ appCatalog.length }}</span>
      <span>已授权 {{ grantedCount }} 项</span>
      <span>{{ permissionSourceLabel }}</span>
    </AppPageHeader>

    <section class="status-ribbon">
      <article class="app-card status-card" :class="statusToneClass(catalogSource)">
        <span>应用目录</span>
        <strong>{{ catalogSourceLabel }}</strong>
        <p>{{ catalogHintText }}</p>
      </article>
      <article class="app-card status-card" :class="statusToneClass(userSource)">
        <span>用户清单</span>
        <strong>{{ userSourceLabel }}</strong>
        <p>{{ userHintText }}</p>
      </article>
      <article class="app-card status-card" :class="statusToneClass(permissionSource)">
        <span>当前授权</span>
        <strong>{{ permissionSourceLabel }}</strong>
        <p>{{ permissionHintText }}</p>
      </article>
    </section>

    <div v-if="pageNotice.message" class="page-notice" :class="pageNotice.type">
      <div>
        <strong>{{ pageNotice.title }}</strong>
        <p>{{ pageNotice.message }}</p>
      </div>
      <button type="button" class="notice-close" @click="clearPageNotice">关闭</button>
    </div>

    <section class="app-card filter-panel">
      <div class="filter-grid">
        <label class="field">
          <span>用户检索</span>
          <input
            v-model.trim="filters.keyword"
            class="input"
            maxlength="64"
            placeholder="搜索用户名、昵称、手机号、邮箱"
            @keyup.enter="searchUsers"
          />
        </label>

        <label class="field">
          <span>用户状态</span>
          <select v-model="filters.status" class="input">
            <option value="">全部状态</option>
            <option value="ENABLED">启用</option>
            <option value="DISABLED">禁用</option>
          </select>
        </label>

        <label class="field">
          <span>角色</span>
          <select v-model="filters.roleCode" class="input">
            <option value="">全部角色</option>
            <option value="ADMIN">系统管理员</option>
            <option value="DEV">开发人员</option>
            <option value="USER">普通用户</option>
          </select>
        </label>
      </div>

      <div class="filter-actions">
        <button class="action-btn" :disabled="userLoading" @click="searchUsers">查询</button>
        <button class="ghost-btn" :disabled="userLoading" @click="resetFilters">重置</button>
      </div>
    </section>

    <div class="permission-layout">
      <aside class="app-card user-panel">
        <div class="panel-head">
          <div>
            <h2 class="panel-title">用户清单</h2>
            <p class="panel-tip">选择用户后查看可访问应用、密级分布和授权摘要。</p>
          </div>
        </div>

        <div v-if="userLoading && !users.length" class="empty-state">加载中...</div>
        <template v-else>
          <div v-if="users.length" class="user-list">
            <button
              v-for="item in users"
              :key="item.id"
              type="button"
              class="user-card"
              :class="{active: `${selectedUserId}` === `${item.id}`}"
              @click="$event.detail <= 1 && selectUser(item)"
              @dblclick="selectedUserId !== String(item.id) && selectUser(item)"
            >
              <div class="user-main">
                <div>
                  <strong class="user-name">{{ item.displayName || item.username }}</strong>
                  <p class="user-subtitle">{{ item.username }}</p>
                </div>
                <span class="status-chip" :class="item.status === 'ENABLED' ? 'enabled' : 'disabled'">
                  {{ item.status === 'ENABLED' ? '启用' : '禁用' }}
                </span>
              </div>
              <div class="user-meta">
                <span>{{ formatRoleText(item.roleCode) }}</span>
                <span>{{ item.permissionCount || 0 }} 项权限</span>
              </div>
            </button>
          </div>
          <div v-else class="empty-state">
            {{ userSource === 'unavailable' ? '用户权限接口不可用，请先恢复后端服务。' : '暂无用户数据' }}
          </div>
        </template>

        <div class="pager">
          <div class="pager-left">
            <span>第 {{ pagination.pageNo }} / {{ totalPages }} 页</span>
            <select v-model.number="pagination.pageSize" class="pager-select" :disabled="userLoading" @change="changePageSize">
              <option v-for="size in pageSizeOptions" :key="size" :value="size">{{ size }} 条/页</option>
            </select>
          </div>
          <div class="pager-right">
            <button class="ghost-btn" :disabled="pagination.pageNo <= 1 || userLoading" @click="changePage(-1)">上一页</button>
            <button class="ghost-btn" :disabled="pagination.pageNo >= totalPages || userLoading" @click="changePage(1)">下一页</button>
          </div>
        </div>
      </aside>

      <section class="app-card grant-panel">
        <div class="panel-head">
          <div>
            <h2 class="panel-title">应用授权矩阵</h2>
            <p class="panel-tip">
              当前按“应用是否可见”进行控制。主页后续优先查询当前用户授权表，再决定显示哪些应用入口。
            </p>
          </div>
          <div class="grant-actions">
            <button class="ghost-btn" :disabled="!canEditPermissions" @click="grantBySecurityLevel('PUBLIC')">
              仅公开
            </button>
            <button class="ghost-btn" :disabled="!canEditPermissions" @click="toggleAllApps(true)">
              全选
            </button>
            <button class="ghost-btn" :disabled="!canEditPermissions" @click="toggleAllApps(false)">
              清空
            </button>
            <button class="action-btn" :disabled="!canEditPermissions" @click="savePermissions">
              {{ saving ? '保存中...' : '保存授权' }}
            </button>
          </div>
        </div>

        <div v-if="!selectedUser" class="empty-state grant-empty">
          先从左侧选择一个用户，再进行应用授权。
        </div>
        <template v-else>
          <div class="selected-user-bar">
            <div>
              <strong class="selected-user-name">{{ selectedUser.displayName || selectedUser.username }}</strong>
              <p class="selected-user-tip">
                {{ selectedUser.username }} · {{ formatRoleText(selectedUser.roleCode) }} ·
                {{ selectedUser.status === 'ENABLED' ? '当前启用' : '当前禁用' }}
              </p>
            </div>
            <div class="selected-summary">
              <span class="summary-chip">已授权 {{ grantedCount }} / {{ appCatalog.length }}</span>
              <span class="summary-chip">受限 {{ confidentialGrantedCount }} 项</span>
            </div>
          </div>

          <div v-if="permissionLoading" class="empty-state">正在读取授权信息...</div>
          <div v-else-if="!appCatalog.length" class="empty-state grant-empty">
            {{ catalogSource === 'unavailable' ? '应用目录接口不可用，请先恢复后端服务。' : '当前没有可授权应用。' }}
          </div>
          <div v-else class="app-grid">
            <article
              v-for="app in appCatalog"
              :key="app.featureCode"
              class="app-card"
              :class="{granted: isGranted(app.featureCode)}"
              @dblclick="openRowDetail($event, () => openAppDetails(app))"
            >
              <div class="app-card-head">
                <div class="app-icon" :class="{ 'is-image': usesImageIcon(app.iconType), 'is-preset': app.iconType === 'PRESET' }">
                  <SystemAppIcon :app="app" />
                </div>
                <div class="app-head-main">
                  <strong>{{ app.name }}</strong>
                  <span>{{ app.category || '应用分类待维护' }}</span>
                </div>
                <label class="grant-switch">
                  <input
                    :checked="isGranted(app.featureCode)"
                    :disabled="!canEditPermissions"
                    type="checkbox"
                    @change="toggleAppPermission(app.featureCode)"
                  />
                  <span>{{ isGranted(app.featureCode) ? '已授权' : '未授权' }}</span>
                </label>
              </div>

              <p class="app-desc">{{ app.description || '应用描述待维护' }}</p>

              <div class="app-tags">
                <span class="tag security">{{ formatSecurityLevel(app.securityLevel) }}</span>
                <span class="tag">{{ formatEncryptionMode(app.encryptionMode) }}</span>
                <span class="tag">编码 {{ app.featureCode }}</span>
              </div>

              <div class="app-foot">
                <span>{{ app.route || '主页聚合应用' }}</span>
                <span>{{ app.enabled === false ? '停用中' : '可上架' }}</span>
              </div>
            </article>
          </div>
        </template>
      </section>

      <aside class="app-card insight-panel">
        <div class="panel-head">
          <div>
            <h2 class="panel-title">权限摘要</h2>
            <p class="panel-tip">把授权结果、未来模块和接入边界放在同一页，避免权限模型继续分散。</p>
          </div>
        </div>

        <div class="summary-grid">
          <article class="app-card summary-card">
            <span>可见应用</span>
            <strong>{{ grantedCount }}</strong>
          </article>
          <article class="app-card summary-card">
            <span>受限应用</span>
            <strong>{{ confidentialGrantedCount }}</strong>
          </article>
          <article class="app-card summary-card">
            <span>应用目录</span>
            <strong>{{ appCatalog.length }}</strong>
          </article>
          <article class="app-card summary-card">
            <span>授权来源</span>
            <strong>{{ permissionSourceLabel }}</strong>
          </article>
        </div>

        <div class="insight-block">
          <div class="insight-head">
            <h3 class="insight-title">当前用户权限</h3>
            <span>{{ grantedCount }} 项</span>
          </div>
          <div v-if="selectedGrantedApps.length" class="granted-list">
            <span v-for="item in selectedGrantedApps" :key="item.featureCode" class="granted-chip">
              {{ item.name }}
            </span>
          </div>
          <div v-else class="subtle-empty">当前用户尚未分配应用权限</div>
          <div v-if="selectedUserAdminFallbackHint" class="inline-note">
            {{ selectedUserAdminFallbackHint }}
          </div>
        </div>

        <div class="insight-block">
          <div class="insight-head">
            <h3 class="insight-title">联动模块</h3>
            <span>{{ reservedCapabilities.length }} 项</span>
          </div>
          <div class="reserve-list">
            <article v-for="item in reservedCapabilities" :key="item.key" class="reserve-card">
              <div class="reserve-head">
                <strong>{{ item.name }}</strong>
                <span>{{ item.status }}</span>
              </div>
              <p>{{ item.description }}</p>
            </article>
          </div>
          <button class="ghost-link" type="button" @click="goToAppManagement">
            前往应用管理
          </button>
        </div>

        <div class="insight-block">
          <div class="insight-head">
            <h3 class="insight-title">接入说明</h3>
          </div>
          <div class="note-box">
            <p>主页应用显示优先读取“当前用户可访问应用”接口。</p>
            <p>权限管理页聚焦应用级授权，不和用户基础资料编辑混在一起。</p>
            <p>应用目录已由应用管理维护，权限页应直接复用同一份应用数据源。</p>
          </div>
        </div>
      </aside>
    </div>
    <RecordDetailsDialog v-model="appDetails" />
  </div>
</template>

<script>
import {unwrapResponse} from '@/utils/unwrapResponse'
import {createLatestRequestGuard} from '@/utils/latestRequestGuard'
import AppPageHeader from '@/components/AppPageHeader.vue'
import RecordDetailsDialog from '@/components/RecordDetailsDialog.vue'
import {openRowDetail} from '@/utils/rowDetail'
import {computed, onMounted, reactive, ref} from 'vue'
import {useRouter} from 'vue-router'
import SystemAppIcon from '@/components/SystemAppIcon.vue'
import {
  getUserAppPermissions,
  listPermissionApps,
  listPermissionUsers,
  saveUserAppPermissions
} from '@/api/permission'
import {
  APP_SECURITY_LEVEL_OPTIONS,
  RESERVED_SYSTEM_CAPABILITIES
} from '@/constants/appCatalog'
import {normalizeSystemApp} from '@/utils/appCatalogDraft'
import {readAuthState} from '@/utils/authStorage'
import {resolvePermissionViewState} from '@/utils/permissionAccess'

const PAGE_SIZE_OPTIONS = [8, 12, 20]

function extractErrorMessage(error, fallback) {
  const data = error?.response?.data || {}
  return data.message || data.msg || fallback
}

function parseListPayload(payload) {
  if (Array.isArray(payload)) {
    return {list: payload, total: payload.length}
  }

  if (!payload || typeof payload !== 'object') {
    return {list: [], total: 0}
  }

  const list = payload.list || payload.records || payload.rows || payload.items || []
  const total = Number(payload.total ?? payload.totalCount ?? payload.count ?? (Array.isArray(list) ? list.length : 0))
  return {
    list: Array.isArray(list) ? list : [],
    total: Number.isNaN(total) ? 0 : total
  }
}

function normalizeUser(source = {}) {
  const rawStatus = `${source.status || source.userStatus || ''}`.trim().toUpperCase()
  const statusFromEnabled = typeof source.enabled === 'boolean'
    ? (source.enabled ? 'ENABLED' : 'DISABLED')
    : ''
  const status = statusFromEnabled
    || (['ENABLED', 'ACTIVE', '1', 'NORMAL'].includes(rawStatus) ? 'ENABLED' : '')
    || (['DISABLED', 'INACTIVE', 'LOCKED', '0', 'FORBIDDEN'].includes(rawStatus) ? 'DISABLED' : '')
    || 'ENABLED'

  return {
    id: source.id ?? source.userId ?? source.uid,
    username: source.username || source.userName || '-',
    displayName: source.displayName || source.nickname || source.nickName || '',
    roleCode: `${source.roleCode || source.role || 'USER'}`.toUpperCase(),
    status,
    permissionCount: Number(source.permissionCount ?? source.appCount ?? 0)
  }
}

function buildNotice(type, title, message) {
  return {
    type,
    title,
    message
  }
}

export default {
  name: 'PermissionManagement',
  components: {
    AppPageHeader,
    RecordDetailsDialog,
    SystemAppIcon
  },
  setup() {
    const router = useRouter()

    const userListRequests = createLatestRequestGuard()
    const permissionRequests = createLatestRequestGuard()
    const catalogLoading = ref(false)
    const userLoading = ref(false)
    const permissionLoading = ref(false)
    const saving = ref(false)

    const users = ref([])
    const appCatalog = ref([])
    const appDetails = ref(null)
    const selectedUserId = ref('')
    const selectedFeatureCodes = ref([])
    const permissionSource = ref('unavailable')
    const catalogSource = ref('loading')
    const userSource = ref('loading')
    const pageNotice = reactive(buildNotice('', '', ''))

    const filters = reactive({
      keyword: '',
      status: '',
      roleCode: ''
    })

    const pagination = reactive({
      pageNo: 1,
      pageSize: PAGE_SIZE_OPTIONS[0],
      total: 0
    })

    const pageSizeOptions = PAGE_SIZE_OPTIONS
    const reservedCapabilities = RESERVED_SYSTEM_CAPABILITIES

    const totalPages = computed(() => Math.max(1, Math.ceil((pagination.total || 0) / pagination.pageSize)))
    const selectedUser = computed(() => users.value.find((item) => `${item.id}` === `${selectedUserId.value}`) || null)
    const canEditPermissions = computed(() => Boolean(selectedUser.value) && !saving.value && catalogSource.value === 'backend'
      && ['backend', 'admin-fallback'].includes(permissionSource.value))
    const selectedGrantedApps = computed(() => appCatalog.value.filter((item) => selectedFeatureCodes.value.includes(item.featureCode)))
    const grantedCount = computed(() => selectedGrantedApps.value.length)
    const confidentialGrantedCount = computed(() => (
      selectedGrantedApps.value.filter((item) => item.securityLevel === 'CONFIDENTIAL').length
    ))
    const permissionSourceLabel = computed(() => {
      if (permissionSource.value === 'backend') {
        return '真实授权'
      }
      if (permissionSource.value === 'admin-fallback') {
        return '管理员兜底'
      }
      if (permissionSource.value === 'loading') {
        return '读取中'
      }
      return '接口不可用'
    })
    const catalogSourceLabel = computed(() => catalogSource.value === 'unavailable' ? '接口不可用' : (catalogLoading.value ? '读取中' : '系统应用目录'))
    const userSourceLabel = computed(() => userSource.value === 'unavailable' ? '接口不可用' : (userLoading.value ? '读取中' : '权限用户接口'))
    const catalogHintText = computed(() => catalogSource.value === 'unavailable'
      ? '权限页不再回退本地应用目录，需恢复后端后才能授权。'
      : '应用卡片直接来自系统应用目录，避免前后端各自维护一份。')
    const userHintText = computed(() => userSource.value === 'unavailable'
      ? '当前无法读取用户权限列表。'
      : '左侧用户清单按权限接口分页返回。')
    const permissionHintText = computed(() => {
      if (permissionSource.value === 'admin-fallback') {
        return '该状态只用于首页兜底提示，不代表授权表已真正写入。'
      }
      if (permissionSource.value === 'unavailable') {
        return '当前用户授权读取失败，请先检查后端权限服务。'
      }
      return '应用授权保存为整包覆盖，页面展示与保存都以真实接口为准。'
    })
    const selectedUserAdminFallbackHint = computed(() => {
      if (!selectedUser.value || selectedUser.value.roleCode !== 'ADMIN' || grantedCount.value > 0 || permissionSource.value === 'unavailable') {
        return ''
      }
      return '管理员当前在主页可能还能看到兜底应用入口，但这不代表授权表已经落库。建议在此页完成正式授权。'
    })

    const formatRoleText = (roleCode) => {
      if (roleCode === 'ADMIN') {
        return '系统管理员'
      }
      if (roleCode === 'DEV') {
        return '开发人员'
      }
      return '普通用户'
    }

    const formatSecurityLevel = (value) => {
      return APP_SECURITY_LEVEL_OPTIONS.find((item) => item.value === value)?.label || value || '-'
    }

    const formatEncryptionMode = (value) => {
      if (value === 'END_TO_END') {
        return '端到端加密'
      }
      if (value === 'FIELD') {
        return '字段加密'
      }
      return '无额外加密'
    }

    const usesImageIcon = (iconType) => ['UPLOAD', 'URL'].includes(iconType)

    const isGranted = (featureCode) => selectedFeatureCodes.value.includes(featureCode)

    const showPageNotice = (type, title, message) => {
      pageNotice.type = type
      pageNotice.title = title
      pageNotice.message = message
    }

    const clearPageNotice = () => {
      pageNotice.type = ''
      pageNotice.title = ''
      pageNotice.message = ''
    }

    const statusToneClass = (source) => {
      if (source === 'unavailable') {
        return 'is-error'
      }
      if (source === 'admin-fallback') {
        return 'is-warning'
      }
      if (source === 'loading') {
        return 'is-neutral'
      }
      return 'is-success'
    }

    const loadAppCatalog = async () => {
      catalogLoading.value = true
      try {
        const res = await listPermissionApps()
        const payload = unwrapResponse(res) || {}
        const rawList = Array.isArray(payload) ? payload : (payload.list || payload.items || payload.apps || [])
        appCatalog.value = Array.isArray(rawList)
          ? rawList.map((item, index) => normalizeSystemApp(item, index)).filter((item) => item.featureCode)
          : []
        catalogSource.value = 'backend'
      } catch (error) {
        appCatalog.value = []
        catalogSource.value = 'unavailable'
        showPageNotice('error', '应用目录不可用', extractErrorMessage(error, '读取应用目录失败，请先恢复权限服务。'))
      } finally {
        catalogLoading.value = false
      }
    }

    const loadUsers = async () => {
      const isCurrent = userListRequests.start()
      userLoading.value = true
      try {
        const params = {
          pageNo: pagination.pageNo,
          pageSize: pagination.pageSize
        }
        if (filters.keyword) {
          params.keyword = filters.keyword
        }
        if (filters.status) {
          params.status = filters.status
        }
        if (filters.roleCode) {
          params.roleCode = filters.roleCode
        }

        const res = await listPermissionUsers(params)
        if (!isCurrent()) return
        const payload = unwrapResponse(res) || {}
        const {list, total} = parseListPayload(payload)
        users.value = list.map((item) => normalizeUser(item)).filter((item) => item.id !== null && item.id !== undefined)
        pagination.total = total
        userSource.value = 'backend'

        if (!selectedUserId.value && users.value.length) {
          selectedUserId.value = `${users.value[0].id}`
        }
        if (selectedUserId.value && !users.value.some((item) => `${item.id}` === `${selectedUserId.value}`)) {
          selectedUserId.value = users.value.length ? `${users.value[0].id}` : ''
        }
        await loadUserPermissions(selectedUserId.value)
      } catch (error) {
        if (!isCurrent()) return
        users.value = []
        pagination.total = 0
        selectedUserId.value = ''
        void loadUserPermissions('')
        userSource.value = 'unavailable'
        showPageNotice('error', '用户清单不可用', extractErrorMessage(error, '加载权限用户列表失败，请检查后端权限接口。'))
      } finally {
        if (isCurrent()) userLoading.value = false
      }
    }

    const loadUserPermissions = async (userId) => {
      const isCurrent = permissionRequests.start()
      selectedFeatureCodes.value = []
      permissionSource.value = userId ? 'loading' : 'unavailable'
      permissionLoading.value = Boolean(userId)
      if (!userId) return
      try {
        const res = await getUserAppPermissions(userId)
        if (!isCurrent()) return
        const payload = unwrapResponse(res) || {}
        const permissionState = resolvePermissionViewState(payload)
        selectedFeatureCodes.value = permissionState.accessibleFeatureCodes
        permissionSource.value = permissionState.appPermissionSource
      } catch (error) {
        if (!isCurrent()) return
        selectedFeatureCodes.value = []
        permissionSource.value = 'unavailable'
        showPageNotice('error', '授权读取失败', extractErrorMessage(error, '读取当前用户授权失败，请检查后端权限服务。'))
      } finally {
        if (isCurrent()) permissionLoading.value = false
      }
    }

    const selectUser = async (user) => {
      if (!user?.id) {
        return
      }
      selectedUserId.value = `${user.id}`
      await loadUserPermissions(user.id)
    }

    const toggleAppPermission = (featureCode) => {
      const nextSet = new Set(selectedFeatureCodes.value)
      if (nextSet.has(featureCode)) {
        nextSet.delete(featureCode)
      } else {
        nextSet.add(featureCode)
      }
      selectedFeatureCodes.value = Array.from(nextSet)
    }

    const toggleAllApps = (checked) => {
      selectedFeatureCodes.value = checked ? appCatalog.value.map((item) => item.featureCode) : []
    }

    const grantBySecurityLevel = (level) => {
      selectedFeatureCodes.value = appCatalog.value
        .filter((item) => item.securityLevel === level)
        .map((item) => item.featureCode)
    }

    const savePermissions = async () => {
      if (!canEditPermissions.value || permissionLoading.value) return
      const isCurrent = permissionRequests.start()
      const userId = selectedUserId.value
      const actor = readAuthState()
      const actorId = actor.user?.id ?? actor.user?.userId ?? actor.user?.uid
      const grantedFeatureCodes = [...selectedFeatureCodes.value]

      const payload = {
        grantedFeatureCodes,
        grantedAppCodes: grantedFeatureCodes,
        remark: '由权限管理页提交'
      }

      saving.value = true
      try {
        unwrapResponse(await saveUserAppPermissions(userId, payload))
        if (actorId != null && String(actorId) === String(userId) && actor.token && readAuthState().token === actor.token) {
          window.dispatchEvent(new Event('gak:permissions-changed'))
        }
        users.value = users.value.map((item) => (
          `${item.id}` === userId
            ? {...item, permissionCount: grantedFeatureCodes.length}
            : item
        ))
        if (!isCurrent()) return
        permissionSource.value = 'backend'
        showPageNotice('success', '授权已保存', '当前用户的应用授权已经写入后端，主页会按最新授权显示应用入口。')
      } catch (error) {
        if (!isCurrent()) return
        showPageNotice('error', '授权保存失败', extractErrorMessage(error, '当前授权未写入后端，请先修复接口后再重试。'))
      } finally {
        saving.value = false
      }
    }

    const searchUsers = () => {
      pagination.pageNo = 1
      loadUsers()
    }

    const resetFilters = () => {
      filters.keyword = ''
      filters.status = ''
      filters.roleCode = ''
      pagination.pageNo = 1
      loadUsers()
    }

    const changePage = (offset) => {
      const nextPage = pagination.pageNo + offset
      if (nextPage < 1 || nextPage > totalPages.value) {
        return
      }
      pagination.pageNo = nextPage
      loadUsers()
    }

    const changePageSize = () => {
      pagination.pageNo = 1
      loadUsers()
    }

    const goBackHome = () => {
      router.push('/home')
    }

    const goToAppManagement = () => {
      router.push('/system/apps')
    }

    function openAppDetails(app) {
      appDetails.value = {
        title: '应用授权详情',
        fields: [
          ['应用', app.name],
          ['用户', selectedUser.value?.displayName || selectedUser.value?.username],
          ['授权', isGranted(app.featureCode) ? '已授权' : '未授权'],
          ['功能编码', app.featureCode],
          ['密级', formatSecurityLevel(app.securityLevel)],
          ['加密模式', formatEncryptionMode(app.encryptionMode)],
          ['分类', app.category],
          ['说明', app.description]
        ]
      }
    }

    onMounted(async () => {
      await loadAppCatalog()
      await loadUsers()
    })

    return {
      appDetails,
      openAppDetails,
      openRowDetail,
      userLoading,
      catalogLoading,
      permissionLoading,
      canEditPermissions,
      saving,
      users,
      appCatalog,
      selectedUserId,
      selectedUser,
      selectedGrantedApps,
      selectedFeatureCodes,
      grantedCount,
      confidentialGrantedCount,
      permissionSourceLabel,
      catalogSource,
      userSource,
      catalogSourceLabel,
      userSourceLabel,
      catalogHintText,
      userHintText,
      permissionHintText,
      selectedUserAdminFallbackHint,
      pageNotice,
      reservedCapabilities,
      filters,
      pagination,
      pageSizeOptions,
      totalPages,
      clearPageNotice,
      statusToneClass,
      formatRoleText,
      formatSecurityLevel,
      formatEncryptionMode,
      usesImageIcon,
      isGranted,
      searchUsers,
      resetFilters,
      changePage,
      changePageSize,
      selectUser,
      toggleAppPermission,
      toggleAllApps,
      grantBySecurityLevel,
      savePermissions,
      goBackHome,
      goToAppManagement
    }
  }
}
</script>

<style scoped>
.permission-page {
  min-height: 100vh;
  height: 100%;
  padding: 18px 22px 26px;
  color: var(--theme-text);
  overflow: auto;
}

.page-nav {
  display: flex;
  justify-content: flex-start;
  margin-bottom: 12px;
}

.back-home-btn {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-height: 42px;
  padding: 0 16px 0 12px;
  border: 1px solid var(--theme-border);
  border-radius: 999px;
  color: var(--theme-text);
  cursor: pointer;
  background: var(--theme-surface);
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.18);
  backdrop-filter: blur(12px);
}

.back-home-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 999px;
  font-size: 15px;
  font-weight: 700;
  background: var(--theme-control-surface);
}

.hero-panel,
.filter-panel,
.user-panel,
.grant-panel,
.insight-panel {
  border-radius: 18px;
  padding: 16px 18px;
  border: 1px solid var(--theme-border);
  background: linear-gradient(135deg, rgba(7, 22, 39, 0.84), rgba(18, 49, 72, 0.76));
  box-shadow: 0 14px 30px rgba(0, 0, 0, 0.2);
  backdrop-filter: blur(16px);
}

.hero-panel,
.filter-panel {
  margin-bottom: 14px;
}

.status-ribbon {
  margin-bottom: 14px;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.status-card,
.page-notice {
  border-radius: 18px;
  border: 1px solid var(--theme-border);
  background: linear-gradient(135deg, rgba(13, 27, 42, 0.88), rgba(17, 43, 62, 0.82));
  box-shadow: 0 14px 30px rgba(0, 0, 0, 0.18);
}

.status-card {
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.status-card span,
.page-notice p {
  color: var(--theme-text-muted);
}

.status-card strong {
  font-size: 18px;
}

.status-card p,
.page-notice p,
.page-notice strong {
  margin: 0;
}

.status-card.is-success {
  box-shadow: inset 0 0 0 1px rgba(34, 197, 94, 0.2), 0 14px 30px rgba(0, 0, 0, 0.18);
}

.status-card.is-warning {
  box-shadow: inset 0 0 0 1px rgba(245, 158, 11, 0.24), 0 14px 30px rgba(0, 0, 0, 0.18);
}

.status-card.is-error {
  box-shadow: inset 0 0 0 1px rgba(248, 113, 113, 0.24), 0 14px 30px rgba(0, 0, 0, 0.18);
}

.status-card.is-neutral {
  box-shadow: inset 0 0 0 1px rgba(125, 211, 252, 0.16), 0 14px 30px rgba(0, 0, 0, 0.18);
}

.page-notice {
  margin-bottom: 14px;
  padding: 14px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}

.page-notice.success {
  border-color: rgba(34, 197, 94, 0.24);
}

.page-notice.error {
  border-color: rgba(248, 113, 113, 0.24);
}

.notice-close {
  min-height: 34px;
  padding: 0 12px;
  border: none;
  border-radius: 999px;
  color: var(--theme-text);
  cursor: pointer;
  background: var(--theme-control-surface);
}

.hero-panel,
.panel-head,
.filter-actions,
.pager,
.insight-head,
.selected-user-bar,
.app-card-head,
.reserve-head {
  display: flex;
  align-items: center;
  gap: 12px;
}

.hero-panel,
.panel-head,
.pager,
.selected-user-bar,
.app-card-head,
.reserve-head {
  justify-content: space-between;
}

.page-title,
.panel-title,
.insight-title,
.user-name,
.selected-user-name {
  margin: 0;
}

.page-title {
  font-size: 28px;
}

.page-subtitle,
.panel-tip,
.user-subtitle,
.selected-user-tip,
.subtle-empty,
.app-desc,
.reserve-card p {
  margin: 6px 0 0;
  color: var(--theme-text-muted);
}

.hero-tags,
.grant-actions,
.selected-summary,
.app-tags,
.granted-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.hero-tag,
.summary-chip,
.tag,
.granted-chip,
.status-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 28px;
  padding: 0 10px;
  border-radius: 999px;
  font-size: 12px;
}

.hero-tag,
.summary-chip,
.granted-chip {
  background: var(--theme-accent-soft);
  color: var(--theme-accent);
}

.filter-panel {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 12px;
}

.filter-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.field span,
.app-head-main span,
.app-foot span,
.summary-card span,
.reserve-head span,
.user-meta span {
  font-size: 12px;
  color: var(--theme-text-muted);
}

.permission-layout {
  display: grid;
  grid-template-columns: minmax(260px, 0.88fr) minmax(0, 1.65fr) minmax(280px, 0.9fr);
  gap: 14px;
}

.input,
.pager-select {
  width: 100%;
  min-height: 40px;
  padding: 9px 12px;
  border: 1px solid var(--theme-border);
  border-radius: 12px;
  background: var(--theme-field-surface);
  color: var(--theme-text);
  outline: none;
}

.pager-select {
  width: auto;
  min-height: 32px;
  padding: 0 8px;
  border-radius: 8px;
}

.pager-select option {
  color: var(--theme-text);
}

.action-btn,
.ghost-btn {
  min-height: 38px;
  padding: 0 14px;
  border: none;
  border-radius: 10px;
  color: var(--theme-text);
  cursor: pointer;
}

.action-btn {
  background: linear-gradient(135deg, #1996ff, #27d5a4);
}

.ghost-btn {
  background: var(--theme-control-surface);
}

.empty-state {
  min-height: 140px;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  color: var(--theme-text-muted);
}

.grant-empty {
  min-height: 420px;
}

.user-list,
.reserve-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.user-card {
  border: 1px solid var(--theme-border);
  border-radius: 16px;
  padding: 14px;
  color: var(--theme-text);
  cursor: pointer;
  text-align: left;
  background: var(--theme-control-surface);
}

.user-card.active {
  border-color: rgba(76, 201, 240, 0.55);
  box-shadow: 0 0 0 1px rgba(76, 201, 240, 0.28);
  background: linear-gradient(135deg, rgba(51, 137, 255, 0.18), rgba(39, 213, 164, 0.14));
}

.user-main,
.user-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.user-meta {
  margin-top: 10px;
}

.status-chip.enabled {
  background: rgba(34, 197, 94, 0.24);
  color: var(--theme-success);
}

.status-chip.disabled {
  background: rgba(239, 68, 68, 0.22);
  color: var(--theme-danger);
}

.selected-user-bar {
  margin: 14px 0;
  padding: 14px 16px;
  border-radius: 16px;
  background: var(--theme-control-surface);
}

.app-grid,
.summary-grid {
  display: grid;
  gap: 12px;
}

.app-grid {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.app-card,
.summary-card,
.reserve-card,
.note-box {
  border-radius: 16px;
  border: 1px solid var(--theme-border);
  background: var(--theme-control-surface);
}

.app-card {
  padding: 16px;
}

.app-card.granted {
  border-color: rgba(34, 197, 94, 0.32);
  background: linear-gradient(135deg, rgba(34, 197, 94, 0.14), rgba(255, 255, 255, 0.08));
}

.app-icon {
  width: 52px;
  height: 52px;
  border-radius: 14px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  background: linear-gradient(135deg, #1d4ed8, #0ea5e9);
  overflow: hidden;
}

.app-icon.is-image {
  background: var(--theme-control-surface);
}

.app-icon.is-preset {
  color: var(--theme-text);
}

.app-head-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.grant-switch {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}

.grant-switch input {
  width: 16px;
  height: 16px;
}

.tag {
  background: var(--theme-control-surface);
}

.tag.security {
  background: rgba(251, 191, 36, 0.16);
  color: #fde68a;
}

.app-foot {
  margin-top: 14px;
  display: flex;
  justify-content: space-between;
  gap: 10px;
}

.summary-grid {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.summary-card {
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.summary-card strong {
  font-size: 22px;
}

.insight-block {
  margin-top: 16px;
}

.reserve-card,
.note-box {
  padding: 14px;
}

.note-box {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.note-box p {
  margin: 0;
  color: var(--theme-text-soft);
}

.inline-note {
  margin-top: 12px;
  padding: 12px 14px;
  border-radius: 14px;
  color: #fde68a;
  background: rgba(245, 158, 11, 0.14);
  border: 1px solid rgba(245, 158, 11, 0.24);
}

.ghost-link {
  width: 100%;
  margin-top: 12px;
  min-height: 38px;
  border: none;
  border-radius: 10px;
  color: var(--theme-text);
  cursor: pointer;
  background: var(--theme-control-surface);
}

@media (max-width: 1200px) {
  .status-ribbon,
  .permission-layout {
    grid-template-columns: 1fr;
  }

  .app-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 840px) {
  .filter-panel {
    grid-template-columns: 1fr;
  }

  .status-ribbon,
  .filter-grid,
  .summary-grid,
  .app-grid {
    grid-template-columns: 1fr;
  }

  .page-notice,
  .panel-head,
  .selected-user-bar {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
