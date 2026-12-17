<template>
  <div class="knowledge-base-page standard-app-page">
    <AppPageHeader title="经验库" @back="goBack">
      <span>公共条目 {{ publishedPage.total }}</span>
      <span>推荐 {{ highlightEntries.length }}</span>
      <span>{{ isAdmin ? '管理员审核视图' : '投稿审核制' }}</span>
    </AppPageHeader>

    <p v-if="pageMessage.text" class="page-message" :class="`page-message-${pageMessage.tone}`">
      {{ pageMessage.text }}
    </p>

    <section class="app-card panel-section compact-section">
      <div class="panel-head">
        <div>
          <h2 class="panel-title">今日精选经验</h2>
          <p class="panel-tip">登录页短句会从这里随机抽取已发布经验。</p>
        </div>
        <button class="ghost-btn" :disabled="highlightLoading" @click="loadHighlights">
          {{ highlightLoading ? '切换中...' : '换一组' }}
        </button>
      </div>

      <div v-if="highlightLoading && !highlightEntries.length" class="empty-state">加载推荐中...</div>
      <div v-else-if="highlightEntries.length" class="highlight-strip">
        <button
          v-for="item in highlightEntries"
          :key="item.id"
          type="button"
          class="highlight-pill"
          @click="openDetailDialog(item)"
        >
          <span class="highlight-pill-title">{{ item.title }}</span>
          <span class="highlight-pill-summary">{{ shortText(item.summary, 38) }}</span>
        </button>
      </div>
      <div v-else class="empty-state">暂无已发布经验，登录页暂不会展示经验短句。</div>
    </section>

    <section class="app-card panel-section">
      <div class="panel-head">
        <div>
          <h2 class="panel-title">公共经验库</h2>
          <p class="panel-tip">所有登录用户都能浏览这里的已发布条目。普通用户的新增会先进入待审核队列。</p>
        </div>
        <div class="panel-actions">
          <button class="action-btn" :disabled="editLocked" @click="openCreateDialog">
            {{ isAdmin ? '新增并发布' : '投稿经验' }}
          </button>
          <button class="ghost-btn" :disabled="publishedPage.loading" @click="loadEntryPage(publishedPage)">
            {{ publishedPage.loading ? '刷新中...' : '刷新公共库' }}
          </button>
        </div>
      </div>

      <div v-if="publishedPage.loading && !publishedPage.entries.length" class="empty-state">公共经验加载中...</div>
      <template v-else>
        <div v-if="publishedPage.entries.length" class="entry-list">
          <article v-for="item in publishedPage.entries" :key="item.id" class="entry-row" @dblclick="openRowDetail($event, () => openDetailDialog(item))">
            <div class="entry-row-main">
              <div class="entry-row-title">
                <h3 class="entry-title">{{ item.title }}</h3>
                <span class="status-chip status-chip-published">已发布</span>
              </div>
              <p class="entry-summary">{{ shortText(item.summary, 116) }}</p>
              <div class="entry-row-meta">
                <span>{{ item.category || '未分类' }}</span>
                <span>{{ item.scenario || '通用场景' }}</span>
                <span>{{ item.source || '未标注来源' }}</span>
                <span>{{ formatDate(item.updatedAt || item.createdAt) }}</span>
              </div>
            </div>
            <div class="entry-row-tags">
              <span v-for="tag in (item.tags || []).slice(0, 3)" :key="`${item.id}-${tag}`" class="tag-chip">{{ tag }}</span>
            </div>
            <div class="row-actions row-actions-fixed">
              <button class="mini-btn" @click="openDetailDialog(item)">查看详情</button>
              <button v-if="canEdit(item)" class="mini-btn" @click="openEditDialog(item)">编辑</button>
              <button v-if="canDelete(item)" class="mini-btn danger" @click="removeEntry(item)">删除</button>
            </div>
          </article>
        </div>
        <div v-else class="empty-state">当前还没有已发布经验。</div>
      </template>
      <KnowledgeEntryPagination label="公共经验库分页" v-bind="paginationProps(publishedPage)" @change="loadEntryPage(publishedPage, $event)" />
    </section>

    <section class="app-card panel-section">
      <div class="panel-head">
        <div>
          <h2 class="panel-title">我的投稿</h2>
          <p class="panel-tip">这里会保留你提交过的待审核、已驳回和已发布条目，方便继续补充和修改。</p>
        </div>
        <button class="ghost-btn" :disabled="submissionPage.loading" @click="loadEntryPage(submissionPage)">
          {{ submissionPage.loading ? '刷新中...' : '刷新投稿' }}
        </button>
      </div>

      <div v-if="submissionPage.loading && !submissionPage.entries.length" class="empty-state">投稿记录加载中...</div>
      <div v-else-if="submissionPage.entries.length" class="entry-list">
        <article v-for="item in submissionPage.entries" :key="item.id" class="entry-row" @dblclick="openRowDetail($event, () => openDetailDialog(item))">
          <div class="entry-row-main">
            <div class="entry-row-title">
              <h3 class="entry-title">{{ item.title }}</h3>
              <span class="status-chip" :class="`status-chip-${statusMeta(item.status).tone}`">
                {{ statusMeta(item.status).label }}
              </span>
            </div>
            <p class="entry-summary">{{ shortText(item.summary, 108) }}</p>
            <div class="entry-row-meta">
              <span>{{ item.category || '未分类' }}</span>
              <span>{{ item.scenario || '通用场景' }}</span>
              <span>{{ formatDate(item.updatedAt || item.createdAt) }}</span>
              <span>审核备注：{{ shortText(item.reviewRemark || '暂无', 24) }}</span>
            </div>
          </div>
          <div class="row-actions row-actions-fixed">
            <button class="mini-btn" @click="openDetailDialog(item)">查看详情</button>
            <button v-if="canEdit(item)" class="mini-btn" @click="openEditDialog(item)">继续修改</button>
            <button v-if="canDelete(item)" class="mini-btn danger" @click="removeEntry(item)">删除投稿</button>
          </div>
        </article>
      </div>
      <div v-else class="empty-state">你还没有提交过经验。</div>
      <KnowledgeEntryPagination label="我的投稿分页" v-bind="paginationProps(submissionPage)" @change="loadEntryPage(submissionPage, $event)" />
    </section>

    <section v-if="isAdmin" class="app-card panel-section admin-panel">
      <div class="panel-head">
        <div>
          <h2 class="panel-title">待审核投稿</h2>
          <p class="panel-tip">管理员可以在这里快速看待审核内容，审核动作也支持在详情弹层中处理。</p>
        </div>
        <button class="ghost-btn" :disabled="pendingPage.loading" @click="loadEntryPage(pendingPage)">
          {{ pendingPage.loading ? '刷新中...' : '刷新待审核' }}
        </button>
      </div>

      <div v-if="pendingPage.loading && !pendingPage.entries.length" class="empty-state">待审核列表加载中...</div>
      <div v-else-if="pendingPage.entries.length" class="entry-list">
        <article v-for="item in pendingPage.entries" :key="item.id" class="entry-row" @dblclick="openRowDetail($event, () => openDetailDialog(item))">
          <div class="entry-row-main">
            <div class="entry-row-title">
              <h3 class="entry-title">{{ item.title }}</h3>
              <span class="status-chip status-chip-pending">待审核</span>
            </div>
            <p class="entry-summary">{{ shortText(item.summary, 112) }}</p>
            <div class="entry-row-meta">
              <span>投稿人 ID：{{ item.ownerUserId || '-' }}</span>
              <span>{{ item.category || '未分类' }}</span>
              <span>{{ item.scenario || '通用场景' }}</span>
              <span>{{ formatDate(item.updatedAt || item.createdAt) }}</span>
            </div>
          </div>
          <div class="row-actions row-actions-fixed">
            <button class="mini-btn" @click="openDetailDialog(item)">查看详情</button>
            <button class="mini-btn approve" :disabled="reviewSubmitting" @click="reviewEntry(item, 'publish')">通过发布</button>
            <button class="mini-btn danger" :disabled="reviewSubmitting" @click="reviewEntry(item, 'reject')">驳回</button>
          </div>
        </article>
      </div>
      <div v-else class="empty-state">当前没有待审核投稿。</div>
      <KnowledgeEntryPagination label="待审核投稿分页" v-bind="paginationProps(pendingPage)" @change="loadEntryPage(pendingPage, $event)" />
    </section>

    <MacDialog
      v-model="showEditDialog"
      :form-state="{...form, attachments: form.attachments.map(item => item.id)}"
      :form-baseline-key="editBaselineKey"
      :title="editMode === 'create' ? (isAdmin ? '新增公共经验' : '投稿经验') : '编辑经验'"
      :subtitle="isAdmin ? '管理员新增后会直接发布。' : '普通用户提交后会进入待审核队列。'"
      width="1040px"
      panel-class="knowledge-entry-dialog"
      :close-disabled="editLocked"
      @cancel="closeEditDialog"
    >
        <form id="knowledge-entry-dialog-form" class="dialog-form dialog-density-grid dialog-grid-cols-4" @submit.prevent="submitEditDialog">
          <div class="form-grid dialog-grid-group">
            <label class="form-field dialog-span-3">
              <span>标题</span>
              <input v-model.trim="form.title" class="input" maxlength="64" required />
            </label>
            <label class="form-field">
              <span>分类</span>
              <select v-model="form.category" class="input" required>
                <option v-for="item in categoryOptions" :key="item" :value="item">{{ item }}</option>
              </select>
            </label>
          </div>

          <div class="form-grid dialog-grid-group">
            <label class="form-field dialog-span-2">
              <span>适用场景</span>
              <input v-model.trim="form.scenario" class="input" maxlength="80" required />
            </label>
            <label class="form-field dialog-span-2">
              <span>来源</span>
              <input v-model.trim="form.source" class="input" maxlength="80" />
            </label>
          </div>

          <label class="form-field dialog-span-all">
            <span>标签</span>
            <input v-model.trim="form.tagsText" class="input" maxlength="120" placeholder="多个标签用逗号分隔" />
          </label>

          <label class="form-field dialog-span-all">
            <span>摘要</span>
            <textarea v-model.trim="form.summary" class="input textarea" rows="3" maxlength="180" required />
          </label>

          <label class="form-field dialog-span-all">
            <span>详细内容</span>
            <textarea v-model.trim="form.content" class="input textarea content-textarea" rows="9" maxlength="2000" required />
          </label>

          <AttachmentManager
            :key="editBaselineKey"
            v-model="form.attachments"
            usage-type="IMAGE"
            :max-count="9"
            :disabled="submitting"
            title="经验图片"
            hint="最多 9 张，发布后所有登录用户可查看。"
            @uploading="attachmentUploading = $event"
          />

        </form>
        <template #footer>
          <button form="knowledge-entry-dialog-form" type="submit" class="action-btn" :disabled="editLocked">
            {{ submitting ? '提交中...' : (editMode === 'create' ? (isAdmin ? '保存并发布' : '提交投稿') : '保存修改') }}
          </button>
        </template>
    </MacDialog>

    <MacDialog
      v-model="showDetailDialog"
      :dirty="Boolean(isAdmin && activeDetail?.status === 'PENDING' && reviewForm.reviewRemark !== (activeDetail.reviewRemark || ''))"
      title="经验详情"
      subtitle="公共库、投稿状态和审核备注都在这里完整展示。"
      width="1040px"
      panel-class="knowledge-entry-detail-dialog"
      :close-disabled="detailLoading || reviewSubmitting"
      @cancel="closeDetailDialog"
    >
      <div class="detail-dialog">
        <div v-if="detailLoading" class="empty-state">详情加载中...</div>
        <div v-else-if="activeDetail" class="detail-content">
          <div class="detail-hero">
            <div class="detail-main">
              <div class="tag-row">
                <span class="status-chip" :class="`status-chip-${statusMeta(activeDetail.status).tone}`">
                  {{ statusMeta(activeDetail.status).label }}
                </span>
                <span class="meta-chip">{{ activeDetail.category || '未分类' }}</span>
                <span v-for="tag in activeDetail.tags" :key="`detail-${tag}`" class="tag-chip">{{ tag }}</span>
              </div>
              <h3 class="detail-title">{{ activeDetail.title }}</h3>
              <p class="detail-summary">{{ activeDetail.summary }}</p>
            </div>
            <div class="detail-meta">
              <p><span>投稿人 ID</span><strong>{{ activeDetail.ownerUserId || '-' }}</strong></p>
              <p><span>适用场景</span><strong>{{ activeDetail.scenario || '-' }}</strong></p>
              <p><span>来源</span><strong>{{ activeDetail.source || '-' }}</strong></p>
              <p><span>创建时间</span><strong>{{ formatDate(activeDetail.createdAt) }}</strong></p>
              <p><span>更新时间</span><strong>{{ formatDate(activeDetail.updatedAt || activeDetail.createdAt) }}</strong></p>
              <p><span>审核备注</span><strong>{{ activeDetail.reviewRemark || '暂无' }}</strong></p>
            </div>
          </div>

          <div class="detail-body">
            <h4>详细内容</h4>
            <p>{{ activeDetail.content || '-' }}</p>
          </div>

          <div v-if="activeDetail.attachments?.length" class="detail-body">
            <h4>相关图片 · {{ activeDetail.attachments.length }}</h4>
            <AttachmentGallery :attachments="activeDetail.attachments" />
          </div>

          <div v-if="isAdmin && activeDetail.status === 'PENDING'" class="review-box">
            <label class="form-field">
              <span>审核备注</span>
              <textarea v-model.trim="reviewForm.reviewRemark" class="input textarea" rows="3" maxlength="200" placeholder="可选，给投稿人留下审核意见" />
            </label>
            <div class="dialog-actions">
              <button class="mini-btn approve" :disabled="reviewSubmitting" @click="reviewEntry(activeDetail, 'publish', reviewForm.reviewRemark)">
                {{ reviewSubmitting ? '处理中...' : '通过发布' }}
              </button>
              <button class="mini-btn danger" :disabled="reviewSubmitting" @click="reviewEntry(activeDetail, 'reject', reviewForm.reviewRemark)">
                {{ reviewSubmitting ? '处理中...' : '驳回投稿' }}
              </button>
            </div>
          </div>

        </div>
        <div v-else class="empty-state">未找到经验详情。</div>
      </div>
      <template #footer>
        <button v-if="activeDetail && canEdit(activeDetail)" type="button" class="action-btn" @click="openEditDialog(activeDetail)">编辑当前条目</button>
      </template>
    </MacDialog>
  </div>
</template>

<script>
import {openRowDetail} from '@/utils/rowDetail'
import {unwrapResponse} from '@/utils/unwrapResponse'
import AppPageHeader from '@/components/AppPageHeader.vue'
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import MacDialog from '@/components/MacDialog.vue'
import {confirmDialog} from '@/components/systemDialog'
import AttachmentManager from '@/components/AttachmentManager.vue'
import AttachmentGallery from '@/components/AttachmentGallery.vue'
import KnowledgeEntryPagination from '@/components/KnowledgeEntryPagination.vue'
import {discardPendingAttachments} from '@/api/attachment'
import {createLatestRequestGuard} from '@/utils/latestRequestGuard'
import {
  createKnowledgeEntry,
  deleteKnowledgeEntry,
  getKnowledgeEntryDetail,
  getKnowledgeHighlights,
  listKnowledgeEntries,
  publishKnowledgeEntry,
  rejectKnowledgeEntry,
  updateKnowledgeEntry
} from '@/api/knowledgeBase'
import { readAuthState } from '@/utils/authStorage'
import {
  canDeleteKnowledgeEntry,
  canEditKnowledgeEntry,
  getKnowledgeStatusMeta,
  isKnowledgeAdmin,
  KNOWLEDGE_STATUS,
  KNOWLEDGE_VIEW,
  normalizeCurrentUser,
  normalizeKnowledgeEntry,
  normalizeKnowledgeTags
} from '@/utils/knowledgeBaseAccess'

const CATEGORY_OPTIONS = ['工作', '生活', '学习', '工具', '健康', '财务', '其他']
const HIGHLIGHT_SIZE = 4

function createEntryPage(view, pageSize, failureMessage) {
  return reactive({
    view, pageSize, failureMessage, loading: false, pageNo: 1, total: 0, entries: [],
    requests: createLatestRequestGuard()
  })
}

function paginationProps({pageNo, pageSize, total, loading}) {
  return {pageNo, pageSize, total, loading}
}

function shortText(text, maxLength = 60) {
  const value = `${text || ''}`.trim()
  if (!value) {
    return '-'
  }
  return value.length > maxLength ? `${value.slice(0, maxLength)}...` : value
}

export default {
  name: 'KnowledgeBase',
  components: {AppPageHeader, MacDialog, AttachmentManager, AttachmentGallery, KnowledgeEntryPagination},
  setup() {
    const router = useRouter()
    const currentUser = ref(normalizeCurrentUser(readAuthState(localStorage).user || {}))
    const isAdmin = computed(() => isKnowledgeAdmin(currentUser.value))

    const pageMessage = reactive({
      text: '',
      tone: 'info'
    })

    const highlightLoading = ref(false)
    const detailLoading = ref(false)
    const submitting = ref(false)
    const attachmentUploading = ref(false)
    const editLocked = computed(() => submitting.value || attachmentUploading.value)
    const reviewSubmitting = ref(false)

    const publishedPage = createEntryPage(KNOWLEDGE_VIEW.PUBLISHED, 12, '公共经验库加载失败，请稍后重试')
    const submissionPage = createEntryPage(KNOWLEDGE_VIEW.MY_SUBMISSIONS, 20, '我的投稿加载失败，请稍后重试')
    const pendingPage = createEntryPage(KNOWLEDGE_VIEW.PENDING_REVIEW, 20, '待审核投稿加载失败，请稍后重试')
    const highlightEntries = ref([])

    const showEditDialog = ref(false)
    const showDetailDialog = ref(false)
    const editMode = ref('create')
    const editBaselineKey = ref(0)
    const editingId = ref(null)
    const activeDetail = ref(null)
    const detailRequests = createLatestRequestGuard()

    const form = reactive({
      title: '',
      category: CATEGORY_OPTIONS[0],
      scenario: '',
      source: '',
      tagsText: '',
      summary: '',
      content: '',
      attachments: []
    })

    const reviewForm = reactive({
      reviewRemark: ''
    })

    const categoryOptions = CATEGORY_OPTIONS

    const formatDate = (value) => {
      if (!value) {
        return '-'
      }
      return `${value}`.replace('T', ' ').slice(0, 16)
    }

    const showMessage = (text, tone = 'info') => {
      pageMessage.text = text
      pageMessage.tone = tone
    }

    const resetForm = () => {
      Object.assign(form, {
        title: '',
        category: CATEGORY_OPTIONS[0],
        scenario: '',
        source: '',
        tagsText: '',
        summary: '',
        content: '',
        attachments: []
      })
    }

    const fillForm = (item) => {
      Object.assign(form, {
        title: item.title || '',
        category: item.category || CATEGORY_OPTIONS[0],
        scenario: item.scenario || '',
        source: item.source || '',
        tagsText: (item.tags || []).join(', '),
        summary: item.summary || '',
        content: item.content || '',
        attachments: [...(item.attachments || [])]
      })
    }

    const loadEntryPage = async (page, pageNo = page.pageNo) => {
      const isCurrent = page.requests.start()
      page.loading = true
      try {
        const res = await listKnowledgeEntries({view: page.view, pageNo, pageSize: page.pageSize})
        if (!isCurrent()) return
        const payload = unwrapResponse(res) || {}
        const entries = Array.isArray(payload) ? payload : (payload.list || [])
        const total = Number(payload.total ?? entries.length)
        const lastPage = Math.max(1, Math.ceil(total / page.pageSize))
        if (pageNo > lastPage) {
          await loadEntryPage(page, lastPage)
          return
        }
        page.entries = entries.map((item) => normalizeKnowledgeEntry(item))
        page.total = total
        page.pageNo = pageNo
      } catch (error) {
        if (!isCurrent()) return
        console.error(error)
        showMessage(page.failureMessage, 'danger')
      } finally {
        if (isCurrent()) page.loading = false
      }
    }

    const loadHighlights = async () => {
      highlightLoading.value = true
      try {
        const res = await getKnowledgeHighlights({ size: HIGHLIGHT_SIZE })
        const payload = unwrapResponse(res) || []
        const list = Array.isArray(payload) ? payload : (payload.list || [])
        highlightEntries.value = list.map((item) => normalizeKnowledgeEntry(item))
      } catch (error) {
        console.error(error)
        highlightEntries.value = []
        showMessage('经验推荐加载失败，登录页将暂时不展示经验短句', 'warning')
      } finally {
        highlightLoading.value = false
      }
    }

    const reloadAll = async () => {
      await Promise.all([
        loadEntryPage(publishedPage),
        loadHighlights(),
        loadEntryPage(submissionPage),
        isAdmin.value ? loadEntryPage(pendingPage) : Promise.resolve()
      ])
    }

    const openCreateDialog = () => {
      if (editLocked.value) return
      void discardPendingAttachments(form.attachments)
      editMode.value = 'create'
      editingId.value = null
      resetForm()
      editBaselineKey.value += 1
      showEditDialog.value = true
    }

    const openEditDialog = (item) => {
      if (editLocked.value) return
      void discardPendingAttachments(form.attachments)
      editMode.value = 'edit'
      editingId.value = item.id
      fillForm(item)
      editBaselineKey.value += 1
      showEditDialog.value = true
      showDetailDialog.value = false
    }

    const completeEditDialog = () => {
      showEditDialog.value = false
      resetForm()
    }

    const closeEditDialog = () => {
      if (editLocked.value) return
      void discardPendingAttachments(form.attachments)
      completeEditDialog()
    }

    const submitEditDialog = async () => {
      if (editLocked.value) return
      submitting.value = true
      try {
        const payload = {
          title: form.title,
          category: form.category,
          scenario: form.scenario,
          source: form.source || null,
          tags: normalizeKnowledgeTags(form.tagsText),
          summary: form.summary,
          content: form.content,
          attachmentIds: form.attachments.map((item) => item.id)
        }
        if (editMode.value === 'create') {
          await createKnowledgeEntry(payload)
          showMessage(isAdmin.value ? '公共经验已发布' : '投稿已提交，等待管理员审核', 'success')
        } else {
          await updateKnowledgeEntry(editingId.value, payload)
          showMessage(isAdmin.value ? '经验已更新' : '投稿修改已保存，并重新进入待审核', 'success')
        }
        completeEditDialog()
        await reloadAll()
      } catch (error) {
        console.error(error)
        showMessage('保存经验失败，请检查后重试', 'danger')
      } finally {
        submitting.value = false
      }
    }

    const removeEntry = async (item) => {
      if (!await confirmDialog(`知识条目【${item.title}】将被永久删除。`, {
        title: '删除知识条目？',
        confirmText: '删除条目'
      })) {
        return
      }
      try {
        await deleteKnowledgeEntry(item.id)
        showMessage('经验已删除', 'success')
        if (activeDetail.value?.id === item.id) {
          closeDetailDialog()
        }
        await reloadAll()
      } catch (error) {
        console.error(error)
        showMessage('删除经验失败，请稍后重试', 'danger')
      }
    }

    const openDetailDialog = async (item) => {
      const isCurrent = detailRequests.start()
      activeDetail.value = null
      showDetailDialog.value = true
      detailLoading.value = true
      reviewForm.reviewRemark = item.reviewRemark || ''
      try {
        const res = await getKnowledgeEntryDetail(item.id)
        if (!isCurrent()) return
        const detail = unwrapResponse(res) || (item.title ? item : null)
        activeDetail.value = detail ? normalizeKnowledgeEntry(detail) : null
        reviewForm.reviewRemark = activeDetail.value?.reviewRemark || ''
      } catch (error) {
        if (!isCurrent()) return
        console.error(error)
        activeDetail.value = item.title ? normalizeKnowledgeEntry(item) : null
      } finally {
        if (isCurrent()) detailLoading.value = false
      }
    }

    const closeDetailDialog = () => {
      if (detailLoading.value || reviewSubmitting.value) {
        return
      }
      showDetailDialog.value = false
      activeDetail.value = null
      reviewForm.reviewRemark = ''
    }

    const reviewEntry = async (item, action, reviewRemark = '') => {
      if (!isAdmin.value || item?.status !== KNOWLEDGE_STATUS.PENDING || reviewSubmitting.value) {
        return
      }
      reviewSubmitting.value = true
      try {
        const payload = { reviewRemark: reviewRemark || '' }
        if (action === 'publish') {
          await publishKnowledgeEntry(item.id, payload)
          showMessage('投稿已发布到公共经验库', 'success')
        } else {
          await rejectKnowledgeEntry(item.id, payload)
          showMessage('投稿已驳回，投稿人可继续修改', 'warning')
        }
        if (activeDetail.value?.id === item.id) {
          // 审核成功属于内部完成流程，不受用户交互关闭锁影响。
          showDetailDialog.value = false
          activeDetail.value = null
          reviewForm.reviewRemark = ''
        }
        await reloadAll()
      } catch (error) {
        console.error(error)
        showMessage('审核操作失败，请稍后重试', 'danger')
      } finally {
        reviewSubmitting.value = false
      }
    }

    const canEdit = (item) => canEditKnowledgeEntry(item, currentUser.value)
    const canDelete = (item) => canDeleteKnowledgeEntry(item, currentUser.value)
    const statusMeta = (status) => getKnowledgeStatusMeta(status)
    const goBack = () => router.push('/home')

    watch(() => router.currentRoute?.value.query.recordId, id => {
      if (typeof id === 'string' && id) openDetailDialog({id})
    }, {immediate: true})

    onMounted(() => {
      reloadAll()
    })

    onBeforeUnmount(() => {
      detailRequests.invalidate()
      for (const page of [publishedPage, submissionPage, pendingPage]) page.requests.invalidate()
      if (!submitting.value) void discardPendingAttachments(form.attachments)
    })

    return {
      openRowDetail,
      isAdmin,
      pageMessage,
      highlightLoading,
      detailLoading,
      submitting,
      attachmentUploading,
      editLocked,
      reviewSubmitting,
      publishedPage,
      submissionPage,
      pendingPage,
      highlightEntries,
      paginationProps,
      showEditDialog,
      showDetailDialog,
      editMode,
      editBaselineKey,
      activeDetail,
      form,
      reviewForm,
      categoryOptions,
      shortText,
      formatDate,
      statusMeta,
      canEdit,
      canDelete,
      goBack,
      openCreateDialog,
      openEditDialog,
      closeEditDialog,
      submitEditDialog,
      removeEntry,
      openDetailDialog,
      closeDetailDialog,
      loadHighlights,
      loadEntryPage,
      reviewEntry
    }
  }
}
</script>

<style scoped>
.knowledge-base-page {
  min-height: 100vh;
  height: 100%;
  overflow: auto;
  padding: 16px 18px 28px;
  color: #eff6ff;
  background:
    radial-gradient(circle at top left, rgba(56, 189, 248, 0.1), transparent 26%),
    radial-gradient(circle at top right, rgba(251, 191, 36, 0.1), transparent 24%);
}

.page-nav {
  margin-bottom: 12px;
}

.back-home-btn,
.ghost-btn,
.action-btn,
.mini-btn {
  border: none;
  cursor: pointer;
}

.back-home-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 11px 16px;
  border-radius: 999px;
  color: #f8fbff;
  background: rgba(10, 28, 48, 0.74);
  border: 1px solid rgba(148, 163, 184, 0.18);
  box-shadow: 0 14px 28px rgba(0, 0, 0, 0.16);
}

.hero-panel,
.panel-section {
  border-radius: 26px;
  border: 1px solid rgba(148, 163, 184, 0.16);
  background: linear-gradient(145deg, rgba(8, 22, 38, 0.88), rgba(14, 37, 59, 0.76));
  box-shadow: 0 18px 36px rgba(0, 0, 0, 0.18);
  backdrop-filter: blur(18px);
}

.hero-panel {
  display: flex;
  justify-content: space-between;
  gap: 24px;
  padding: 18px 20px;
  margin-bottom: 12px;
}

.eyebrow {
  margin: 0 0 10px;
  font-size: 12px;
  letter-spacing: 0.26em;
  text-transform: uppercase;
  color: #8fd6ff;
}

.page-title,
.panel-title,
.detail-title {
  margin: 0;
}

.page-title {
  font-size: 28px;
}

.page-subtitle,
.panel-tip,
.highlight-summary,
.entry-summary,
.detail-summary,
.detail-body p {
  margin: 8px 0 0;
  line-height: 1.65;
  color: #a3b8cc;
}

.page-subtitle {
  max-width: 760px;
}

.hero-stats,
.panel-actions,
.row-actions,
.dialog-actions,
.tag-row,
.meta-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.hero-stats {
  align-items: center;
  justify-content: flex-end;
}

.hero-chip,
.status-chip,
.meta-chip,
.tag-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 8px 14px;
  border-radius: 999px;
  font-size: 13px;
}

.hero-chip {
  min-height: 42px;
  background: rgba(191, 219, 254, 0.12);
  color: #dbeafe;
}

.hero-chip-admin {
  background: rgba(251, 191, 36, 0.14);
  color: #fde68a;
}

.hero-chip-user {
  background: rgba(34, 197, 94, 0.14);
  color: #bbf7d0;
}

.page-message {
  margin: 0 0 14px;
  padding: 12px 16px;
  border-radius: 18px;
  font-size: 14px;
  border: 1px solid transparent;
}

.page-message-info {
  color: #dbeafe;
  background: rgba(59, 130, 246, 0.12);
  border-color: rgba(96, 165, 250, 0.24);
}

.page-message-success {
  color: #d1fae5;
  background: rgba(34, 197, 94, 0.12);
  border-color: rgba(74, 222, 128, 0.24);
}

.page-message-warning {
  color: #fef3c7;
  background: rgba(245, 158, 11, 0.12);
  border-color: rgba(251, 191, 36, 0.24);
}

.page-message-danger {
  color: #fecaca;
  background: rgba(239, 68, 68, 0.12);
  border-color: rgba(248, 113, 113, 0.24);
}

.panel-section {
  margin-bottom: 12px;
  padding: 16px;
}

.compact-section {
  padding-bottom: 14px;
}

.panel-head,
.highlight-head,
.entry-card-head,
.submission-head,
.detail-hero {
  display: flex;
  justify-content: space-between;
  gap: 16px;
}

.panel-head {
  align-items: flex-start;
  margin-bottom: 12px;
}

.panel-title {
  font-size: 19px;
}

.highlight-card,
.entry-card,
.submission-card,
.pending-card,
.review-box {
  border-radius: 22px;
  border: 1px solid rgba(148, 163, 184, 0.14);
  background: rgba(6, 18, 31, 0.62);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);
}

.highlight-card,
.entry-card,
.submission-card,
.pending-card {
  padding: 18px;
}

.highlight-card {
  cursor: pointer;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.highlight-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 18px 32px rgba(0, 0, 0, 0.18);
}

.highlight-title,
.entry-title {
  margin: 0;
  font-size: 17px;
  line-height: 1.3;
}

.highlight-strip {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.highlight-pill {
  min-width: 0;
  min-height: 58px;
  padding: 10px 12px;
  border: 1px solid rgba(148, 163, 184, 0.14);
  border-radius: 16px;
  color: #eff6ff;
  text-align: left;
  cursor: pointer;
  background: rgba(6, 18, 31, 0.62);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);
}

.highlight-pill-title,
.highlight-pill-summary {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.highlight-pill-title {
  font-weight: 700;
}

.highlight-pill-summary {
  margin-top: 5px;
  font-size: 12px;
  color: #8ea4ba;
}

.entry-list {
  display: grid;
  gap: 8px;
}

.entry-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 18px;
  border: 1px solid rgba(148, 163, 184, 0.14);
  background: rgba(6, 18, 31, 0.58);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);
}

.entry-row-main {
  min-width: 0;
}

.entry-row-title,
.entry-row-meta,
.entry-row-tags {
  display: flex;
  align-items: center;
  gap: 8px;
}

.entry-row-title {
  min-width: 0;
}

.entry-row-title .entry-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.entry-row-meta {
  flex-wrap: wrap;
  margin-top: 6px;
  color: #8ea4ba;
  font-size: 12px;
}

.entry-row-meta span:not(:last-child)::after {
  content: "/";
  margin-left: 8px;
  color: rgba(142, 164, 186, 0.62);
}

.entry-row-tags {
  max-width: 260px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.row-actions-fixed {
  flex-wrap: nowrap;
  justify-content: flex-end;
}

.entry-row .entry-summary {
  margin-top: 5px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.date-text,
.owner-label {
  font-size: 13px;
  color: #8ea4ba;
}

.status-chip-published {
  color: #d1fae5;
  background: rgba(16, 185, 129, 0.14);
}

.status-chip-pending {
  color: #fef3c7;
  background: rgba(245, 158, 11, 0.14);
}

.status-chip-rejected {
  color: #fecaca;
  background: rgba(239, 68, 68, 0.14);
}

.meta-chip {
  background: rgba(255, 255, 255, 0.07);
  color: #dbeafe;
}

.tag-chip {
  background: rgba(56, 189, 248, 0.12);
  color: #bae6fd;
}

.entry-meta-grid,
.detail-meta {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 16px;
  margin-top: 14px;
}

.detail-meta {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.entry-meta-grid p,
.detail-meta p {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.entry-meta-grid span,
.detail-meta span {
  font-size: 12px;
  color: #8ea4ba;
}

.entry-meta-grid strong,
.detail-meta strong {
  color: #f8fbff;
}

.submission-list {
  display: grid;
  gap: 12px;
}

.admin-panel {
  border-color: rgba(251, 191, 36, 0.24);
}

.ghost-btn,
.action-btn,
.mini-btn {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.ghost-btn:disabled,
.action-btn:disabled,
.mini-btn:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}

.ghost-btn {
  padding: 10px 16px;
  border-radius: 999px;
  color: #dbeafe;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(148, 163, 184, 0.16);
}

.action-btn,
.mini-btn.approve {
  color: #051521;
  background: linear-gradient(135deg, #facc15, #f59e0b);
}

.action-btn {
  padding: 11px 18px;
  border-radius: 999px;
  font-weight: 700;
}

.mini-btn {
  padding: 9px 14px;
  border-radius: 999px;
  color: #f8fbff;
  background: rgba(59, 130, 246, 0.14);
}

.mini-btn.danger {
  color: #fee2e2;
  background: rgba(239, 68, 68, 0.16);
}

.empty-state {
  padding: 22px 0 10px;
  color: #8ea4ba;
}

.dialog-form {
  margin-top: 18px;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 14px;
}

.form-field span {
  color: #dbeafe;
  font-size: 14px;
}

.input {
  width: 100%;
  border: 1px solid rgba(148, 163, 184, 0.18);
  border-radius: 16px;
  padding: 12px 14px;
  background: rgba(255, 255, 255, 0.06);
  color: #f8fbff;
  outline: none;
}

.textarea {
  resize: vertical;
}

.content-textarea {
  min-height: 200px;
}

.detail-content {
  margin-top: 18px;
}

.detail-main {
  flex: 1;
}

.detail-body {
  margin-top: 18px;
  padding: 18px;
  border-radius: 20px;
  background: rgba(4, 15, 27, 0.56);
}

.detail-body h4 {
  margin: 0;
}

.review-box {
  margin-top: 18px;
  padding: 18px;
}

@media (max-width: 900px) {
  .hero-panel,
  .panel-head,
  .detail-hero {
    flex-direction: column;
  }

  .highlight-strip,
  .form-grid,
  .entry-meta-grid,
  .detail-meta {
    grid-template-columns: 1fr;
  }

  .entry-row {
    grid-template-columns: 1fr;
    align-items: stretch;
  }

  .entry-row-tags,
  .row-actions-fixed {
    justify-content: flex-start;
  }

  .entry-row-tags {
    max-width: none;
  }

  .dialog {
    padding: 18px;
  }
}

@media (max-width: 640px) {
  .knowledge-base-page {
    padding: 12px 12px 24px;
  }

  .panel-section,
  .hero-panel {
    padding: 12px;
    border-radius: 22px;
  }

  .page-title {
    font-size: 24px;
  }

  .highlight-title,
  .entry-title {
    font-size: 16px;
  }

  .hero-stats,
  .panel-actions {
    gap: 6px;
  }

  .entry-row {
    padding: 11px;
  }

  .entry-row-title {
    align-items: flex-start;
    flex-direction: column;
  }

  .entry-row-title .entry-title,
  .entry-row .entry-summary {
    white-space: normal;
  }

  .row-actions-fixed {
    flex-wrap: wrap;
  }
}
</style>
