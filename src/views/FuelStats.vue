<template>
  <div class="fuel-page standard-app-page">
    <AppPageHeader title="油耗统计" @back="goBack">
      <span v-if="aggregateEnergy">平均{{ aggregateEnergy.consumption }} <FuelMetric :value="summary.averageConsumption || null" :unit="aggregateEnergy.consumptionUnit" /></span>
      <span>本月实付 <FuelMetric :value="summary.currentMonthAmount" prefix="¥" /></span>
    </AppPageHeader>

    <section class="headline-panel app-card">
      <article class="headline-card">
        <div class="headline-copy">
          <div class="headline-topline">
            <span class="headline-label">最新{{ headlineEnergy.consumption }}</span>
            <div v-if="consumptionVehicleOptions.length" class="headline-switches">
              <button
                v-for="vehicleName in consumptionVehicleOptions"
                :key="vehicleName"
                type="button"
                class="headline-switch-btn"
                :class="{ active: vehicleName === activeConsumptionVehicleName }"
                @click="switchConsumptionVehicle(vehicleName)"
              >
                {{ vehicleName }}
              </button>
            </div>
          </div>

          <div class="headline-main">
            <div class="headline-metric-row">
              <strong class="headline-value"><FuelMetric :value="latestConsumptionRecord?.fuelConsumption" :unit="getFuelDisplay(latestConsumptionRecord?.fuelType).consumptionUnit" /></strong>
              <span
                v-if="headlineConsumptionDelta"
                class="headline-delta"
                :class="headlineConsumptionDelta.tone"
              >
                {{ headlineConsumptionDelta.text }}
              </span>
            </div>
            <p class="headline-meta">
              {{ latestConsumptionRecord?.vehicleName || '暂无车辆' }}
              <span v-if="latestConsumptionRecord?.fuelDate"> · {{ latestConsumptionRecord.fuelDate }}</span>
              <span v-if="latestConsumptionRecord?.consumptionDistanceKm > 0"> · 周期里程 <FuelMetric :value="latestConsumptionRecord.consumptionDistanceKm" :precision="1" unit="km" /></span>
            </p>
          </div>

          <div class="headline-actions">
            <button
              type="button"
              class="headline-create-btn"
              :disabled="loading || submitting"
              @click="openCreateDialog"
            >
              <span class="headline-create-icon" aria-hidden="true">＋</span>
              <span>新增{{ headlineEnergy.consumption }}</span>
            </button>
            <button
              type="button"
              class="headline-secondary-btn"
              :disabled="submitting"
              @click="openVehicleDialog"
            >
              车辆管理
            </button>
          </div>
        </div>
        <div class="headline-stats">
          <div class="headline-stat">
            <span>最新实付</span>
            <strong><FuelMetric :value="latestConsumptionRecord?.discountedAmount" prefix="¥" /></strong>
          </div>
          <div class="headline-stat">
            <span>周期{{ headlineEnergy.volume }}</span>
            <strong><FuelMetric :value="latestConsumptionRecord?.consumptionFuelVolume || null" :unit="getFuelDisplay(latestConsumptionRecord?.fuelType).unit" /></strong>
          </div>
          <div class="headline-stat">
            <span>车辆均值</span>
            <strong><FuelMetric :value="activeVehicleAverageConsumption || null" :unit="headlineEnergy.consumptionUnit" /></strong>
          </div>
          <div class="headline-stat">
            <span>每公里{{ headlineEnergy.cost }}</span>
            <strong><FuelMetric :value="latestConsumptionRecord?.costPerKm" :precision="3" unit="元/km" /></strong>
          </div>
        </div>
      </article>
    </section>

    <section class="price-panel app-card">
      <div class="price-layout">
        <div class="price-info">
          <div class="panel-head price-panel-head">
            <div>
              <h2 class="panel-title">最新油价</h2>
              <p class="panel-tip">选择地区后手动查询，避免自动消耗每日接口次数。</p>
            </div>
            <div class="price-head-actions">
              <label class="price-region-picker">
                <span>地区</span>
                <select
                  v-model="selectedFuelPriceRegion"
                  :disabled="fuelPriceLoading"
                  aria-label="选择油价地区"
                  @change="handleFuelPriceRegionChange"
                >
                  <option v-for="region in fuelPriceRegionOptions" :key="region" :value="region">
                    {{ region }}
                  </option>
                </select>
              </label>
              <button
                type="button"
                class="price-refresh-btn"
                :disabled="fuelPriceLoading"
                :aria-label="fuelPriceLoading ? '正在查询当前地区油价' : '查询当前地区油价'"
                @click="loadLatestFuelPrices"
              >
                <span aria-hidden="true">{{ fuelPriceLoading ? '查询中…' : '查询油价' }}</span>
              </button>
            </div>
          </div>

          <div class="price-source-row" aria-live="polite">
            <span class="price-source-badge" :class="{ online: latestFuelPrices.onlineData }">
              {{ latestFuelPrices.onlineData ? '在线数据' : (latestFuelPrices.dataSource || '等待查询') }}
            </span>
            <span>{{ latestFuelPrices.region || selectedFuelPriceRegion }}</span>
            <span class="price-date">{{ latestFuelPrices.publishDate ? formatDateTime(latestFuelPrices.publishDate) : '暂无更新时间' }}</span>
          </div>

          <div class="price-grid" :class="{ loading: fuelPriceLoading }" :aria-busy="fuelPriceLoading">
            <article v-for="item in fuelPriceCards" :key="item.code" class="price-card">
              <span>{{ item.label }}</span>
              <strong><FuelMetric :value="item.price" prefix="¥" unit="/L" /></strong>
            </article>
          </div>

          <div class="price-extra-grid">
            <article v-for="item in fuelPriceExtraItems" :key="item.label" class="price-extra-item">
              <span>{{ item.label }}</span>
              <strong>{{ item.value }}</strong>
            </article>
          </div>
        </div>

        <article class="report-card trend-card">
          <div class="trend-card-head">
            <div>
              <span class="trend-eyebrow">年度用车概览</span>
              <h2 class="panel-title">{{ currentYearLabel }}用车统计</h2>
              <p class="panel-tip">按月查看能源用量和实际支出。</p>
            </div>
            <div class="trend-summary" aria-label="年度用车汇总">
              <div v-if="aggregateEnergy">
                <span>累计{{ aggregateEnergy.volume }}</span>
                <strong><FuelMetric :value="yearFuelVolume" :unit="aggregateEnergy.unit" /></strong>
              </div>
              <div>
                <span>年度实付</span>
                <strong><FuelMetric :value="yearPaidAmount" prefix="¥" /></strong>
              </div>
              <div>
                <span>活跃月份</span>
                <strong>{{ activeFuelMonthCount }} 个月</strong>
              </div>
            </div>
          </div>

          <p v-if="monthlyFuelReport.length && !aggregateEnergy" class="panel-tip">能源类型混合或未知时，仅展示支出汇总。</p>
          <div v-if="monthlyFuelReport.length" class="analytics-chart-grid">
            <section v-if="aggregateEnergy" class="analytics-chart-card volume-chart-card">
              <header class="analytics-chart-head">
                <div>
                  <span class="chart-kicker fuel">用量</span>
                  <h3>月度{{ aggregateEnergy.volume }}</h3>
                </div>
                <div class="chart-peak">
                  <span>峰值 · {{ monthlyPeakVolume.label }}</span>
                  <strong><FuelMetric :value="monthlyPeakVolume.value" :unit="aggregateEnergy.unit" /></strong>
                </div>
              </header>

              <div class="volume-chart" role="img" :aria-label="`${currentYearLabel}每月${aggregateEnergy.volume}柱状图`">
                <div class="volume-chart-guides" aria-hidden="true">
                  <i></i><i></i><i></i>
                </div>
                <div class="volume-bars">
                  <button
                    v-for="item in monthlyVolumeBars"
                    :key="`${item.label}-volume`"
                    type="button"
                    class="volume-bar-item"
                    :class="{ empty: !item.value }"
                    :aria-label="`${item.label}${aggregateEnergy.volume}${formatNumber(item.value)}${aggregateEnergy.unit}`"
                    :title="`${item.label} · ${formatNumber(item.value)} ${aggregateEnergy.unit}`"
                  >
                    <span class="volume-bar-value">{{ item.value ? formatNumber(item.value) : '0' }}</span>
                    <span class="volume-bar-track">
                      <i :style="{ height: `${item.height}%` }"></i>
                    </span>
                    <span class="volume-bar-month">{{ item.label }}</span>
                  </button>
                </div>
              </div>
            </section>

            <section class="analytics-chart-card amount-chart-card" :class="{'is-full-width': !aggregateEnergy}">
              <header class="analytics-chart-head">
                <div>
                  <span class="chart-kicker amount">支出</span>
                  <h3>月度实付趋势</h3>
                </div>
                <div class="chart-peak">
                  <span>月均实付</span>
                  <strong><FuelMetric :value="averageMonthlyPaidAmount" prefix="¥" /></strong>
                </div>
              </header>

              <div class="amount-area-chart">
                <svg
                  class="amount-area-svg"
                  viewBox="0 0 360 190"
                  preserveAspectRatio="none"
                  role="img"
                  :aria-label="`${currentYearLabel}每月实付金额面积趋势图`"
                >
                  <defs>
                    <linearGradient id="fuel-spend-area" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stop-color="#ffb44a" stop-opacity="0.42" />
                      <stop offset="100%" stop-color="#ffb44a" stop-opacity="0.02" />
                    </linearGradient>
                  </defs>
                  <line v-for="lineY in amountChartGridLines" :key="lineY" class="amount-chart-grid-line" x1="26" :y1="lineY" x2="338" :y2="lineY" />
                  <path class="amount-chart-area" :d="monthlyAmountAreaPath" />
                  <polyline class="amount-chart-line" :points="monthlyAmountPolyline" />
                  <g
                    v-for="point in monthlyAmountPoints"
                    :key="`${point.label}-amount`"
                    class="amount-chart-point"
                    :class="{ empty: !point.value, peak: point.index === monthlyPeakAmount.index }"
                  >
                    <circle class="amount-chart-point-halo" :cx="point.x" :cy="point.y" r="8" />
                    <circle class="amount-chart-point-core" :cx="point.x" :cy="point.y" r="3.5">
                      <title>{{ point.label }} · {{ formatCurrency(point.value) }}</title>
                    </circle>
                  </g>
                </svg>
                <div class="amount-chart-months" aria-hidden="true">
                  <span v-for="point in monthlyAmountPoints" :key="`${point.label}-month`">{{ point.label }}</span>
                </div>
              </div>
            </section>
          </div>
          <div v-else class="subtle-empty">暂无月度统计数据</div>
        </article>
      </div>
    </section>

    <div class="fuel-layout">
      <section class="list-panel app-card">
        <div class="panel-head">
          <div>
            <h2 class="panel-title">加油记录</h2>
            <p class="panel-tip">油耗与每公里油费按两次加满之间的累计油量、实付金额和里程计算；未加满时等待下次加满，漏记后重新建立基准。新增记录自动同步到个人账单。</p>
          </div>
        </div>

        <div class="toolbar">
          <div class="toolbar-left">
            <button class="action-btn" :disabled="loading || submitting" @click="openCreateDialog">新增记录</button>
            <button class="ghost-btn" :disabled="submitting" @click="openVehicleDialog">车辆管理</button>
            <button class="ghost-btn" :disabled="loading || submitting" @click="loadRecords">刷新列表</button>
          </div>
          <div class="toolbar-right">
            <span>共 {{ total }} 条</span>
          </div>
        </div>

        <div v-if="loading && !pagedRecords.length" class="empty-state">加载中...</div>
        <template v-else>
          <div v-if="pagedRecords.length" class="table-wrap desktop-table">
            <table class="record-table">
              <thead>
              <tr>
                <th>日期</th>
                <th>车辆</th>
                <th>加油 / 充电量</th>
                <th>优惠后</th>
                <th>估算能耗</th>
                <th>每公里费用</th>
                <th>站点</th>
                <th>操作</th>
              </tr>
              </thead>
              <tbody>
              <tr v-for="item in pagedRecords" :key="item.id" @dblclick="openRowDetail($event, () => openDetailDialog(item))">
                <td>{{ item.fuelDate }}</td>
                <td>{{ item.vehicleName }}</td>
                <td><FuelMetric :value="item.fuelVolume" :unit="getFuelDisplay(item.fuelType).unit" /></td>
                <td><FuelMetric :value="item.discountedAmount" prefix="¥" /></td>
                <td><FuelMetric :value="item.fuelConsumption" :unit="getFuelDisplay(item.fuelType).consumptionUnit" :empty-text="formatRecordConsumption(item)" /></td>
                <td><FuelMetric :value="item.costPerKm" :precision="3" unit="元/km" /></td>
                <td>{{ item.stationName || '-' }}</td>
                <td>
                  <div class="row-actions">
                    <button class="mini-btn" @click="openDetailDialog(item)">详情</button>
                    <button class="mini-btn" @click="openEditDialog(item)">编辑</button>
                    <button class="mini-btn danger" @click="removeRecord(item)">删除</button>
                  </div>
                </td>
              </tr>
              </tbody>
            </table>
          </div>

          <div v-if="pagedRecords.length" class="mobile-record-list">
            <article
              v-for="item in pagedRecords"
              :key="item.id"
              class="mobile-record-card"
              @dblclick="openRowDetail($event, () => openDetailDialog(item))"
            >
              <div class="mobile-record-head">
                <div>
                  <strong class="mobile-record-title">{{ item.vehicleName }}</strong>
                  <p class="mobile-record-subtitle">{{ item.fuelDate }} · {{ item.stationName || '未填写' + getFuelDisplay(item.fuelType).station }}</p>
                </div>
                <span class="consumption-chip" :class="consumptionClassMap[getConsumptionLevel(item.fuelConsumption, item.fuelType)]">
                  <FuelMetric :value="item.fuelConsumption" :unit="getFuelDisplay(item.fuelType).consumptionUnit" :empty-text="formatRecordConsumption(item)" />
                </span>
              </div>

              <div class="mobile-record-grid">
                <p><span>{{ getFuelDisplay(item.fuelType).volume }}</span><strong><FuelMetric :value="item.fuelVolume" :unit="getFuelDisplay(item.fuelType).unit" /></strong></p>
                <p><span>优惠后</span><strong><FuelMetric :value="item.discountedAmount" prefix="¥" /></strong></p>
                <p><span>每公里{{ getFuelDisplay(item.fuelType).cost }}</span><strong><FuelMetric :value="item.costPerKm" :precision="3" unit="元/km" /></strong></p>
                <p><span>{{ getFuelDisplay(item.fuelType).station }}</span><strong>{{ item.stationName || '-' }}</strong></p>
                <p class="wide"><span>备注</span><strong>{{ item.note || '-' }}</strong></p>
              </div>

              <div class="mobile-card-actions">
                <button type="button" class="mobile-detail-hint" @click="openDetailDialog(item)">
                  查看详情 <span aria-hidden="true">›</span>
                </button>
                <div class="mobile-secondary-actions">
                  <button class="mini-btn" @click.stop="openEditDialog(item)">编辑</button>
                  <button class="mini-btn danger" @click.stop="removeRecord(item)">删除</button>
                </div>
              </div>
            </article>
          </div>

          <div v-else class="empty-state">当前条件下暂无加油记录</div>
        </template>

        <div class="pager">
          <div class="pager-left">
            <span>第 {{ query.pageNo }} / {{ totalPages }} 页</span>
            <select v-model.number="query.pageSize" class="pager-select" :disabled="loading" @change="handlePageSizeChange">
              <option v-for="size in pageSizeOptions" :key="size" :value="size">{{ size }} 条/页</option>
            </select>
          </div>
          <div class="pager-right">
            <button class="ghost-btn" :disabled="query.pageNo <= 1 || loading" @click="changePage(-1)">上一页</button>
            <button class="ghost-btn" :disabled="query.pageNo >= totalPages || loading" @click="changePage(1)">下一页</button>
          </div>
        </div>
      </section>

      <aside class="insight-panel app-card">
        <div class="panel-head aside-head">
          <div>
            <h2 class="panel-title">用车洞察</h2>
            <p class="panel-tip">从油耗、实付金额和累计优惠三个角度快速查看燃油开销。</p>
          </div>
        </div>

        <div class="summary-grid">
          <article class="summary-card">
            <span>总实付</span>
            <strong><FuelMetric :value="summary.totalAmount" prefix="¥" /></strong>
          </article>
          <article class="summary-card">
            <span>累计优惠</span>
            <strong><FuelMetric :value="summary.totalDiscountAmount" prefix="¥" /></strong>
          </article>
          <article v-if="aggregateEnergy" class="summary-card">
            <span>总{{ aggregateEnergy.volume }}</span>
            <strong><FuelMetric :value="summary.totalFuelVolume" :unit="aggregateEnergy.unit" /></strong>
          </article>
          <article v-if="aggregateEnergy" class="summary-card">
            <span>平均单价</span>
            <strong><FuelMetric :value="summary.averageUnitPrice" :precision="3" :unit="'元/' + aggregateEnergy.unit" /></strong>
          </article>
          <article v-if="aggregateEnergy" class="summary-card">
            <span>平均{{ aggregateEnergy.consumption }}</span>
            <strong><FuelMetric :value="summary.averageConsumption || null" :unit="aggregateEnergy.consumptionUnit" /></strong>
          </article>
        </div>

        <div class="insight-block">
          <div class="insight-head">
            <h3 class="insight-title">车辆统计</h3>
            <span>{{ vehicleStats.length }} 台</span>
          </div>
          <div v-if="vehicleStats.length" class="stats-list">
            <div v-for="item in vehicleStats" :key="item.vehicleName" class="stats-row">
              <div>
                <strong>{{ item.vehicleName }}</strong>
                <span><template v-if="getVehicleEnergyType(item.vehicleName)"><FuelMetric :value="Number(item.averageConsumption) || null" :unit="getFuelDisplay(getVehicleEnergyType(item.vehicleName)).consumptionUnit" /> · </template><FuelMetric :value="Number(item.totalAmount)" prefix="¥" /> · 优惠 <FuelMetric :value="Number(item.totalDiscountAmount)" prefix="¥" /></span>
              </div>
              <b>{{ item.recordCount }} 条</b>
            </div>
          </div>
          <div v-else class="subtle-empty">暂无车辆统计数据</div>
        </div>

        <div class="insight-block">
          <div class="insight-head">
            <h3 class="insight-title">最近记录</h3>
            <span>{{ recentRecords.length }} 条</span>
          </div>
          <div v-if="recentRecords.length" class="recent-list">
            <article v-for="item in recentRecords" :key="item.id" class="recent-item"
              @click="openEditDialog(item)" @dblclick="openRowDetail($event, () => !showDialog && openEditDialog(item))">
              <strong>{{ item.vehicleName }} · {{ item.fuelDate }}</strong>
              <span><FuelMetric :value="item.discountedAmount" prefix="¥" /> / <FuelMetric :value="item.fuelVolume" :unit="getFuelDisplay(item.fuelType).unit" /></span>
            </article>
          </div>
          <div v-else class="subtle-empty">暂无最近记录</div>
        </div>
      </aside>
    </div>

    <section class="report-panel app-card">
      <div class="report-grid">
        <article class="report-card">
          <div class="panel-head">
            <div>
              <h2 class="panel-title">各年用车能源支出</h2>
              <p class="panel-tip">按年度比较加油和充电支出。</p>
            </div>
          </div>

          <div class="bar-chart">
            <div v-for="item in yearlyCostReport" :key="item.label" class="bar-row">
              <span class="bar-label">{{ item.label }}</span>
              <div class="bar-track">
                <div class="bar-fill yearly" :style="{width: `${getBarWidth(item.totalAmount, maxYearlyCost)}%`}"></div>
              </div>
              <div class="bar-meta">
                <strong><FuelMetric :value="Number(item.totalAmount)" prefix="¥" /></strong>
                <span v-if="aggregateEnergy"><FuelMetric :value="Number(item.totalFuelVolume)" :unit="aggregateEnergy.unit" /></span>
              </div>
            </div>
          </div>
        </article>
      </div>
    </section>

    <nav class="mobile-action-dock" aria-label="油耗统计快捷操作">
      <button type="button" class="dock-secondary-btn" :disabled="loading || submitting" @click="loadRecords">
        <span class="dock-icon" aria-hidden="true">↻</span>
        <span>刷新</span>
      </button>
      <button type="button" class="dock-primary-btn" :disabled="loading || submitting" @click="openCreateDialog">
        <span class="dock-plus" aria-hidden="true">＋</span>
        <span>新增记录</span>
      </button>
      <button type="button" class="dock-secondary-btn" :disabled="submitting" @click="openVehicleDialog">
        <span class="dock-icon" aria-hidden="true">▱</span>
        <span>车辆</span>
      </button>
    </nav>

    <MacDialog
      v-model="showDetailDialog"
      :confirm-on-dirty="false"
      :title="getFuelDisplay(detailRecord?.fuelType).name + '记录详情'"
      :subtitle="detailRecord ? `${detailRecord.vehicleName} · ${detailRecord.fuelDate}` : ''"
      width="960px"
      panel-class="fuel-record-detail-dialog"
      mobile-presentation="sheet"
      :close-disabled="false"
      @cancel="closeDetailDialog"
    >
        <div v-if="detailRecord" class="detail-dialog">
        <div class="detail-dialog-head">
          <span class="consumption-chip" :class="consumptionClassMap[getConsumptionLevel(detailRecord.fuelConsumption, detailRecord.fuelType)]">
            <FuelMetric :value="detailRecord.fuelConsumption" :unit="getFuelDisplay(detailRecord.fuelType).consumptionUnit" :empty-text="formatRecordConsumption(detailRecord)" />
          </span>
        </div>

        <FuelRecordDetails :record="detailRecord" />

      </div>
      <template #footer>
        <button v-if="detailRecord" type="button" class="action-btn" @click="openEditDialog(detailRecord)">编辑记录</button>
      </template>
    </MacDialog>

    <MacDialog
      v-model="showDialog"
      :form-state="{...form, attachments: form.attachments.map(item => item.id)}"
      :title="dialogMode === 'create' ? energyFieldLabels.createTitle : energyFieldLabels.editTitle"
      width="1040px"
      panel-class="fuel-record-dialog"
      mobile-presentation="fullScreen"
      :close-disabled="recordFormBusy"
      @cancel="closeDialog"
    >
        <form id="fuel-record-dialog-form" class="dialog-form dialog-density-grid dialog-grid-cols-4" @submit.prevent="submitDialog">
          <div class="form-inline-grid dialog-grid-group">
            <label class="form-field dialog-span-2">
              <span>选择车辆 <i>*</i></span>
              <select v-model="form.vehicleName" class="input" required @change="handleFormVehicleChange">
                <option value="" disabled>{{ vehicleOptions.length ? '请选择车辆' : '请先维护车辆' }}</option>
                <option v-for="item in vehicleOptions" :key="item.id || item.vehicleName" :value="item.vehicleName">
                  {{ item.vehicleName }}{{ item.legacy ? '（历史记录）' : '' }}
                </option>
              </select>
              <button v-if="!vehicleOptions.length" type="button" class="form-link-btn" @click="openVehicleDialog">去维护车辆</button>
            </label>

            <label class="form-field dialog-span-2">
              <span>{{ energyFieldLabels.time }} <i>*</i></span>
              <input v-model="form.fuelTime" class="input" type="datetime-local" required />
            </label>
          </div>

          <label class="form-field dialog-span-all">
            <span>当前里程(km) <i>*</i></span>
            <input v-model.number="form.odometerKm" class="input" type="number" min="0.1" step="0.1" placeholder="请输入当前里程" required />
          </label>

          <section class="energy-calculation-card dialog-span-all">
            <div class="calculation-row">
              <label class="form-field">
                <span>{{ energyFieldLabels.machineUnitPrice }}</span>
                <input v-model.number="form.machineUnitPrice" class="input calculation-input" type="number" min="0" step="0.001" placeholder="0.000" @input="syncMachineAmountFromUnitPrice" />
              </label>
              <span class="calculation-operator" aria-hidden="true">×</span>
              <label class="form-field">
                <span>{{ energyFieldLabels.volume }} <i>*</i></span>
                <input v-model.number="form.fuelVolume" class="input calculation-input" type="number" min="0.01" step="0.01" placeholder="0.00" required @input="handleFuelVolumeInput" />
              </label>
              <span class="calculation-operator" aria-hidden="true">＝</span>
              <label class="form-field">
                <span>{{ energyFieldLabels.totalAmount }} <i>*</i></span>
                <input v-model.number="form.totalAmount" class="input calculation-input" type="number" min="0" step="0.01" placeholder="请输入机显金额" required @input="syncMachineUnitPriceFromAmount" />
              </label>
            </div>

            <div class="calculation-row secondary">
              <div class="form-field calculation-result">
                <span>{{ energyFieldLabels.actualUnitPrice }}</span>
                <strong><FuelMetric :value="calculatedActualUnitPrice" :precision="3" :unit="currentFormEnergyType === 'ELECTRIC' ? '元/kWh' : '元/L'" /></strong>
              </div>
              <span class="calculation-operator" aria-hidden="true">－</span>
              <div class="form-field calculation-result">
                <span>优惠金额</span>
                <strong><FuelMetric :value="calculatedDiscountAmount" prefix="¥" /></strong>
              </div>
              <span class="calculation-operator" aria-hidden="true">＝</span>
              <label class="form-field">
                <span>实付金额 <i>*</i></span>
                <input v-model.number="form.discountedAmount" class="input calculation-input" type="number" min="0" step="0.01" placeholder="请输入实际支付金额" required />
              </label>
            </div>
          </section>

          <div class="record-status-grid dialog-span-all">
            <div class="record-status-field">
              <span>{{ energyFieldLabels.fillQuestion }} <i>*</i></span>
              <div class="segmented-control">
                <button v-for="item in formFillTypeOptions" :key="item.value" type="button" :class="{active: form.fillType === item.value}" @click="form.fillType = item.value">{{ item.label }}</button>
              </div>
            </div>
            <div v-if="currentFormEnergyType !== 'ELECTRIC'" class="record-status-field">
              <span>油量警告灯亮了吗？ <i>*</i></span>
              <div class="segmented-control">
                <button type="button" :class="{active: form.fuelWarningLight}" @click="form.fuelWarningLight = true">油灯亮</button>
                <button type="button" :class="{active: !form.fuelWarningLight}" @click="form.fuelWarningLight = false">没有亮</button>
              </div>
            </div>
          </div>

          <div class="form-inline-grid dialog-grid-group">
            <label class="form-field dialog-span-2">
              <span>{{ energyFieldLabels.stationName }}</span>
              <input v-model.trim="form.stationName" class="input" maxlength="60" :placeholder="energyFieldLabels.stationPlaceholder" />
            </label>
            <label class="form-field dialog-span-2">
              <span>{{ energyFieldLabels.energyType }}</span>
              <select v-model="form.fuelType" class="input">
                <option v-for="item in formFuelTypeOptions" :key="item.value" :value="item.value">{{ item.label }}</option>
              </select>
            </label>
          </div>

          <div class="record-status-grid record-status-grid-single dialog-span-2">
            <div class="record-status-field">
              <span>上次记录了吗？ <i>*</i></span>
              <div class="segmented-control">
                <button type="button" :class="{active: form.lastRecordKnown}" @click="form.lastRecordKnown = true">记录了</button>
                <button type="button" :class="{active: !form.lastRecordKnown}" @click="form.lastRecordKnown = false">没记录</button>
              </div>
            </div>
          </div>

          <label class="form-field dialog-span-all">
            <span>备注</span>
            <textarea v-model.trim="form.note" class="input textarea" rows="3" maxlength="240" placeholder="记录路况、油价变化或保养说明" />
          </label>

          <AttachmentManager
            class="dialog-span-all"
            v-model="form.attachments"
            usage-type="IMAGE"
            :max-count="3"
            :title="energyFieldLabels.voucherTitle"
            :hint="energyFieldLabels.voucherHint"
            @uploading="attachmentUploading = $event"
          />

        </form>
        <template #footer>
          <button form="fuel-record-dialog-form" type="submit" class="action-btn" :disabled="recordFormBusy">
            {{ submitting ? '提交中...' : (dialogMode === 'create' ? energyFieldLabels.saveText : energyFieldLabels.updateText) }}
          </button>
        </template>
    </MacDialog>

    <MacDialog
      v-model="showVehicleDialog"
      :form-state="vehicleForm"
      :form-baseline-key="vehicleBaselineKey"
      title="车辆管理"
      subtitle="维护车辆后，加油或充电记录可直接选择。"
      width="720px"
      panel-class="fuel-vehicle-dialog"
      mobile-presentation="sheet"
      :close-disabled="vehicleSubmitting"
      @cancel="closeVehicleDialog"
    >
      <div class="vehicle-dialog">
        <form id="fuel-vehicle-form" class="vehicle-form" @submit.prevent="submitVehicle">
          <label class="form-field vehicle-name-field">
            <span>车辆名称</span>
            <input v-model.trim="vehicleForm.vehicleName" class="input" maxlength="64" placeholder="例如：CS75 PLUS / Model Y" required />
          </label>
          <label class="form-field">
            <span>能源类型</span>
            <select v-model="vehicleForm.energyType" class="input" @change="handleVehicleEnergyTypeChange">
              <option v-for="item in vehicleEnergyTypeOptions" :key="item.value" :value="item.value">{{ item.label }}</option>
            </select>
          </label>
          <label class="form-field">
            <span>{{ vehicleForm.energyType === 'ELECTRIC' ? '默认充电类型' : '默认油号' }}</span>
            <select v-model="vehicleForm.defaultFuelType" class="input">
              <option v-for="item in vehicleDefaultFuelTypeOptions" :key="item.value" :value="item.value">{{ item.label }}</option>
            </select>
          </label>
          <label class="vehicle-default-option">
            <input v-model="vehicleForm.defaultVehicle" type="checkbox" />
            <span>作为默认车辆</span>
          </label>
        </form>

        <div class="vehicle-list-head">
          <h4>已维护车辆</h4>
          <span>{{ fuelVehicles.length }} 台</span>
        </div>
        <div v-if="fuelVehicles.length" class="vehicle-list">
          <article v-for="item in fuelVehicles" :key="item.id" class="vehicle-item" @dblclick="openRowDetail($event, () => openVehicleEdit(item))">
            <div class="vehicle-item-main">
              <strong>{{ item.vehicleName }}</strong>
              <span>{{ formatVehicleEnergyText(item.energyType) }} · 默认{{ formatFuelTypeText(item.defaultFuelType) }}</span>
            </div>
            <span v-if="item.defaultVehicle" class="default-vehicle-chip">默认</span>
            <div class="vehicle-item-actions">
              <button type="button" class="mini-btn" @click="openVehicleEdit(item)">编辑</button>
              <button type="button" class="mini-btn danger" @click="removeVehicle(item)">删除</button>
            </div>
          </article>
        </div>
        <div v-else class="subtle-empty">还没有车辆，先添加一台用于后续记录。</div>
      </div>
      <template #footer>
        <button type="button" class="ghost-btn" :disabled="vehicleSubmitting" @click="resetVehicleForm">新增车辆</button>
        <button form="fuel-vehicle-form" type="submit" class="action-btn" :disabled="vehicleSubmitting">
          {{ vehicleSubmitting ? '保存中...' : (vehicleDialogMode === 'create' ? '保存车辆' : '更新车辆') }}
        </button>
      </template>
    </MacDialog>
  </div>
</template>

<script>
import {openRowDetail} from '@/utils/rowDetail'
import {unwrapResponse} from '@/utils/unwrapResponse'
import {createLatestRequestGuard} from '@/utils/latestRequestGuard'
import AppPageHeader from '../components/AppPageHeader.vue'
import {computed, onMounted, reactive, ref, watch} from 'vue'
import {useRouter, useRoute} from 'vue-router'
import FuelMetric from '@/components/FuelMetric.vue'
import {getFuelDisplay, formatRecordConsumption, getConsumptionLevel} from '@/utils/fuelDisplay'
import MacDialog from '@/components/MacDialog.vue'
import {confirmDialog} from '@/components/systemDialog'
import AttachmentManager from '@/components/AttachmentManager.vue'
import {discardPendingAttachments} from '@/api/attachment'
import FuelRecordDetails from '@/components/fuel-stats/FuelRecordDetails.vue'
import {
  createFuelRecord,
  createFuelVehicle,
  deleteFuelRecord,
  deleteFuelVehicle,
  getFuelReports,
  getLatestFuelPrices,
  getFuelSummary,
  getFuelRecord,
  listFuelVehicles,
  listFuelRecords,
  updateFuelRecord,
  updateFuelVehicle
} from '@/api/fuelStats'
import {
  ELECTRIC_FILL_TYPE_OPTIONS,
  ELECTRIC_FUEL_TYPE_OPTIONS,
  FILL_TYPE_OPTIONS,
  FUEL_TYPE_OPTIONS,
  applyFuelVehicleDefaults,
  normalizeFuelVehicle,
  validateFuelRecord
} from '@/utils/fuelRecordForm'

const PAGE_SIZE_OPTIONS = [8, 12, 20]
const VEHICLE_ENERGY_TYPE_OPTIONS = [
  {value: 'FUEL', label: '燃油车'},
  {value: 'ELECTRIC', label: '新能源车'}
]
const FUEL_PRICE_REGIONS = [
  '北京', '天津', '河北', '山西', '内蒙古', '辽宁', '吉林', '黑龙江',
  '上海', '江苏', '浙江', '安徽', '福建', '江西', '山东', '河南',
  '湖北', '湖南', '广东', '广西', '海南', '重庆', '四川', '贵州',
  '云南', '西藏', '陕西', '甘肃', '青海', '宁夏', '新疆'
]
// 兼容统一响应包装与直接返回数据的两种接口形态。
// 统一加油记录字段，并把优惠后实付金额和优惠金额一并算好供页面复用。
function normalizeRecord(item = {}) {
  const fuelVolume = Number(item.fuelVolume ?? item.volume ?? 0)
  const totalAmount = Number(item.totalAmount ?? item.amount ?? 0)
  const discountedAmount = Number(item.discountedAmount ?? item.actualAmount ?? item.paidAmount ?? totalAmount)
  const unitPrice = Number(item.unitPrice ?? (fuelVolume > 0 ? discountedAmount / fuelVolume : 0))
  const machineUnitPrice = Number(item.machineUnitPrice ?? (fuelVolume > 0 ? totalAmount / fuelVolume : unitPrice))

  return {
    id: item.id ?? item.recordId ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    vehicleName: item.vehicleName || item.carName || '',
    fuelDate: item.fuelDate || item.recordDate || '',
    fuelTime: item.fuelTime || item.recordTime || item.fuelDate || item.recordDate || '',
    odometerKm: Number(item.odometerKm ?? item.odometer ?? 0),
    fuelVolume,
    machineUnitPrice,
    totalAmount,
    discountedAmount,
    discountAmount: Number(item.discountAmount ?? Math.max(0, totalAmount - discountedAmount)),
    unitPrice,
    fuelType: item.fuelType || '95',
    fillType: item.fillType || 'FULL',
    fuelWarningLight: Boolean(item.fuelWarningLight),
    lastRecordKnown: item.lastRecordKnown !== false,
    stationName: item.stationName || item.station || '',
    note: item.note || item.remark || '',
    createdAt: item.createdAt || item.createTime || '',
    updatedAt: item.updatedAt || item.updateTime || item.createdAt || item.createTime || '',
    distanceKm: Number(item.distanceKm ?? 0),
    consumptionDistanceKm: Number(item.consumptionDistanceKm ?? 0),
    consumptionFuelVolume: Number(item.consumptionFuelVolume ?? 0),
    fuelConsumption: item.fuelConsumption != null ? Number(item.fuelConsumption) : null,
    consumptionAmount: item.consumptionAmount != null ? Number(item.consumptionAmount) : null,
    costPerKm: item.costPerKm != null ? Number(item.costPerKm) : null,
    attachments: Array.isArray(item.attachments) ? item.attachments : []
  }
}

function formatDateTimeInput(value) {
  if (!value) {
    const now = new Date()
    const offsetTime = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    return offsetTime.toISOString().slice(0, 16)
  }
  const normalized = `${value}`.replace(' ', 'T')
  return normalized.length >= 16 ? normalized.slice(0, 16) : `${normalized}T00:00`
}

// 概览卡片、车辆统计和图表公用同一套聚合结果，保证金额口径始终按优惠后实付计算。
function buildVehicleStats(records = []) {
  const map = records.reduce((result, item) => {
    const current = result[item.vehicleName] || {
      vehicleName: item.vehicleName,
      totalAmount: 0,
      totalDiscountAmount: 0,
      totalFuelVolume: 0,
      consumptionDistance: 0,
      consumptionVolume: 0,
      recordCount: 0
    }
    current.totalAmount += Number(item.discountedAmount || item.totalAmount || 0)
    current.totalDiscountAmount += Number(item.discountAmount || 0)
    current.totalFuelVolume += Number(item.fuelVolume || 0)
    current.consumptionDistance += Number(item.consumptionDistanceKm || 0)
    current.consumptionVolume += Number(item.consumptionFuelVolume || 0)
    current.recordCount += 1
    result[item.vehicleName] = current
    return result
  }, {})

  return Object.values(map)
    .map((item) => ({
      ...item,
      averageConsumption: item.consumptionDistance > 0 ? (item.consumptionVolume / item.consumptionDistance) * 100 : 0
    }))
    .sort((prev, next) => next.recordCount - prev.recordCount)
}

function buildRecentRecords(records = []) {
  return records.slice(0, 4)
}

export default {
  name: 'FuelStats',
  components: {AppPageHeader, MacDialog, AttachmentManager, FuelRecordDetails, FuelMetric},
  setup() {
    const router = useRouter()
    const route = useRoute()

    // 页面状态分成记录列表、洞察面板、图表报表和弹窗表单四块。
    const loading = ref(false)
    const submitting = ref(false)
    const attachmentUploading = ref(false)
    const recordFormBusy = computed(() => submitting.value || attachmentUploading.value)
    const total = ref(0)
    const pagedRecords = ref([])
    const vehicleStats = ref([])
    const recentRecords = ref([])
    const monthlyFuelReport = ref([])
    const yearlyCostReport = ref([])
    const fuelVehicles = ref([])
    const selectedVehicleName = ref('')
    const selectedFuelPriceRegion = ref('重庆')
    const fuelPriceLoading = ref(false)
    const latestFuelPrices = reactive({
      publishDate: '',
      nextAdjustTime: '',
      adjustWindow: '',
      priceChangeHint: '',
      remark: '',
      region: '重庆',
      dataSource: '',
      onlineData: false,
      dataNotice: '',
      supportedRegions: [],
      prices: {
        '92': 0,
        '95': 0,
        '98': 0,
        DIESEL: 0
      }
    })

    const summary = reactive({
      totalAmount: 0,
      totalDiscountAmount: 0,
      totalFuelVolume: 0,
      averageUnitPrice: 0,
      averageConsumption: 0,
      currentMonthAmount: 0
    })

    const showDialog = ref(false)
    const showDetailDialog = ref(false)
    const showVehicleDialog = ref(false)
    const dialogMode = ref('create')
    const vehicleDialogMode = ref('create')
    const editingId = ref('')
    const editingVehicleId = ref('')
    const detailRecord = ref(null)
    const vehicleSubmitting = ref(false)

    const query = reactive({
      pageNo: 1,
      pageSize: PAGE_SIZE_OPTIONS[0]
    })

    const form = reactive({
      vehicleName: '',
      fuelTime: '',
      odometerKm: 0,
      fuelVolume: 0,
      machineUnitPrice: 0,
      totalAmount: 0,
      discountedAmount: 0,
      fuelType: '95',
      fillType: 'FULL',
      fuelWarningLight: false,
      lastRecordKnown: true,
      stationName: '',
      note: '',
      attachments: []
    })
    const vehicleForm = reactive({
      vehicleName: '',
      energyType: 'FUEL',
      defaultFuelType: '95',
      defaultVehicle: false
    })

    const pageSizeOptions = PAGE_SIZE_OPTIONS
    const fuelTypeOptions = FUEL_TYPE_OPTIONS
    const fillTypeOptions = FILL_TYPE_OPTIONS
    const vehicleEnergyTypeOptions = VEHICLE_ENERGY_TYPE_OPTIONS

    const totalPages = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)))
    const currentYearLabel = `${new Date().getFullYear()}年`
    const fuelPriceRegionOptions = computed(() => (
      latestFuelPrices.supportedRegions.length
        ? latestFuelPrices.supportedRegions
        : FUEL_PRICE_REGIONS
    ))
    const fuelPriceCards = computed(() => ([
      {code: '92', label: '92 号汽油'},
      {code: '95', label: '95 号汽油'},
      {code: '98', label: '98 号汽油'},
      {code: 'DIESEL', label: '柴油'}
    ].map(item => ({...item, price: latestFuelPrices.prices[item.code] || null}))))
    const vehicleOptions = computed(() => {
      const maintainedNames = new Set(fuelVehicles.value.map((item) => item.vehicleName))
      const legacyVehicleMap = new Map()
      const candidateRecords = [...recentRecords.value, ...pagedRecords.value]
      candidateRecords.forEach((item) => {
        if (!item.vehicleName || maintainedNames.has(item.vehicleName) || legacyVehicleMap.has(item.vehicleName)) {
          return
        }
        const electricVehicle = item.fuelType === 'ELECTRIC'
        legacyVehicleMap.set(item.vehicleName, {
          id: `legacy-${item.vehicleName}`,
          vehicleName: item.vehicleName,
          energyType: electricVehicle ? 'ELECTRIC' : 'FUEL',
          defaultFuelType: electricVehicle ? 'ELECTRIC' : '95',
          legacy: true
        })
      })
      const legacyVehicles = Array.from(legacyVehicleMap.values())
      return [...fuelVehicles.value, ...legacyVehicles]
    })
    const currentFormVehicle = computed(() => (
      vehicleOptions.value.find((item) => item.vehicleName === form.vehicleName) || null
    ))
    const currentFormEnergyType = computed(() => (
      currentFormVehicle.value?.energyType || (form.fuelType === 'ELECTRIC' ? 'ELECTRIC' : 'FUEL')
    ))
    const formFuelTypeOptions = computed(() => (
      currentFormEnergyType.value === 'ELECTRIC' ? ELECTRIC_FUEL_TYPE_OPTIONS : FUEL_TYPE_OPTIONS
    ))
    const formFillTypeOptions = computed(() => (
      currentFormEnergyType.value === 'ELECTRIC' ? ELECTRIC_FILL_TYPE_OPTIONS : FILL_TYPE_OPTIONS
    ))
    const vehicleDefaultFuelTypeOptions = computed(() => (
      vehicleForm.energyType === 'ELECTRIC' ? ELECTRIC_FUEL_TYPE_OPTIONS : FUEL_TYPE_OPTIONS
    ))
    const calculatedMachineAmount = computed(() => Number(form.totalAmount || 0))
    const actualPaidAmount = computed(() => Number(form.discountedAmount || 0))
    const calculatedActualUnitPrice = computed(() => {
      const volume = Number(form.fuelVolume || 0)
      return volume > 0 ? Number((actualPaidAmount.value / volume).toFixed(3)) : 0
    })
    const calculatedDiscountAmount = computed(() => Number(Math.max(
      0,
      calculatedMachineAmount.value - actualPaidAmount.value
    ).toFixed(2)))
    const energyFieldLabels = computed(() => {
      if (currentFormEnergyType.value === 'ELECTRIC') {
        return {
          time: '充电时间',
          volume: '充电量(kWh)',
          machineUnitPrice: '桩显单价(元/kWh)',
          totalAmount: '桩显金额',
          actualUnitPrice: '实付单价(元/kWh)',
          energyType: '充电类型',
          fillQuestion: '是否充满？',
          stationName: '充电站名称',
          stationPlaceholder: '例如：特来电滨江站',
          voucherTitle: '充电凭证',
          voucherHint: '最多 3 张，可上传充电订单、仪表盘或充电桩照片。',
          createTitle: '新增充电记录',
          editTitle: '编辑充电记录',
          saveText: '保存充电记录',
          updateText: '更新充电记录'
        }
      }
      return {
        time: '加油时间',
        volume: '加油量(L)',
        machineUnitPrice: '机显单价(元/L)',
        totalAmount: '机显金额',
        actualUnitPrice: '实付单价(元/L)',
          energyType: '燃油标号',
        fillQuestion: '是否加满？',
          stationName: '加油站',
        stationPlaceholder: '例如：中国石化滨江站',
        voucherTitle: '加油凭证',
        voucherHint: '最多 3 张，可上传小票、仪表盘或加油机照片。',
        createTitle: '新增加油记录',
        editTitle: '编辑加油记录',
        saveText: '保存加油记录',
        updateText: '更新加油记录'
      }
    })
    const consumptionSourceRecords = computed(() => {
      const merged = [...recentRecords.value, ...pagedRecords.value]
      const uniqueMap = new Map()
      merged.forEach((item) => {
        const normalized = normalizeRecord(item)
        if (normalized.fuelConsumption == null || Number(normalized.fuelConsumption) <= 0 || !normalized.vehicleName) {
          return
        }
        const key = normalized.id || `${normalized.vehicleName}-${normalized.fuelDate}-${normalized.odometerKm}`
        if (!uniqueMap.has(key)) {
          uniqueMap.set(key, normalized)
        }
      })
      return Array.from(uniqueMap.values()).sort((prev, next) => (
        `${next.fuelDate}-${next.odometerKm}`.localeCompare(`${prev.fuelDate}-${prev.odometerKm}`)
      ))
    })
    const consumptionVehicleOptions = computed(() => Array.from(new Set(
      consumptionSourceRecords.value.map((item) => item.vehicleName).filter(Boolean)
    )))
    const activeConsumptionVehicleName = computed(() => {
      if (selectedVehicleName.value && consumptionVehicleOptions.value.includes(selectedVehicleName.value)) {
        return selectedVehicleName.value
      }
      return consumptionVehicleOptions.value[0] || ''
    })
    const latestConsumptionRecord = computed(() => (
      consumptionSourceRecords.value.find((item) => item.vehicleName === activeConsumptionVehicleName.value) || null
    ))
    const activeVehicleStat = computed(() => (
      vehicleStats.value.find((item) => item.vehicleName === activeConsumptionVehicleName.value) || null
    ))
    const vehicleEnergyTypes = computed(() => {
      const types = new Map(fuelVehicles.value.map((vehicle) => [vehicle.vehicleName, new Set([vehicle.energyType])]))
      for (const record of [...recentRecords.value, ...pagedRecords.value]) {
        if (!types.has(record.vehicleName)) types.set(record.vehicleName, new Set())
        types.get(record.vehicleName).add(record.fuelType === 'ELECTRIC' ? 'ELECTRIC' : 'FUEL')
      }
      return types
    })
    const getVehicleEnergyType = (name) => {
      const types = vehicleEnergyTypes.value.get(name)
      return types?.size === 1 ? types.values().next().value : ''
    }
    const aggregateEnergy = computed(() => {
      const types = new Set(vehicleStats.value.map((item) => getVehicleEnergyType(item.vehicleName)))
      const type = types.values().next().value
      return types.size === 1 && type ? getFuelDisplay(type) : null
    })
    const headlineEnergy = computed(() => getFuelDisplay(latestConsumptionRecord.value?.fuelType))
    const activeVehicleAverageConsumption = computed(() => {
      if (!getVehicleEnergyType(activeConsumptionVehicleName.value)) return null
      return Number(activeVehicleStat.value?.averageConsumption ?? 0)
    })
    const headlineConsumptionDelta = computed(() => {
      const latest = Number(latestConsumptionRecord.value?.fuelConsumption)
      const average = Number(activeVehicleAverageConsumption.value)
      if (!Number.isFinite(latest) || latest <= 0 || !Number.isFinite(average) || average <= 0) {
        return null
      }
      const diff = latest - average
      const absText = Math.abs(diff).toFixed(2)
      if (Math.abs(diff) < 0.005) {
        return {tone: 'neutral', text: '与均值持平'}
      }
      return diff < 0
        ? {tone: 'better', text: `低于均值 ${absText}`}
        : {tone: 'higher', text: `高于均值 ${absText}`}
    })
    const fuelPriceExtraItems = computed(() => ([
      {label: '数据来源', value: latestFuelPrices.dataSource || '等待查询'},
      {
        label: '数据状态',
        value: latestFuelPrices.dataNotice || latestFuelPrices.priceChangeHint || latestFuelPrices.remark || '暂无说明'
      },
      {
        label: '调价信息',
        value: latestFuelPrices.adjustWindow || latestFuelPrices.priceChangeHint || '以国家发改委及当地加油站公告为准'
      }
    ]))
    const maxYearlyCost = computed(() => Math.max(1, ...yearlyCostReport.value.map((item) => Number(item.totalAmount || 0))))
    const activeMonthlyFuelReport = computed(() => monthlyFuelReport.value.filter((item) => (
      Number(item.fuelVolume || 0) > 0 || Number(item.totalAmount || 0) > 0
    )))
    const yearFuelVolume = computed(() => monthlyFuelReport.value.reduce(
      (sum, item) => sum + Number(item.fuelVolume || 0),
      0
    ))
    const yearPaidAmount = computed(() => monthlyFuelReport.value.reduce(
      (sum, item) => sum + Number(item.totalAmount || 0),
      0
    ))
    const activeFuelMonthCount = computed(() => activeMonthlyFuelReport.value.length)
    const averageMonthlyPaidAmount = computed(() => (
      activeFuelMonthCount.value
        ? yearPaidAmount.value / activeFuelMonthCount.value
        : 0
    ))
    const monthlyPeakVolume = computed(() => monthlyFuelReport.value.reduce(
      (peak, item, index) => {
        const value = Number(item.fuelVolume || 0)
        return value > peak.value ? {label: item.label, value, index} : peak
      },
      {label: '-', value: 0, index: -1}
    ))
    const monthlyPeakAmount = computed(() => monthlyFuelReport.value.reduce(
      (peak, item, index) => {
        const value = Number(item.totalAmount || 0)
        return value > peak.value ? {label: item.label, value, index} : peak
      },
      {label: '-', value: 0, index: -1}
    ))
    const monthlyVolumeBars = computed(() => {
      const maxValue = Math.max(1, monthlyPeakVolume.value.value)
      return monthlyFuelReport.value.map((item) => {
        const value = Number(item.fuelVolume || 0)
        return {
          label: item.label,
          value,
          height: value > 0 ? Math.max(8, Number(((value / maxValue) * 100).toFixed(2))) : 0
        }
      })
    })
    const monthlyAmountPoints = computed(() => {
      const chartWidth = 312
      const chartHeight = 120
      const offsetX = 26
      const offsetY = 34
      const maxValue = Math.max(1, ...monthlyFuelReport.value.map((item) => Number(item.totalAmount || 0)))
      return monthlyFuelReport.value.map((item, index) => {
        const x = offsetX + (chartWidth / Math.max(1, monthlyFuelReport.value.length - 1)) * index
        const y = offsetY + chartHeight - (Number(item.totalAmount || 0) / maxValue) * chartHeight
        return {
          label: item.label,
          value: Number(item.totalAmount || 0),
          index,
          x: Number(x.toFixed(2)),
          y: Number(y.toFixed(2))
        }
      })
    })
    const monthlyAmountPolyline = computed(() => monthlyAmountPoints.value.map((point) => `${point.x},${point.y}`).join(' '))
    const monthlyAmountAreaPath = computed(() => {
      if (!monthlyAmountPoints.value.length) {
        return ''
      }
      const baselineY = 154
      const [firstPoint] = monthlyAmountPoints.value
      const lastPoint = monthlyAmountPoints.value[monthlyAmountPoints.value.length - 1]
      const linePoints = monthlyAmountPoints.value.map((point) => `L ${point.x} ${point.y}`).join(' ')
      return `M ${firstPoint.x} ${baselineY} ${linePoints} L ${lastPoint.x} ${baselineY} Z`
    })
    const amountChartGridLines = [34, 74, 114, 154]

    const consumptionClassMap = {
      low: 'low',
      medium: 'medium',
      high: 'high',
      none: 'none'
    }

    const formatNumber = (value) => (
      value == null || Number.isNaN(Number(value))
        ? '-'
        : Number(value).toFixed(Number(value) % 1 === 0 ? 0 : 2)
    )

    const formatCurrency = (value) => `¥${Number(value || 0).toFixed(2)}`
    const formatDateTime = (value) => value ? String(value).replace('T', ' ').slice(0, 16) : '-'
    const formatFuelTypeText = (value) => (
      value === 'ELECTRIC'
        ? '交流 / 直流充电'
        : (fuelTypeOptions.find((item) => item.value === value)?.label || value || '-')
    )
    const applyLatestPrices = (payload = {}) => {
      latestFuelPrices.publishDate = payload.publishDate || payload.updateTime || ''
      latestFuelPrices.nextAdjustTime = payload.nextAdjustTime || payload.nextAdjustDate || ''
      latestFuelPrices.adjustWindow = payload.adjustWindow || payload.nextAdjustWindow || ''
      latestFuelPrices.priceChangeHint = payload.priceChangeHint || payload.priceTrend || payload.trend || ''
      latestFuelPrices.remark = payload.remark || payload.description || ''
      latestFuelPrices.region = payload.region || selectedFuelPriceRegion.value
      latestFuelPrices.dataSource = payload.dataSource || ''
      latestFuelPrices.onlineData = Boolean(payload.onlineData)
      latestFuelPrices.dataNotice = payload.dataNotice || ''
      latestFuelPrices.supportedRegions = Array.isArray(payload.supportedRegions)
        ? payload.supportedRegions
        : latestFuelPrices.supportedRegions
      latestFuelPrices.prices['92'] = Number(payload.prices?.['92'] ?? payload.price92 ?? 0)
      latestFuelPrices.prices['95'] = Number(payload.prices?.['95'] ?? payload.price95 ?? 0)
      latestFuelPrices.prices['98'] = Number(payload.prices?.['98'] ?? payload.price98 ?? 0)
      latestFuelPrices.prices.DIESEL = Number(payload.prices?.DIESEL ?? payload.priceDiesel ?? 0)
    }

    const priceRequests = createLatestRequestGuard()
    const recordListRequests = createLatestRequestGuard()
    const statisticsRequests = createLatestRequestGuard()
    const vehicleRequests = createLatestRequestGuard()
    const recordDetailRequests = createLatestRequestGuard()
    const loadLatestFuelPrices = async () => {
      const isCurrent = priceRequests.start()
      fuelPriceLoading.value = true
      try {
        const priceRes = await getLatestFuelPrices({region: selectedFuelPriceRegion.value})
        if (!isCurrent()) return
        applyLatestPrices(unwrapResponse(priceRes) || {})
      } catch (error) {
        if (!isCurrent()) return
        applyLatestPrices({
          region: selectedFuelPriceRegion.value,
          dataSource: '查询失败',
          dataNotice: error?.response?.data?.message || '暂时无法获取当前地区油价'
        })
      } finally {
        if (isCurrent()) fuelPriceLoading.value = false
      }
    }

    const handleFuelPriceRegionChange = () => {
      priceRequests.invalidate()
      fuelPriceLoading.value = false
      const supportedRegions = latestFuelPrices.supportedRegions
      applyLatestPrices({
        region: selectedFuelPriceRegion.value,
        dataSource: '等待查询',
        dataNotice: '点击“查询油价”后获取该地区最新参考价',
        supportedRegions
      })
    }

    const syncSelectedVehicle = () => {
      if (!consumptionVehicleOptions.value.length) {
        selectedVehicleName.value = ''
        return
      }
      if (!consumptionVehicleOptions.value.includes(selectedVehicleName.value)) {
        selectedVehicleName.value = consumptionVehicleOptions.value[0]
      }
    }

    const applyReports = (payload = {}) => {
      if (Array.isArray(payload.currentYearMonthlyFuel) && payload.currentYearMonthlyFuel.length) {
        monthlyFuelReport.value = payload.currentYearMonthlyFuel.map((item) => ({
          label: item.label || item.month || '',
          fuelVolume: Number(item.fuelVolume ?? item.totalFuelVolume ?? 0),
          totalAmount: Number(item.totalAmount ?? item.discountedAmount ?? item.actualAmount ?? 0)
        }))
      } else {
        monthlyFuelReport.value = []
      }

      if (Array.isArray(payload.yearlyCostStats) && payload.yearlyCostStats.length) {
        yearlyCostReport.value = payload.yearlyCostStats.map((item) => ({
          label: item.label || item.year || '',
          totalAmount: Number(item.totalAmount ?? item.discountedAmount ?? item.actualAmount ?? 0),
          totalFuelVolume: Number(item.totalFuelVolume ?? 0)
        }))
      } else {
        yearlyCostReport.value = []
      }
    }

    const loadRecordPage = async () => {
      const isCurrent = recordListRequests.start()
      loading.value = true
      try {
        const response = await listFuelRecords({pageNo: query.pageNo, pageSize: query.pageSize})
        if (!isCurrent()) return
        const payload = unwrapResponse(response) || {}
        const list = Array.isArray(payload) ? payload : (payload.list || payload.records || payload.rows || [])
        pagedRecords.value = list.map((item) => normalizeRecord(item))
        total.value = Number(payload.total ?? payload.count ?? list.length)
        if (!list.length && query.pageNo > totalPages.value) {
          query.pageNo = totalPages.value
          await loadRecordPage()
        }
      } catch (error) {
        if (!isCurrent()) return
        pagedRecords.value = []
        total.value = 0
        alert(error?.response?.data?.message || '加载油耗统计数据失败')
      } finally {
        if (isCurrent()) loading.value = false
      }
    }

    const refreshStatistics = async (pageRequest) => {
      const isCurrent = statisticsRequests.start()
      const [summaryResult, reportResult] = await Promise.allSettled([
        getFuelSummary().then(unwrapResponse), getFuelReports().then(unwrapResponse), pageRequest
      ])
      if (!isCurrent()) return

      const payload = summaryResult.status === 'fulfilled' ? summaryResult.value || {} : {}
      summary.totalAmount = Number(payload.totalPaidAmount ?? payload.discountedAmount ?? payload.totalAmount ?? 0)
      summary.totalDiscountAmount = Number(payload.totalDiscountAmount ?? 0)
      summary.totalFuelVolume = Number(payload.totalFuelVolume ?? 0)
      summary.averageUnitPrice = Number(payload.averageUnitPrice ?? 0)
      summary.averageConsumption = Number(payload.averageConsumption ?? 0)
      summary.currentMonthAmount = Number(payload.currentMonthAmount ?? 0)
      vehicleStats.value = Array.isArray(payload.vehicleStats) ? payload.vehicleStats : buildVehicleStats(pagedRecords.value)
      recentRecords.value = Array.isArray(payload.recentRecords)
        ? payload.recentRecords.map((item) => normalizeRecord(item))
        : buildRecentRecords(pagedRecords.value)
      syncSelectedVehicle()
      applyReports(reportResult.status === 'fulfilled' ? reportResult.value || {} : {})
    }

    const loadRecords = () => refreshStatistics(loadRecordPage())

    const loadFuelVehicles = async () => {
      const isCurrent = vehicleRequests.start()
      try {
        const response = await listFuelVehicles()
        if (!isCurrent()) return
        const payload = unwrapResponse(response) || []
        const list = Array.isArray(payload) ? payload : (payload.list || payload.records || [])
        fuelVehicles.value = list.map((item) => normalizeFuelVehicle(item))
      } catch (error) {
        if (!isCurrent()) return
        // 车辆接口不可用时仍保留历史记录推导出的兼容选项，避免阻断旧数据编辑。
        fuelVehicles.value = []
      }
    }

    // 机显单价和机显金额均可录入，始终以用户最后编辑的字段反算另一个字段。
    const machineAmountSource = ref('UNIT_PRICE')
    const syncMachineAmountFromUnitPrice = () => {
      machineAmountSource.value = 'UNIT_PRICE'
      form.totalAmount = Number(Math.max(
        0,
        Number(form.machineUnitPrice || 0) * Number(form.fuelVolume || 0)
      ).toFixed(2))
    }
    const syncMachineUnitPriceFromAmount = () => {
      machineAmountSource.value = 'TOTAL_AMOUNT'
      const volume = Number(form.fuelVolume || 0)
      if (volume > 0) {
        form.machineUnitPrice = Number((Number(form.totalAmount || 0) / volume).toFixed(3))
      }
    }
    const handleFuelVolumeInput = () => {
      if (machineAmountSource.value === 'TOTAL_AMOUNT') {
        syncMachineUnitPriceFromAmount()
        return
      }
      syncMachineAmountFromUnitPrice()
    }

    const resetForm = () => {
      const defaultVehicle = fuelVehicles.value.find((item) => item.defaultVehicle) || vehicleOptions.value[0]
      form.vehicleName = defaultVehicle?.vehicleName || ''
      form.fuelTime = formatDateTimeInput()
      form.odometerKm = 0
      form.fuelVolume = 0
      form.machineUnitPrice = 0
      form.totalAmount = 0
      form.discountedAmount = 0
      form.fuelType = '95'
      form.fillType = 'FULL'
      form.fuelWarningLight = false
      form.lastRecordKnown = true
      form.stationName = ''
      form.note = ''
      form.attachments = []
      handleFormVehicleChange()
    }

    const fillForm = (record) => {
      form.vehicleName = record.vehicleName || ''
      form.fuelTime = formatDateTimeInput(record.fuelTime || record.fuelDate)
      form.odometerKm = Number(record.odometerKm || 0)
      form.fuelVolume = Number(record.fuelVolume || 0)
      form.machineUnitPrice = Number(record.machineUnitPrice || 0)
      form.totalAmount = Number(record.totalAmount || 0)
      form.discountedAmount = Number(record.discountedAmount || 0)
      form.fuelType = record.fuelType || '95'
      form.fillType = record.fillType || 'FULL'
      form.fuelWarningLight = Boolean(record.fuelWarningLight)
      form.lastRecordKnown = record.lastRecordKnown !== false
      form.stationName = record.stationName || ''
      form.note = record.note || ''
      form.attachments = [...(record.attachments || [])]
      machineAmountSource.value = 'UNIT_PRICE'
    }

    const openCreateDialog = () => {
      if (recordFormBusy.value) return
      if (form.attachments.some((item) => item._pending)) discardPendingAttachments(form.attachments)
      dialogMode.value = 'create'
      editingId.value = ''
      resetForm()
      showDialog.value = true
    }

    const openEditDialog = (item) => {
      if (recordFormBusy.value) return
      if (form.attachments.some((item) => item._pending)) discardPendingAttachments(form.attachments)
      recordDetailRequests.invalidate()
      showDetailDialog.value = false
      dialogMode.value = 'edit'
      editingId.value = item.id
      fillForm(item)
      showDialog.value = true
    }

    const openDetailDialog = (item) => {
      recordDetailRequests.invalidate()
      detailRecord.value = item
      showDetailDialog.value = true
    }

    const closeDetailDialog = () => {
      recordDetailRequests.invalidate()
      showDetailDialog.value = false
      detailRecord.value = null
    }

    // 账单来源直接查询对应记录，避免目标不在当前分页时无法定位。
    watch(() => route.query.recordId, async (recordId) => {
      const isCurrent = recordDetailRequests.start()
      if (!recordId) return
      try {
        const response = await getFuelRecord(recordId)
        if (isCurrent()) openDetailDialog(normalizeRecord(unwrapResponse(response)))
      } catch (error) {
        if (isCurrent()) alert(error?.response?.data?.message || '打开加油记录失败')
      }
    }, {immediate: true})

    const closeDialog = () => {
      if (recordFormBusy.value) return
      if (form.attachments.some((item) => item._pending)) discardPendingAttachments(form.attachments)
      showDialog.value = false
      resetForm()
    }

    const handleFormVehicleChange = () => {
      const vehicle = vehicleOptions.value.find((item) => item.vehicleName === form.vehicleName)
      if (!vehicle) {
        return
      }
      applyFuelVehicleDefaults(form, vehicle)
      const price = Number(latestFuelPrices.prices[form.fuelType] || 0)
      form.machineUnitPrice = price
      syncMachineAmountFromUnitPrice()
    }

    const vehicleBaselineKey = ref(0)

    const resetVehicleForm = () => {
      vehicleBaselineKey.value += 1
      vehicleDialogMode.value = 'create'
      editingVehicleId.value = ''
      vehicleForm.vehicleName = ''
      vehicleForm.energyType = 'FUEL'
      vehicleForm.defaultFuelType = '95'
      vehicleForm.defaultVehicle = fuelVehicles.value.length === 0
    }

    const openVehicleDialog = async () => {
      await loadFuelVehicles()
      resetVehicleForm()
      showVehicleDialog.value = true
    }

    const closeVehicleDialog = () => {
      if (vehicleSubmitting.value) {
        return
      }
      showVehicleDialog.value = false
      resetVehicleForm()
    }

    const handleVehicleEnergyTypeChange = () => {
      vehicleForm.defaultFuelType = vehicleForm.energyType === 'ELECTRIC' ? 'ELECTRIC' : '95'
    }

    const openVehicleEdit = (vehicle) => {
      vehicleDialogMode.value = 'edit'
      editingVehicleId.value = vehicle.id
      vehicleForm.vehicleName = vehicle.vehicleName
      vehicleForm.energyType = vehicle.energyType
      vehicleForm.defaultFuelType = vehicle.defaultFuelType
      vehicleForm.defaultVehicle = vehicle.defaultVehicle
      vehicleBaselineKey.value += 1
    }

    const buildVehiclePayload = () => ({
      vehicleName: vehicleForm.vehicleName,
      energyType: vehicleForm.energyType,
      defaultFuelType: vehicleForm.defaultFuelType,
      defaultVehicle: vehicleForm.defaultVehicle
    })

    const submitVehicle = async () => {
      if (!vehicleForm.vehicleName) {
        alert('请输入车辆名称')
        return
      }
      if (vehicleSubmitting.value) {
        return
      }
      vehicleSubmitting.value = true
      try {
        if (vehicleDialogMode.value === 'create') {
          await createFuelVehicle(buildVehiclePayload())
        } else {
          await updateFuelVehicle(editingVehicleId.value, buildVehiclePayload())
        }
        await loadFuelVehicles()
        resetVehicleForm()
      } catch (error) {
        alert(error?.response?.data?.message || '保存车辆失败')
      } finally {
        vehicleSubmitting.value = false
      }
    }

    const removeVehicle = async (vehicle) => {
      if (!await confirmDialog(`删除“${vehicle.vehicleName}”后不能再从车辆列表选择它。`, {
        title: '删除车辆？',
        confirmText: '删除车辆'
      })) {
        return
      }
      try {
        await deleteFuelVehicle(vehicle.id)
        await loadFuelVehicles()
        if (editingVehicleId.value === vehicle.id) {
          resetVehicleForm()
        }
      } catch (error) {
        alert(error?.response?.data?.message || '删除车辆失败')
      }
    }

    const buildFormPayload = () => {
      const fuelVolume = Number(form.fuelVolume || 0)
      return {
        vehicleName: form.vehicleName,
        fuelTime: form.fuelTime,
        odometerKm: Number(form.odometerKm || 0),
        fuelVolume,
        machineUnitPrice: form.machineUnitPrice === '' ? null : Number(form.machineUnitPrice),
        totalAmount: calculatedMachineAmount.value,
        discountAmount: calculatedDiscountAmount.value,
        discountedAmount: actualPaidAmount.value,
        unitPrice: calculatedActualUnitPrice.value,
        fuelType: form.fuelType,
        fillType: form.fillType,
        fuelWarningLight: form.fuelWarningLight,
        lastRecordKnown: form.lastRecordKnown,
        stationName: form.stationName,
        note: form.note,
        attachmentIds: form.attachments.map((item) => item.id)
      }
    }

    const submitDialog = async () => {
      if (recordFormBusy.value) return
      const error = validateFuelRecord(form, {dateField: 'fuelTime'})
      if (error) {
        alert(error)
        return
      }

      const payload = buildFormPayload()
      submitting.value = true
      try {
        if (dialogMode.value === 'create') {
          await createFuelRecord(payload)
        } else {
          await updateFuelRecord(editingId.value, payload)
        }
        showDialog.value = false
        resetForm()
        await loadRecords()
      } catch (error) {
        alert(error?.response?.data?.message || '保存加油记录失败')
      } finally {
        submitting.value = false
      }
    }

    const removeRecord = async (item) => {
      if (!await confirmDialog(`【${item.vehicleName} / ${item.fuelDate}】这条加油记录将被永久删除。`, {
        title: '删除加油记录？',
        confirmText: '删除记录'
      })) {
        return
      }
      try {
        await deleteFuelRecord(item.id)
        await loadRecords()
      } catch (error) {
        alert(error?.response?.data?.message || '删除加油记录失败')
      }
    }

    const changePage = (offset) => {
      const nextPage = query.pageNo + offset
      if (nextPage < 1 || nextPage > totalPages.value) {
        return
      }
      query.pageNo = nextPage
      loadRecordPage()
    }

    const handlePageSizeChange = () => {
      query.pageNo = 1
      loadRecordPage()
    }

    const goBack = () => {
      router.push('/home')
    }

    const switchConsumptionVehicle = (vehicleName) => {
      selectedVehicleName.value = vehicleName
    }

    const getBarWidth = (value, maxValue) => {
      if (!value || !maxValue) {
        return 0
      }
      return Math.max(6, (Number(value) / Number(maxValue)) * 100)
    }

    onMounted(() => {
      loadFuelVehicles()
      loadRecords()
    })

    return {
      openRowDetail,
      vehicleBaselineKey,
      loading,
      submitting,
      total,
      pagedRecords,
      summary,
      vehicleStats,
      recentRecords,
      monthlyFuelReport,
      yearlyCostReport,
      fuelVehicles,
      fuelPriceLoading,
      latestFuelPrices,
      selectedFuelPriceRegion,
      fuelPriceRegionOptions,
      latestConsumptionRecord,
      consumptionVehicleOptions,
      activeConsumptionVehicleName,
      activeVehicleAverageConsumption,
      fuelPriceExtraItems,
      query,
      form,
      vehicleForm,
      showDialog,
      showDetailDialog,
      showVehicleDialog,
      dialogMode,
      vehicleDialogMode,
      detailRecord,
      vehicleSubmitting,
      pageSizeOptions,
      fuelTypeOptions,
      fillTypeOptions,
      vehicleEnergyTypeOptions,
      currentYearLabel,
      fuelPriceCards,
      vehicleOptions,
      formFuelTypeOptions,
      formFillTypeOptions,
      vehicleDefaultFuelTypeOptions,
      calculatedMachineAmount,
      calculatedActualUnitPrice,
      calculatedDiscountAmount,
      syncMachineAmountFromUnitPrice,
      syncMachineUnitPriceFromAmount,
      handleFuelVolumeInput,
      energyFieldLabels,
      totalPages,
      maxYearlyCost,
      yearFuelVolume,
      yearPaidAmount,
      activeFuelMonthCount,
      averageMonthlyPaidAmount,
      monthlyPeakVolume,
      monthlyPeakAmount,
      monthlyVolumeBars,
      monthlyAmountPoints,
      monthlyAmountPolyline,
      monthlyAmountAreaPath,
      amountChartGridLines,
      consumptionClassMap,
      formatNumber,
      formatCurrency,
      formatDateTime,
      getFuelDisplay,
      aggregateEnergy,
      headlineEnergy,
      headlineConsumptionDelta,
      getVehicleEnergyType,
      formatRecordConsumption,
      formatFuelTypeText,
      formatVehicleEnergyText: (value) => value === 'ELECTRIC' ? '新能源' : '燃油车',
      getConsumptionLevel,
      getBarWidth,
      recordFormBusy,
      attachmentUploading,
      switchConsumptionVehicle,
      changePage,
      handlePageSizeChange,
      openCreateDialog,
      openVehicleDialog,
      openDetailDialog,
      openEditDialog,
      closeDetailDialog,
      closeDialog,
      submitDialog,
      closeVehicleDialog,
      resetVehicleForm,
      handleVehicleEnergyTypeChange,
      openVehicleEdit,
      submitVehicle,
      removeVehicle,
      handleFormVehicleChange,
      removeRecord,
      handleFuelPriceRegionChange,
      loadLatestFuelPrices,
      loadRecords,
      goBack
    }
  }
}
</script>

<style scoped>
.fuel-page {
  min-height: 100vh;
  height: 100%;
  padding: 18px 22px 26px;
  color: var(--theme-text);
  overflow: auto;
}

.mobile-action-dock {
  display: none;
}

.headline-switch-btn:active,
.action-btn:active,
.ghost-btn:active,
.mini-btn:active,
.mobile-record-card:active {
  transform: scale(0.97);
  transition-duration: 100ms;
}

.headline-panel,
.price-panel,
.list-panel,
.insight-panel,
.report-panel {
  border: 1px solid var(--theme-border);
  background: var(--theme-surface);
  box-shadow: var(--theme-shadow-sm);
  backdrop-filter: blur(16px);
}

.headline-panel,
.price-panel,
.list-panel,
.insight-panel,
.report-panel {
  border-radius: 18px;
  padding: 16px 18px;
}

.toolbar,
.panel-head,
.pager,
.insight-head,
.stats-row,
.recent-item,
.dialog-actions,
.mobile-card-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.toolbar,
.panel-head,
.pager,
.insight-head,
.stats-row,
.recent-item {
  justify-content: space-between;
}

.headline-panel,
.price-panel {
  margin-bottom: 14px;
}

.headline-panel {
  padding: 0;
  overflow: hidden;
}

.headline-card {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(340px, 0.95fr);
  gap: 0;
  color: var(--theme-on-accent);
  background:
    radial-gradient(circle at 82% 10%, rgba(96, 192, 255, 0.22), transparent 36%),
    radial-gradient(circle at 12% 100%, rgba(39, 213, 164, 0.14), transparent 42%),
    linear-gradient(135deg, rgba(8, 29, 48, 0.96), rgba(14, 58, 87, 0.88));
}

.headline-copy,
.headline-stats {
  padding: 20px 24px;
}

.headline-copy {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 16px;
}

.headline-topline {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.headline-label {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: rgba(175, 224, 255, 0.85);
}

.headline-switches {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  max-width: 100%;
}

.headline-switch-btn {
  min-height: 30px;
  padding: 0 12px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  color: rgba(255, 255, 255, 0.82);
  font-size: 12px;
  cursor: pointer;
  transition: background 0.18s ease, border-color 0.18s ease, transform 0.18s ease;
  touch-action: manipulation;
}

.headline-switch-btn:hover {
  transform: translateY(-1px);
  border-color: rgba(123, 211, 255, 0.42);
}

.headline-switch-btn.active {
  border-color: rgba(123, 211, 255, 0.52);
  background: linear-gradient(135deg, rgba(20, 150, 255, 0.3), rgba(39, 213, 164, 0.28));
  color: #f4fbff;
}

.headline-main {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.headline-metric-row {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 10px 14px;
}

.headline-value {
  font-size: clamp(32px, 3.8vw, 44px);
  line-height: 1.04;
  letter-spacing: -0.04em;
  font-variant-numeric: tabular-nums;
}

.headline-delta {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: 0.01em;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(255, 255, 255, 0.1);
  color: rgba(255, 255, 255, 0.88);
}

.headline-delta.better {
  border-color: rgba(74, 222, 168, 0.42);
  background: rgba(34, 197, 138, 0.18);
  color: #86f3ca;
}

.headline-delta.higher {
  border-color: rgba(251, 191, 36, 0.42);
  background: rgba(245, 158, 11, 0.18);
  color: #fde68a;
}

.headline-meta {
  margin: 0;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.74);
  line-height: 1.5;
}

.headline-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.headline-create-btn,
.headline-secondary-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 38px;
  padding: 0 18px;
  border-radius: 12px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.16s ease, box-shadow 0.16s ease, background 0.16s ease, border-color 0.16s ease;
  touch-action: manipulation;
}

.headline-create-btn {
  border: 1px solid rgba(135, 214, 255, 0.55);
  background: linear-gradient(135deg, #1ea7ff, #0b78f0);
  color: #fff;
  box-shadow: 0 8px 20px rgba(11, 120, 240, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.28);
}

.headline-create-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 10px 24px rgba(11, 120, 240, 0.44), inset 0 1px 0 rgba(255, 255, 255, 0.34);
}

.headline-create-btn:active:not(:disabled),
.headline-secondary-btn:active:not(:disabled) {
  transform: scale(0.97);
}

.headline-create-icon {
  font-size: 15px;
  line-height: 1;
}

.headline-secondary-btn {
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(255, 255, 255, 0.08);
  color: rgba(255, 255, 255, 0.9);
}

.headline-secondary-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  border-color: rgba(255, 255, 255, 0.32);
  background: rgba(255, 255, 255, 0.14);
}

.headline-create-btn:disabled,
.headline-secondary-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.headline-stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  align-content: center;
  border-left: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.04);
}

.headline-stat {
  display: grid;
  gap: 5px;
  padding: 12px 14px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.06);
}

.headline-stat span {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.68);
}

.headline-stat strong {
  font-size: 20px;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}

.fuel-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(300px, 0.9fr);
  gap: 14px;
}

.report-panel {
  margin-top: 14px;
}

.panel-title,
.insight-title,
.mobile-record-title {
  margin: 0;
}

.panel-tip,
.subtle-empty,
.mobile-record-subtitle {
  margin: 6px 0 0;
  color: var(--theme-text-muted);
}

.toolbar-left,
.toolbar-right,
.row-actions,
.mobile-card-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.consumption-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 28px;
  padding: 0 10px;
  border-radius: 999px;
  font-size: 12px;
}

.price-date {
  font-size: 12px;
  color: var(--theme-text-muted);
}

.price-panel-head {
  align-items: flex-end;
}

.price-head-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
}

.price-region-picker {
  display: flex;
  align-items: center;
  min-height: 38px;
  padding: 0 4px 0 12px;
  border: 1px solid var(--theme-border);
  border-radius: 12px;
  color: var(--theme-text-muted);
  background: color-mix(in srgb, var(--theme-control-surface) 88%, transparent);
  font-size: 11px;
  transition: border-color 160ms ease-out, background 160ms ease-out;
}

.price-region-picker:focus-within {
  border-color: var(--theme-focus-ring);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--theme-focus-ring) 22%, transparent);
}

.price-region-picker select {
  min-width: 72px;
  height: 36px;
  padding: 0 24px 0 8px;
  border: 0;
  outline: none;
  color: var(--theme-text);
  background: transparent;
  font: inherit;
  font-size: 13px;
  font-weight: 650;
  cursor: pointer;
}

.price-refresh-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 82px;
  height: 38px;
  padding: 0 14px;
  border: 1px solid var(--theme-border);
  border-radius: 12px;
  color: var(--theme-link);
  background: color-mix(in srgb, var(--theme-control-surface) 88%, transparent);
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  transition: transform 100ms ease-out, border-color 160ms ease-out, background 160ms ease-out;
}

.price-refresh-btn:hover {
  border-color: var(--theme-border-strong);
  background: var(--theme-surface-hover);
}

.price-refresh-btn:active {
  transform: scale(0.94);
}

.price-refresh-btn:disabled,
.price-region-picker:has(select:disabled) {
  cursor: wait;
  opacity: 0.62;
}

.price-source-row {
  display: flex;
  align-items: center;
  gap: 7px;
  min-height: 24px;
  margin-top: 8px;
  color: var(--theme-text-muted);
  font-size: 11px;
}

.price-source-row > span + span::before {
  margin-right: 7px;
  color: var(--theme-border-strong);
  content: "·";
}

.price-source-badge {
  display: inline-flex;
  align-items: center;
  min-height: 22px;
  padding: 0 8px;
  border: 1px solid color-mix(in srgb, var(--theme-text-muted) 30%, transparent);
  border-radius: 999px;
  color: var(--theme-text-soft);
  background: color-mix(in srgb, var(--theme-control-surface) 82%, transparent);
  font-weight: 650;
}

.price-source-badge.online {
  border-color: color-mix(in srgb, #30d6c0 38%, transparent);
  color: #30d6c0;
  background: color-mix(in srgb, #30d6c0 10%, transparent);
}

.price-grid {
  transition: opacity 160ms ease-out;
}

.price-grid.loading {
  opacity: 0.5;
}

.price-layout,
.price-grid,
.report-grid {
  display: grid;
  gap: 12px;
}

.price-layout {
  grid-template-columns: minmax(250px, 0.7fr) minmax(0, 1.5fr);
  align-items: stretch;
}

.price-info {
  min-width: 0;
}

.price-grid {
  margin-top: 10px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.price-extra-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
  margin-top: 10px;
}

.report-grid {
  grid-template-columns: 1fr;
}

.price-card,
.report-card {
  border-radius: 16px;
  border: 1px solid var(--theme-border);
  background: var(--theme-surface-muted);
}

.price-card {
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.price-card strong {
  font-size: 16px;
  line-height: 1.15;
}

.price-card span {
  font-size: 12px;
  color: var(--theme-text-muted);
}

.price-extra-item {
  display: grid;
  gap: 4px;
  padding: 10px 12px;
  border-radius: 14px;
  border: 1px solid var(--theme-border);
  background: var(--theme-surface-muted);
}

.price-extra-item span {
  font-size: 12px;
  color: var(--theme-text-muted);
}

.price-extra-item strong {
  line-height: 1.45;
  font-size: 14px;
  color: var(--theme-text);
}

.report-card {
  padding: 14px;
}

.form-inline-grid,
.summary-grid,
.mobile-record-grid {
  display: grid;
  gap: 12px;
}

.form-inline-grid {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.summary-grid {
  margin-top: 14px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.form-field span,
.mobile-record-grid span,
.summary-card span {
  font-size: 12px;
  color: var(--theme-text-muted);
}

.form-field span i,
.record-status-field > span i {
  color: #ff5b61;
  font-style: normal;
}

.form-link-btn {
  align-self: flex-start;
  padding: 0;
  border: 0;
  color: var(--theme-link);
  background: transparent;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.input {
  width: 100%;
  min-height: 40px;
  padding: 9px 12px;
  border: 1px solid var(--theme-border-strong);
  border-radius: 12px;
  background: var(--theme-field-surface);
  color: var(--theme-text);
  outline: none;
}

.input::placeholder {
  color: var(--theme-text-muted);
}

.textarea {
  resize: vertical;
  min-height: 92px;
}

.action-btn,
.ghost-btn,
.mini-btn {
  border: none;
  border-radius: 10px;
  color: var(--theme-text-soft);
  cursor: pointer;
}

.action-btn,
.ghost-btn {
  min-height: 38px;
  padding: 0 14px;
}

.action-btn {
  background: linear-gradient(135deg, #1996ff, #27d5a4);
  color: var(--theme-on-accent);
}

.ghost-btn {
  background: var(--theme-control-surface);
}

.mini-btn {
  min-height: 30px;
  padding: 0 10px;
  background: var(--theme-control-surface);
}

.mini-btn.danger {
  background: rgba(239, 68, 68, 0.65);
}

.table-wrap {
  margin-top: 14px;
  overflow-x: auto;
}

.record-table {
  width: 100%;
  min-width: 820px;
  border-collapse: collapse;
}

.record-table th,
.record-table td {
  padding: 10px 8px;
  text-align: left;
  border-bottom: 1px solid var(--theme-table-divider);
  font-size: 13px;
  white-space: nowrap;
}

.record-table td:nth-child(6) {
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.record-table th {
  color: var(--theme-table-head-text);
  font-weight: 600;
}

.mobile-record-list {
  display: none;
  margin-top: 14px;
  gap: 12px;
}

.mobile-record-card,
.summary-card,
.stats-row,
.recent-item {
  border-radius: 16px;
  border: 1px solid var(--theme-border);
  background: var(--theme-surface-muted);
}

.mobile-record-card {
  padding: 14px;
}

.mobile-record-head {
  display: flex;
  justify-content: space-between;
  gap: 10px;
}

.mobile-record-grid {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  margin-top: 12px;
}

.mobile-record-grid p {
  margin: 0;
  padding: 11px 12px;
  border-radius: 12px;
  background: var(--theme-control-surface);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.mobile-record-grid strong {
  font-size: 14px;
  word-break: break-word;
}

.mobile-record-grid .wide {
  grid-column: 1 / -1;
}

.consumption-chip.none {
  background: var(--theme-control-surface);
  color: var(--theme-text-soft);
}

.consumption-chip.low {
  background: rgba(34, 197, 94, 0.22);
  color: #bbf7d0;
}

.consumption-chip.medium {
  background: rgba(59, 130, 246, 0.22);
  color: #dbeafe;
}

.consumption-chip.high {
  background: rgba(239, 68, 68, 0.22);
  color: #fecaca;
}

.summary-card {
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.summary-card strong {
  font-size: 22px;
  line-height: 1.2;
}

.trend-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 18px;
  overflow: hidden;
  border-color: color-mix(in srgb, var(--theme-border-strong) 72%, transparent);
  background:
    radial-gradient(circle at 12% 0%, rgba(48, 214, 192, 0.1), transparent 34%),
    radial-gradient(circle at 92% 8%, rgba(255, 159, 10, 0.1), transparent 30%),
    color-mix(in srgb, var(--theme-surface-muted) 92%, transparent);
  box-shadow:
    inset 0 1px 0 color-mix(in srgb, var(--theme-highlight-soft) 80%, transparent),
    0 16px 40px color-mix(in srgb, var(--theme-scrim) 16%, transparent);
}

.trend-card-head {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
}

.trend-eyebrow {
  display: block;
  margin-bottom: 5px;
  color: #30d6c0;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
}

.trend-summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(92px, 1fr));
  gap: 8px;
  min-width: min(100%, 360px);
}

.trend-summary > div {
  display: grid;
  gap: 3px;
  padding: 9px 11px;
  border: 1px solid color-mix(in srgb, var(--theme-border) 76%, transparent);
  border-radius: 12px;
  background: color-mix(in srgb, var(--theme-control-surface) 76%, transparent);
  backdrop-filter: blur(16px) saturate(140%);
  -webkit-backdrop-filter: blur(16px) saturate(140%);
}

.trend-summary span {
  color: var(--theme-text-muted);
  font-size: 10px;
}

.trend-summary strong {
  color: var(--theme-text);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.01em;
}

.analytics-chart-grid > .is-full-width {
  grid-column: 1 / -1;
}

.analytics-chart-grid {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.analytics-chart-card {
  min-width: 0;
  padding: 14px;
  border: 1px solid color-mix(in srgb, var(--theme-border) 80%, transparent);
  border-radius: 18px;
  background: color-mix(in srgb, var(--theme-surface) 74%, transparent);
  box-shadow: inset 0 1px 0 color-mix(in srgb, var(--theme-highlight-soft) 72%, transparent);
  backdrop-filter: blur(22px) saturate(145%);
  -webkit-backdrop-filter: blur(22px) saturate(145%);
}

.analytics-chart-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.analytics-chart-head h3 {
  margin: 5px 0 0;
  color: var(--theme-text);
  font-size: 15px;
  line-height: 1.2;
  letter-spacing: -0.015em;
}

.chart-kicker {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--theme-text-muted);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.06em;
}

.chart-kicker::before {
  width: 14px;
  height: 3px;
  border-radius: 999px;
  content: "";
}

.chart-kicker.fuel::before {
  background: #30d6c0;
  box-shadow: 0 0 12px rgba(48, 214, 192, 0.46);
}

.chart-kicker.amount::before {
  background: #ff9f0a;
  box-shadow: 0 0 12px rgba(255, 159, 10, 0.42);
}

.chart-peak {
  display: grid;
  justify-items: end;
  gap: 2px;
  text-align: right;
}

.chart-peak span {
  color: var(--theme-text-muted);
  font-size: 10px;
}

.chart-peak strong {
  color: var(--theme-text);
  font-size: 14px;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em;
}

.volume-chart {
  position: relative;
  height: 218px;
  margin-top: 12px;
  padding-top: 10px;
}

.volume-chart-guides {
  position: absolute;
  inset: 34px 0 28px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  pointer-events: none;
}

.volume-chart-guides i {
  width: 100%;
  border-top: 1px dashed color-mix(in srgb, var(--theme-chart-grid) 78%, transparent);
}

.volume-bars {
  position: absolute;
  z-index: 1;
  inset: 10px 0 0;
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  align-items: stretch;
  gap: clamp(3px, 0.8vw, 8px);
}

.volume-bar-item {
  display: grid;
  grid-template-rows: 24px minmax(0, 1fr) 24px;
  align-items: end;
  min-width: 0;
  padding: 0;
  border: 0;
  outline: none;
  color: inherit;
  background: transparent;
  cursor: pointer;
  touch-action: manipulation;
  transition: transform 100ms ease-out;
}

.volume-bar-item:active {
  transform: scale(0.97);
}

.volume-bar-item:focus-visible {
  border-radius: 8px;
  outline: 2px solid var(--theme-focus-ring);
  outline-offset: 2px;
}

.volume-bar-value,
.volume-bar-month {
  overflow: hidden;
  color: var(--theme-text-muted);
  font-size: 9px;
  font-variant-numeric: tabular-nums;
  line-height: 1;
  text-align: center;
  text-overflow: clip;
  white-space: nowrap;
}

.volume-bar-value {
  align-self: start;
  opacity: 0;
  transform: translateY(3px);
  transition: opacity 140ms ease-out, transform 180ms ease-out;
}

.volume-bar-item:hover .volume-bar-value,
.volume-bar-item:focus-visible .volume-bar-value {
  opacity: 1;
  transform: translateY(0);
}

.volume-bar-track {
  position: relative;
  align-self: stretch;
  justify-self: center;
  width: clamp(8px, 48%, 22px);
  overflow: hidden;
  border-radius: 8px 8px 4px 4px;
  background: color-mix(in srgb, var(--theme-control-surface) 84%, transparent);
}

.volume-bar-track > i {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  border-radius: inherit;
  background: linear-gradient(180deg, #65ead8 0%, #30d6c0 48%, #0a8f83 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.38),
    0 0 16px rgba(48, 214, 192, 0.22);
  transition: height 420ms cubic-bezier(0.2, 0.82, 0.2, 1), filter 160ms ease-out;
}

.volume-bar-item:hover .volume-bar-track > i,
.volume-bar-item:focus-visible .volume-bar-track > i {
  filter: brightness(1.14);
}

.volume-bar-item.empty {
  opacity: 0.46;
}

.volume-bar-item.empty .volume-bar-track::after {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  height: 2px;
  border-radius: 999px;
  background: var(--theme-text-muted);
  content: "";
}

.volume-bar-month {
  align-self: end;
  padding-top: 8px;
}

.amount-area-chart {
  position: relative;
  margin-top: 10px;
}

.amount-area-svg {
  display: block;
  width: 100%;
  height: 190px;
  overflow: visible;
}

.amount-chart-grid-line {
  stroke: color-mix(in srgb, var(--theme-chart-grid) 82%, transparent);
  stroke-width: 1;
  stroke-dasharray: 3 5;
  vector-effect: non-scaling-stroke;
}

.amount-chart-area {
  fill: url(#fuel-spend-area);
}

.amount-chart-line {
  fill: none;
  stroke: #ff9f0a;
  stroke-width: 3;
  stroke-linecap: round;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
  filter: drop-shadow(0 5px 8px rgba(255, 159, 10, 0.18));
}

.amount-chart-point {
  color: #ffb340;
  transition: opacity 140ms ease-out;
}

.amount-chart-point-halo {
  fill: currentColor;
  opacity: 0.12;
  transition: opacity 140ms ease-out;
}

.amount-chart-point-core {
  fill: currentColor;
  stroke: var(--theme-chart-point-stroke);
  stroke-width: 1.5;
  vector-effect: non-scaling-stroke;
}

.amount-chart-point:hover .amount-chart-point-halo,
.amount-chart-point.peak .amount-chart-point-halo {
  opacity: 0.34;
}

.amount-chart-point.empty {
  color: var(--theme-text-muted);
  opacity: 0.42;
}

.amount-chart-months {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  margin: -13px 0 0;
}

.amount-chart-months span {
  overflow: hidden;
  color: var(--theme-text-muted);
  font-size: 9px;
  line-height: 1;
  text-align: center;
  white-space: nowrap;
}

.bar-chart {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 14px;
}

.bar-row {
  display: grid;
  grid-template-columns: 54px minmax(0, 1fr) 126px;
  gap: 12px;
  align-items: center;
}

.bar-label {
  font-size: 12px;
  color: var(--theme-chart-axis);
}

.bar-track {
  position: relative;
  height: 12px;
  border-radius: 999px;
  background: var(--theme-chart-grid);
  overflow: hidden;
}

.bar-fill {
  height: 100%;
  border-radius: 999px;
}

.bar-fill.monthly {
  background: linear-gradient(90deg, rgba(59, 130, 246, 0.92), rgba(45, 212, 191, 0.92));
}

.bar-fill.yearly {
  background: linear-gradient(90deg, rgba(249, 115, 22, 0.92), rgba(239, 68, 68, 0.92));
}

.bar-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
}

.bar-meta strong,
.bar-meta span {
  font-size: 12px;
}

.insight-block {
  margin-top: 16px;
}

.insight-title {
  font-size: 16px;
}

.stats-list,
.recent-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.stats-row,
.recent-item {
  padding: 12px 14px;
}

.stats-row > div,
.recent-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.recent-item {
  cursor: pointer;
}

.empty-state {
  min-height: 220px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--theme-text-muted);
}

.pager {
  margin-top: 16px;
  flex-wrap: wrap;
}

.pager-left,
.pager-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.pager-select {
  border: none;
  outline: none;
  border-radius: 8px;
  height: 32px;
  padding: 0 8px;
  color: var(--theme-text);
  background: var(--theme-control-surface);
}

.pager-select option {
  color: var(--theme-text);
}

.dialog-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.energy-calculation-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px;
  border: 1px solid var(--theme-border);
  border-radius: 16px;
  background: color-mix(in srgb, var(--theme-surface-muted) 84%, transparent);
}

.calculation-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 22px minmax(0, 1fr) 22px minmax(0, 1fr);
  align-items: end;
  gap: 8px;
}

.calculation-row.secondary {
  padding-top: 12px;
  border-top: 1px solid var(--theme-table-divider);
}

.calculation-operator {
  align-self: end;
  padding-bottom: 10px;
  color: var(--theme-text-muted);
  font-size: 20px;
  text-align: center;
}

.calculation-input {
  font-variant-numeric: tabular-nums;
}

.calculation-result {
  min-height: 40px;
}

.calculation-result strong {
  display: flex;
  align-items: center;
  min-height: 40px;
  padding: 0 12px;
  border-radius: 12px;
  color: var(--theme-text);
  background: var(--theme-field-surface);
  font-size: 17px;
  font-variant-numeric: tabular-nums;
}

.calculation-result.emphasis strong {
  color: #54e3b1;
}

.record-status-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.record-status-grid-single {
  grid-template-columns: minmax(0, 1fr);
}

.record-status-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.record-status-field > span {
  color: var(--theme-text-muted);
  font-size: 12px;
}

.segmented-control {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}

.segmented-control button {
  min-height: 40px;
  padding: 0 8px;
  border: 1px solid var(--theme-border-strong);
  border-radius: 11px;
  color: var(--theme-text-muted);
  background: var(--theme-control-surface);
  cursor: pointer;
  transition: transform 100ms ease-out, color 180ms ease, background 180ms ease, border-color 180ms ease;
}

.segmented-control button.active {
  border-color: rgba(39, 213, 164, 0.42);
  color: var(--theme-on-accent);
  background: linear-gradient(135deg, #1996ff, #27d5a4);
}

.segmented-control button:active {
  transform: scale(0.97);
}

.vehicle-dialog {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.vehicle-form {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(150px, 0.7fr) minmax(150px, 0.85fr);
  gap: 12px;
  padding: 14px;
  border: 1px solid var(--theme-border);
  border-radius: 16px;
  background: var(--theme-surface-muted);
}

.vehicle-default-option {
  grid-column: 1 / -1;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 28px;
  color: var(--theme-text-soft);
  font-size: 13px;
  cursor: pointer;
}

.vehicle-default-option input {
  width: 16px;
  height: 16px;
  accent-color: var(--theme-link);
}

.vehicle-list-head,
.vehicle-item,
.vehicle-item-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.vehicle-list-head {
  justify-content: space-between;
}

.vehicle-list-head h4 {
  margin: 0;
  font-size: 15px;
}

.vehicle-list-head span {
  color: var(--theme-text-muted);
  font-size: 13px;
}

.vehicle-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.vehicle-item {
  min-height: 70px;
  padding: 12px 14px;
  border: 1px solid var(--theme-border);
  border-radius: 14px;
  background: var(--theme-surface-muted);
}

.vehicle-item-main {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 4px;
}

.vehicle-item-main strong {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vehicle-item-main span {
  color: var(--theme-text-muted);
  font-size: 12px;
}

.default-vehicle-chip {
  display: inline-flex;
  align-items: center;
  min-height: 24px;
  padding: 0 8px;
  border-radius: 999px;
  color: var(--theme-link);
  background: var(--theme-accent-soft);
  font-size: 11px;
  font-weight: 600;
}

.dialog-actions {
  justify-content: flex-end;
  flex-wrap: wrap;
}

.detail-dialog-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 16px;
}

.mobile-detail-hint {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 40px;
  padding: 0;
  border: 0;
  color: var(--theme-link);
  background: transparent;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.mobile-detail-hint > span {
  font-size: 22px;
  line-height: 1;
}

.mobile-secondary-actions {
  display: flex;
  gap: 8px;
}

@media (max-width: 1100px) {
  .headline-card,
  .price-layout,
  .fuel-layout {
    grid-template-columns: 1fr;
  }

  .headline-stats {
    border-left: none;
    border-top: 1px solid rgba(255, 255, 255, 0.1);
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 860px) {
  .price-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .analytics-chart-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 720px) {
  .fuel-page {
    padding: 0 12px calc(112px + env(safe-area-inset-bottom));
    scroll-padding-top: calc(68px + env(safe-area-inset-top));
    font-family: system-ui, -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif;
    font-optical-sizing: auto;
  }

  .headline-card,
  .price-panel,
  .toolbar,
  .pager,
  .dialog-actions {
    flex-direction: column;
    align-items: stretch;
  }

  .headline-switches::-webkit-scrollbar {
    display: none;
  }

  .headline-card {
    display: block;
  }

  .headline-copy {
    padding: 18px 16px;
    gap: 14px;
  }

  .headline-actions {
    width: 100%;
  }

  .headline-create-btn,
  .headline-secondary-btn {
    min-height: 42px;
  }

  .headline-create-btn {
    flex: 1 1 auto;
  }

  .headline-label {
    font-size: 11px;
  }

  .headline-switches {
    width: 100%;
    padding-bottom: 2px;
    flex-wrap: nowrap;
    justify-content: flex-start;
    overflow-x: auto;
    scroll-snap-type: x proximity;
    scrollbar-width: none;
  }

  .headline-switch-btn {
    flex: 0 0 auto;
    min-height: 36px;
    scroll-snap-align: start;
  }

  .headline-value {
    font-size: clamp(38px, 12vw, 54px);
    letter-spacing: -0.055em;
  }

  .headline-meta {
    font-size: 13px;
  }

  .headline-stats {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
    padding-top: 12px;
    padding-bottom: 12px;
  }

  .headline-stat {
    min-width: 0;
    padding: 10px;
  }

  .headline-stat strong {
    overflow: hidden;
    font-size: clamp(14px, 4vw, 18px);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .toolbar-left,
  .toolbar-right,
  .pager-left,
  .pager-right {
    width: 100%;
  }

  .toolbar-left {
    display: none;
  }

  .toolbar {
    padding: 0;
    margin-top: 10px;
    background: transparent;
  }

  .toolbar-right {
    justify-content: flex-end;
    color: var(--theme-text-muted);
    font-size: 13px;
  }

  .toolbar-left .action-btn,
  .toolbar-left .ghost-btn,
  .pager-right .ghost-btn,
  .dialog-actions .action-btn,
  .dialog-actions .ghost-btn {
    flex: 1 1 calc(50% - 6px);
  }

  .desktop-table {
    display: none;
  }

  .mobile-record-list {
    display: grid;
  }

  .mobile-record-card {
    padding: 16px;
    border-radius: 20px;
    box-shadow: var(--theme-shadow-xs);
  }

  .mobile-record-grid {
    gap: 8px;
  }

  .mobile-record-grid p {
    min-height: 64px;
  }

  .mobile-card-actions {
    min-height: 52px;
    margin-top: 12px;
    padding-top: 10px;
    justify-content: space-between;
    border-top: 1px solid var(--theme-table-divider);
  }

  .mobile-secondary-actions .mini-btn {
    min-width: 54px;
    min-height: 40px;
  }

  .mobile-secondary-actions .mini-btn.danger {
    color: #ff6b6b;
    background: transparent;
  }

  .price-panel,
  .list-panel,
  .insight-panel,
  .report-panel {
    box-shadow: var(--theme-shadow-xs);
  }

  .panel-title {
    font-size: 19px;
    letter-spacing: -0.015em;
  }

  .panel-tip {
    font-size: 13px;
    line-height: 1.55;
  }

  .price-panel-head {
    align-items: stretch;
    flex-direction: column;
  }

  .price-head-actions {
    width: 100%;
  }

  .price-region-picker {
    flex: 1;
    justify-content: space-between;
  }

  .price-region-picker select {
    min-width: 104px;
    text-align: right;
  }

  .price-source-row {
    flex-wrap: wrap;
  }

  .trend-card-head {
    align-items: stretch;
    flex-direction: column;
    gap: 14px;
  }

  .trend-summary {
    width: 100%;
    min-width: 0;
  }

  .analytics-chart-card {
    padding: 13px;
    border-radius: 16px;
  }

  .volume-chart {
    height: 208px;
  }

  .amount-area-svg {
    height: 184px;
  }

  .summary-card {
    min-height: 92px;
  }

  .summary-card strong {
    font-size: clamp(18px, 6vw, 24px);
    letter-spacing: -0.025em;
  }

  .summary-grid,
  .form-inline-grid {
    grid-template-columns: 1fr;
  }

  .report-grid {
    grid-template-columns: 1fr;
  }

  .input {
    min-height: 48px;
    font-size: 16px;
  }

  .vehicle-form {
    grid-template-columns: 1fr;
    padding: 12px;
  }

  .energy-calculation-card {
    padding: 12px;
  }

  .calculation-row {
    grid-template-columns: minmax(0, 1fr) 18px minmax(0, 1fr) 18px minmax(0, 1fr);
    gap: 5px;
  }

  .calculation-operator {
    font-size: 16px;
  }

  .calculation-result strong {
    padding: 0 8px;
    font-size: 14px;
  }

  .record-status-grid {
    grid-template-columns: 1fr;
  }

  .vehicle-item {
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .vehicle-item-actions {
    width: 100%;
    justify-content: flex-end;
  }

  .fuel-vehicle-dialog .ghost-btn,
  .fuel-vehicle-dialog .action-btn {
    min-height: 46px;
  }

  .action-btn[form="fuel-record-dialog-form"] {
    width: 100%;
    min-height: 50px;
    border-radius: 14px;
    font-size: 16px;
    font-weight: 700;
  }

  .mobile-action-dock {
    position: fixed;
    z-index: 30;
    right: 12px;
    bottom: max(10px, env(safe-area-inset-bottom));
    left: 12px;
    display: grid;
    grid-template-columns: 68px minmax(0, 1fr) 68px;
    align-items: center;
    gap: 8px;
    min-height: 76px;
    padding: 8px;
    border: 1px solid color-mix(in srgb, var(--theme-border-strong) 72%, transparent);
    border-radius: 26px;
    background: color-mix(in srgb, var(--theme-surface) 78%, transparent);
    box-shadow: 0 16px 40px rgba(0, 0, 0, 0.3);
    backdrop-filter: blur(24px) saturate(180%);
    -webkit-backdrop-filter: blur(24px) saturate(180%);
  }

  .dock-secondary-btn,
  .dock-primary-btn {
    min-height: 58px;
    border: 0;
    cursor: pointer;
    touch-action: manipulation;
  }

  .dock-secondary-btn {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    border-radius: 18px;
    color: var(--theme-text-muted);
    background: transparent;
    font-size: 11px;
  }

  .dock-icon {
    font-size: 21px;
    line-height: 1;
  }

  .dock-primary-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    border-radius: 19px;
    color: #fff;
    background: linear-gradient(135deg, #0a84ff, #20c997);
    box-shadow: 0 8px 22px rgba(10, 132, 255, 0.28);
    font-size: 15px;
    font-weight: 700;
  }

  .dock-plus {
    font-size: 24px;
    font-weight: 400;
    line-height: 1;
  }

  .dock-secondary-btn:active,
  .dock-primary-btn:active {
    transform: scale(0.96);
  }
}

@media (max-width: 560px) {
  .headline-copy,
  .headline-stats,
  .price-panel,
  .list-panel,
  .insight-panel,
  .report-panel,
  .dialog {
    padding: 14px;
    border-radius: 16px;
  }

  .mobile-record-grid,
  .price-grid {
    grid-template-columns: 1fr;
  }

  .headline-topline {
    align-items: stretch;
  }

  .headline-switches {
    justify-content: flex-start;
  }

  .trend-card {
    gap: 14px;
  }

  .trend-summary {
    gap: 6px;
  }

  .trend-summary > div {
    min-width: 0;
    padding: 8px;
  }

  .trend-summary strong {
    overflow: hidden;
    font-size: 12px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .analytics-chart-head {
    gap: 8px;
  }

  .chart-peak strong {
    font-size: 13px;
  }

  .volume-bars {
    gap: 3px;
  }

  .bar-row {
    grid-template-columns: 46px minmax(0, 1fr);
  }

  .bar-meta {
    grid-column: 1 / -1;
    align-items: flex-start;
    margin-top: -2px;
  }

  .pager-right .ghost-btn,
  .dialog-actions .action-btn,
  .dialog-actions .ghost-btn {
    flex-basis: 100%;
  }

}

@media (prefers-reduced-motion: reduce) {
  .headline-switch-btn,
  .action-btn,
  .ghost-btn,
  .mini-btn,
  .mobile-record-card,
  .dock-secondary-btn,
  .dock-primary-btn,
  .bar-fill,
  .price-grid,
  .price-region-picker,
  .price-refresh-btn,
  .volume-bar-item,
  .volume-bar-value,
  .volume-bar-track > i,
  .amount-chart-point,
  .amount-chart-point-halo {
    scroll-behavior: auto;
    transition: none;
  }
}

@media (prefers-reduced-transparency: reduce) {
  .mobile-action-dock,
  .headline-panel,
  .price-panel,
  .list-panel,
  .insight-panel,
  .report-panel,
  .trend-card,
  .analytics-chart-card,
  .trend-summary > div {
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
    background-color: var(--theme-surface);
  }
}

@media (prefers-contrast: more) {
  .mobile-action-dock,
  .mobile-record-card,
  .price-card,
  .summary-card,
  .trend-card,
  .analytics-chart-card,
  .trend-summary > div {
    border-color: var(--theme-text);
  }
}

@media (max-width: 720px) {
  .fuel-page { padding-block-start: max(12px, env(safe-area-inset-top)); }
}
</style>
