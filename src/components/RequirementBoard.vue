<template>
  <section
    class="notice-board"
    @mouseenter="cancelPanelHide"
    @mouseleave="schedulePanelHide"
    @focusin="cancelPanelHide"
    @focusout="schedulePanelHide"
  >
    <div class="board-summary-bar">
      <button
        type="button"
        class="board-trigger"
        aria-controls="requirement-board-panel"
        :aria-expanded="panelOpen"
        @click.stop="togglePanel"
      >
        <span class="board-trigger-lead">
          <span class="board-trigger-icon" aria-hidden="true">▤</span>
          <span class="board-trigger-title">用户看板</span>
          <small v-if="allStatusCount" class="board-trigger-total">{{ allStatusCount }}</small>
        </span>
        <span class="board-summary-pills" aria-label="状态统计概览">
          <span
            v-for="item in summaryStatusItems"
            :key="item.value"
            class="board-summary-pill"
          >
            <span class="notice-status-dot" :class="statusClass(item.value)" aria-hidden="true"></span>
            <span>{{ item.label }}</span>
            <b>{{ getStatusCount(item.value) }}</b>
          </span>
        </span>
        <span class="board-trigger-cta">{{ panelOpen ? '收起看板' : '打开看板' }}</span>
      </button>

      <button
        type="button"
        class="board-quick-submit"
        :disabled="!applicationOptions.length"
        @click.stop="openCreateDialog"
      >
        <span aria-hidden="true">＋</span> 提交反馈
      </button>
    </div>

    <Transition name="board-scrim">
      <div
        v-if="panelOpen"
        class="board-drawer-scrim"
        aria-hidden="true"
        @click="closePanel"
      ></div>
    </Transition>

    <Transition name="board-popover">
      <div
        v-if="panelOpen"
        id="requirement-board-panel"
        class="board-popover"
        role="dialog"
        aria-labelledby="requirement-board-title"
      >
    <header class="notice-board-header">
      <div class="notice-board-heading">
        <span class="notice-board-kicker" aria-hidden="true">反馈</span>
        <div>
          <h2 id="requirement-board-title">用户看板</h2>
          <p>所有用户共享需求、Bug 和处理进度。</p>
        </div>
      </div>
      <div class="notice-board-header-actions">
        <span class="notice-board-total">{{ allStatusCount }} 条</span>
        <button
          type="button"
          class="notice-primary-button"
          :disabled="!applicationOptions.length"
          @click="openCreateDialog"
        >
          <span aria-hidden="true">＋</span>发布反馈
        </button>
        <button type="button" class="board-close-button" aria-label="关闭用户看板" @click="closePanel">×</button>
      </div>
    </header>

    <div class="notice-toolbar">
      <label class="notice-search">
        <span class="sr-only">搜索反馈</span>
        <span class="notice-search-icon" aria-hidden="true">⌕</span>
        <input
          v-model.trim="query.keyword"
          type="search"
          maxlength="100"
          placeholder="搜索需求或 Bug"
          @keyup.enter="handleSearch"
        >
      </label>
      <label class="notice-select">
        <span class="sr-only">按应用筛选</span>
        <select v-model="query.appCode" @change="handleFilterChange">
          <option value="">全部应用</option>
          <option v-for="app in applicationOptions" :key="app.appCode" :value="app.appCode">
            {{ app.appName }}
          </option>
        </select>
      </label>
      <label class="notice-select notice-type-filter">
        <span class="sr-only">按类型筛选</span>
        <select v-model="query.type" @change="handleFilterChange">
          <option value="">全部类型</option>
          <option v-for="type in typeOptions" :key="type.value" :value="type.value">
            {{ type.label }}
          </option>
        </select>
      </label>
      <label class="notice-select notice-priority-filter">
        <span class="sr-only">按优先级筛选</span>
        <select v-model="query.priority" @change="handleFilterChange">
          <option value="">全部优先级</option>
          <option v-for="priority in priorityOptions" :key="priority.value" :value="priority.value">
            {{ priority.label }}
          </option>
        </select>
      </label>
      <button type="button" class="notice-icon-button" :disabled="boardLoading" title="刷新用户看板" @click="loadBoard">
        <span aria-hidden="true">↻</span><span class="sr-only">刷新</span>
      </button>
    </div>

    <nav class="notice-status-filter" aria-label="按状态筛选">
      <button
        v-for="option in statusOptions"
        :key="option.value || 'all'"
        type="button"
        :class="{active: query.status === option.value}"
        @click="switchStatusFilter(option.value)"
      >
        <span v-if="option.value" class="notice-status-dot" :class="statusClass(option.value)" aria-hidden="true"></span>
        {{ option.label }}
        <small>{{ getStatusCount(option.value) }}</small>
      </button>
    </nav>

    <div v-if="boardError" class="notice-inline-error" role="alert">
      <span>{{ boardError }}</span>
      <button type="button" @click="loadBoard">重试</button>
    </div>

    <div v-if="boardLoading && !requirements.length" class="notice-empty">正在读取反馈...</div>
    <div v-else-if="requirements.length" class="notice-grid" aria-live="polite">
      <article
        v-for="item in requirements"
        :key="item.id"
        class="notice-card"
        :aria-busy="quickSubmittingId === item.id"
        @dblclick="openRowDetail($event, () => quickSubmittingId === null && openDetailDialog(item))"
      >
        <button type="button" class="requirement-card" :disabled="quickSubmittingId !== null" @click="openDetailDialog(item)">
        <span class="notice-card-topline">
          <span class="notice-app">
            <span class="notice-app-mark" aria-hidden="true">{{ appMark(item.appName) }}</span>
            {{ item.appName || '通用' }}
          </span>
          <span class="notice-card-badges">
            <span class="notice-type" :class="typeClass(item.type)">
              {{ formatType(item.type) }}
            </span>
            <span class="notice-priority" :class="priorityClass(item.priority)">
              {{ formatPriority(item.priority) }}
            </span>
            <span class="notice-status">
              <span class="notice-status-dot" :class="statusClass(item.status)" aria-hidden="true"></span>
              {{ formatStatus(item.status) }}
            </span>
          </span>
        </span>
        <strong>{{ item.title }}</strong>
        <span class="notice-card-description">{{ item.description || '暂无详细描述' }}</span>
        <span class="notice-card-meta">
          <span>{{ item.creatorName || '未知用户' }}</span>
          <time :datetime="item.updatedAt">{{ formatDateTime(item.updatedAt) }}</time>
        </span>
        </button>
        <div v-if="isCurrentUserAdmin" class="notice-card-actions" :aria-label="`${item.title}的状态操作`">
          <button
            v-for="action in quickActions(item.status)"
            :key="action.value"
            type="button"
            class="notice-quick-button"
            :class="{'notice-quick-primary': action.value !== 'PENDING_REVIEW'}"
            :data-quick-status="action.value"
            :disabled="quickSubmittingId !== null || boardLoading"
            @click="submitQuickProgress(item, action.value)"
          >{{ action.label }}</button>
          <details class="notice-other-status" @toggle="handleStatusMenuToggle" @keydown.esc.prevent.stop="$event.currentTarget.open = false">
            <summary :aria-label="`${item.title}的其他状态`">其他状态</summary>
            <div class="notice-other-status-options">
              <button
                v-for="option in statusChoices(item.status)"
                :key="option.value"
                type="button"
                :data-other-status="option.value"
                :disabled="option.value === item.status || quickSubmittingId !== null || boardLoading"
                @click="submitQuickProgress(item, option.value, $event)"
              >
                <span class="notice-status-dot" :class="statusClass(option.value)" aria-hidden="true"></span>
                {{ option.label }}<span v-if="option.value === item.status" class="notice-current-status">当前</span>
              </button>
            </div>
          </details>
          <button type="button" class="notice-remark-button" :disabled="quickSubmittingId !== null" @click="openDetailDialog(item)">填写说明</button>
          <span v-if="quickSubmittingId === item.id" class="notice-quick-saving" role="status">保存中…</span>
        </div>
      </article>
    </div>
    <div v-else class="notice-empty">
      <strong>这里还没有反馈</strong>
      <span>换个筛选条件，或提交第一条需求或 Bug。</span>
    </div>

    <footer v-if="boardTotal > query.pageSize" class="notice-pager">
      <span>第 {{ query.pageNo }} / {{ totalPages }} 页</span>
      <div>
        <button type="button" class="notice-plain-button" :disabled="query.pageNo <= 1 || boardLoading" @click="changePage(-1)">上一页</button>
        <button type="button" class="notice-plain-button" :disabled="query.pageNo >= totalPages || boardLoading" @click="changePage(1)">下一页</button>
      </div>
    </footer>
      </div>
    </Transition>

    <MacDialog
      v-model="showFormDialog"
      :form-state="{...createForm, attachments: createForm.attachments.map(({id}) => id)}"
      title="发布反馈"
      subtitle="选择类型和所属应用，让这条反馈更容易被找到。"
      width="640px"
      panel-class="requirement-form-dialog"
      mobile-presentation="sheet"
      :close-disabled="formSubmitting || createUploading"
      @cancel="closeFormDialog"
    >
      <form id="requirement-form" class="notice-form" @submit.prevent="submitRequirementForm">
        <label>
          <span>类型</span>
          <select v-model="createForm.type" required>
            <option v-for="type in typeOptions" :key="type.value" :value="type.value">
              {{ type.label }}
            </option>
          </select>
        </label>
        <label>
          <span>所属应用</span>
          <select v-model="createForm.appCode" required>
            <option disabled value="">请选择应用</option>
            <option v-for="app in applicationOptions" :key="app.appCode" :value="app.appCode">
              {{ app.appName }}
            </option>
          </select>
        </label>
        <label>
          <span>优先级</span>
          <select v-model="createForm.priority" required>
            <option v-for="priority in priorityOptions" :key="priority.value" :value="priority.value">
              {{ priority.label }}
            </option>
          </select>
        </label>
        <label>
          <span>标题</span>
          <input v-model.trim="createForm.title" maxlength="100" required placeholder="一句话说清楚需求或问题">
        </label>
        <label>
          <span>详细描述 <em>可选</em></span>
          <textarea
            v-model.trim="createForm.description"
            maxlength="2000"
            rows="5"
            :placeholder="maxScreenshotCount ? '补充使用场景、当前问题或期待结果（支持直接粘贴截图）' : '补充使用场景、当前问题或期待结果'"
            @paste="handleCreateDescriptionPaste"
          ></textarea>
        </label>
        <AttachmentManager
          v-if="maxScreenshotCount"
          ref="createAttachmentManager"
          v-model="createForm.attachments"
          title="截图"
          :max-count="maxScreenshotCount"
          :disabled="formSubmitting"
          :hint="screenshotHint"
          @uploading="createUploading = $event"
        />
      </form>
      <template #footer>
        <button type="submit" class="notice-primary-button" form="requirement-form" :disabled="formSubmitting || createUploading">
          {{ formSubmitting ? '保存中...' : '发布' }}
        </button>
      </template>
    </MacDialog>

    <MacDialog
      v-model="showDetailDialog"
      :dirty="detailDirty"
      :title="detailRequirement?.title || '反馈详情'"
      width="800px"
      panel-class="requirement-detail-dialog"
      mobile-presentation="fullScreen"
      :close-disabled="detailSubmitting || editUploading"
      @cancel="closeDetailDialog"
    >
      <div v-if="detailLoading" class="notice-empty">正在读取反馈详情...</div>
      <div v-else-if="detailRequirement" class="notice-detail">
        <div class="notice-detail-topline">
          <span class="notice-app">
            <span class="notice-app-mark" aria-hidden="true">{{ appMark(detailRequirement.appName) }}</span>
            {{ detailRequirement.appName || '通用' }}
          </span>
          <span class="notice-type" :class="typeClass(detailRequirement.type)">
            {{ formatType(detailRequirement.type) }}
          </span>
          <span class="notice-status">
            <span class="notice-status-dot" :class="statusClass(detailRequirement.status)" aria-hidden="true"></span>
            {{ formatStatus(detailRequirement.status) }}
          </span>
          <span class="notice-priority" :class="priorityClass(detailRequirement.priority)">
            {{ formatPriority(detailRequirement.priority) }}优先级
          </span>
          <span>{{ detailRequirement.creatorName || '未知用户' }} · {{ formatDateTime(detailRequirement.createdAt) }}</span>
        </div>

        <form v-if="detailEditing" id="requirement-edit-form" class="notice-form" @submit.prevent="submitContentUpdate">
          <label>
            <span>类型</span>
            <select v-model="requirementForm.type" required>
              <option v-for="type in typeOptions" :key="type.value" :value="type.value">
                {{ type.label }}
              </option>
            </select>
          </label>
          <label>
            <span>所属应用</span>
            <select v-model="requirementForm.appCode" required>
              <option v-for="app in applicationOptions" :key="app.appCode" :value="app.appCode">{{ app.appName }}</option>
            </select>
          </label>
          <label>
            <span>优先级</span>
            <select v-model="requirementForm.priority" required>
              <option v-for="priority in priorityOptions" :key="priority.value" :value="priority.value">
                {{ priority.label }}
              </option>
            </select>
          </label>
          <label>
            <span>标题</span>
            <input v-model.trim="requirementForm.title" maxlength="100" required>
          </label>
          <label>
            <span>详细描述 <em>可选</em></span>
            <textarea
              v-model.trim="requirementForm.description"
              maxlength="2000"
              rows="5"
              :placeholder="editScreenshotsAvailable ? '补充使用场景、当前问题或期待结果（支持直接粘贴截图）' : '补充使用场景、当前问题或期待结果'"
              @paste="handleEditDescriptionPaste"
            ></textarea>
          </label>
          <AttachmentManager
            v-if="editScreenshotsAvailable"
            ref="editAttachmentManager"
            v-model="requirementForm.attachments"
            title="截图"
            :max-count="maxScreenshotCount"
            :disabled="detailSubmitting"
            :hint="screenshotHint"
            @uploading="editUploading = $event"
          />
        </form>
        <p v-else class="notice-detail-description">{{ detailRequirement.description || '提交者暂未补充详细描述。' }}</p>
        <section v-if="!detailEditing && detailRequirement.attachments?.length" class="notice-detail-images">
          <h3>截图</h3>
          <AttachmentGallery :key="detailRequirement.id" :attachments="detailRequirement.attachments" />
        </section>

        <section v-if="!detailEditing && isCurrentUserAdmin" class="notice-progress" aria-labelledby="requirement-progress-title">
          <div>
            <h3 id="requirement-progress-title">更新进度</h3>
            <p>每次状态变化都会保留在时间线中。</p>
          </div>
          <form id="requirement-progress-form" class="notice-progress-form" @submit.prevent="submitProgressUpdate">
            <label>
              <span>状态</span>
              <select v-model="progressForm.status">
                <option v-for="option in statusChoices(detailRequirement.status)" :key="option.value" :value="option.value">{{ option.label }}</option>
              </select>
            </label>
            <label>
              <span>处理说明 <em>可选</em></span>
              <input v-model.trim="progressForm.remark" maxlength="300" placeholder="例如：已纳入下个迭代">
            </label>
          </form>
        </section>

        <section v-if="!detailEditing" class="notice-timeline" aria-labelledby="requirement-timeline-title">
          <div class="notice-timeline-heading">
            <h3 id="requirement-timeline-title">进度记录</h3>
            <span>{{ detailRequirement.progressLogs?.length || 0 }} 条</span>
          </div>
          <ol v-if="detailRequirement.progressLogs?.length">
            <li v-for="log in detailRequirement.progressLogs" :key="log.id">
              <span class="notice-timeline-marker" :class="statusClass(log.status)" aria-hidden="true"></span>
              <div>
                <strong>{{ formatStatus(log.status) }}</strong>
                <p v-if="log.remark">{{ log.remark }}</p>
                <span>{{ log.operatorName || '未知用户' }} · {{ formatDateTime(log.createdAt) }}</span>
              </div>
            </li>
          </ol>
        </section>
      </div>
      <template #footer>
        <template v-if="detailRequirement && !detailLoading">
          <button v-if="detailEditing" type="button" class="notice-plain-button" :disabled="detailSubmitting || editUploading" @click="cancelContentEdit">取消</button>
          <button v-else-if="canEditDetail" type="button" class="notice-plain-button" :disabled="detailSubmitting" @click="startContentEdit">编辑</button>
          <button v-if="canDeleteDetail && !detailEditing" type="button" class="notice-danger-button" :disabled="detailSubmitting" @click="removeRequirement">删除</button>
          <button v-if="detailEditing" type="submit" class="notice-primary-button" form="requirement-edit-form" :disabled="detailSubmitting || editUploading">
            {{ detailSubmitting ? '保存中...' : '保存修改' }}
          </button>
          <button
            v-else-if="isCurrentUserAdmin"
            type="submit"
            class="notice-primary-button"
            form="requirement-progress-form"
            :disabled="detailSubmitting || progressForm.status === detailRequirement.status"
          >
            {{ detailSubmitting ? '更新中...' : '更新进度' }}
          </button>
        </template>
      </template>
    </MacDialog>
  </section>
</template>

<script>
import {openRowDetail} from '@/utils/rowDetail'
import {unwrapResponse} from '@/utils/unwrapResponse'
import {createLatestRequestGuard} from '@/utils/latestRequestGuard'
import {computed, onBeforeUnmount, onMounted, reactive, ref} from 'vue'
import AttachmentGallery from '@/components/AttachmentGallery.vue'
import AttachmentManager from '@/components/AttachmentManager.vue'
import MacDialog from '@/components/MacDialog.vue'
import {confirmDialog} from '@/components/systemDialog'
import {deleteAttachment} from '@/api/attachment'
import {
  createRequirementItem,
  deleteRequirementItem,
  getRequirementItemDetail,
  listRequirementApps,
  listRequirementItems,
  updateRequirementItem,
  updateRequirementItemProgress
} from '@/api/requirementBoard'

const STATUS_OPTIONS = [
  {value: '', label: '全部'},
  {value: 'PENDING_REVIEW', label: '待评估'},
  {value: 'PLANNED', label: '已规划'},
  {value: 'IN_PROGRESS', label: '进行中'},
  {value: 'COMPLETED', label: '已完成'},
  {value: 'DECLINED', label: '不采纳'}
]
const BOARD_STATUS_OPTIONS = STATUS_OPTIONS.filter((item) => item.value)
const QUICK_STATUS_ACTIONS = {
  PENDING_REVIEW: [{value: 'PLANNED', label: '纳入规划'}, {value: 'IN_PROGRESS', label: '开始处理'}],
  PLANNED: [{value: 'IN_PROGRESS', label: '开始处理'}, {value: 'COMPLETED', label: '完成'}],
  IN_PROGRESS: [{value: 'COMPLETED', label: '完成'}],
  COMPLETED: [{value: 'PENDING_REVIEW', label: '重新评估'}],
  DECLINED: [{value: 'PENDING_REVIEW', label: '重新评估'}]
}
const PRIORITY_OPTIONS = [
  {value: 'HIGH', label: '高'},
  {value: 'MEDIUM', label: '中'},
  {value: 'LOW', label: '低'}
]
const TYPE_OPTIONS = [
  {value: 'REQUIREMENT', label: '需求'},
  {value: 'BUG', label: 'Bug'}
]

function extractErrorMessage(error, fallback) {
  const payload = error?.response?.data || {}
  return payload.message || payload.msg || fallback
}

function buildRequirementForm() {
  return {id: null, appCode: '', type: 'REQUIREMENT', priority: 'MEDIUM', title: '', description: '', version: null, attachments: []}
}

function buildProgressForm(status = 'PENDING_REVIEW') {
  return {status, remark: ''}
}

export default {
  name: 'RequirementBoard',
  components: {AttachmentGallery, AttachmentManager, MacDialog},
  props: {
    currentUser: {
      type: Object,
      default: () => ({})
    }
  },
  emits: ['notice'],
  setup(props, {emit}) {
    const requirements = ref([])
    const panelOpen = ref(false)
    const applicationOptions = ref([])
    const statusCounts = ref([])
    const boardTotal = ref(0)
    const boardRequests = createLatestRequestGuard()
    const detailRequests = createLatestRequestGuard()
    const boardLoading = ref(false)
    const boardError = ref('')
    const quickSubmittingId = ref(null)
    // 原生 details 菜单可能延伸出浮层，展开时暂停自动隐藏。
    const openStatusMenus = new Set()
    const showFormDialog = ref(false)
    const formSubmitting = ref(false)
    const createForm = reactive(buildRequirementForm())
    const createUploading = ref(false)
    const createAttachmentManager = ref(null)
    const showDetailDialog = ref(false)
    const detailLoading = ref(false)
    const detailSubmitting = ref(false)
    const detailRequirement = ref(null)
    const detailEditing = ref(false)
    const requirementForm = reactive(buildRequirementForm())
    const editUploading = ref(false)
    const editAttachmentManager = ref(null)
    const maxScreenshotCount = ref(0)
    const editScreenshotsAvailable = computed(() => maxScreenshotCount.value > 0
      && Array.isArray(detailRequirement.value?.attachments))
    const screenshotHint = computed(() => `所有登录用户均可查看。最多 ${maxScreenshotCount.value} 张，每张不超过 10 MB，支持 JPG、PNG、WebP、GIF，支持在详细描述中直接粘贴截图。`)
    const progressForm = reactive(buildProgressForm())
    const contentBaseline = ref('')
    // 只比较待提交字段，加载和查看/编辑模式切换不属于修改。
    const contentSnapshot = () => JSON.stringify({
      appCode: requirementForm.appCode,
      type: requirementForm.type,
      priority: requirementForm.priority,
      title: requirementForm.title,
      description: requirementForm.description,
      attachmentIds: requirementForm.attachments.map(({id}) => id)
    })
    const contentDirty = computed(() => detailEditing.value && contentSnapshot() !== contentBaseline.value)
    const detailDirty = computed(() => Boolean(detailRequirement.value) && !detailLoading.value && (
      contentDirty.value
      || progressForm.status !== detailRequirement.value.status
      || progressForm.remark !== ''
    ))
    const query = reactive({pageNo: 1, pageSize: 50, keyword: '', status: '', appCode: '', priority: '', type: ''})
    let panelHideTimer = null

    const totalPages = computed(() => Math.max(1, Math.ceil(boardTotal.value / query.pageSize)))
    const allStatusCount = computed(() => statusCounts.value.reduce((total, item) => total + Number(item.count || 0), 0))
    const currentUserId = computed(() => `${props.currentUser?.id ?? props.currentUser?.userId ?? ''}`)
    const isCurrentUserAdmin = computed(() => `${props.currentUser?.roleCode || props.currentUser?.role || ''}`.toUpperCase() === 'ADMIN')
    const canEditDetail = computed(() => detailRequirement.value && `${detailRequirement.value.creatorUserId}` === currentUserId.value)
    const canDeleteDetail = computed(() => canEditDetail.value || isCurrentUserAdmin.value)

    const handleCreateDescriptionPaste = (event) => {
      if (!maxScreenshotCount.value) return
      createAttachmentManager.value?.handlePaste(event)
    }

    const handleEditDescriptionPaste = (event) => {
      if (!editScreenshotsAvailable.value) return
      editAttachmentManager.value?.handlePaste(event)
    }

    const discardPendingScreenshots = (form) => {
      const pending = form.attachments.filter((attachment) => attachment._pending)
      void Promise.allSettled(pending.map(({id}) => deleteAttachment(id)))
    }
    const resetProgressForm = (status = 'PENDING_REVIEW') => Object.assign(progressForm, buildProgressForm(status))

    const loadApps = async () => {
      try {
        const payload = unwrapResponse(await listRequirementApps())
        applicationOptions.value = Array.isArray(payload) ? payload : []
      } catch (error) {
        applicationOptions.value = []
        emit('notice', 'error', '应用列表加载失败', extractErrorMessage(error, '暂时无法选择反馈所属应用，请稍后刷新。'))
      }
    }

    const loadBoard = async (options = {}) => {
      const isCurrent = boardRequests.start()
      boardLoading.value = true
      boardError.value = ''
      try {
        const response = await listRequirementItems({...query})
        if (!isCurrent()) return
        const payload = unwrapResponse(response) || {}
        requirements.value = Array.isArray(payload.list) ? payload.list : []
        statusCounts.value = Array.isArray(payload.statusCounts) ? payload.statusCounts : []
        boardTotal.value = Number(payload.total || 0)
        maxScreenshotCount.value = Number.isInteger(payload.maxScreenshotCount) && payload.maxScreenshotCount > 0
          ? payload.maxScreenshotCount : 0
      } catch (error) {
        if (!isCurrent()) return
        boardError.value = extractErrorMessage(error, '用户看板暂时无法加载，请稍后重试。')
        if (!options.preserveExisting) {
          requirements.value = []
          statusCounts.value = []
          boardTotal.value = 0
        }
      } finally {
        if (isCurrent()) boardLoading.value = false
      }
    }

    const getStatusCount = (status) => {
      if (!status) {
        return allStatusCount.value
      }
      return Number(statusCounts.value.find((item) => item.status === status)?.count || 0)
    }

    const switchStatusFilter = (status) => {
      query.status = status
      query.pageNo = 1
      loadBoard()
    }

    const handleSearch = () => {
      query.pageNo = 1
      loadBoard()
    }

    const handleFilterChange = () => {
      query.pageNo = 1
      loadBoard()
    }

    const changePage = (offset) => {
      const targetPage = query.pageNo + offset
      if (targetPage < 1 || targetPage > totalPages.value) {
        return
      }
      query.pageNo = targetPage
      loadBoard()
    }

    const cancelPanelHide = () => {
      if (panelHideTimer !== null) {
        window.clearTimeout(panelHideTimer)
        panelHideTimer = null
      }
    }

    const closePanel = () => {
      cancelPanelHide()
      openStatusMenus.clear()
      panelOpen.value = false
    }

    const schedulePanelHide = () => {
      cancelPanelHide()
      for (const menu of openStatusMenus) {
        if (!menu.isConnected) openStatusMenus.delete(menu)
      }
      if (!panelOpen.value || showFormDialog.value || showDetailDialog.value || quickSubmittingId.value !== null || openStatusMenus.size) {
        return
      }
      panelHideTimer = window.setTimeout(() => {
        panelOpen.value = false
        panelHideTimer = null
      }, 2200)
    }

    const togglePanel = () => {
      cancelPanelHide()
      openStatusMenus.clear()
      panelOpen.value = !panelOpen.value
    }

    const handleStatusMenuToggle = (event) => {
      const menu = event.target
      // 忽略列表刷新或面板关闭后，已卸载菜单迟到的 toggle 事件。
      if (!menu.isConnected) return
      for (const previousMenu of openStatusMenus) {
        if (!previousMenu.isConnected) openStatusMenus.delete(previousMenu)
      }
      if (menu.open) {
        openStatusMenus.add(menu)
        cancelPanelHide()
      } else {
        openStatusMenus.delete(menu)
      }
    }

    const quickActions = (status) => QUICK_STATUS_ACTIONS[status] || []
    const canDecline = (status) => ['PENDING_REVIEW', 'PLANNED', 'IN_PROGRESS'].includes(status)
    const canUpdateStatus = (current, target) => isCurrentUserAdmin.value && (
      quickActions(current).some(action => action.value === target) || (target === 'DECLINED' && canDecline(current))
    )
    const statusChoices = (status) => BOARD_STATUS_OPTIONS.filter(option => (
      option.value === status || canUpdateStatus(status, option.value)
    ))

    const submitQuickProgress = async (item, status, event) => {
      if (quickSubmittingId.value !== null || boardLoading.value || !canUpdateStatus(item.status, status)) return
      cancelPanelHide()
      quickSubmittingId.value = item.id
      const menu = event?.currentTarget?.closest('details')
      if (menu) {
        menu.open = false
        openStatusMenus.delete(menu)
      }
      try {
        const updated = unwrapResponse(await updateRequirementItemProgress(item.id, {
          status, remark: null, version: item.version
        }))
        // 先应用服务端确认的数据，后续列表刷新失败也不丢失已保存的结果。
        for (const count of statusCounts.value) {
          if (count.status === item.status) count.count = Math.max(0, Number(count.count || 0) - 1)
        }
        const targetCount = statusCounts.value.find(count => count.status === updated.status)
        if (targetCount) targetCount.count = Number(targetCount.count || 0) + 1
        else statusCounts.value.push({status: updated.status, count: 1})
        requirements.value = requirements.value.map(current => current.id === item.id ? {...current, ...updated} : current)
        if (query.status && updated.status !== query.status) {
          requirements.value = requirements.value.filter(current => current.id !== item.id)
          boardTotal.value = Math.max(0, boardTotal.value - 1)
          query.pageNo = Math.min(query.pageNo, totalPages.value)
        }
        await loadBoard({preserveExisting: true})
        emit('notice', 'success', '进度已同步', `${formatType(item.type)}已更新为“${formatStatus(updated.status)}”。`)
      } catch (error) {
        emit('notice', 'error', '更新失败', extractErrorMessage(error, '反馈可能已被其他用户更新，请刷新后重试。'))
      } finally {
        quickSubmittingId.value = null
      }
    }

    const openCreateDialog = () => {
      if (showFormDialog.value) return
      closePanel()
      showFormDialog.value = true
    }

    const closeFormDialog = (force = false) => {
      if ((formSubmitting.value || createUploading.value) && !force) {
        return
      }
      if (!force) discardPendingScreenshots(createForm)
      showFormDialog.value = false
      Object.assign(createForm, buildRequirementForm())
    }

    const submitRequirementForm = async () => {
      if (formSubmitting.value || createUploading.value) return
      formSubmitting.value = true
      try {
        await createRequirementItem({
          appCode: createForm.appCode,
          type: createForm.type,
          priority: createForm.priority,
          title: createForm.title,
          description: createForm.description || null,
          ...(createForm.attachments.length ? {attachmentIds: createForm.attachments.map(({id}) => id)} : {})
        })
        const typeName = formatType(createForm.type)
        emit('notice', 'success', `${typeName}已提交`, `${typeName}已共享给所有登录用户。`)
        closeFormDialog(true)
        await loadBoard()
      } catch (error) {
        emit('notice', 'error', '保存失败', extractErrorMessage(error, '保存反馈失败，请稍后重试。'))
      } finally {
        formSubmitting.value = false
      }
    }

    const openDetailDialog = async (item) => {
      if (editUploading.value || detailSubmitting.value || detailDirty.value) return
      const isCurrent = detailRequests.start()
      detailRequirement.value = null
      detailEditing.value = false
      Object.assign(requirementForm, buildRequirementForm())
      closePanel()
      showDetailDialog.value = true
      detailLoading.value = true
      try {
        const response = await getRequirementItemDetail(item.id)
        if (!isCurrent()) return
        const detail = unwrapResponse(response)
        detailRequirement.value = detail || null
        resetProgressForm(detailRequirement.value?.status)
      } catch (error) {
        if (!isCurrent()) return
        emit('notice', 'error', '读取失败', extractErrorMessage(error, '读取反馈详情失败，请稍后重试。'))
        showDetailDialog.value = false
      } finally {
        if (isCurrent()) detailLoading.value = false
      }
    }

    const closeDetailDialog = (force = false) => {
      if ((detailSubmitting.value || editUploading.value) && !force) {
        return
      }
      detailRequests.invalidate()
      detailLoading.value = false
      discardPendingScreenshots(requirementForm)
      showDetailDialog.value = false
      detailEditing.value = false
      detailRequirement.value = null
      Object.assign(requirementForm, buildRequirementForm())
      resetProgressForm()
    }

    const startContentEdit = () => {
      if (!detailRequirement.value) {
        return
      }
      Object.assign(requirementForm, {
        id: detailRequirement.value.id,
        appCode: detailRequirement.value.appCode,
        type: detailRequirement.value.type || 'REQUIREMENT',
        priority: detailRequirement.value.priority || 'MEDIUM',
        title: detailRequirement.value.title,
        description: detailRequirement.value.description || '',
        version: detailRequirement.value.version,
        attachments: [...(detailRequirement.value.attachments || [])]
      })
      contentBaseline.value = contentSnapshot()
      detailEditing.value = true
    }

    const cancelContentEdit = async () => {
      if (detailSubmitting.value || editUploading.value) return
      if (contentDirty.value && !await confirmDialog('当前编辑内容尚未保存，确认放弃本次修改吗？', {
        title: '放弃未保存的更改？',
        confirmText: '放弃修改',
        cancelText: '继续编辑'
      })) return
      discardPendingScreenshots(requirementForm)
      detailEditing.value = false
      Object.assign(requirementForm, buildRequirementForm())
    }

    const submitContentUpdate = async () => {
      if (detailSubmitting.value || editUploading.value) return
      detailSubmitting.value = true
      try {
        detailRequirement.value = unwrapResponse(await updateRequirementItem(requirementForm.id, {
          appCode: requirementForm.appCode,
          type: requirementForm.type,
          priority: requirementForm.priority,
          title: requirementForm.title,
          description: requirementForm.description || null,
          version: requirementForm.version,
          ...(editScreenshotsAvailable.value ? {attachmentIds: requirementForm.attachments.map(({id}) => id)} : {})
        }))
        // 内容保存不清空进度草稿，避免切换到编辑模式前的填写被静默丢弃。
        detailEditing.value = false
        Object.assign(requirementForm, buildRequirementForm())
        await loadBoard()
        const typeName = formatType(detailRequirement.value.type)
        emit('notice', 'success', `${typeName}已更新`, `${typeName}内容、类型和所属应用已保存。`)
      } catch (error) {
        emit('notice', 'error', '更新失败', extractErrorMessage(error, '反馈可能已被其他用户更新，请刷新后重试。'))
      } finally {
        detailSubmitting.value = false
      }
    }

    const submitProgressUpdate = async () => {
      if (!detailRequirement.value || !canUpdateStatus(detailRequirement.value.status, progressForm.status)) {
        return
      }
      detailSubmitting.value = true
      try {
        detailRequirement.value = unwrapResponse(await updateRequirementItemProgress(detailRequirement.value.id, {
          status: progressForm.status,
          remark: progressForm.remark || null,
          version: detailRequirement.value.version
        }))
        resetProgressForm(detailRequirement.value.status)
        await loadBoard()
        emit('notice', 'success', '进度已同步', `${formatType(detailRequirement.value.type)}已更新为“${formatStatus(detailRequirement.value.status)}”。`)
      } catch (error) {
        emit('notice', 'error', '更新失败', extractErrorMessage(error, '反馈可能已被其他用户更新，请刷新后重试。'))
      } finally {
        detailSubmitting.value = false
      }
    }

    const removeRequirement = async () => {
      if (!detailRequirement.value) {
        return
      }
      const typeName = formatType(detailRequirement.value.type)
      const confirmed = await confirmDialog(`确定删除${typeName}“${detailRequirement.value.title}”吗？相关进度记录将一并删除。`, {
        title: `删除${typeName}`,
        confirmText: `删除${typeName}`,
        tone: 'danger'
      })
      if (!confirmed) {
        return
      }
      detailSubmitting.value = true
      try {
        await deleteRequirementItem(detailRequirement.value.id, detailRequirement.value.version)
        closeDetailDialog(true)
        await loadBoard()
        emit('notice', 'success', `${typeName}已删除`, `${typeName}及其进度记录已删除。`)
      } catch (error) {
        emit('notice', 'error', '删除失败', extractErrorMessage(error, '反馈可能已被其他用户更新，请刷新后重试。'))
      } finally {
        detailSubmitting.value = false
      }
    }

    const formatStatus = (status) => BOARD_STATUS_OPTIONS.find((item) => item.value === status)?.label || status || '-'
    const statusClass = (status) => status ? `status-${status.toLowerCase().replace(/_/g, '-')}` : ''
    const formatPriority = (priority) => PRIORITY_OPTIONS.find((item) => item.value === priority)?.label || '中'
    const priorityClass = (priority) => `priority-${(priority || 'MEDIUM').toLowerCase()}`
    const formatType = (type) => TYPE_OPTIONS.find((item) => item.value === type)?.label || '需求'
    const typeClass = (type) => `type-${(type || 'REQUIREMENT').toLowerCase()}`
    const appMark = (appName) => (appName || '通').trim().slice(0, 1)
    const formatDateTime = (value) => {
      if (!value) {
        return '-'
      }
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) {
        return value
      }
      const month = `${date.getMonth() + 1}`.padStart(2, '0')
      const day = `${date.getDate()}`.padStart(2, '0')
      const hour = `${date.getHours()}`.padStart(2, '0')
      const minute = `${date.getMinutes()}`.padStart(2, '0')
      return `${month}-${day} ${hour}:${minute}`
    }

    const summaryStatusItems = computed(() => BOARD_STATUS_OPTIONS.filter((item) => item.value !== 'DECLINED'))

    const handleGlobalKeydown = (event) => {
      if (event.key !== 'Escape' || !panelOpen.value) return
      if (showFormDialog.value || showDetailDialog.value || openStatusMenus.size) return
      closePanel()
    }

    onMounted(() => {
      document.addEventListener('keydown', handleGlobalKeydown)
      return Promise.all([loadApps(), loadBoard()])
    })
    onBeforeUnmount(() => {
      document.removeEventListener('keydown', handleGlobalKeydown)
      cancelPanelHide()
      if (!formSubmitting.value) discardPendingScreenshots(createForm)
      if (!detailSubmitting.value) discardPendingScreenshots(requirementForm)
    })

    return {
      openRowDetail,
      requirements,
      panelOpen,
      applicationOptions,
      boardTotal,
      allStatusCount,
      summaryStatusItems,
      boardLoading,
      boardError,
      quickSubmittingId,
      quickActions,
      submitQuickProgress,
      handleStatusMenuToggle,
      statusOptions: STATUS_OPTIONS,
      statusChoices,
      isCurrentUserAdmin,
      priorityOptions: PRIORITY_OPTIONS,
      typeOptions: TYPE_OPTIONS,
      query,
      totalPages,
      showFormDialog,
      formSubmitting,
      createForm,
      createUploading,
      createAttachmentManager,
      handleCreateDescriptionPaste,
      showDetailDialog,
      detailLoading,
      detailSubmitting,
      detailRequirement,
      detailEditing,
      editAttachmentManager,
      handleEditDescriptionPaste,
      detailDirty,
      requirementForm,
      editUploading,
      editScreenshotsAvailable,
      maxScreenshotCount,
      screenshotHint,
      progressForm,
      canEditDetail,
      canDeleteDetail,
      getStatusCount,
      switchStatusFilter,
      handleSearch,
      handleFilterChange,
      loadBoard,
      changePage,
      cancelPanelHide,
      closePanel,
      schedulePanelHide,
      togglePanel,
      openCreateDialog,
      closeFormDialog,
      submitRequirementForm,
      openDetailDialog,
      closeDetailDialog,
      startContentEdit,
      cancelContentEdit,
      submitContentUpdate,
      submitProgressUpdate,
      removeRequirement,
      formatStatus,
      statusClass,
      formatPriority,
      priorityClass,
      formatType,
      typeClass,
      appMark,
      formatDateTime
    }
  }
}
</script>

<style scoped>
.notice-board {
  position: relative;
  width: 100%;
  min-width: 0;
  color: var(--theme-text);
}

.board-summary-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border: 1px solid var(--theme-border);
  border-radius: 16px;
  background: var(--theme-card-surface);
  box-shadow: var(--theme-shadow-xs), inset 0 0.5px 0 var(--theme-highlight);
}

.board-trigger {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 40px;
  border: 0;
  border-radius: 11px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 10px;
  color: var(--theme-text-soft);
  background: transparent;
  font: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  transition: transform 100ms ease-out, background-color 150ms var(--theme-ease-out, ease), color 150ms ease;
}

@media (hover: hover) and (pointer: fine) {
  .board-trigger:hover {
    background: var(--theme-surface-hover);
  }
}

.board-trigger[aria-expanded='true'] {
  background: var(--theme-surface-hover);
}

.board-trigger:active {
  transform: scale(0.99);
}

.board-trigger-lead {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex-shrink: 0;
}

.board-trigger-icon {
  color: var(--theme-accent);
  font-size: 15px;
  line-height: 1;
}

.board-trigger-title {
  color: var(--theme-text);
  font-weight: 600;
}

.board-trigger-total {
  min-width: 19px;
  height: 19px;
  border-radius: 999px;
  display: inline-grid;
  place-items: center;
  padding: 0 6px;
  color: var(--theme-text-muted);
  background: var(--theme-segmented-track);
  font-size: 11px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

.board-summary-pills {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 14px;
  min-width: 0;
  color: var(--theme-text-muted);
  font-size: 12px;
}

.board-summary-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
}

.board-summary-pill b {
  color: var(--theme-text-soft);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.board-trigger-cta {
  margin-left: auto;
  flex-shrink: 0;
  color: var(--theme-link);
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
}

.board-quick-submit {
  flex: 0 0 auto;
  min-height: 36px;
  padding: 0 13px;
  border: 1px solid color-mix(in srgb, var(--theme-accent) 68%, var(--theme-border));
  border-radius: 10px;
  background: var(--theme-accent);
  color: var(--theme-on-accent);
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  box-shadow: inset 0 0.5px 0 rgba(255, 255, 255, 0.24);
  transition: background-color 140ms var(--theme-ease-out, ease), transform 100ms ease-out;
}

@media (hover: hover) and (pointer: fine) {
  .board-quick-submit:hover:not(:disabled) {
    background: var(--theme-accent-strong);
  }
}

.board-quick-submit:active:not(:disabled) {
  transform: scale(var(--theme-press-scale, 0.97));
}

.board-quick-submit:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.board-drawer-scrim {
  position: fixed;
  inset: 0;
  z-index: 75;
  background: var(--theme-scrim);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
}

.board-scrim-enter-active,
.board-scrim-leave-active {
  transition: opacity 180ms ease-out;
}

.board-scrim-enter-from,
.board-scrim-leave-to {
  opacity: 0;
}

.board-popover {
  position: fixed;
  z-index: 80;
  top: 12px;
  right: 12px;
  bottom: 12px;
  width: min(720px, calc(100vw - 24px));
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-sizing: border-box;
  padding: 18px 18px 16px;
  border: 1px solid var(--theme-border-strong);
  border-radius: 22px;
  background: var(--theme-popover-surface);
  box-shadow: var(--theme-shadow-lg), inset 0 0.5px 0 var(--theme-highlight);
  backdrop-filter: var(--theme-chrome-blur);
  -webkit-backdrop-filter: var(--theme-chrome-blur);
  transform-origin: right center;
  overscroll-behavior: contain;
}

.board-popover-enter-active {
  transition: opacity 180ms ease-out, transform 260ms var(--theme-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
}

.board-popover-leave-active {
  transition: opacity 150ms ease-out, transform 180ms ease-out;
}

.board-popover-enter-from,
.board-popover-leave-to {
  opacity: 0;
  transform: translate3d(24px, 0, 0);
}

.notice-board h2,
.notice-board h3,
.notice-board p {
  margin: 0;
}

.notice-board-header,
.notice-board-heading,
.notice-board-header-actions,
.notice-toolbar,
.notice-card-topline,
.notice-card-meta,
.notice-detail-topline,
.notice-timeline-heading,
.notice-pager {
  display: flex;
  align-items: center;
}

.notice-board-header {
  flex-shrink: 0;
  justify-content: space-between;
  gap: 16px;
}

.notice-board-heading {
  gap: 12px;
}

.notice-board-kicker {
  display: grid;
  width: 38px;
  height: 38px;
  border-radius: 11px;
  place-items: center;
  color: var(--theme-link);
  background: var(--theme-accent-soft);
  font-size: 11px;
  font-weight: 600;
}

.notice-board h2 {
  font-size: clamp(1.18rem, 2vw, 1.38rem);
  font-weight: 650;
  line-height: 1.18;
  letter-spacing: -0.02em;
}

.notice-board-header p {
  margin-top: 3px;
  color: var(--theme-text-muted);
  font-size: 12px;
  line-height: 1.45;
}

.notice-board-header-actions {
  flex: 0 0 auto;
  gap: 10px;
}

.notice-board-total {
  color: var(--theme-text-muted);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.notice-primary-button,
.notice-plain-button,
.notice-danger-button,
.notice-icon-button,
.board-close-button,
.notice-status-filter button,
.notice-card,
.notice-inline-error button {
  font: inherit;
  cursor: pointer;
}

.notice-primary-button,
.notice-plain-button,
.notice-danger-button,
.notice-icon-button {
  min-height: 34px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 700;
  transition: transform 90ms ease-out, background 150ms ease, border-color 150ms ease, opacity 150ms ease;
}

.board-close-button {
  width: 30px;
  min-height: 30px;
  border: 0;
  border-radius: 8px;
  padding: 0;
  color: var(--theme-text-muted);
  background: transparent;
  font-size: 19px;
  line-height: 1;
}

.board-close-button:hover {
  color: var(--theme-text);
  background: var(--theme-surface-hover);
}

.notice-primary-button {
  border: 1px solid var(--theme-accent);
  padding: 0 12px;
  color: var(--theme-on-accent);
  background: var(--theme-accent);
}

.notice-primary-button span {
  margin-right: 2px;
  font-size: 16px;
}

.notice-plain-button,
.notice-danger-button {
  border: 1px solid var(--theme-border);
  padding: 0 12px;
  color: var(--theme-text-soft);
  background: var(--theme-control-surface);
}

.notice-danger-button {
  color: var(--theme-danger);
}

.notice-icon-button {
  flex: 0 0 36px;
  width: 36px;
  border: 1px solid var(--theme-border);
  padding: 0;
  color: var(--theme-text-muted);
  background: var(--theme-control-surface);
  font-size: 18px;
}

.notice-primary-button:active,
.notice-plain-button:active,
.notice-danger-button:active,
.notice-icon-button:active,
.notice-status-filter button:active,
.notice-card:active {
  transform: scale(0.975);
}

.notice-primary-button:disabled,
.notice-plain-button:disabled,
.notice-danger-button:disabled,
.notice-icon-button:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.notice-toolbar {
  flex-shrink: 0;
  gap: 8px;
  margin-top: 16px;
}

.notice-search {
  position: relative;
  flex: 1 1 190px;
  min-width: 0;
  max-width: 420px;
}

.notice-search-icon {
  position: absolute;
  top: 50%;
  left: 11px;
  color: var(--theme-text-muted);
  transform: translateY(-52%);
  pointer-events: none;
}

.notice-search input,
.notice-select select,
.notice-form input,
.notice-form textarea,
.notice-form select,
.notice-progress-form input,
.notice-progress-form select {
  box-sizing: border-box;
  width: 100%;
  border: 1px solid var(--theme-border);
  border-radius: 10px;
  outline: none;
  color: var(--theme-text);
  font: inherit;
  background: var(--theme-control-surface);
  transition: border-color 150ms ease, box-shadow 150ms ease;
}

.notice-search input,
.notice-select select,
.notice-form input,
.notice-form select,
.notice-progress-form input,
.notice-progress-form select {
  min-height: 36px;
  padding: 0 11px;
}

.notice-search input {
  padding-left: 31px;
}

.notice-select {
  flex: 0 1 148px;
  min-width: 0;
}

.notice-type-filter {
  flex: 0 0 112px;
}

.notice-priority-filter {
  flex: 0 0 128px;
}

.notice-search input:focus,
.notice-select select:focus,
.notice-form input:focus,
.notice-form textarea:focus,
.notice-form select:focus,
.notice-progress-form input:focus,
.notice-progress-form select:focus {
  border-color: var(--theme-accent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--theme-accent) 16%, transparent);
}

.notice-status-filter {
  display: flex;
  flex-shrink: 0;
  gap: 3px;
  margin: 10px 0 13px;
  overflow-x: auto;
  scrollbar-width: none;
}

.notice-status-filter::-webkit-scrollbar {
  display: none;
}

.notice-status-filter button {
  min-height: 30px;
  border: 0;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 9px;
  white-space: nowrap;
  color: var(--theme-text-muted);
  background: transparent;
  font-size: 12px;
  transition: transform 90ms ease-out, color 150ms ease, background 150ms ease;
}

.notice-status-filter button:hover,
.notice-status-filter button.active {
  color: var(--theme-text);
  background: var(--theme-surface-hover);
}

.notice-status-filter small {
  color: var(--theme-text-muted);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.notice-status-dot {
  width: 7px;
  height: 7px;
  flex: 0 0 auto;
  border-radius: 50%;
  background: var(--theme-text-muted);
}

.notice-status-dot.status-pending-review,
.notice-timeline-marker.status-pending-review { background: #d97706; }
.notice-status-dot.status-planned,
.notice-timeline-marker.status-planned { background: #2563eb; }
.notice-status-dot.status-in-progress,
.notice-timeline-marker.status-in-progress { background: #7c3aed; }
.notice-status-dot.status-completed,
.notice-timeline-marker.status-completed { background: #059669; }
.notice-status-dot.status-declined,
.notice-timeline-marker.status-declined { background: #6b7280; }

.notice-grid {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  align-content: start;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(270px, 1fr));
  grid-auto-rows: max-content;
  gap: 10px;
  padding-right: 2px;
}

.notice-card {
  min-width: 0;
  min-height: 132px;
  border: 1px solid var(--theme-border);
  border-radius: 13px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 13px;
  color: var(--theme-text);
  text-align: left;
  background: var(--theme-control-surface);
  transition: transform 90ms ease-out, border-color 150ms ease, background 150ms ease;
}

.notice-card:hover {
  border-color: color-mix(in srgb, var(--theme-accent) 38%, var(--theme-border));
  background: var(--theme-surface-hover);
}

.requirement-card {
  display: flex;
  flex: 1 0 auto;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  padding: 0;
  border: 0;
  color: inherit;
  background: transparent;
  text-align: left;
  font: inherit;
  cursor: pointer;
}

.notice-card-actions {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding-top: 9px;
  border-top: 1px solid var(--theme-border);
}

.notice-quick-button,
.notice-remark-button,
.notice-other-status summary {
  min-height: 36px;
  padding: 0 9px;
  border: 1px solid var(--theme-border);
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  color: var(--theme-text-muted);
  background: var(--theme-control-surface);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.notice-quick-primary {
  color: var(--theme-link);
  border-color: color-mix(in srgb, var(--theme-accent) 28%, var(--theme-border));
  background: color-mix(in srgb, var(--theme-accent) 8%, var(--theme-control-surface));
  font-weight: 650;
}

.notice-remark-button {
  border-color: transparent;
  background: transparent;
}

.notice-quick-button:hover,
.notice-remark-button:hover,
.notice-other-status summary:hover {
  background: var(--theme-surface-hover);
}

.requirement-card:focus-visible,
.notice-card-actions button:focus-visible,
.notice-other-status summary:focus-visible {
  outline: 2px solid var(--theme-accent);
  outline-offset: 3px;
}

.notice-card-actions button:disabled {
  opacity: 0.5;
  cursor: default;
}

.notice-other-status {
  position: relative;
}

.notice-other-status summary {
  list-style: none;
}

.notice-other-status summary::-webkit-details-marker {
  display: none;
}

.notice-other-status summary::after {
  content: '⌄';
  margin-left: 5px;
}

.notice-other-status-options {
  position: absolute;
  bottom: calc(100% + 6px);
  right: 0;
  z-index: 2;
  width: 154px;
  padding: 5px;
  border: 1px solid var(--theme-border);
  border-radius: 10px;
  background: var(--theme-option-surface);
  box-shadow: 0 8px 24px rgb(0 0 0 / 15%);
}

.notice-other-status-options button {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 100%;
  min-height: 40px;
  padding: 0 9px;
  border: 0;
  border-radius: 6px;
  color: var(--theme-text);
  background: transparent;
  font: inherit;
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}

.notice-other-status-options button:hover:not(:disabled) {
  background: var(--theme-surface-hover);
}

.notice-current-status,
.notice-quick-saving {
  color: var(--theme-text-muted);
  font-size: 11px;
}

.notice-current-status {
  margin-left: auto;
}

@media (pointer: coarse) {
  .notice-card-actions button,
  .notice-other-status summary {
    min-height: 44px;
  }
}

.notice-card-topline {
  justify-content: space-between;
  gap: 10px;
}

.notice-app,
.notice-status,
.notice-priority,
.notice-type {
  display: inline-flex;
  min-width: 0;
  align-items: center;
  gap: 6px;
  color: var(--theme-text-muted);
  font-size: 11px;
}

.notice-card-badges {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 7px;
}

.notice-priority {
  min-height: 19px;
  border-radius: 6px;
  padding: 0 6px;
  font-weight: 500;
}

.notice-type {
  min-height: 19px;
  border-radius: 999px;
  padding: 0 7px;
  font-weight: 600;
  letter-spacing: 0;
}

.notice-type.type-requirement {
  color: var(--theme-link);
  background: var(--theme-accent-soft);
}

.notice-type.type-bug {
  color: var(--theme-danger);
  background: var(--theme-danger-soft);
}

.notice-priority.priority-high {
  color: var(--theme-danger);
  background: var(--theme-danger-soft);
}

.notice-priority.priority-medium {
  color: var(--theme-warning);
  background: var(--theme-warning-soft);
}

.notice-priority.priority-low {
  color: var(--theme-text-muted);
  background: var(--theme-segmented-track);
}

.notice-app {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.notice-app-mark {
  display: grid;
  width: 19px;
  height: 19px;
  flex: 0 0 auto;
  border-radius: 6px;
  place-items: center;
  color: var(--theme-link);
  background: var(--theme-accent-soft);
  font-size: 10px;
  font-weight: 600;
}

.requirement-card > strong {
  overflow: hidden;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.notice-card-description {
  display: -webkit-box;
  overflow: hidden;
  color: var(--theme-text-muted);
  font-size: 12px;
  line-height: 1.5;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.notice-card-meta {
  justify-content: space-between;
  gap: 10px;
  margin-top: auto;
  color: var(--theme-text-muted);
  font-size: 11px;
}

.notice-empty {
  flex: 1 1 auto;
  display: grid;
  min-height: 150px;
  place-content: center;
  gap: 5px;
  color: var(--theme-text-muted);
  text-align: center;
  font-size: 13px;
}

.notice-empty strong {
  color: var(--theme-text-soft);
  font-size: 14px;
}

.notice-inline-error {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  padding: 10px 11px;
  border: 1px solid color-mix(in srgb, var(--theme-danger) 35%, var(--theme-border));
  border-radius: 10px;
  color: var(--theme-danger);
  background: color-mix(in srgb, var(--theme-danger) 7%, var(--theme-control-surface));
  font-size: 12px;
}

.notice-inline-error button {
  border: 0;
  color: inherit;
  background: transparent;
  text-decoration: underline;
}

.notice-pager {
  flex-shrink: 0;
  justify-content: space-between;
  margin-top: 12px;
  color: var(--theme-text-muted);
  font-size: 12px;
}

.notice-pager > div {
  display: flex;
  gap: 7px;
}

.notice-form {
  display: grid;
  gap: 14px;
}

.notice-form label,
.notice-progress-form label {
  display: grid;
  gap: 6px;
  color: var(--theme-text-soft);
  font-size: 13px;
  font-weight: 700;
}

.notice-form em,
.notice-progress-form em {
  color: var(--theme-text-muted);
  font-size: 12px;
  font-style: normal;
  font-weight: 500;
}

.notice-form textarea {
  min-height: 116px;
  padding: 9px 11px;
  resize: vertical;
  line-height: 1.55;
}

.notice-detail {
  display: grid;
  gap: 18px;
}

.notice-detail-topline {
  flex-wrap: wrap;
  gap: 9px;
  color: var(--theme-text-muted);
  font-size: 12px;
}

.notice-detail-description {
  white-space: pre-wrap;
  color: var(--theme-text-soft);
  line-height: 1.7;
}

.notice-detail-images {
  display: grid;
  gap: 10px;
}

.notice-detail-images h3 {
  font-size: 14px;
}

.notice-progress {
  display: grid;
  gap: 11px;
  padding: 13px;
  border: 1px solid var(--theme-border);
  border-radius: 12px;
  background: var(--theme-surface-muted);
}

.notice-progress h3,
.notice-timeline h3 {
  font-size: 14px;
  letter-spacing: -0.01em;
}

.notice-progress p {
  margin-top: 3px;
  color: var(--theme-text-muted);
  font-size: 12px;
}

.notice-progress-form {
  display: grid;
  grid-template-columns: minmax(130px, 0.4fr) minmax(0, 1fr);
  gap: 10px;
}

.notice-timeline {
  display: grid;
  gap: 11px;
}

.notice-timeline-heading {
  justify-content: space-between;
  color: var(--theme-text-muted);
  font-size: 12px;
}

.notice-timeline ol {
  display: grid;
  gap: 13px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.notice-timeline li {
  position: relative;
  display: grid;
  grid-template-columns: 12px minmax(0, 1fr);
  gap: 9px;
}

.notice-timeline li:not(:last-child)::before {
  position: absolute;
  top: 14px;
  left: 5px;
  width: 1px;
  height: calc(100% + 4px);
  content: '';
  background: var(--theme-border-strong);
}

.notice-timeline-marker {
  position: relative;
  z-index: 1;
  width: 10px;
  height: 10px;
  margin-top: 4px;
  border: 2px solid var(--theme-surface);
  border-radius: 50%;
  box-sizing: border-box;
  background: var(--theme-text-muted);
}

.notice-timeline strong {
  font-size: 13px;
}

.notice-timeline li p {
  margin: 4px 0;
  color: var(--theme-text-soft);
  font-size: 13px;
  line-height: 1.5;
}

.notice-timeline li div > span {
  color: var(--theme-text-muted);
  font-size: 11px;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
}

@media (max-width: 720px) {
  .board-summary-bar {
    display: none;
  }

  .board-popover {
    position: fixed;
    top: auto;
    right: 0;
    bottom: 0;
    left: 0;
    width: 100%;
    max-height: min(86dvh, calc(100dvh - 12px - env(safe-area-inset-top)));
    padding: 16px 14px max(16px, env(safe-area-inset-bottom));
    border-radius: 24px 24px 0 0;
    border-bottom: 0;
    transform-origin: bottom center;
  }

  .board-popover-enter-from,
  .board-popover-leave-to {
    opacity: 0;
    transform: translate3d(0, 100%, 0);
  }

  .notice-board-header {
    align-items: flex-start;
  }

  .notice-board-header p,
  .notice-board-total {
    display: none;
  }

  .notice-toolbar {
    flex-wrap: wrap;
  }

  .notice-search {
    max-width: none;
  }

  .notice-select {
    flex: 1 1 160px;
  }

  .notice-grid {
    grid-template-columns: 1fr;
  }

  .notice-progress-form {
    grid-template-columns: 1fr;
  }
}

@media (prefers-reduced-motion: reduce) {
  .board-trigger,
  .board-quick-submit,
  .board-drawer-scrim,
  .board-popover,
  .notice-primary-button,
  .notice-plain-button,
  .notice-danger-button,
  .notice-icon-button,
  .notice-status-filter button,
  .notice-card {
    transition: opacity 150ms ease, background-color 150ms ease, border-color 150ms ease;
  }

  .board-popover-enter-from,
  .board-popover-leave-to {
    transform: none;
  }

  .board-trigger:active,
  .board-quick-submit:active,
  .notice-primary-button:active,
  .notice-plain-button:active,
  .notice-danger-button:active,
  .notice-icon-button:active,
  .notice-status-filter button:active,
  .notice-card:active {
    transform: none;
  }
}

@media (prefers-reduced-transparency: reduce) {
  .board-popover,
  .board-drawer-scrim {
    background: var(--theme-surface-raised);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }

  .notice-progress {
    background: var(--theme-surface);
  }
}

@media (prefers-contrast: more) {
  .board-popover,
  .board-trigger,
  .notice-card,
  .notice-search input,
  .notice-select select,
  .notice-progress {
    border-color: var(--theme-text);
  }
}
</style>
