<template>
  <div class="dict-page standard-app-page">
    <AppPageHeader title="数据字典" @back="goBackHome">
      <span>共 {{ pagination.total }} 条</span>
    </AppPageHeader>

    <section class="app-card panel filter-panel">
      <div class="filter-grid">
        <label class="field-item">
          <span>关键字</span>
          <input
            v-model.trim="filters.keyword"
            placeholder="字典编号 / 字典名称 / 引用应用"
            :disabled="loading"
            @keyup.enter="searchDictionaries"
          />
        </label>
        <label class="field-item">
          <span>状态</span>
          <GlassSelect v-model="filters.status" :options="statusFilterOptions" :disabled="loading"/>
        </label>
        <label class="field-item">
          <span>作用范围</span>
          <GlassSelect v-model="filters.dictScope" :options="scopeFilterOptions" :disabled="loading"/>
        </label>
        <label class="field-item">
          <span>引用应用</span>
          <input
            v-model.trim="filters.referenceApp"
            placeholder="输入应用名称，如 工作日志"
            :disabled="loading"
            @keyup.enter="searchDictionaries"
          />
        </label>
      </div>
      <div class="filter-actions">
        <button class="action-btn" :disabled="loading" @click="searchDictionaries">查询</button>
        <button class="ghost-btn" :disabled="loading" @click="resetFilters">重置</button>
      </div>
    </section>

    <section class="app-card panel table-panel">
      <div class="toolbar">
        <div class="toolbar-left">
          <button class="action-btn" :disabled="loading || submitting" @click="openCreateDictionaryDialog">新增字典</button>
          <button class="ghost-btn" :disabled="loading || submitting" @click="fetchDictionaries">刷新列表</button>
        </div>
        <div class="toolbar-right">
          <span>共 {{ pagination.total }} 条</span>
        </div>
      </div>

      <div class="table-wrap desktop-table-wrap">
        <table class="dict-table">
          <thead>
          <tr>
            <th>字典编号</th>
            <th>字典名称</th>
            <th>作用范围</th>
            <th>状态</th>
            <th>创建人</th>
            <th>引用应用</th>
            <th>字典项数</th>
            <th>创建时间</th>
            <th class="action-col">操作</th>
          </tr>
          </thead>
          <tbody>
          <tr v-if="loading && !dictionaries.length">
            <td colspan="9" class="empty-cell">加载中...</td>
          </tr>
          <tr v-else-if="!dictionaries.length">
            <td colspan="9" class="empty-cell">暂无字典数据</td>
          </tr>
          <tr
            v-for="item in dictionaries"
            v-else
            :key="item.id"
            :class="{activeRow: selectedDictionaryId === item.id}"
            @click="$event.detail <= 1 && selectDictionary(item)"
            @dblclick="openRowDetail($event, () => openEditDictionaryDialog(item))"
          >
            <td>{{ item.dictCode }}</td>
            <td>{{ item.dictName }}</td>
            <td>{{ formatDictScope(item.dictScope) }}</td>
            <td>
              <span class="status-tag" :class="item.status === 'ENABLED' ? 'on' : 'off'">
                {{ item.status === 'ENABLED' ? '启用' : '禁用' }}
              </span>
            </td>
            <td>{{ item.creatorName || '-' }}</td>
            <td>{{ formatApps(item.referenceApps) }}</td>
            <td>{{ item.itemCount }}</td>
            <td>{{ item.createTime || '-' }}</td>
            <td class="action-col">
              <button class="mini-btn" :disabled="submitting" @click.stop="selectDictionary(item)">维护字典项</button>
              <button class="mini-btn" :disabled="submitting" @click.stop="openEditDictionaryDialog(item)">编辑</button>
              <button class="mini-btn" :disabled="submitting" @click.stop="toggleDictionaryStatus(item)">
                {{ item.status === 'ENABLED' ? '禁用' : '启用' }}
              </button>
              <button class="mini-btn danger" :disabled="submitting" @click.stop="removeDictionary(item)">删除</button>
            </td>
          </tr>
          </tbody>
        </table>
      </div>

      <div class="mobile-dict-list">
        <div v-if="loading && !dictionaries.length" class="mobile-empty">加载中...</div>
        <div v-else-if="!dictionaries.length" class="mobile-empty">暂无字典数据</div>
        <article
          v-for="item in dictionaries"
          v-else
          :key="item.id"
          class="app-card mobile-dict-card"
          :class="{activeMobileCard: selectedDictionaryId === item.id}"
          @click="$event.detail <= 1 && selectDictionary(item)"
          @dblclick="openRowDetail($event, () => openEditDictionaryDialog(item))"
        >
          <div class="mobile-card-head">
            <div class="mobile-card-title-wrap">
              <strong class="mobile-card-title">{{ item.dictName }}</strong>
              <span class="mobile-card-code">{{ item.dictCode }}</span>
            </div>
            <span class="status-tag" :class="item.status === 'ENABLED' ? 'on' : 'off'">
              {{ item.status === 'ENABLED' ? '启用' : '禁用' }}
            </span>
          </div>

          <div class="mobile-card-grid">
            <p><span>作用范围</span><strong>{{ formatDictScope(item.dictScope) }}</strong></p>
            <p><span>创建人</span><strong>{{ item.creatorName || '-' }}</strong></p>
            <p><span>引用应用</span><strong>{{ formatApps(item.referenceApps) }}</strong></p>
            <p><span>字典项数</span><strong>{{ item.itemCount }}</strong></p>
            <p><span>创建时间</span><strong>{{ item.createTime || '-' }}</strong></p>
          </div>

          <div class="mobile-card-actions">
            <button class="mini-btn" :disabled="submitting" @click.stop="selectDictionary(item)">维护字典项</button>
            <button class="mini-btn" :disabled="submitting" @click.stop="openEditDictionaryDialog(item)">编辑</button>
            <button class="mini-btn" :disabled="submitting" @click.stop="toggleDictionaryStatus(item)">
              {{ item.status === 'ENABLED' ? '禁用' : '启用' }}
            </button>
            <button class="mini-btn danger" :disabled="submitting" @click.stop="removeDictionary(item)">删除</button>
          </div>
        </article>
      </div>

      <div class="pager">
        <div class="pager-left">
          <span>第 {{ pagination.pageNo }} / {{ pageCount }} 页</span>
          <GlassSelect
            v-model="pagination.pageSize"
            class="page-size-select"
            :options="pageSizeOptions"
            :disabled="loading"
            @change="changePageSize"
          />
        </div>
        <div class="pager-right">
          <button class="ghost-btn" :disabled="loading || pagination.pageNo <= 1" @click="changePage(-1)">上一页</button>
          <button class="ghost-btn" :disabled="loading || pagination.pageNo >= pageCount" @click="changePage(1)">下一页</button>
        </div>
      </div>
    </section>

    <section class="app-card panel items-panel">
      <div class="items-head">
        <div>
          <h2 class="items-title">字典项维护</h2>
          <p class="items-subtitle">
            <template v-if="selectedDictionary">
              当前字典：{{ selectedDictionary.dictName }}（{{ selectedDictionary.dictCode }}）
            </template>
            <template v-else>
              请先从上方字典列表中选择一个字典
            </template>
          </p>
        </div>
        <div class="toolbar-left">
          <button class="action-btn" :disabled="!selectedDictionary || loading || submitting" @click="openCreateItemDialog">
            新增字典项
          </button>
          <button class="ghost-btn" :disabled="!selectedDictionary || loading || submitting" @click="fetchDictionaryItems">
            刷新字典项
          </button>
        </div>
      </div>

      <div v-if="selectedDictionary" class="table-wrap desktop-item-table-wrap">
        <table class="dict-table">
          <thead>
          <tr>
            <th>字典项编码</th>
            <th>显示名称</th>
            <th>实际值</th>
            <th>排序</th>
            <th>状态</th>
            <th>默认项</th>
            <th>说明</th>
            <th class="action-col">操作</th>
          </tr>
          </thead>
          <tbody>
          <tr v-if="itemsLoading && !dictionaryItems.length">
            <td colspan="8" class="empty-cell">加载中...</td>
          </tr>
          <tr v-else-if="!dictionaryItems.length">
            <td colspan="8" class="empty-cell">该字典暂无字典项</td>
          </tr>
          <tr v-for="item in dictionaryItems" v-else :key="item.id" @dblclick="openRowDetail($event, () => openEditItemDialog(item))">
            <td>{{ item.itemCode }}</td>
            <td>{{ item.itemLabel }}</td>
            <td>{{ item.itemValue }}</td>
            <td>{{ item.sort }}</td>
            <td>
              <span class="status-tag" :class="item.status === 'ENABLED' ? 'on' : 'off'">
                {{ item.status === 'ENABLED' ? '启用' : '禁用' }}
              </span>
            </td>
            <td>{{ item.isDefault ? '是' : '否' }}</td>
            <td>{{ item.description || '-' }}</td>
            <td class="action-col">
              <button class="mini-btn" :disabled="submitting" @click="openEditItemDialog(item)">编辑</button>
              <button class="mini-btn" :disabled="submitting" @click="toggleItemStatus(item)">
                {{ item.status === 'ENABLED' ? '禁用' : '启用' }}
              </button>
              <button class="mini-btn danger" :disabled="submitting" @click="removeItem(item)">删除</button>
            </td>
          </tr>
          </tbody>
        </table>
      </div>

      <div v-if="selectedDictionary" class="mobile-item-list">
        <div v-if="itemsLoading && !dictionaryItems.length" class="mobile-empty">加载中...</div>
        <div v-else-if="!dictionaryItems.length" class="mobile-empty">该字典暂无字典项</div>
        <article v-for="item in dictionaryItems" v-else :key="item.id" class="app-card mobile-dict-card" @dblclick="openRowDetail($event, () => openEditItemDialog(item))">
          <div class="mobile-card-head">
            <div class="mobile-card-title-wrap">
              <strong class="mobile-card-title">{{ item.itemLabel }}</strong>
              <span class="mobile-card-code">{{ item.itemCode }}</span>
            </div>
            <span class="status-tag" :class="item.status === 'ENABLED' ? 'on' : 'off'">
              {{ item.status === 'ENABLED' ? '启用' : '禁用' }}
            </span>
          </div>

          <div class="mobile-card-grid">
            <p><span>实际值</span><strong>{{ item.itemValue }}</strong></p>
            <p><span>排序</span><strong>{{ item.sort }}</strong></p>
            <p><span>默认项</span><strong>{{ item.isDefault ? '是' : '否' }}</strong></p>
            <p><span>说明</span><strong>{{ item.description || '-' }}</strong></p>
          </div>

          <div class="mobile-card-actions">
            <button class="mini-btn" :disabled="submitting" @click="openEditItemDialog(item)">编辑</button>
            <button class="mini-btn" :disabled="submitting" @click="toggleItemStatus(item)">
              {{ item.status === 'ENABLED' ? '禁用' : '启用' }}
            </button>
            <button class="mini-btn danger" :disabled="submitting" @click="removeItem(item)">删除</button>
          </div>
        </article>
      </div>
    </section>

    <MacDialog
      v-model="showDictionaryDialog"
      :form-state="dictionaryForm"
      :title="dictionaryDialogMode === 'create' ? '新增数据字典' : '编辑数据字典'"
      width="820px"
      :close-disabled="submitting"
      panel-class="dictionary-editor-dialog"
      @cancel="closeDictionaryDialog"
    >
        <form id="dictionary-editor-dialog-form" class="dialog-form dialog-density-grid" @submit.prevent="submitDictionaryDialog">
          <label class="field-item">
            <span>字典编号</span>
            <input
              v-model.trim="dictionaryForm.dictCode"
              :disabled="dictionaryDialogMode === 'edit' || submitting"
              maxlength="64"
              placeholder="如 WORK_LOG_PROJECT"
              required
            />
          </label>
          <label class="field-item">
            <span>字典名称</span>
            <input
              v-model.trim="dictionaryForm.dictName"
              :disabled="submitting"
              maxlength="32"
              placeholder="请输入字典名称"
              required
            />
          </label>
          <label class="field-item">
            <span>状态</span>
            <GlassSelect v-model="dictionaryForm.status" :options="statusOptions" :disabled="submitting"/>
          </label>
          <label class="field-item">
            <span>作用范围</span>
            <GlassSelect v-model="dictionaryForm.dictScope" :options="scopeOptions" :disabled="submitting"/>
          </label>
          <label class="field-item dialog-span-2">
            <span>引用应用</span>
            <input
              v-model.trim="dictionaryForm.referenceAppsText"
              :disabled="submitting"
              maxlength="120"
              placeholder="多个应用用逗号分隔，如 工作日志,用户管理"
            />
          </label>
          <label class="field-item dialog-span-all">
            <span>说明</span>
            <textarea
              v-model.trim="dictionaryForm.description"
              :disabled="submitting"
              rows="3"
              maxlength="160"
              placeholder="可选"
            />
          </label>

        </form>

      <template #footer>
        <button
          type="submit"
          class="action-btn"
          form="dictionary-editor-dialog-form"
          :disabled="submitting"
        >
          {{ submitting ? '提交中...' : '确认' }}
        </button>
      </template>
    </MacDialog>

    <MacDialog
      v-model="showItemDialog"
      :form-state="itemForm"
      :title="itemDialogMode === 'create' ? '新增字典项' : '编辑字典项'"
      width="820px"
      :close-disabled="submitting"
      panel-class="dictionary-item-dialog"
      @cancel="closeItemDialog"
    >
        <form id="dictionary-item-dialog-form" class="dialog-form dialog-density-grid" @submit.prevent="submitItemDialog">
          <label class="field-item">
            <span>字典项编码</span>
            <input
              v-model.trim="itemForm.itemCode"
              :disabled="itemDialogMode === 'edit' || submitting"
              maxlength="64"
              placeholder="如 backend"
              required
            />
          </label>
          <label class="field-item">
            <span>显示名称</span>
            <input
              v-model.trim="itemForm.itemLabel"
              :disabled="submitting"
              maxlength="32"
              placeholder="如 后端项目"
              required
            />
          </label>
          <label class="field-item">
            <span>实际值</span>
            <input
              v-model.trim="itemForm.itemValue"
              :disabled="submitting"
              maxlength="64"
              placeholder="如 BACKEND"
              required
            />
          </label>
          <label class="field-item">
            <span>排序</span>
            <input
              v-model.number="itemForm.sort"
              :disabled="submitting"
              type="number"
              min="0"
              step="1"
              required
            />
          </label>
          <label class="field-item">
            <span>状态</span>
            <GlassSelect v-model="itemForm.status" :options="statusOptions" :disabled="submitting"/>
          </label>
          <label class="checkbox-item">
            <input v-model="itemForm.isDefault" type="checkbox" :disabled="submitting"/>
            <span>设为默认项</span>
          </label>
          <label class="field-item dialog-span-all">
            <span>说明</span>
            <textarea
              v-model.trim="itemForm.description"
              :disabled="submitting"
              rows="3"
              maxlength="160"
              placeholder="可选"
            />
          </label>

        </form>

      <template #footer>
        <button
          type="submit"
          class="action-btn"
          form="dictionary-item-dialog-form"
          :disabled="submitting"
        >
          {{ submitting ? '提交中...' : '确认' }}
        </button>
      </template>
    </MacDialog>
  </div>
</template>

<script>
import {openRowDetail} from '@/utils/rowDetail'
import {unwrapResponse} from '@/utils/unwrapResponse'
import {createLatestRequestGuard} from '@/utils/latestRequestGuard'
import AppPageHeader from '@/components/AppPageHeader.vue'
import {computed, onMounted, reactive, ref} from 'vue'
import {useRouter} from 'vue-router'
import GlassSelect from '@/components/GlassSelect.vue'
import MacDialog from '@/components/MacDialog.vue'
import {alertDialog, confirmDialog} from '@/components/systemDialog'
import {
  createDataDictionary,
  createDataDictionaryItem,
  deleteDataDictionary,
  deleteDataDictionaryItem,
  listDataDictionaries,
  listDataDictionaryItems,
  updateDataDictionary,
  updateDataDictionaryItem,
  updateDataDictionaryItemStatus,
  updateDataDictionaryStatus
} from '@/api/dataDictionary'

function extractErrorMessage(error, fallback) {
  const data = error?.response?.data || {}
  return data.message || data.msg || fallback
}

function parseListPayload(payload) {
  if (Array.isArray(payload)) {
    return {
      list: payload,
      total: payload.length
    }
  }

  if (!payload || typeof payload !== 'object') {
    return {
      list: [],
      total: 0
    }
  }

  const list = payload.list
    || payload.records
    || payload.rows
    || payload.items
    || payload.content
    || payload.result
    || []

  const total = Number(
    payload.total
    ?? payload.totalCount
    ?? payload.count
    ?? payload.pageTotal
    ?? (Array.isArray(list) ? list.length : 0)
  )

  return {
    list: Array.isArray(list) ? list : [],
    total: Number.isNaN(total) ? 0 : total
  }
}

function normalizeStatus(value) {
  if (typeof value === 'boolean') {
    return value ? 'ENABLED' : 'DISABLED'
  }
  const text = `${value ?? ''}`.toUpperCase()
  if (['DISABLED', 'INACTIVE', '0', 'LOCKED', 'FORBIDDEN'].includes(text)) {
    return 'DISABLED'
  }
  return 'ENABLED'
}

function normalizeReferenceApps(value) {
  if (Array.isArray(value)) {
    return value.filter(Boolean)
  }
  if (typeof value === 'string') {
    return value
      .split(/[,，/]/)
      .map((item) => item.trim())
      .filter(Boolean)
  }
  return []
}

function normalizeDictionary(item) {
  const source = item || {}
  return {
    id: source.id ?? source.dictionaryId ?? source.dictId,
    dictCode: source.dictCode || source.code || source.dictionaryCode || '',
    dictName: source.dictName || source.name || source.dictionaryName || '',
    dictScope: `${source.dictScope || source.scope || source.rangeScope || 'PUBLIC'}`.toUpperCase(),
    status: normalizeStatus(source.status ?? source.enabled),
    creatorName: source.creatorName || source.createBy || source.creator || '',
    referenceApps: normalizeReferenceApps(source.referenceApps || source.referenceApp || source.applications),
    itemCount: Number(source.itemCount ?? source.itemsCount ?? source.count ?? 0) || 0,
    createTime: source.createTime || source.createdAt || '',
    description: source.description || source.remark || ''
  }
}

function normalizeDictionaryItem(item) {
  const source = item || {}
  return {
    id: source.id ?? source.itemId,
    itemCode: source.itemCode || source.code || '',
    itemLabel: source.itemLabel || source.label || source.name || '',
    itemValue: source.itemValue || source.value || '',
    sort: Number(source.sort ?? source.sortNo ?? 0) || 0,
    status: normalizeStatus(source.status ?? source.enabled),
    isDefault: Boolean(source.isDefault ?? source.defaultFlag ?? source.defaulted),
    description: source.description || source.remark || ''
  }
}

function extractEntityId(payload, candidates = ['id']) {
  if (!payload || typeof payload !== 'object') {
    return null
  }
  for (const key of candidates) {
    if (payload[key] !== undefined && payload[key] !== null) {
      return payload[key]
    }
  }
  return null
}

export default {
  name: 'DataDictionary',
  components: {
    AppPageHeader,
    GlassSelect,
    MacDialog
  },
  setup() {
    const router = useRouter()

    const dictionaryListRequests = createLatestRequestGuard()
    const dictionaryItemRequests = createLatestRequestGuard()
    const loading = ref(false)
    const itemsLoading = ref(false)
    const submitting = ref(false)

    const dictionaries = ref([])
    const dictionaryItems = ref([])
    const selectedDictionaryId = ref(null)

    const filters = reactive({
      keyword: '',
      status: '',
      dictScope: '',
      referenceApp: ''
    })

    const pagination = reactive({
      pageNo: 1,
      pageSize: 10,
      total: 0
    })

    const showDictionaryDialog = ref(false)
    const dictionaryDialogMode = ref('create')
    const dictionaryForm = reactive({
      id: null,
      dictCode: '',
      dictName: '',
      dictScope: 'PUBLIC',
      status: 'ENABLED',
      referenceAppsText: '',
      description: ''
    })

    const showItemDialog = ref(false)
    const itemDialogMode = ref('create')
    const itemForm = reactive({
      id: null,
      itemCode: '',
      itemLabel: '',
      itemValue: '',
      sort: 1,
      status: 'ENABLED',
      isDefault: false,
      description: ''
    })

    const pageCount = computed(() => {
      const totalPage = Math.ceil((pagination.total || 0) / pagination.pageSize)
      return Math.max(totalPage, 1)
    })

    const selectedDictionary = computed(() => {
      return dictionaries.value.find((item) => item.id === selectedDictionaryId.value) || null
    })

    const statusFilterOptions = [
      {label: '全部', value: ''},
      {label: '启用', value: 'ENABLED'},
      {label: '禁用', value: 'DISABLED'}
    ]

    const statusOptions = [
      {label: '启用', value: 'ENABLED'},
      {label: '禁用', value: 'DISABLED'}
    ]

    const scopeFilterOptions = [
      {label: '全部', value: ''},
      {label: '公共', value: 'PUBLIC'},
      {label: '个人', value: 'PERSONAL'}
    ]

    const scopeOptions = [
      {label: '公共', value: 'PUBLIC'},
      {label: '个人', value: 'PERSONAL'}
    ]

    const pageSizeOptions = [
      {label: '10 条/页', value: 10},
      {label: '20 条/页', value: 20},
      {label: '50 条/页', value: 50}
    ]

    const formatApps = (apps) => {
      return apps && apps.length ? apps.join('、') : '-'
    }

    const formatDictScope = (dictScope) => {
      return dictScope === 'PERSONAL' ? '个人' : '公共'
    }

    const fetchDictionaryItems = async () => {
      const isCurrent = dictionaryItemRequests.start()
      const dictionaryId = selectedDictionaryId.value
      dictionaryItems.value = []
      itemsLoading.value = Boolean(dictionaryId)
      if (!dictionaryId) return
      try {
        const res = await listDataDictionaryItems(dictionaryId)
        if (!isCurrent()) return
        const payload = unwrapResponse(res)
        const {list} = parseListPayload(payload)
        dictionaryItems.value = list
          .map((item) => normalizeDictionaryItem(item))
          .sort((a, b) => a.sort - b.sort)
      } catch (error) {
        if (!isCurrent()) return
        console.error(error)
        dictionaryItems.value = []
        alertDialog(extractErrorMessage(error, '加载字典项失败，请稍后重试'))
      } finally {
        if (isCurrent()) itemsLoading.value = false
      }
    }

    const fetchDictionaries = async () => {
      const isCurrent = dictionaryListRequests.start()
      loading.value = true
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
        if (filters.dictScope) {
          params.dictScope = filters.dictScope
        }
        if (filters.referenceApp) {
          params.referenceApp = filters.referenceApp
        }

        const res = await listDataDictionaries(params)
        if (!isCurrent()) return
        const payload = unwrapResponse(res)
        const {list, total} = parseListPayload(payload)
        dictionaries.value = list
          .map((item) => normalizeDictionary(item))
          .filter((item) => item.id !== null && item.id !== undefined)
        pagination.total = total

        const exists = dictionaries.value.some((item) => item.id === selectedDictionaryId.value)
        selectedDictionaryId.value = exists ? selectedDictionaryId.value : dictionaries.value[0]?.id ?? null
        await fetchDictionaryItems()
      } catch (error) {
        if (!isCurrent()) return
        console.error(error)
        dictionaries.value = []
        selectedDictionaryId.value = null
        dictionaryItemRequests.invalidate()
        dictionaryItems.value = []
        itemsLoading.value = false
        pagination.total = 0
        alertDialog(extractErrorMessage(error, '加载数据字典失败，请稍后重试'))
      } finally {
        if (isCurrent()) loading.value = false
      }
    }

    const goBackHome = () => {
      router.push('/home')
    }

    const searchDictionaries = () => {
      pagination.pageNo = 1
      fetchDictionaries()
    }

    const resetFilters = () => {
      filters.keyword = ''
      filters.status = ''
      filters.dictScope = ''
      filters.referenceApp = ''
      pagination.pageNo = 1
      fetchDictionaries()
    }

    const changePage = (direction) => {
      const nextPage = pagination.pageNo + direction
      if (nextPage < 1 || nextPage > pageCount.value) {
        return
      }
      pagination.pageNo = nextPage
      fetchDictionaries()
    }

    const changePageSize = () => {
      pagination.pageNo = 1
      fetchDictionaries()
    }

    const selectDictionary = (item) => {
      selectedDictionaryId.value = item.id
      fetchDictionaryItems()
    }

    const openCreateDictionaryDialog = () => {
      if (submitting.value) {
        return
      }
      dictionaryDialogMode.value = 'create'
      dictionaryForm.id = null
      dictionaryForm.dictCode = ''
      dictionaryForm.dictName = ''
      dictionaryForm.dictScope = 'PUBLIC'
      dictionaryForm.status = 'ENABLED'
      dictionaryForm.referenceAppsText = ''
      dictionaryForm.description = ''
      showDictionaryDialog.value = true
    }

    const openEditDictionaryDialog = (item) => {
      if (submitting.value) {
        return
      }
      dictionaryDialogMode.value = 'edit'
      dictionaryForm.id = item.id
      dictionaryForm.dictCode = item.dictCode
      dictionaryForm.dictName = item.dictName
      dictionaryForm.dictScope = item.dictScope || 'PUBLIC'
      dictionaryForm.status = item.status
      dictionaryForm.referenceAppsText = item.referenceApps.join(', ')
      dictionaryForm.description = item.description
      showDictionaryDialog.value = true
    }

    const closeDictionaryDialog = () => {
      if (submitting.value) {
        return
      }
      showDictionaryDialog.value = false
    }

    const submitDictionaryDialog = async () => {
      if (!dictionaryForm.dictCode) {
        alertDialog('字典编号不能为空')
        return
      }
      if (!dictionaryForm.dictName) {
        alertDialog('字典名称不能为空')
        return
      }

      const payload = {
        dictCode: dictionaryForm.dictCode,
        dictName: dictionaryForm.dictName,
        dictScope: dictionaryForm.dictScope,
        status: dictionaryForm.status,
        enabled: dictionaryForm.status === 'ENABLED',
        referenceApps: normalizeReferenceApps(dictionaryForm.referenceAppsText),
        description: dictionaryForm.description
      }

      submitting.value = true
      try {
        let nextSelectedId = selectedDictionaryId.value

        if (dictionaryDialogMode.value === 'create') {
          const res = await createDataDictionary(payload)
          const createdId = extractEntityId(unwrapResponse(res), ['id', 'dictionaryId', 'dictId'])
          if (createdId !== null) {
            nextSelectedId = createdId
          }
          pagination.pageNo = 1
        } else {
          await updateDataDictionary(dictionaryForm.id, payload)
          nextSelectedId = dictionaryForm.id
        }

        selectedDictionaryId.value = nextSelectedId
        showDictionaryDialog.value = false
        await fetchDictionaries()
        alertDialog(dictionaryDialogMode.value === 'create' ? '数据字典新增成功' : '数据字典更新成功')
      } catch (error) {
        console.error(error)
        alertDialog(extractErrorMessage(error, '保存失败，请稍后重试'))
      } finally {
        submitting.value = false
      }
    }

    const toggleDictionaryStatus = async (item) => {
      const nextStatus = item.status === 'ENABLED' ? 'DISABLED' : 'ENABLED'

      submitting.value = true
      try {
        await updateDataDictionaryStatus(item.id, {
          status: nextStatus,
          enabled: nextStatus === 'ENABLED'
        })
        await fetchDictionaries()
      } catch (error) {
        console.error(error)
        alertDialog(extractErrorMessage(error, '状态更新失败'))
      } finally {
        submitting.value = false
      }
    }

    const removeDictionary = async (item) => {
      const confirmed = await confirmDialog(
        `字典【${item.dictName}】及其全部字典项将被永久删除。`,
        {
          title: '删除数据字典？',
          confirmText: '删除字典'
        }
      )
      if (!confirmed) {
        return
      }

      submitting.value = true
      try {
        await deleteDataDictionary(item.id)
        if (selectedDictionaryId.value === item.id) {
          selectedDictionaryId.value = null
        }
        await fetchDictionaries()
        alertDialog('删除成功')
      } catch (error) {
        console.error(error)
        alertDialog(extractErrorMessage(error, '删除失败'))
      } finally {
        submitting.value = false
      }
    }

    const openCreateItemDialog = () => {
      if (!selectedDictionary.value || submitting.value) {
        return
      }
      itemDialogMode.value = 'create'
      itemForm.id = null
      itemForm.itemCode = ''
      itemForm.itemLabel = ''
      itemForm.itemValue = ''
      itemForm.sort = dictionaryItems.value.length + 1
      itemForm.status = 'ENABLED'
      itemForm.isDefault = !dictionaryItems.value.length
      itemForm.description = ''
      showItemDialog.value = true
    }

    const openEditItemDialog = (item) => {
      if (submitting.value) {
        return
      }
      itemDialogMode.value = 'edit'
      itemForm.id = item.id
      itemForm.itemCode = item.itemCode
      itemForm.itemLabel = item.itemLabel
      itemForm.itemValue = item.itemValue
      itemForm.sort = item.sort
      itemForm.status = item.status
      itemForm.isDefault = item.isDefault
      itemForm.description = item.description
      showItemDialog.value = true
    }

    const closeItemDialog = () => {
      if (submitting.value) {
        return
      }
      showItemDialog.value = false
    }

    const submitItemDialog = async () => {
      if (!selectedDictionary.value) {
        alertDialog('请先选择字典')
        return
      }
      if (!itemForm.itemCode || !itemForm.itemLabel || !itemForm.itemValue) {
        alertDialog('请完整填写字典项信息')
        return
      }

      const payload = {
        itemCode: itemForm.itemCode,
        itemLabel: itemForm.itemLabel,
        itemValue: itemForm.itemValue,
        sort: Number(itemForm.sort) || 0,
        status: itemForm.status,
        enabled: itemForm.status === 'ENABLED',
        isDefault: itemForm.isDefault,
        description: itemForm.description
      }

      submitting.value = true
      try {
        if (itemDialogMode.value === 'create') {
          await createDataDictionaryItem(selectedDictionary.value.id, payload)
        } else {
          await updateDataDictionaryItem(selectedDictionary.value.id, itemForm.id, payload)
        }

        showItemDialog.value = false
        await fetchDictionaries()
        alertDialog(itemDialogMode.value === 'create' ? '字典项新增成功' : '字典项更新成功')
      } catch (error) {
        console.error(error)
        alertDialog(extractErrorMessage(error, '保存失败，请稍后重试'))
      } finally {
        submitting.value = false
      }
    }

    const toggleItemStatus = async (item) => {
      if (!selectedDictionary.value) {
        return
      }
      const nextStatus = item.status === 'ENABLED' ? 'DISABLED' : 'ENABLED'

      submitting.value = true
      try {
        await updateDataDictionaryItemStatus(selectedDictionary.value.id, item.id, {
          status: nextStatus,
          enabled: nextStatus === 'ENABLED'
        })
        await fetchDictionaryItems()
      } catch (error) {
        console.error(error)
        alertDialog(extractErrorMessage(error, '状态更新失败'))
      } finally {
        submitting.value = false
      }
    }

    const removeItem = async (item) => {
      if (!selectedDictionary.value) {
        return
      }
      const confirmed = await confirmDialog(`字典项【${item.itemLabel}】将被永久删除。`, {
        title: '删除字典项？',
        confirmText: '删除字典项'
      })
      if (!confirmed) {
        return
      }

      submitting.value = true
      try {
        await deleteDataDictionaryItem(selectedDictionary.value.id, item.id)
        await fetchDictionaries()
        alertDialog('删除成功')
      } catch (error) {
        console.error(error)
        alertDialog(extractErrorMessage(error, '删除失败'))
      } finally {
        submitting.value = false
      }
    }

    onMounted(() => {
      fetchDictionaries()
    })

    return {
      openRowDetail,
      loading,
      itemsLoading,
      submitting,
      dictionaries,
      dictionaryItems,
      selectedDictionaryId,
      selectedDictionary,
      filters,
      pagination,
      pageCount,
      statusFilterOptions,
      statusOptions,
      scopeFilterOptions,
      scopeOptions,
      pageSizeOptions,
      formatDictScope,
      showDictionaryDialog,
      dictionaryDialogMode,
      dictionaryForm,
      showItemDialog,
      itemDialogMode,
      itemForm,
      formatApps,
      goBackHome,
      searchDictionaries,
      resetFilters,
      fetchDictionaries,
      fetchDictionaryItems,
      changePage,
      changePageSize,
      selectDictionary,
      openCreateDictionaryDialog,
      openEditDictionaryDialog,
      closeDictionaryDialog,
      submitDictionaryDialog,
      toggleDictionaryStatus,
      removeDictionary,
      openCreateItemDialog,
      openEditItemDialog,
      closeItemDialog,
      submitItemDialog,
      toggleItemStatus,
      removeItem
    }
  }
}
</script>

<style scoped>
.dict-page {
  width: 100%;
  height: 100%;
  padding: 18px 22px;
  color: var(--theme-text);
  overflow: auto;
}

.panel {
  border-radius: 14px;
  background:
    var(--theme-card-surface);
  border: 1px solid var(--theme-border);
  box-shadow: var(--theme-shadow-xs);
}

.filter-panel,
.table-panel,
.items-panel {
  padding: 14px 16px;
}

.table-panel,
.items-panel {
  margin-top: 12px;
}

.filter-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.field-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
}

.field-item input,
.field-item select,
.field-item textarea {
  width: 100%;
  height: 36px;
  border: none;
  outline: none;
  border-radius: 8px;
  padding: 0 10px;
  color: var(--theme-text);
  background: var(--theme-field-surface);
}

.field-item textarea {
  min-height: 72px;
  height: auto;
  padding: 8px 10px;
  resize: vertical;
}

.field-item input::placeholder,
.field-item textarea::placeholder {
  color: var(--theme-text-muted);
}

.field-item option {
  color: var(--theme-text-muted);
}

.filter-actions,
.toolbar,
.items-head,
.pager {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.filter-actions,
.toolbar,
.pager {
  margin-top: 12px;
}

.toolbar-left,
.toolbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.items-title {
  margin: 0;
  font-size: 18px;
}

.items-subtitle {
  margin: 6px 0 0;
  color: var(--theme-text-muted);
  font-size: 13px;
}

.table-wrap {
  width: 100%;
  overflow-x: auto;
}

.mobile-dict-list,
.mobile-item-list {
  display: none;
}

.mobile-dict-card {
  border-radius: 14px;
  padding: 12px;
  border: 1px solid var(--theme-border);
  background: var(--theme-control-surface);
}

.activeMobileCard {
  border-color: var(--theme-accent-soft);
  background: var(--theme-accent-soft);
}

.mobile-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
}

.mobile-card-title-wrap {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.mobile-card-title {
  font-size: 15px;
  word-break: break-word;
}

.mobile-card-code {
  font-size: 12px;
  color: var(--theme-text-muted);
  word-break: break-all;
}

.mobile-card-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.mobile-card-grid p {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.mobile-card-grid span {
  font-size: 12px;
  color: var(--theme-text-muted);
}

.mobile-card-grid strong {
  font-size: 13px;
  font-weight: 500;
  color: var(--theme-text);
  word-break: break-word;
}

.mobile-card-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 12px;
}

.mobile-empty {
  padding: 24px 12px;
  text-align: center;
  color: var(--theme-text-muted);
}

.dict-table {
  width: 100%;
  min-width: 1080px;
  border-collapse: collapse;
}

.dict-table th,
.dict-table td {
  padding: 10px 8px;
  border-bottom: 1px solid var(--theme-border);
  text-align: left;
  font-size: 13px;
}

.dict-table th {
  color: var(--theme-text-soft);
  font-weight: 600;
}

.activeRow {
  background: var(--theme-accent-soft);
}

.action-col {
  width: 280px;
  white-space: nowrap;
}

.empty-cell {
  text-align: center;
  padding: 28px 8px;
  color: var(--theme-text-muted);
}

.status-tag {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 52px;
  height: 24px;
  border-radius: 999px;
  padding: 0 10px;
  font-size: 12px;
}

.status-tag.on {
  color: var(--theme-success);
  background: var(--theme-success-soft);
}

.status-tag.off {
  color: var(--theme-text);
  background: var(--theme-danger-soft);
}

.pager-left,
.pager-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.pager-left select {
  border: none;
  outline: none;
  border-radius: 8px;
  height: 32px;
  padding: 0 8px;
  color: var(--theme-text);
  background: var(--theme-field-surface);
}

.pager-left option {
  color: var(--theme-text-muted);
}

.dialog-form {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.checkbox-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--theme-text-soft);
}

.ghost-btn,
.action-btn,
.mini-btn {
  border: none;
  border-radius: 8px;
  color: var(--theme-text);
  cursor: pointer;
}

.ghost-btn,
.action-btn {
  min-width: 82px;
  height: 34px;
  padding: 0 12px;
}

.mini-btn {
  min-width: 54px;
  height: 28px;
  padding: 0 8px;
  margin-right: 6px;
  background: var(--theme-control-surface);
}

.mini-btn:last-child {
  margin-right: 0;
}

.ghost-btn {
  background: var(--theme-control-surface);
}

.action-btn {
  background: var(--theme-accent);
}

.danger,
.mini-btn.danger {
  background: var(--theme-danger-soft);
}

.ghost-btn:disabled,
.action-btn:disabled,
.mini-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* Polished glassmorphism layer for the data dictionary workspace. */
.dict-page {
  color: var(--theme-text);
}

.dict-page .filter-panel,
.dict-page .table-panel,
.dict-page .items-panel {
  border: 1px solid var(--theme-border);
  background:
    linear-gradient(180deg, var(--theme-surface-strong), var(--theme-surface)),
    var(--theme-surface);
  box-shadow:
    var(--theme-shadow-md),
    inset 0 1px 0 var(--theme-highlight);
}

.dict-page .filter-panel {
  border-radius: 24px;
}

.dict-page .table-panel,
.dict-page .items-panel {
  padding: 18px;
  border-radius: 22px;
}

.dict-page .items-subtitle {
  color: var(--theme-text-muted);
}

.dict-page .toolbar-right {
  min-height: 34px;
  padding: 0 13px;
  border: 1px solid var(--theme-border);
  border-radius: 999px;
  color: var(--theme-text-soft);
  background: var(--theme-control-surface);
  box-shadow: inset 0 1px 0 var(--theme-highlight-soft);
}

.dict-page .filter-actions {
  justify-content: flex-start;
}

.dict-page .filter-actions .ghost-btn {
  margin-left: 0;
}

.dict-page .field-item {
  color: var(--theme-text-soft);
  font-weight: 600;
}

.dict-page .field-item input,
.dict-page .field-item textarea {
  border: 1px solid var(--theme-border-strong);
  border-radius: 14px;
  color: var(--theme-text);
  background:
    linear-gradient(180deg, var(--theme-highlight-soft), transparent),
    var(--theme-field-surface);
  box-shadow:
    inset 0 1px 0 var(--theme-highlight-soft),
    var(--theme-shadow-xs);
}

.dict-page .field-item input::placeholder,
.dict-page .field-item textarea::placeholder {
  color: var(--theme-text-muted);
}

.dict-page .field-item input:focus,
.dict-page .field-item textarea:focus {
  border-color: var(--theme-accent);
  box-shadow:
    0 0 0 3px var(--theme-focus-ring),
    var(--theme-shadow-sm);
}

.dict-page .toolbar,
.dict-page .items-head,
.dict-page .pager {
  color: var(--theme-text);
}

.dict-page .toolbar {
  margin-top: 0;
  margin-bottom: 14px;
}

.dict-page .table-wrap {
  border-radius: 16px;
  border: 1px solid var(--theme-table-border);
  background:
    linear-gradient(180deg, var(--theme-highlight-soft), transparent 18%),
    radial-gradient(circle at 12% 0%, var(--theme-accent-soft), transparent 30%),
    var(--macos-table-surface);
  box-shadow:
    var(--theme-shadow-md),
    inset 0 1px 0 var(--theme-highlight);
  overflow: auto;
}

.dict-page .dict-table {
  min-width: 1120px;
  border-collapse: separate;
  border-spacing: 0;
  background: transparent;
}

.dict-page .dict-table th,
.dict-page .dict-table td {
  padding: 12px 13px;
  border-bottom: 1px solid var(--macos-table-divider);
  color: var(--theme-table-text);
  font-size: 13px;
  line-height: 1.45;
  text-align: left;
}

.dict-page .dict-table th {
  position: sticky;
  top: 0;
  z-index: 1;
  height: 44px;
  background:
    linear-gradient(180deg, var(--theme-highlight-soft), transparent),
    var(--macos-table-header);
  color: var(--theme-table-head-text);
  font-size: 11px;
  font-weight: 650;
  letter-spacing: 0.015em;
  box-shadow:
    inset 0 1px 0 var(--theme-highlight),
    inset 0 -1px 0 var(--theme-divider);
}

.dict-page .dict-table tbody tr {
  cursor: pointer;
  background: var(--theme-table-row);
  transition:
    background-color 150ms ease,
    box-shadow 150ms ease;
}

.dict-page .dict-table tbody tr:nth-child(even) {
  background: var(--theme-table-row-even);
}

@media (hover: hover) and (pointer: fine) {

.dict-page .dict-table tbody tr:hover {
  background: var(--macos-table-hover);
  box-shadow: inset 3px 0 0 var(--theme-accent);
}
}

.dict-page .dict-table tbody tr.activeRow {
  background:
    linear-gradient(90deg, var(--theme-accent-soft), var(--theme-table-hover));
  box-shadow:
    inset 3px 0 0 var(--macos-system-blue),
    inset 0 1px 0 var(--theme-highlight-soft);
}

.dict-page .dict-table td:first-child,
.dict-page .dict-table td:nth-child(7),
.dict-page .dict-table td:nth-child(8) {
  font-variant-numeric: tabular-nums;
}

.dict-page .dict-table td:first-child {
  color: var(--theme-link);
  font-family: "SFMono-Regular", Consolas, "Liberation Mono", monospace;
  font-size: 13px;
  font-weight: 700;
}

.dict-page .dict-table td:nth-child(2),
.dict-page .dict-table td:nth-child(5),
.dict-page .dict-table td:nth-child(6) {
  color: var(--theme-text);
  font-weight: 700;
}

.dict-page .action-col {
  width: 320px;
  text-align: right;
  white-space: nowrap;
}

.dict-page .action-col .mini-btn,
.dict-page .mini-btn {
  min-width: auto;
  height: 32px;
  margin-right: 6px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid var(--theme-border);
  background:
    linear-gradient(180deg, var(--theme-highlight-soft), transparent),
    var(--theme-control-surface);
  color: var(--theme-text-soft);
  box-shadow: inset 0 1px 0 var(--theme-highlight-soft);
  font-size: 12px;
  font-weight: 600;
}

.dict-page .action-col .mini-btn:first-child {
  border-color: color-mix(in srgb, var(--theme-accent) 34%, var(--theme-border));
  background: var(--theme-accent-soft);
  color: var(--theme-link);
}

@media (hover: hover) and (pointer: fine) {

.dict-page .action-col .mini-btn:not(:disabled):hover, .dict-page .mini-btn:not(:disabled):hover {
  transform: translateY(-1px);
  border-color: color-mix(in srgb, var(--theme-accent) 52%, var(--theme-border));
  background: var(--theme-surface-hover);
}
}

.dict-page .action-col .mini-btn.danger,
.dict-page .mini-btn.danger {
  border-color: color-mix(in srgb, var(--theme-danger) 34%, transparent);
  background: var(--theme-danger-soft);
  color: var(--theme-danger);
}

.dict-page .status-tag {
  height: 27px;
  min-width: 58px;
  padding: 0 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  box-shadow:
    inset 0 1px 0 var(--theme-highlight),
    var(--theme-shadow-xs);
}

.dict-page .status-tag.on {
  border: 1px solid color-mix(in srgb, var(--theme-success) 36%, transparent);
  background: var(--theme-success-soft);
  color: var(--theme-success);
}

.dict-page .status-tag.off {
  border: 1px solid color-mix(in srgb, var(--theme-danger) 34%, transparent);
  background: var(--theme-danger-soft);
  color: var(--theme-danger);
}

.dict-page .dict-table td.empty-cell {
  color: var(--theme-table-empty-text);
  background: var(--theme-table-row-even);
  font-family: inherit;
  font-weight: 500;
}

.dict-page .pager {
  margin-top: 14px;
  padding: 2px 0 0;
}

.dict-page .pager-left,
.dict-page .pager-right {
  min-height: 40px;
}

.dict-page .page-size-select {
  min-width: 118px;
}

.dict-page .ghost-btn,
.dict-page .action-btn {
  min-height: 38px;
  border-radius: 999px;
  font-weight: 600;
}

.dict-page .ghost-btn {
  border: 1px solid var(--theme-border);
  background: var(--theme-control-surface);
  color: var(--theme-text-soft);
  box-shadow:
    inset 0 1px 0 var(--theme-highlight-soft),
    var(--theme-shadow-xs);
}

.dict-page .action-btn {
  border: 1px solid var(--theme-accent-soft);
  background:
    var(--theme-accent);
  color: var(--theme-on-accent);
  box-shadow:
    0 14px 30px var(--theme-highlight-soft),
    inset 0 1px 0 var(--theme-highlight-soft);
}

@media (hover: hover) and (pointer: fine) {

.dict-page .ghost-btn:not(:disabled):hover, .dict-page .action-btn:not(:disabled):hover {
  transform: translateY(-1px);
}
}

.dict-page .checkbox-item {
  color: var(--theme-text-soft);
}

.dict-page .mobile-dict-card {
  border: 1px solid var(--theme-border);
  background: var(--theme-surface-muted);
  box-shadow:
    var(--theme-shadow-sm),
    inset 0 1px 0 var(--theme-highlight-soft);
}

@media (max-width: 980px) {
  .filter-grid {
    grid-template-columns: 1fr 1fr;
  }
}

@media (max-width: 760px) {
  .dict-page {
    padding: 12px;
  }

  .filter-grid {
    grid-template-columns: 1fr;
  }

  .filter-actions,
  .toolbar,
  .pager,
  .items-head {
    align-items: stretch;
  }

  .filter-actions,
  .toolbar-left,
  .toolbar-right,
  .pager-left,
  .pager-right,
  .items-head {
    width: 100%;
  }

  .filter-actions .action-btn,
  .filter-actions .ghost-btn,
  .toolbar-left .action-btn,
  .toolbar-left .ghost-btn,
  .pager-right .ghost-btn {
    flex: 1 1 calc(50% - 4px);
  }

  .desktop-table-wrap,
  .desktop-item-table-wrap {
    display: none;
  }

  .mobile-dict-list,
  .mobile-item-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

}

@media (max-width: 480px) {
  .mobile-card-grid {
    grid-template-columns: 1fr;
  }

  .mobile-card-actions .mini-btn {
    flex: 1 1 calc(50% - 4px);
    min-width: 0;
    margin-right: 0;
  }

  .filter-actions .action-btn,
  .filter-actions .ghost-btn,
  .toolbar-left .action-btn,
  .toolbar-left .ghost-btn,
  .pager-right .ghost-btn {
    flex-basis: 100%;
  }
}
</style>
