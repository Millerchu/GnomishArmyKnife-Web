<template>
  <div class="bills-page standard-app-page">
    <AppPageHeader title="个人账单" @back="router.push('/home')" />

    <section v-if="!showBankCards" class="month-hero">
      <div class="month-switcher">
        <button type="button" aria-label="上个月" @click="shiftMonth(-1)">‹</button>
        <label>
          <span>账单月份</span>
          <input v-model="query.month" type="month" @change="handleSearch" />
        </label>
        <button type="button" aria-label="下个月" @click="shiftMonth(1)">›</button>
      </div>
      <div class="hero-metrics">
        <article><span>本月支出</span><strong>{{ formatCurrency(summary.currentMonthExpense) }}</strong></article>
        <article><span>本月收入</span><strong>{{ formatCurrency(summary.currentMonthIncome) }}</strong></article>
        <article><span>月度结余</span><strong :class="{ negative: summary.currentMonthBalance < 0 }">{{ formatCurrency(summary.currentMonthBalance) }}</strong></article>
      </div>
      <div v-if="query.currency === 'CNY' && selectedYear >= 2020" class="budget-meter">
        <div><span>年度预算</span><b>{{ formatPercent(summary.annualBudgetUsageRate) }} 已使用</b></div>
        <div class="meter-track"><i :class="budgetTone" :style="{ width: `${Math.max(0, Math.min(summary.annualBudgetUsageRate * 100, 100))}%` }"></i></div>
        <div class="budget-meter-footer">
          <small>剩余 {{ formatCurrency(summary.annualBudgetRemaining) }}</small>
          <button type="button" @click="showBudgetManager">管理预算 →</button>
        </div>
      </div>
    </section>

    <div class="ledger-toolbar">
      <nav v-if="!showBankCards" class="view-tabs" aria-label="账单视图">
        <button :class="{ active: activeView === 'detail' }" @click="activeView = 'detail'">明细</button>
        <button :class="{ active: activeView === 'stats' }" @click="activeView = 'stats'">统计</button>
      </nav>
      <button class="soft-button" type="button" :aria-expanded="showBankCards" @click="showBankCards = !showBankCards">
        {{ showBankCards ? '← 返回账单' : '银行卡管理' }}
      </button>
      <button v-if="!showBankCards" class="soft-button" type="button" :disabled="loading" @click="loadBills">{{ loading ? '同步中' : '刷新' }}</button>
    </div>

    <main v-if="!showBankCards" class="workspace">
      <section class="ledger-panel app-card" :class="{ 'mobile-hidden': activeView !== 'detail' }">
        <p v-if="query.travelRecordId" class="field-help">仅显示当前行程关联账单；上方统计为该币种全月汇总。点击重置查看全部。</p>
        <div class="filter-bar">
          <select v-model="query.currency" aria-label="账单币种" @change="handleSearch"><option v-for="code in currencyOptions" :key="code" :value="code">{{ code }}</option></select>
          <div class="search-box"><span>⌕</span><input v-model.trim="query.keyword" placeholder="搜索商户、备注或账户" @keyup.enter="handleSearch" /></div>
          <select v-model="query.billType" @change="handleSearch"><option value="">全部类型</option><option value="EXPENSE">支出</option><option value="INCOME">收入</option></select>
          <select v-model="query.categoryName" @change="handleSearch"><option value="">全部分类</option><option v-for="item in billCategoryOptions" :key="item.value" :value="item.value">{{ item.label }}</option></select>
          <button class="filter-reset" type="button" @click="resetQuery">重置</button>
        </div>

        <div v-if="loading && !pagedBills.length" class="state-box">正在整理账单…</div>
        <div v-else-if="!groupedBills.length" class="state-box"><b>这个月很安静</b><span>没有找到符合条件的账单</span></div>
        <div v-else class="day-groups">
          <section v-for="group in groupedBills" :key="group.date" class="day-group">
            <header><div><strong>{{ formatDay(group.date) }}</strong><span>{{ formatWeekday(group.date) }}</span></div><p>支 {{ formatCurrency(group.expenseCents / 100) }} · 收 {{ formatCurrency(group.incomeCents / 100) }}</p></header>
            <button v-for="item in group.items" :key="item.id" class="bill-row" type="button"
              @click="$event.detail <= 1 && openEditBillDialog(item)"
              @dblclick="!showBillDialog && openEditBillDialog(item)">
              <span class="category-icon" :style="categoryStyle(item.categoryName)">{{ categoryIcon(item.categoryName) }}</span>
              <span class="bill-copy"><b>{{ item.categoryName }}<small v-if="item.sourceType === 'TRAVEL_RECORD'"> · 行程{{ item.sourceEntry === 'REFUND' ? '退款' : '支出' }} ↗</small><small v-else-if="item.sourceType === 'FUEL_RECORD'"> · 油耗支出 ↗</small><small v-else-if="item.sourceType === 'HEALTH_VISIT'"> · 就诊支出 ↗</small><small v-else-if="item.sourceType === 'AI_SUBSCRIPTION'"> · 智订支付{{ item.sourceEntry === 'REFUND' ? '退款' : '' }} ↗</small><small v-else-if="item.amountCents < 0"> · 退款冲减</small></b><small>{{ item.merchantName || item.note || '未填写说明' }}</small></span>
              <span class="bill-meta"><b :class="item.billType === 'EXPENSE' ? 'expense' : 'income'">{{ formatBillAmount(item) }}</b><small>{{ [item.paymentMethod, item.accountName].filter(Boolean).join(' · ') || '未选账户' }}</small></span>
            </button>
          </section>
        </div>
        <footer class="pager"><span>共 {{ total }} 条 · 第 {{ query.pageNo }}/{{ totalPages }} 页</span><div><button :disabled="query.pageNo <= 1 || loading" @click="changePage(-1)">上一页</button><button :disabled="query.pageNo >= totalPages || loading" @click="changePage(1)">下一页</button></div></footer>
      </section>

      <aside class="insight-panel" :class="{ 'mobile-hidden': activeView !== 'stats' }">
        <section class="insight-card app-card comparison-card">
          <div class="section-heading"><div><h2>月度脉搏</h2></div><small>对比上月</small></div>
          <div class="comparison-grid">
            <article><span>支出变化</span><strong :class="changeClass(summary.monthComparison.expenseDifference, true)">{{ formatSignedCurrency(summary.monthComparison.expenseDifference) }}</strong><small>{{ formatChangeRate(summary.monthComparison.expenseChangeRate) }}</small></article>
            <article><span>收入变化</span><strong :class="changeClass(summary.monthComparison.incomeDifference, false)">{{ formatSignedCurrency(summary.monthComparison.incomeDifference) }}</strong><small>{{ formatChangeRate(summary.monthComparison.incomeChangeRate) }}</small></article>
          </div>
        </section>

        <section class="insight-card app-card trend-card">
          <div class="section-heading"><div><h2>每日收支趋势</h2></div><div class="legend"><i></i>支出 <i></i>收入</div></div>
          <div class="chart-wrap">
            <svg viewBox="0 0 640 190" role="img" aria-label="每日收支趋势图" preserveAspectRatio="xMidYMid meet">
              <line v-for="y in [30, 80, 130, 180]" :key="y" x1="12" :y1="y" x2="628" :y2="y" class="grid-line" />
              <polyline v-if="trendPoints.expense" :points="trendPoints.expense" class="trend expense-line" />
              <polyline v-if="trendPoints.income" :points="trendPoints.income" class="trend income-line" />
              <g v-for="point in dailyChartPoints" :key="point.index" class="daily-chart-point" role="button" tabindex="0"
                :aria-label="`${point.index + 1}日，支出 ${formatCurrency(point.expense)}，收入 ${formatCurrency(point.income)}`"
                @pointerenter="activeTrendDay = point.index" @focus="activeTrendDay = point.index" @click="activeTrendDay = point.index"
                @keydown.enter.prevent="activeTrendDay = point.index" @keydown.space.prevent="activeTrendDay = point.index">
                <rect :x="Math.max(0, point.x - point.hitWidth / 2)" y="12" :width="Math.min(640, point.x + point.hitWidth / 2) - Math.max(0, point.x - point.hitWidth / 2)" height="168" fill="transparent" />
                <template v-if="activeTrendDay === point.index">
                  <line :x1="point.x" :x2="point.x" y1="12" y2="180" class="daily-guide" />
                  <circle :cx="point.x" :cy="point.expenseY" r="5" class="daily-expense-dot" />
                  <circle :cx="point.x" :cy="point.incomeY" r="5" class="daily-income-dot" />
                </template>
              </g>
            </svg>
            <p v-if="activeDailyPoint" class="daily-value" aria-live="polite">{{ activeDailyPoint.index + 1 }}日 · 支出 {{ formatCurrency(activeDailyPoint.expense) }} · 收入 {{ formatCurrency(activeDailyPoint.income) }}</p>
            <div class="chart-axis"><span>1日</span><span>{{ midMonthDay }}日</span><span>{{ summary.dailyTrend.length || 31 }}日</span></div>
          </div>
        </section>

        <section class="insight-card app-card">
          <div class="section-heading"><div><h2>分类支出</h2></div><small>{{ categoryDistribution.length }} 类</small></div>
          <div v-if="categoryDistribution.length" class="category-ranking">
            <article v-for="item in categoryDistribution" :key="item.categoryName">
              <span class="category-icon small" :style="categoryStyle(item.categoryName)">{{ categoryIcon(item.categoryName) }}</span>
              <div><p><b>{{ item.categoryName }}</b><span>{{ formatCurrency(item.amount) }}</span></p><div><i :style="{ width: `${Math.max(item.ratio * 100, 3)}%` }"></i></div></div>
              <strong>{{ formatPercent(item.ratio) }}</strong>
            </article>
          </div>
          <div v-else class="mini-empty">本月暂无分类支出</div>
        </section>

        <section v-if="query.currency === 'CNY' && selectedYear >= 2020" class="insight-card app-card budget-card-section">
          <div class="section-heading"><div><h2>{{ selectedYear }} 年预算</h2></div><button class="text-button" @click="openCreateBudgetDialog">＋ 新增</button></div>
          <div v-if="currentYearBudgets.length" class="budget-list">
            <article v-for="item in currentYearBudgets" :key="item.categoryName">
              <div class="budget-item-head"><span><b>{{ item.categoryName }}</b><small> · {{ item.statusText }}</small></span><strong>{{ formatCurrency(item.usedAmount) }} / {{ formatCurrency(item.annualLimit) }}</strong></div>
              <div><i :class="item.statusClass" :style="{ width: `${Math.max(0, Math.min(item.usageRate, 100))}%` }"></i></div>
              <section v-for="detail in budgetDetails.filter(detail => detail.categoryName === item.categoryName)" :key="detail.id" class="budget-detail-row" @dblclick="openRowDetail($event, () => openEditBudgetDialog(detail))">
                <span>{{ detail.budgetName || detail.categoryName }}<small v-if="detail.note"> · {{ detail.note }}</small></span>
                <strong>{{ formatCurrency(detail.annualLimit) }}</strong>
                <button class="text-button" @click="openEditBudgetDialog(detail)">编辑</button>
                <button class="text-button" :disabled="budgetSubmitting" @click="removeBudget(detail)">删除</button>
              </section>
            </article>
          </div>
          <div v-else class="mini-empty">还没有预算，先给消费设一道温柔的边界。</div>
        </section>
      </aside>
    </main>
    <PersonalBankCardManager v-else />

    <button v-if="!showBankCards" class="quick-entry" type="button" @click="openCreateBillDialog"><span>＋</span><b>记一笔</b><small>快速记录收支</small></button>

    <MacDialog v-model="showBillDialog" ref="billEditor" :form-state="{...billForm, amount: amountExpression}" :form-baseline-key="billBaselineKey" :title="billDialogMode === 'create' ? '快速记一笔' : '编辑账单'" width="860px" :close-disabled="submitting" panel-class="personal-bill-dialog" @cancel="closeBillDialog">
      <form id="personal-bill-dialog-form" class="entry-form" @submit.prevent="submitBillDialog(false)">
        <div class="type-tabs"><button type="button" :class="{ active: billForm.billType === 'EXPENSE' }" @click="billForm.billType = 'EXPENSE'">支出</button><button type="button" :class="{ active: billForm.billType === 'INCOME' }" @click="billForm.billType = 'INCOME'; billForm.refund = false">收入</button></div>
        <div class="amount-display"><span>{{ billForm.currency }}</span><input ref="amountInput" v-model="amountExpression" class="amount-input" type="text" inputmode="decimal" aria-label="金额，支持加减计算" placeholder="0" autocomplete="off" maxlength="100" :disabled="submitting" @keydown.enter.prevent="submitBillDialog(false)" /><small v-if="calculatedAmount !== amountExpression">= {{ calculatedAmount }}</small></div>
        <div class="entry-body">
          <div class="category-picker"><button v-for="item in billCategoryOptions" :key="item.value" type="button" :class="{ active: billForm.categoryName === item.value }" @click="billForm.categoryName = item.value"><span :style="categoryStyle(item.value)">{{ categoryIcon(item.value) }}</span><small>{{ item.label }}</small></button></div>
          <div class="number-pad" aria-label="金额键盘"><button v-for="key in keypadKeys" :key="key" type="button" :class="{ operator: ['+','−'].includes(key), done: key === '完成' }" @click="handleKeypad(key)">{{ key }}</button></div>
        </div>
        <p class="field-help">渠道记录如何收付款，资金账户记录钱从哪里出入；例如微信支付 + 招行信用卡。还款和本人账户互转不作为消费或收入重复记录。</p>
        <div class="detail-fields">
          <label v-if="billForm.billType === 'EXPENSE'">记账方式<select v-model="billForm.refund"><option :value="false">付款支出</option><option :value="true">退款冲减（减少支出）</option></select></label>
          <label>币种<select v-model="billForm.currency"><option v-for="code in currencyOptions" :key="code" :value="code">{{ code }}</option></select></label>
          <label><span>日期</span><input v-model="billForm.billDate" type="date" required /></label>
          <BillFundingAccount
            :key="billBaselineKey"
            v-model:bank-card-id="billForm.bankCardId"
            v-model:account-name="billForm.accountName"
            :original-card-id="editingBill?.bankCardId"
            :original-account-name="editingBill?.accountName"
          />
          <label><span>收付款渠道</span><select v-model="billForm.paymentMethod"><option value="">未填写</option><option v-for="item in paymentMethodOptions" :key="item.value" :value="item.value">{{ item.label }}</option></select></label>
          <label><span>交易对方</span><input v-model.trim="billForm.merchantName" maxlength="48" placeholder="消费地点或收入来源" /></label>
          <label class="wide"><span>备注</span><input v-model.trim="billForm.note" maxlength="160" placeholder="补充这笔账的故事" /></label>
        </div>
      </form>
      <template #footer>
        <button v-if="billDialogMode === 'edit'" class="danger-button" :disabled="submitting" @click="removeBill(editingBill)">删除</button>
        <button v-if="billDialogMode === 'create'" class="soft-button" :disabled="submitting" @click="submitBillDialog(true)">保存并再记</button>
        <button class="primary-button" type="submit" form="personal-bill-dialog-form" :disabled="submitting">{{ submitting ? '保存中…' : '保存账单' }}</button>
      </template>
    </MacDialog>

    <MacDialog v-model="showBudgetDialog" :form-state="budgetForm" :title="budgetDialogMode === 'create' ? '新增年度预算' : '编辑年度预算'" width="860px" :close-disabled="budgetSubmitting" panel-class="personal-budget-dialog" @cancel="showBudgetDialog = false">
      <form id="personal-budget-dialog-form" class="budget-form dialog-density-grid dialog-grid-cols-4" @submit.prevent="submitBudgetDialog">
        <label><span>预算年份</span><input v-model.number="budgetForm.year" type="number" min="2020" max="2099" required /></label>
        <label><span>分类</span><select v-model="budgetForm.categoryName" required><option v-for="item in budgetCategoryOptions" :key="item.value" :value="item.value">{{ item.label }}</option></select></label>
        <label><span>预算项目</span><input v-model.trim="budgetForm.budgetName" maxlength="64" placeholder="例如：奶粉 / 托育 / 兴趣班" required /></label>
        <label><span>项目年度额度</span><input v-model.number="budgetForm.annualLimit" type="number" min="0.01" step="0.01" required /></label>
        <label><span>预警比例（0.8 表示 80%）</span><input v-model.number="budgetForm.alertThreshold" type="number" min="0.01" max="1" step="0.01" required /></label>
        <label class="wide"><span>备注</span><input v-model.trim="budgetForm.note" maxlength="120" placeholder="例如：餐饮全年控制在 1.5 万内" /></label>
      </form>
      <template #footer><button v-if="budgetDialogMode === 'edit'" class="danger-button" @click="removeBudget(editingBudget)">删除</button><button class="primary-button" type="submit" form="personal-budget-dialog-form" :disabled="budgetSubmitting">{{ budgetSubmitting ? '保存中…' : '保存预算' }}</button></template>
    </MacDialog>
  </div>
</template>

<script setup>
import {openRowDetail} from '@/utils/rowDetail'
import {unwrapResponse} from '@/utils/unwrapResponse'
import {createLatestRequestGuard} from '@/utils/latestRequestGuard'
import AppPageHeader from '../components/AppPageHeader.vue'
import { computed, nextTick, onMounted, reactive, ref , watch} from 'vue'
import { useRoute, useRouter } from 'vue-router'
import MacDialog from '@/components/MacDialog.vue'
import BillFundingAccount from '@/components/personal-bills/BillFundingAccount.vue'
import PersonalBankCardManager from '@/components/personal-bills/PersonalBankCardManager.vue'
import {alertDialog, confirmDialog} from '@/components/systemDialog'
import { createAnnualBudget, createPersonalBill, deleteAnnualBudget, deletePersonalBill, getPersonalBillSummary, listAnnualBudgets, listPersonalBills, updateAnnualBudget, updatePersonalBill } from '@/api/personalBills'
import { listDataDictionaryOptionsByUsage } from '@/api/dataDictionary'
import { calculateBillAmountCents, formatBillCents, toBillAmountCents } from '@/utils/billAmounts'
import { localToday } from '@/utils/growthRecords'

const router = useRouter()
const route = useRoute()
const currencyOptions = [...new Set(['CNY', 'USD', 'EUR', 'HKD', 'JPY', 'GBP', 'SGD', ...(Intl.supportedValuesOf?.('currency') || [])])]
const initialCurrency = currencyOptions.includes(route.query.currency) ? route.query.currency : 'CNY'
const APP_CODE = 'APP_PERSONAL_BILLS'
const MODULE_CODE = 'PERSONAL_BILLS'
const keypadKeys = ['1','2','3','+','4','5','6','−','7','8','9','⌫','0','.','清空','完成']
const activeView = ref('detail')
const showBankCards = ref(false)
const loading = ref(false)
const submitting = ref(false)
const budgetSubmitting = ref(false)
const pagedBills = ref([])
const total = ref(0)
const billCategoryOptions = ref([])
const budgetCategoryOptions = ref([])
const paymentMethodOptions = ref([])
const showBillDialog = ref(false)
const showBudgetDialog = ref(false)
const billDialogMode = ref('create')
const budgetDialogMode = ref('create')
const editingBill = ref(null)
const editingBudget = ref(null)
const amountExpression = ref('')
const amountInput = ref(null)
const billEditor = ref(null)

const currentMonth = () => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}` }
const today = () => localToday()
const query = reactive({ month: /^\d{4}-(0[1-9]|1[0-2])$/.test(route.query.month || '') ? route.query.month : currentMonth(), currency: initialCurrency, travelRecordId: /^\d+$/.test(route.query.travelRecordId || '') ? route.query.travelRecordId : undefined, billType: '', categoryName: '', keyword: '', pageNo: 1, pageSize: 20 })
const summary = reactive({ currentMonthExpense: 0, currentMonthIncome: 0, currentMonthBalance: 0, currentYearExpense: 0, annualBudgetAmount: 0, annualBudgetUsed: 0, annualBudgetRemaining: 0, annualBudgetUsageRate: 0, monthComparison: {}, dailyTrend: [] })
const categoryDistribution = ref([])
const currentYearBudgets = ref([])
const budgetDetails = ref([])
const billForm = reactive({ refund: false, currency: initialCurrency, billType: 'EXPENSE', categoryName: '', accountName: '', bankCardId: null, paymentMethod: '', merchantName: '', billDate: today(), note: '' })
const budgetForm = reactive({ year: new Date().getFullYear(), categoryName: '', budgetName: '', annualLimit: 0, alertThreshold: 0.8, note: '' })

const normalizeOptions = payload => (Array.isArray(payload) ? payload : []).map(item => ({ value: item.itemValue || item.value || item.itemCode, label: item.itemLabel || item.label || item.itemValue })).filter(item => item.value)
const normalizeBill = item => ({ currency: item.currency || 'CNY', sourceType: item.sourceType, sourceId: item.sourceId, sourceEntry: item.sourceEntry, id: item.id, billType: item.billType || 'EXPENSE', categoryName: item.categoryName || '', amountCents: toBillAmountCents(item.amount), accountName: item.accountName || '', bankCardId: item.bankCardId == null ? null : String(item.bankCardId), paymentMethod: item.paymentMethod || '', merchantName: item.merchantName || '', billDate: item.billDate || '', note: item.note || '' })
const selectedYear = computed(() => Number(query.month.slice(0, 4)))
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)))
const groupedBills = computed(() => {
  const groups = new Map()
  pagedBills.value.forEach(item => {
    if (!groups.has(item.billDate)) groups.set(item.billDate, { date: item.billDate, expenseCents: 0, incomeCents: 0, items: [] })
    const group = groups.get(item.billDate)
    group.items.push(item)
    group[item.billType === 'EXPENSE' ? 'expenseCents' : 'incomeCents'] += item.amountCents
  })
  return [...groups.values()]
})
// 完整校验表达式后再计算，避免粘贴非法内容时静默截取部分金额。
const normalizedAmountExpression = computed(() => amountExpression.value.replace(/-/g, '−').replace(/\s/g, ''))
const calculatedAmountCents = computed(() => calculateBillAmountCents(normalizedAmountExpression.value))
const calculatedAmount = computed(() => {
  const cents = calculatedAmountCents.value
  if (cents === null) return '请输入完整金额'
  return Number.isFinite(cents) ? formatBillCents(cents) : '金额过大'
})
const activeTrendDay = ref(null)
const trendPoints = computed(() => {
  const rows = summary.dailyTrend || []; if (!rows.length) return { expense: '', income: '' }
  const values = rows.flatMap(item => [Number(item.expense), Number(item.income)])
  const min = Math.min(0, ...values); const max = Math.max(1, ...values)
  const points = key => rows.map((item, index) => `${rows.length === 1 ? 320 : 12 + index * 616 / (rows.length - 1)},${180 - (Number(item[key]) - min) / (max - min) * 150}`).join(' ')
  return { expense: points('expense'), income: points('income') }
})
const dailyChartPoints = computed(() => {
  const rows = summary.dailyTrend || []
  if (!rows.length) return []
  const values = rows.flatMap(item => [Number(item.expense), Number(item.income)])
  const min = Math.min(0, ...values), max = Math.max(1, ...values)
  const y = value => 180 - (Number(value) - min) / (max - min) * 150
  const hitWidth = 616 / Math.max(rows.length - 1, 1)
  return rows.map((row, index) => ({index, x: rows.length === 1 ? 320 : 12 + index * hitWidth, hitWidth, expense: row.expense, income: row.income, expenseY: y(row.expense), incomeY: y(row.income)}))
})
const activeDailyPoint = computed(() => dailyChartPoints.value.find(point => point.index === activeTrendDay.value))
watch(() => query.month, () => { activeTrendDay.value = null })
const midMonthDay = computed(() => Math.ceil((summary.dailyTrend?.length || 31) / 2))
const budgetTone = computed(() => summary.annualBudgetUsageRate >= 1 ? 'danger' : summary.annualBudgetUsageRate >= 0.8 ? 'warning' : 'safe')

async function loadDictionaries() {
  const requestOption = bizFieldCode => listDataDictionaryOptionsByUsage({ appCode: APP_CODE, moduleCode: MODULE_CODE, bizFieldCode })
  const [bill, budget, payment] = await Promise.all([requestOption('categoryName'), requestOption('budgetCategoryName'), requestOption('paymentMethod')])
  billCategoryOptions.value = normalizeOptions(unwrapResponse(bill)); budgetCategoryOptions.value = normalizeOptions(unwrapResponse(budget)); paymentMethodOptions.value = normalizeOptions(unwrapResponse(payment))
}
const billRequests = createLatestRequestGuard()
async function loadBills() {
  const isCurrent = billRequests.start()
  loading.value = true
  try {
    const [billsResponse, budgetsResponse, summaryResponse] = await Promise.all([
      listPersonalBills({ ...query, billType: query.billType || undefined, categoryName: query.categoryName || undefined, keyword: query.keyword || undefined }),
      listAnnualBudgets({ year: selectedYear.value }), getPersonalBillSummary({ month: query.month, year: selectedYear.value, currency: query.currency })
    ])
    if (!isCurrent()) return
    const bills = unwrapResponse(billsResponse) || {}
    const payload = unwrapResponse(summaryResponse) || {}
    const budgets = unwrapResponse(budgetsResponse) || []
    pagedBills.value = (bills.list || bills.records || bills.rows || []).map(normalizeBill); total.value = Number(bills.total || 0)
    Object.assign(summary, payload, { monthComparison: payload.monthComparison || {}, dailyTrend: payload.dailyTrend || [] })
    categoryDistribution.value = payload.categoryDistribution || []; currentYearBudgets.value = payload.budgetProgressList || []
    budgetDetails.value = budgets
  } catch (error) {
    if (isCurrent()) alertDialog(error?.response?.data?.message || '加载个人账单失败')
  } finally {
    if (isCurrent()) loading.value = false
  }
}
function handleSearch() { query.pageNo = 1; loadBills() }
function resetQuery() { query.travelRecordId = undefined; router.replace({ query: {} }); query.billType = ''; query.categoryName = ''; query.keyword = ''; query.pageNo = 1; loadBills() }
function changePage(offset) { query.pageNo += offset; loadBills() }
function shiftMonth(offset) { const [year, month] = query.month.split('-').map(Number); const next = new Date(year, month - 1 + offset, 1); query.month = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`; handleSearch() }
const billBaselineKey = ref(0)
function resetBillForm() { Object.assign(billForm, { refund: false, currency: query.currency, billType: 'EXPENSE', categoryName: billCategoryOptions.value[0]?.value || '', accountName: '', bankCardId: null, paymentMethod: '', merchantName: '', billDate: today(), note: '' }); amountExpression.value = '' }
function showBillEditor() {
  billBaselineKey.value += 1
  showBillDialog.value = true
  nextTick(() => amountInput.value?.focus())
}
function openCreateBillDialog() {
  if (submitting.value) return
  billDialogMode.value = 'create'
  editingBill.value = null
  resetBillForm()
  showBillEditor()
}
function openEditBillDialog(item) {
  const sourceRoutes = { AI_SUBSCRIPTION: '/ai-subscriptions', TRAVEL_RECORD: '/travel-record', FUEL_RECORD: '/fuel-stats', HEALTH_VISIT: '/health' }
  if (sourceRoutes[item.sourceType] && item.sourceId) {
    router.push({ path: sourceRoutes[item.sourceType], query: { recordId: String(item.sourceId) } })
    return
  }
  if (submitting.value) return
  billDialogMode.value = 'edit'
  editingBill.value = item
  const {currency, billType, categoryName, amountCents, accountName, bankCardId, paymentMethod, merchantName, billDate, note} = item
  Object.assign(billForm, {currency, billType, categoryName, accountName, bankCardId, paymentMethod, merchantName, billDate, note, refund: billType === 'EXPENSE' && amountCents < 0})
  amountExpression.value = formatBillCents(Math.abs(amountCents))
  showBillEditor()
}
function closeBillDialog() { if (!submitting.value) showBillDialog.value = false }
function handleKeypad(key) {
  if (submitting.value) return
  amountExpression.value = normalizedAmountExpression.value
  if (key === '完成') { submitBillDialog(false); return }
  if (key === '清空') { amountExpression.value = ''; return }
  if (key === '⌫') { amountExpression.value = amountExpression.value.slice(0, -1); return }
  const last = amountExpression.value.slice(-1)
  if (['+','−'].includes(key)) { if (amountExpression.value && !['+','−'].includes(last)) amountExpression.value += key; return }
  const currentPart = amountExpression.value.split(/[+−]/).pop()
  if (key === '.' && currentPart.includes('.')) return
  amountExpression.value += key
}
async function submitBillDialog(keepOpen) {
  if (submitting.value) return
  const amountCents = calculatedAmountCents.value
  if (!Number.isFinite(amountCents)) return void alertDialog('请输入有效金额或完整的加减算式')
  if (!billForm.categoryName) return void alertDialog('请选择分类')
  if (amountCents <= 0) return void alertDialog('请输入大于 0 的金额')
  if (!billForm.billDate) return void alertDialog('请选择日期')
  submitting.value = true
  try {
    const payload = { ...billForm, amount: amountCents / 100, accountName: billForm.accountName.trim() }
    if (billDialogMode.value === 'create') await createPersonalBill(payload); else await updatePersonalBill(editingBill.value.id, payload)
    await loadBills()
    if (keepOpen && billDialogMode.value === 'create') { resetBillForm(); billBaselineKey.value += 1; nextTick(() => amountInput.value?.focus()) } else showBillDialog.value = false
  } catch (error) { alertDialog(error?.response?.data?.message || '保存账单失败') } finally { submitting.value = false }
}
async function removeBill(item) { if (!item || submitting.value || !await confirmDialog('这笔账单将被永久删除。', { title: '删除账单？', confirmText: '删除账单' })) return; submitting.value = true; try { await deletePersonalBill(item.id); showBillDialog.value = false; await loadBills() } catch (error) { alertDialog(error?.response?.data?.message || '删除账单失败') } finally { submitting.value = false } }
function openCreateBudgetDialog() { budgetDialogMode.value = 'create'; editingBudget.value = null; Object.assign(budgetForm, { year: selectedYear.value, categoryName: budgetCategoryOptions.value[0]?.value || '', budgetName: '', annualLimit: 0, alertThreshold: 0.8, note: '' }); showBudgetDialog.value = true }
function showBudgetManager() { activeView.value = 'stats'; window.requestAnimationFrame(() => document.querySelector('.budget-card-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' })) }
function openEditBudgetDialog(item) { budgetDialogMode.value = 'edit'; editingBudget.value = item; Object.assign(budgetForm, { year: item.year || selectedYear.value, categoryName: item.categoryName, budgetName: item.budgetName || item.categoryName, annualLimit: item.annualLimit, alertThreshold: item.alertThreshold, note: item.note || '' }); showBudgetDialog.value = true }
async function submitBudgetDialog() { budgetSubmitting.value = true; try { const payload = { ...budgetForm }; if (budgetDialogMode.value === 'create') await createAnnualBudget(payload); else await updateAnnualBudget(editingBudget.value.id, payload); showBudgetDialog.value = false; await loadBills() } catch (error) { alertDialog(error?.response?.data?.message || '保存预算失败') } finally { budgetSubmitting.value = false } }
async function removeBudget(item) { if (!item || budgetSubmitting.value || !await confirmDialog('这项年度预算将被永久删除。', { title: '删除预算？', confirmText: '删除预算' })) return; budgetSubmitting.value = true; try { await deleteAnnualBudget(item.id); showBudgetDialog.value = false; await loadBills() } catch (error) { alertDialog(error?.response?.data?.message || '删除预算失败') } finally { budgetSubmitting.value = false } }

const formatCurrency = value => new Intl.NumberFormat('zh-CN', { style: 'currency', currency: query.currency }).format(Number(value || 0))
const formatBillAmount = item => {
  const cashFlow = item.amountCents * (item.billType === 'EXPENSE' ? -1 : 1)
  return `${cashFlow > 0 ? '+' : cashFlow < 0 ? '−' : ''}${formatBillCents(Math.abs(cashFlow))}`
}
const formatSignedCurrency = value => `${Number(value || 0) > 0 ? '+' : ''}${formatCurrency(value)}`
const formatPercent = value => `${Math.round(Number(value || 0) * 100)}%`
const formatChangeRate = value => Number(value || 0) === 0 ? '暂无有效基数' : `${Number(value) > 0 ? '+' : ''}${(Number(value) * 100).toFixed(1)}%`
const formatDay = value => `${Number(value.slice(5, 7))}月${Number(value.slice(8, 10))}日`
const formatWeekday = value => ['星期日','星期一','星期二','星期三','星期四','星期五','星期六'][new Date(`${value}T00:00:00`).getDay()]
const changeClass = (value, inverse) => Number(value) === 0 ? '' : ((Number(value) > 0) === inverse ? 'bad-change' : 'good-change')
const categoryIcon = name => ({ 餐饮:'餐', 交通:'行', 购物:'购', 数码:'数', 住房:'住', 工资:'薪', 医疗:'医', 娱乐:'乐', 人情社交:'友', 退款:'退' }[name] || String(name || '账').slice(0, 1))
const categoryStyle = name => { const hue = [...String(name)].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 280 + 20; return { '--category-hue': hue } }

onMounted(async () => { try { await loadDictionaries(); resetBillForm(); await loadBills() } catch (error) { alertDialog(error?.response?.data?.message || '初始化个人账单失败') } })
</script>

<style scoped>
.field-help{font-size:12px;color:var(--theme-text-muted);line-height:1.7}.budget-detail-row{display:flex;align-items:center;gap:8px;padding:10px 0;border-bottom:1px solid var(--theme-divider);font-size:12px;flex-wrap:wrap}.budget-detail-row>span{flex:1;min-width:100px;overflow-wrap:anywhere}
.bills-page{--ink:var(--theme-text);--muted:var(--theme-text-muted);--line:var(--theme-divider);--blue:var(--theme-accent);--cyan:#20b8d6;width:100%;height:100%;min-height:0;overflow-x:hidden;overflow-y:auto;overscroll-behavior-y:contain;-webkit-overflow-scrolling:touch;padding:28px clamp(18px,4vw,58px) 110px;color:var(--ink);background:transparent;font-family:var(--theme-font-sans)}.section-heading span{margin:0 0 2px;color:var(--theme-text-muted);font-size:10px;font-weight:600;letter-spacing:.18em}.soft-button,.filter-reset,.text-button,.pager button{border:0;cursor:pointer}.soft-button{margin-left:auto;padding:10px 17px;border-radius:12px;background:var(--theme-control-surface);color:var(--theme-text-soft);font-weight:700}.month-hero{margin:22px auto 18px;padding:24px 28px;display:grid;grid-template-columns:minmax(220px,.8fr) 2fr minmax(230px,.9fr);gap:28px;align-items:center;color:var(--theme-text);border:1px solid var(--theme-border);border-radius:28px;background:var(--theme-card-surface);box-shadow:var(--theme-shadow-xs);overflow:hidden;position:relative}.month-switcher{display:flex;align-items:center;gap:8px}.month-switcher button{border:0;background:var(--theme-control-surface);color:var(--theme-text);width:34px;height:46px;border-radius:12px;font-size:24px}.month-switcher label{display:flex;flex-direction:column}.month-switcher label span{font-size:11px;color:var(--theme-text-muted)}.month-switcher input{width:128px;border:0;background:transparent;color:var(--theme-text);font:700 20px inherit;min-width:158px}.hero-metrics{display:grid;grid-template-columns:repeat(3,1fr)}.hero-metrics article{padding:4px 24px;border-left:1px solid var(--theme-border)}.hero-metrics span,.budget-meter span{display:block;font-size:12px;color:var(--theme-text-muted)}.hero-metrics strong{display:block;margin-top:5px;font-size:clamp(20px,2vw,31px);letter-spacing:-.05em}.negative{color:var(--theme-danger)}.budget-meter>div:first-child{display:flex;justify-content:space-between}.budget-meter b{font-size:12px}.meter-track,.budget-list article>div{height:7px;margin:10px 0 7px;background:var(--theme-surface-raised);border-radius:99px;overflow:hidden}.meter-track i,.budget-list i{display:block;height:100%;border-radius:inherit;background:var(--theme-success)}.meter-track i.warning,.budget-list i.warning{background:var(--theme-danger)}.meter-track i.danger,.budget-list i.danger{background:var(--theme-danger)}.budget-meter small{color:var(--theme-text-muted)}.view-tabs{margin:0;display:flex;gap:8px}.view-tabs button{border:0;border-radius:12px;background:transparent;padding:10px 18px;color:var(--theme-text-muted);font-weight:600;font-size:15px}.view-tabs button.active{background:var(--theme-surface-raised);color:var(--blue);box-shadow:var(--theme-shadow-xs)}.workspace{margin:auto;display:grid;grid-template-columns:minmax(560px,1.35fr) minmax(390px,.85fr);gap:18px;align-items:start}.ledger-panel,.insight-card{border:1px solid var(--theme-border);background:var(--theme-surface);box-shadow:var(--theme-shadow-sm)}.ledger-panel{border-radius:24px;overflow:hidden}.filter-bar{padding:14px;display:grid;grid-template-columns:80px minmax(150px,1fr) 90px 100px auto;gap:8px;border-bottom:1px solid var(--line)}.search-box{display:flex;align-items:center;gap:8px;background:var(--theme-field-surface);border-radius:12px;padding:0 12px}.search-box input,.filter-bar select{min-width:0;border:0;outline:0;background:transparent;color:var(--ink);height:38px}.filter-bar select{padding:0 10px;border-radius:12px;background:var(--theme-field-surface)}.filter-reset{background:transparent;color:var(--theme-text-muted)}.day-group>header{padding:16px 20px 10px;display:flex;justify-content:space-between;align-items:end}.day-group>header div{display:flex;gap:8px;align-items:baseline}.day-group>header strong{font-size:16px}.day-group>header span,.day-group>header p{font-size:11px;color:var(--theme-text-muted);margin:0}.bill-row{width:100%;padding:13px 20px;display:flex;align-items:center;gap:13px;border:0;border-top:1px solid var(--theme-divider);background:transparent;text-align:left;color:var(--ink);cursor:pointer;transition:.2s}@media (hover: hover) and (pointer: fine){.bill-row:hover{background:var(--theme-surface-hover)}}.category-icon{--category-hue:210;flex:none;width:43px;height:43px;border-radius:14px;display:grid;place-items:center;background:hsl(var(--category-hue) 68% var(--theme-category-bg-lightness) / var(--theme-category-bg-alpha));color:hsl(var(--category-hue) 68% var(--theme-category-fg-lightness));font-weight:600}.category-icon.small{width:34px;height:34px;border-radius:11px}.bill-copy,.bill-meta{display:flex;flex-direction:column;gap:3px}.bill-copy{min-width:0;flex:1}.bill-copy small,.bill-meta small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--theme-text-muted);font-size:11px}.bill-meta{text-align:right}.bill-meta b{font-size:17px}.expense{color:var(--theme-text)}.income,.good-change{color:var(--theme-success)}.bad-change{color:var(--theme-danger)}.pager{padding:16px 20px;display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--line);font-size:12px;color:var(--theme-text-muted)}.pager button{padding:8px 12px;border-radius:9px;background:var(--theme-control-surface);color:var(--theme-text-soft);margin-left:6px}.insight-panel{display:grid;gap:14px}.insight-card{padding:20px;border-radius:22px}.section-heading{display:flex;justify-content:space-between;align-items:center;margin-bottom:17px}.section-heading h2{margin:0;font-size:17px}.section-heading small,.legend{color:var(--theme-text-muted);font-size:11px}.comparison-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.comparison-grid article{padding:14px;background:var(--theme-surface-muted);border-radius:15px}.comparison-grid span,.comparison-grid small{display:block;color:var(--theme-text-muted);font-size:11px}.comparison-grid strong{display:block;margin:5px 0 2px;font-size:18px}.chart-wrap svg{width:100%;height:175px;overflow:visible}.grid-line{stroke:var(--theme-chart-grid);stroke-width:1}.trend{fill:none;stroke-width:4;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke}.expense-line{stroke:var(--theme-link)}.income-line{stroke:var(--theme-success)}.legend{display:flex;align-items:center;gap:4px}.legend i{width:8px;height:8px;border-radius:50%;background:var(--theme-accent)}.legend i:nth-child(2){background:var(--theme-success);margin-left:7px}.chart-axis{display:flex;justify-content:space-between;color:var(--theme-chart-axis);font-size:10px}.category-ranking{display:grid;gap:13px}.category-ranking article{display:grid;grid-template-columns:auto 1fr auto;gap:10px;align-items:center}.category-ranking article>div p{display:flex;justify-content:space-between;margin:0 0 6px;font-size:12px}.category-ranking article>div p span{color:var(--theme-text-muted)}.category-ranking article>div>div{height:5px;background:var(--theme-divider);border-radius:9px;overflow:hidden}.category-ranking article>div>div i{display:block;height:100%;border-radius:9px;background:var(--theme-card-surface-muted)}.category-ranking article>strong{font-size:11px;color:var(--theme-text-muted)}.budget-list{display:grid;gap:14px}.budget-list article button{width:100%;padding:0;border:0;background:transparent;display:flex;justify-content:space-between;text-align:left;color:var(--ink);cursor:pointer}.budget-list article button span{display:flex;flex-direction:column}.budget-list small{color:var(--theme-text-muted)}.budget-list strong{font-size:11px}.budget-list article>div{background:var(--theme-divider);margin:8px 0 0}.text-button{background:transparent;color:var(--blue);font-weight:600}.mini-empty,.state-box{padding:30px;text-align:center;color:var(--theme-text-muted)}.state-box{min-height:260px;display:grid;place-content:center;gap:5px}.quick-entry{position:fixed;z-index:20;right:clamp(22px,4vw,60px);bottom:28px;width:190px;padding:11px 18px 11px 12px;display:grid;grid-template-columns:44px 1fr;text-align:left;border:1px solid var(--theme-border);border-radius:22px;background:var(--theme-popover-surface);color:var(--ink);box-shadow:var(--theme-shadow-md);cursor:pointer}.quick-entry>span{grid-row:1/3;width:42px;height:42px;display:grid;place-items:center;border-radius:14px;background:var(--theme-accent);color:var(--theme-on-accent);font-size:25px}.quick-entry b{align-self:end}.quick-entry small{color:var(--theme-text-muted)}.type-tabs{display:flex;gap:8px}.type-tabs button{flex:1;padding:11px;border:0;border-radius:12px;background:var(--theme-control-surface);color:var(--theme-text-muted);font-weight:600}.type-tabs button.active{background:var(--theme-accent-soft);color:var(--theme-link)}.amount-display{min-height:92px;margin:14px 0;padding:16px 20px;display:flex;align-items:center;gap:8px;border-radius:18px;background:var(--theme-card-surface);color:var(--theme-text)}.amount-display span{font-size:24px}.amount-display .amount-input{flex:1;min-width:0;width:100%;border:0;border-radius:6px;padding:4px;background:transparent;color:inherit;font-size:36px;font-weight:700;font-family:inherit;letter-spacing:-.04em;box-shadow:none}.amount-display .amount-input::placeholder{color:inherit;opacity:.75}.amount-display .amount-input:focus-visible{outline:2px solid var(--theme-accent);outline-offset:3px}.amount-display small{flex-shrink:0}.amount-display small{margin-left:auto;color:var(--theme-text-muted)}.entry-body{display:grid;grid-template-columns:1fr 280px;gap:14px}.category-picker{max-height:290px;overflow:auto;display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.category-picker button{padding:8px 3px;border:1px solid transparent;border-radius:13px;background:var(--theme-control-surface);color:var(--theme-text-soft)}.category-picker button.active{border-color:var(--theme-accent);background:var(--theme-accent-soft);color:var(--theme-link)}.category-picker button span{width:35px;height:35px;margin:auto;display:grid;place-items:center;border-radius:11px;background:hsl(var(--category-hue) 68% var(--theme-category-bg-lightness) / var(--theme-category-bg-alpha));color:hsl(var(--category-hue) 68% var(--theme-category-fg-lightness));font-weight:600}.category-picker small{display:block;margin-top:4px}.number-pad{display:grid;grid-template-columns:repeat(4,1fr);gap:7px}.number-pad button{min-height:52px;border:0;border-radius:13px;background:var(--theme-control-surface);color:var(--theme-text);font-size:18px;font-weight:600}.number-pad button.operator{color:var(--theme-link);background:var(--theme-accent-soft)}.number-pad button.done{background:var(--theme-accent);color:var(--theme-on-accent)}.detail-fields,.budget-form{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}.detail-fields label,.budget-form label{display:flex;flex-direction:column;gap:5px;color:var(--theme-text-muted);font-size:11px}.detail-fields .wide,.budget-form .wide{grid-column:1/-1}.detail-fields input,.detail-fields select,.budget-form input,.budget-form select{height:38px;border:1px solid var(--theme-border-strong);border-radius:10px;padding:0 11px;background:var(--theme-field-surface);color:var(--ink)}.primary-button,.danger-button{border:0;border-radius:11px;padding:10px 16px;font-weight:600}.primary-button{background:var(--theme-accent);color:var(--theme-on-accent)}.danger-button{margin-right:auto;background:var(--theme-danger-soft);color:var(--theme-danger)}
.budget-meter-footer{display:flex;align-items:center;justify-content:space-between}.budget-meter-footer button{position:relative;z-index:1;border:0;background:transparent;color:var(--theme-link);font-size:12px;font-weight:600;cursor:pointer}.budget-list article>.budget-item-head{height:auto;margin:0;background:transparent;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;overflow:visible}.budget-item-head>button{min-width:0}.budget-item-actions{display:flex;gap:5px}.budget-list .budget-item-actions button{width:auto;padding:5px 8px;border:1px solid var(--theme-border);border-radius:8px;color:var(--theme-link);font-size:11px}.budget-list .budget-item-actions button.delete{border-color:color-mix(in srgb,var(--theme-danger) 34%,transparent);color:var(--theme-danger)}.budget-list article>.budget-item-head+div{height:7px;margin:8px 0 0;background:var(--theme-divider);border-radius:99px;overflow:hidden}
.detail-fields{grid-template-columns:repeat(3,minmax(0,1fr))}
@media(min-width:901px){.view-tabs{display:none}}
@media(max-width:1100px){.month-hero{grid-template-columns:1fr 2fr}.budget-meter{grid-column:1/-1}.workspace{grid-template-columns:minmax(460px,1.2fr) minmax(330px,.8fr)}}
@media(max-width:900px){.bills-page{padding:18px 14px 100px}.month-hero{margin-top:16px;padding:20px;grid-template-columns:1fr;border-radius:24px}.hero-metrics article{padding:4px 11px}.hero-metrics article:first-child{border-left:0}.hero-metrics strong{font-size:20px}.budget-meter{grid-column:auto}.workspace{display:block}.mobile-hidden{display:none}.insight-panel{gap:12px}.filter-bar{grid-template-columns:1fr 1fr}.search-box{grid-column:1/-1}.ledger-panel{border-radius:20px}.quick-entry{left:20px;right:20px;bottom:18px;width:auto}.entry-body{grid-template-columns:1fr}.category-picker{max-height:180px}.number-pad{order:-1}.personal-bill-dialog{max-height:92vh}.detail-fields{grid-template-columns:1fr}.detail-fields .wide{grid-column:auto}}
@media(max-width:520px){.month-switcher{justify-content:center}.hero-metrics{gap:0}.hero-metrics span{font-size:10px}.hero-metrics strong{font-size:16px}.filter-bar{grid-template-columns:1fr}.search-box{grid-column:auto}.bill-row{padding:12px}.bill-meta small{max-width:80px}.category-picker{grid-template-columns:repeat(3,1fr)}.comparison-grid{grid-template-columns:1fr}.detail-fields,.budget-form{grid-template-columns:1fr}.budget-form .wide{grid-column:auto}}
@media(max-height:640px) and (orientation:landscape){.bills-page{padding:10px 14px 84px}.month-hero{margin:12px auto;padding:15px 18px;grid-template-columns:minmax(180px,.8fr) 2fr;gap:14px;border-radius:20px}.budget-meter{grid-column:1/-1}.hero-metrics strong{font-size:19px}.view-tabs{display:flex;margin-bottom:9px}.workspace{display:block}.mobile-hidden{display:none}.filter-bar{grid-template-columns:minmax(180px,1fr) 110px 120px auto}.insight-panel{grid-template-columns:repeat(2,minmax(0,1fr));align-items:start}.quick-entry{right:16px;bottom:12px}.entry-body{grid-template-columns:1fr 260px}.category-picker{max-height:180px}.number-pad button{min-height:44px}.amount-display{min-height:68px;margin:8px 0;padding:10px 16px}.detail-fields{margin-top:9px}}
@media(min-width:521px) and (max-width:900px){.detail-fields{grid-template-columns:repeat(2,minmax(0,1fr))}}

.ledger-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 14px; }

.daily-chart-point{cursor:crosshair;outline:none}.daily-chart-point:focus-visible rect{stroke:var(--theme-accent);stroke-width:2;fill:var(--theme-accent-soft)}.daily-guide{stroke:var(--theme-chart-grid);stroke-dasharray:3 3;pointer-events:none}.daily-expense-dot{fill:var(--theme-chart-primary);stroke:var(--theme-chart-point-stroke);stroke-width:2;pointer-events:none}.daily-income-dot{fill:var(--theme-success);stroke:var(--theme-chart-point-stroke);stroke-width:2;pointer-events:none}.daily-value{margin:4px 0 10px;padding:8px 12px;border-radius:10px;background:var(--theme-card-surface-muted);color:var(--theme-text);font-size:13px;font-variant-numeric:tabular-nums}.chart-wrap svg{height:auto;aspect-ratio:640/190}
</style>
