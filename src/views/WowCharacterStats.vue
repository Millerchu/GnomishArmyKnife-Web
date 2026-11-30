<template>
  <div class="wow-page standard-app-page">
    <AppPageHeader title="WoW角色统计" @back="goBack">
      <span>角色总数 {{ overview.totalCharacters }}</span>
      <span>最高装等 {{ formatDecimal(overview.highestItemLevel) }}</span>
      <span>最高评分 {{ formatDecimal(overview.highestMythicScore) }}</span>
    </AppPageHeader>

    <section v-if="showSeasonIntelligenceHub" class="season-intelligence-hub">
      <nav class="season-intelligence-tabs" aria-label="赛季资讯导航">
        <button type="button" :class="{active: seasonTab === 'briefing'}" @click="seasonTab = 'briefing'">
          <span>01</span><div><b>赛季情报</b><small>SEASON BRIEFING</small></div>
        </button>
        <button type="button" :class="{active: seasonTab === 'guides'}" @click="seasonTab = 'guides'">
          <span>02</span><div><b>职业指南</b><small>CLASS INTELLIGENCE</small></div>
        </button>
      </nav>

      <section v-if="seasonTab === 'briefing'" class="season-briefing">
      <div class="season-version-mark">
        <span>LIVE VERSION</span>
        <strong>{{ seasonInfo.versionName || '--' }}</strong>
        <b>{{ seasonInfo.seasonName || '赛季信息维护中' }}</b>
      </div>
      <div class="season-main-copy">
        <span class="season-kicker">艾泽拉斯作战简报</span>
        <h2>{{ seasonInfo.headline || '当前版本与赛季资讯' }}</h2>
        <p>{{ seasonInfo.summary || '版本资讯数据源待维护。' }}</p>
        <div class="season-highlight-list">
          <span v-for="item in seasonInfo.highlights" :key="item">{{ item }}</span>
        </div>
      </div>
      <div class="season-dungeon-pool">
        <div class="season-pool-head">
          <span>本赛季地下城</span>
          <b>{{ seasonInfo.dungeons.length }} / 8</b>
        </div>
        <div class="season-dungeon-grid">
          <span v-for="(dungeon, index) in seasonInfo.dungeons" :key="dungeon">
            <i>{{ String(index + 1).padStart(2, '0') }}</i>{{ dungeon }}
          </span>
        </div>
      </div>
      <div class="crest-limit-strip">
        <div v-for="crest in seasonInfo.crestLimits" :key="crest.name" class="crest-limit-item">
          <span>{{ crest.name }}</span>
          <strong>{{ crest.weeklyCap }}</strong>
          <b>每周上限</b>
        </div>
        <div class="crest-limit-item special-limit-item">
          <span>套装转化</span>
          <strong>{{ extractLimitValue(seasonInfo.catalystLimit) }}</strong>
          <b>特殊上限</b>
        </div>
        <div class="crest-limit-item special-limit-item">
          <span>赛季火花</span>
          <strong>{{ extractLimitValue(seasonInfo.sparkLimit) }}</strong>
          <b>特殊上限</b>
        </div>
      </div>
      <div class="season-operations-board">
        <div class="season-activity-grid">
          <article class="season-activity-card world-boss-card">
            <span class="activity-icon">☠</span>
            <div><b>世界首领</b><strong>{{ seasonInfo.worldBoss }}</strong></div>
          </article>
          <article class="season-activity-card">
            <b>假日活动</b>
            <span>本周：{{ seasonInfo.holidayThisWeek }}</span>
            <span>下周：{{ seasonInfo.holidayNextWeek }}</span>
          </article>
          <article class="season-activity-card">
            <b>特殊事件</b>
            <strong>{{ seasonInfo.specialEvent }}</strong>
            <span>{{ seasonInfo.specialEventDateRange }}</span>
          </article>
        </div>
      </div>
      </section>
      <WowSpecializationGuidePanel
        v-else
        :version-name="seasonInfo.versionName"
        :season-name="seasonInfo.seasonName"
      />
    </section>

    <section class="app-card spotlight-panel">
      <div class="panel-head">
        <div>
          <h2 class="panel-title">主角色名片</h2>
          <p class="panel-tip">仅展示手工勾选的主角色，最多 4 个，联盟和部落使用不同特色背景。</p>
        </div>
      </div>

      <div class="spotlight-grid">
        <article
          v-for="item in featuredCharacters"
          :key="item.id"
          class="character-card"
          :style="buildCardStyle(item)"
        >
          <div class="character-card-inner">
            <div class="character-watermark">{{ item.faction === 'HORDE' ? 'H' : 'A' }}</div>
            <div class="card-top">
              <div class="avatar-badge" :style="buildAvatarStyle(item)">
                <span>{{ buildAvatarText(item.characterName) }}</span>
              </div>
              <div class="card-title-wrap">
                <div class="title-line">
                  <strong class="character-name">{{ item.characterName }}</strong>
                  <span class="spec-chip">{{ formatSpecText(item.specName) || item.className }}</span>
                </div>
                <p class="card-subtitle">
                  {{ formatRaceText(item.raceName) }} · {{ item.className }} · {{ formatFactionText(item.faction) }} · {{ item.realmName }}
                </p>
              </div>
            </div>

            <div class="card-stats">
              <div class="card-stat">
                <span>装等</span>
                <strong>{{ formatDecimal(item.itemLevel) }}</strong>
              </div>
              <div class="card-stat score-stat" title="点击查看大秘境赛季记录" @click="showFeaturedScorePopover($event, item)">
                <span>M+ 总分</span>
                <strong>{{ formatScore(item.mythicScore) }}</strong>
              </div>
              <div class="card-stat">
                <span>当前钥匙</span>
                <strong>{{ formatCurrentKey(item) }}</strong>
              </div>
            </div>

            <div class="card-meta">
              <span>等级 {{ item.level }}</span>
              <span>{{ formatProfessionText(item) }}</span>
              <span>{{ item.isFeatured ? '主角色' : '普通角色' }}</span>
            </div>
          </div>
        </article>

        <article
          v-for="placeholder in spotlightPlaceholderCount"
          :key="`placeholder-${placeholder}`"
          class="character-card empty-card"
        >
          <div class="empty-card-content">
            <strong>暂无更多主角色</strong>
            <span>勾选“作为主角色展示”后会出现在这里</span>
          </div>
        </article>
      </div>
    </section>

    <section class="app-card filter-panel">
      <div class="filter-grid">
        <label class="field">
          <span>关键词</span>
          <input
            v-model.trim="query.keyword"
            class="input"
            maxlength="64"
            placeholder="搜索角色名、服务器、种族、专业"
            @keyup.enter="handleSearch"
          />
        </label>

        <label class="field">
          <span>阵营</span>
          <select v-model="query.faction" class="input">
            <option value="">全部阵营</option>
            <option v-for="item in factionOptions" :key="item.value" :value="item.value">{{ item.label }}</option>
          </select>
        </label>

        <label class="field">
          <span>职业</span>
          <select v-model="query.className" class="input">
            <option value="">全部职业</option>
            <option v-for="item in classOptions" :key="item.value" :value="item.value">{{ item.label }}</option>
          </select>
        </label>

        <label class="field">
          <span>服务器</span>
          <input
            v-model.trim="query.realmName"
            class="input"
            maxlength="32"
            placeholder="输入或点击右侧服务器 Top 5"
            @keyup.enter="handleSearch"
          />
        </label>
      </div>

      <div class="filter-actions">
        <button class="action-btn" :disabled="loading" @click="handleSearch">查询</button>
        <button class="ghost-btn" :disabled="loading" @click="resetQuery">重置</button>
      </div>
    </section>

    <div class="content-layout">
      <section class="app-card list-panel">
        <div class="panel-head">
          <div>
            <h2 class="panel-title">角色列表</h2>
            <p class="panel-tip">点击字段可依次切换降序、升序和取消排序；更多资料进入编辑详情维护。</p>
          </div>
        </div>

        <div class="toolbar">
          <div class="toolbar-left">
            <button class="action-btn" :disabled="loading || submitting" @click="openCreateDialog">新增角色</button>
            <button class="ghost-btn" :disabled="loading || submitting || weeklyVaultResetting" @click="loadPageData">刷新列表</button>
            <button class="ghost-btn reset-weekly-btn" :disabled="loading || submitting || weeklyVaultResetting" @click="resetAllWeeklyVaults">
              {{ weeklyVaultResetting ? '重置中...' : '重置低保' }}
            </button>
            <button class="ghost-btn season-reset-btn" :disabled="loading || submitting || mythicSeasonResetting" @click="resetMythicSeason">
              {{ mythicSeasonResetting ? '归档中...' : '赛季结算' }}
            </button>
          </div>
          <div class="toolbar-right">
            <span>共 {{ total }} 条</span>
          </div>
        </div>

        <div v-if="loading && !pagedRecords.length" class="empty-state">加载中...</div>

        <template v-else>
          <div v-if="pagedRecords.length" class="table-wrap desktop-table">
            <table class="character-table">
              <thead>
              <tr>
                <th
                  v-for="column in sortColumns"
                  :key="column.field"
                  :class="{'faction-column': column.field === 'faction'}"
                >
                  <button
                    class="sort-header-btn"
                    :class="{active: query.sortField === column.field}"
                    type="button"
                    :title="getSortButtonTitle(column)"
                    :aria-label="getSortButtonTitle(column)"
                    :disabled="loading"
                    @click="toggleSort(column.field)"
                  >
                    <span>{{ column.label }}</span>
                    <span class="sort-indicator" aria-hidden="true">{{ getSortIndicator(column.field) }}</span>
                  </button>
                </th>
                <th>操作</th>
              </tr>
              </thead>
              <tbody>
              <tr
                v-for="item in pagedRecords"
                :key="item.id"
                class="character-row"
                :class="buildFactionRowClass(item)"
              >
                <td class="faction-column">
                  <img
                    class="faction-icon"
                    :src="getFactionIcon(item.faction)"
                    :alt="`${formatFactionText(item.faction)}图标`"
                    :title="formatFactionText(item.faction)"
                  >
                </td>
                <td>
                  <span class="name-badge" :style="buildNameBadgeStyle(item)">
                    {{ item.characterName }}
                  </span>
                </td>
                <td>
                  <div class="class-cell">
                    <span class="class-dot" :style="{background: getClassMeta(item.className).color}"></span>
                    <span>{{ formatSpecText(item.specName) || '-' }}</span>
                  </div>
                </td>
                <td>{{ formatRaceText(item.raceName) }}</td>
                <td>{{ item.level || '-' }}</td>
                <td>{{ item.realmName || '-' }}</td>
                <td>{{ formatDecimal(item.itemLevel) }}</td>
                <td>{{ formatCurrentKey(item) }}</td>
                <td class="score-cell" @click="showFeaturedScorePopover($event, item)">{{ formatScore(item.mythicScore) }}</td>
                <td>
                  <div class="row-actions">
                    <button
                      class="mini-btn vault-mini-btn"
                      :disabled="!isMaxLevelCharacter(item)"
                      :title="isMaxLevelCharacter(item) ? '查看并维护本周低保' : '满级角色才有每周低保'"
                      @click="openWeeklyVaultDialog(item)"
                    >低保</button>
                    <button class="mini-btn history-mini-btn" @click="openMythicHistoryDialog(item)">赛季历史</button>
                    <button class="mini-btn" @click="openEditDialog(item)">编辑</button>
                    <button class="mini-btn danger" @click="removeCharacter(item)">删除</button>
                  </div>
                </td>
              </tr>
              </tbody>
            </table>
          </div>

          <div v-if="pagedRecords.length" class="mobile-sort-bar" aria-label="角色列表排序">
            <button
              v-for="column in sortColumns"
              :key="column.field"
              class="mobile-sort-btn"
              :class="{active: query.sortField === column.field}"
              type="button"
              :title="getSortButtonTitle(column)"
              :aria-label="getSortButtonTitle(column)"
              :disabled="loading"
              @click="toggleSort(column.field)"
            >
              <span>{{ column.mobileLabel || column.label }}</span>
              <span aria-hidden="true">{{ getSortIndicator(column.field) }}</span>
            </button>
          </div>

          <div v-if="pagedRecords.length" class="mobile-list">
            <article
              v-for="item in pagedRecords"
              :key="item.id"
              class="mobile-card"
              :class="buildFactionRowClass(item)"
              :style="buildMobileCardStyle(item)"
            >
              <div class="mobile-card-head">
                <div class="mobile-card-identity">
                  <img
                    class="faction-icon mobile-faction-icon"
                    :src="getFactionIcon(item.faction)"
                    :alt="`${formatFactionText(item.faction)}图标`"
                  >
                  <div>
                    <h3 class="mobile-card-title">{{ item.characterName }}</h3>
                    <p class="mobile-card-subtitle">{{ formatRaceText(item.raceName) }} · {{ formatSpecText(item.specName) || '-' }} · {{ item.realmName }}</p>
                  </div>
                </div>
              </div>

              <div class="mobile-card-grid">
                <p><span>等级</span><strong>{{ item.level }}</strong></p>
                <p><span>装等</span><strong>{{ formatDecimal(item.itemLevel) }}</strong></p>
                <p class="score-mobile-cell" @click="showFeaturedScorePopover($event, item)"><span>评分</span><strong>{{ formatScore(item.mythicScore) }}</strong></p>
                <p class="wide"><span>当前钥匙</span><strong>{{ formatCurrentKey(item) }}</strong></p>
              </div>

              <div class="mobile-card-actions">
                <button
                  class="mini-btn vault-mini-btn"
                  :disabled="!isMaxLevelCharacter(item)"
                  :title="isMaxLevelCharacter(item) ? '查看并维护本周低保' : '满级角色才有每周低保'"
                  @click="openWeeklyVaultDialog(item)"
                >低保</button>
                <button class="mini-btn history-mini-btn" @click="openMythicHistoryDialog(item)">赛季历史</button>
                <button class="mini-btn" @click="openEditDialog(item)">编辑</button>
                <button class="mini-btn danger" @click="removeCharacter(item)">删除</button>
              </div>
            </article>
          </div>

          <div v-else class="empty-state">暂无角色记录</div>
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

      <aside class="app-card insight-panel">
        <div class="panel-head insight-panel-head">
          <div>
            <h2 class="panel-title">角色概览</h2>
            <p class="panel-tip">账号规模与角色分布</p>
          </div>
          <div class="overview-level-switch" role="group" aria-label="角色概览统计范围">
            <button type="button" :aria-pressed="overviewFilter.maxLevelOnly" :disabled="overviewLoading"
                    title="仅统计 90 级角色" @click="changeOverviewScope(true)">满级角色</button>
            <button type="button" :aria-pressed="!overviewFilter.maxLevelOnly" :disabled="overviewLoading"
                    @click="changeOverviewScope(false)">所有角色</button>
          </div>
        </div>

        <div class="overview-metrics">
          <article class="app-card overview-metric">
            <span>角色</span>
            <strong>{{ overview.totalCharacters }}</strong>
          </article>
          <article class="app-card overview-metric">
            <span>平均装等</span>
            <strong>{{ formatDecimal(overview.averageItemLevel) }}</strong>
          </article>
          <article class="app-card overview-metric">
            <span>最高评分</span>
            <strong>{{ formatDecimal(overview.highestMythicScore) }}</strong>
          </article>
          <article class="app-card overview-metric">
            <span>服务器</span>
            <strong>{{ overview.totalRealms }}</strong>
          </article>
        </div>

        <div class="insight-detail-grid">
          <section class="insight-block compact-insight-block">
            <div class="insight-head">
              <h3 class="insight-title">阵营与服务器</h3>
              <span class="insight-head-meta">服务器 Top 5 · 点击筛选</span>
            </div>
            <div class="faction-summary-grid">
              <button
                v-for="item in factionStats"
                :key="item.label"
                type="button"
                class="faction-summary-item insight-filter-item"
                :class="{active: isInsightFilterActive('faction', item.label)}"
                :title="`筛选${item.label}角色`"
                @click="applyInsightFilter('faction', item.label)"
              >
                <div>
                  <strong>{{ item.label }}</strong>
                  <span>{{ item.count }} 角色</span>
                </div>
                <b>{{ item.ratio }}</b>
              </button>
            </div>
            <div class="realm-summary-list">
              <button
                v-for="item in realmStats"
                :key="item.realmName"
                type="button"
                class="realm-summary-row insight-filter-item"
                :class="{active: isInsightFilterActive('realmName', item.realmName)}"
                :title="`筛选${item.realmName}角色`"
                @click="applyInsightFilter('realmName', item.realmName)"
              >
                <strong>{{ item.realmName }}</strong>
                <span>{{ item.count }} 角色</span>
                <b>最高 {{ formatDecimal(item.highestItemLevel) }}</b>
              </button>
            </div>
          </section>

          <section class="insight-block compact-insight-block">
            <div class="insight-head">
              <h3 class="insight-title">职业分布</h3>
              <span class="insight-head-meta">{{ classStats.length }} 职业</span>
            </div>
            <div class="class-stat-list compact-class-stat-grid">
              <button
                v-for="item in classStats"
                :key="item.className"
                type="button"
                class="class-stat-item compact-class-stat-item"
                :class="{active: isInsightFilterActive('className', item.className)}"
                :style="buildClassStatStyle(item.className)"
                :title="`筛选${item.className}角色`"
                @click="applyInsightFilter('className', item.className)"
              >
                <div class="class-stat-main">
                  <strong>{{ item.className }}</strong>
                  <b>{{ item.count }}</b>
                </div>
                <span>平均装等 {{ formatDecimal(item.averageItemLevel) }}</span>
              </button>
            </div>
          </section>
        </div>
      </aside>
    </div>

    <MacDialog
      v-model="showDialog"
      :form-state="form"
      :title="dialogMode === 'create' ? '新增角色信息' : '编辑角色信息'"
      width="980px"
      panel-class="wow-character-dialog"
      :close-disabled="submitting"
      @close="closeDialog"
    >
        <form id="wow-character-dialog-form" class="dialog-form" @submit.prevent="submitDialog">
          <section class="character-fields-section">
            <div class="character-fields-head">
              <div>
                <h4 class="dialog-block-title">角色资料</h4>
                <p class="dialog-block-tip">集中维护身份、成长与当前赛季信息。</p>
              </div>
              <label class="featured-toggle">
                <input v-model="form.isFeatured" class="checkbox-input" type="checkbox" />
                <span>主角色展示</span>
              </label>
            </div>

            <div class="character-fields-grid">
            <label class="form-field">
              <span>角色名</span>
              <input v-model.trim="form.characterName" class="input" maxlength="32" placeholder="例如：风渐渐" required />
            </label>
            <label class="form-field">
              <span>服务器</span>
              <input v-model.trim="form.realmName" class="input" maxlength="32" placeholder="例如：影之哀伤" required />
            </label>
            <label class="form-field">
              <span>职业</span>
              <select v-model="form.className" class="input" required>
                <option v-for="item in classOptions" :key="item.value" :value="item.value">{{ item.label }}</option>
              </select>
            </label>
            <label class="form-field">
              <span>专精</span>
              <select v-model="form.specName" class="input" required>
                <option value="">请选择专精</option>
                <option v-for="item in availableSpecOptions" :key="item.value" :value="item.value">{{ item.label }}</option>
              </select>
            </label>
            <label class="form-field">
              <span>种族</span>
              <select v-model="form.raceName" class="input" required>
                <option value="">请选择种族</option>
                <option v-for="item in availableRaceOptions" :key="item.value" :value="item.value">{{ item.label }}</option>
              </select>
            </label>
            <label class="form-field">
              <span>阵营</span>
              <select v-model="form.faction" class="input" required>
                <option v-for="item in formFactionOptions" :key="item.value" :value="item.value">{{ item.label }}</option>
              </select>
            </label>
            <label class="form-field">
              <span>等级</span>
              <input v-model.number="form.level" class="input" type="number" min="1" max="90" required />
            </label>
            <label class="form-field">
              <span>装等</span>
              <input v-model.number="form.itemLevel" class="input" type="number" min="0" max="999" step="0.01" required />
            </label>
            <label class="form-field">
              <span>专业 1</span>
              <select v-model="form.professionPrimary" class="input">
                <option value="">未设置</option>
                <option v-for="item in availablePrimaryProfessionOptions" :key="item.value" :value="item.value">{{ item.label }}</option>
              </select>
            </label>
            <label class="form-field">
              <span>专业 2</span>
              <select v-model="form.professionSecondary" class="input">
                <option value="">未设置</option>
                <option v-for="item in availableSecondaryProfessionOptions" :key="item.value" :value="item.value">{{ item.label }}</option>
              </select>
            </label>
            <label class="form-field">
              <span>当前钥匙层数</span>
              <input v-model.number="form.mythicBestLevel" class="input" type="number" min="0" max="40" step="1" />
            </label>
            <label class="form-field">
              <span>当前钥匙副本</span>
              <select v-model="form.mythicDungeonName" class="input">
                <option value="">未设置</option>
                <option v-for="item in mythicDungeonOptions" :key="item.value" :value="item.value">{{ item.label }}</option>
              </select>
            </label>
            </div>
          </section>

          <section v-if="showEndgameSections" class="dialog-block">
            <div class="dialog-block-head">
              <div>
                <h4 class="dialog-block-title">每周低保</h4>
                <p class="dialog-block-tip">默认收起低保明细，点击宏伟宝库图标后维护本周奖励进度。</p>
              </div>
              <button type="button" class="icon-toggle-btn" @click="toggleWeeklyVaults">
                <img src="/brand/wow-great-vault-icon.png" alt="宏伟宝库" />
                <span>{{ weeklyVaultsExpanded ? '收起低保' : formatLatestVaultText(form.weeklyVaults) }}</span>
              </button>
            </div>

            <div v-if="weeklyVaultsExpanded && form.weeklyVaults.length" class="weekly-vault-list vault-detail-list">
              <div v-for="item in form.weeklyVaults" :key="item.localKey" class="weekly-vault-card">
                <div class="weekly-vault-head">
                  <label class="form-field compact-field">
                    <span>周起始日</span>
                    <input v-model="item.weekStartDate" class="input compact-input" type="date" readonly />
                  </label>
                </div>

                <div class="weekly-vault-grid">
                  <label class="mini-field">
                    <span>团本击杀</span>
                    <input v-model.number="item.raidProgressCount" class="input compact-input" type="number" min="0" max="99" step="1" />
                  </label>
                  <label class="mini-field">
                    <span>大秘境次数</span>
                    <input v-model.number="item.mythicProgressCount" class="input compact-input" type="number" min="0" max="99" step="1" />
                  </label>
                  <label class="mini-field">
                    <span>世界任务 / 地下堡</span>
                    <input v-model.number="item.worldProgressCount" class="input compact-input" type="number" min="0" max="99" step="1" />
                  </label>
                </div>

                <div class="vault-grand-board">
                  <div class="vault-grand-copy">
                    <strong>每周完成活动可以将物品添加到宏伟宝库中。</strong>
                    <span>你每周可以选择一件奖励。</span>
                  </div>
                  <div class="vault-grand-divider" />

                  <div
                    v-for="track in buildVaultRewardTracks(item)"
                    :key="`${item.localKey}-${track.key}`"
                    class="vault-reward-row"
                  >
                    <div class="vault-track-scene" :class="`vault-track-${track.key}`">
                      <strong>{{ track.title }}</strong>
                      <span>{{ track.progress }} / {{ track.maxProgress }}</span>
                    </div>
                    <div class="vault-reward-grid">
                      <div
                        v-for="reward in track.rewards"
                        :key="`${item.localKey}-${track.key}-${reward.threshold}`"
                        class="vault-reward-card"
                        :class="{ unlocked: reward.unlocked }"
                        :style="{ '--vault-progress': `${reward.percent}%` }"
                      >
                        <span class="vault-state-mark">{{ reward.unlocked ? '✓' : '锁' }}</span>
                        <strong>{{ reward.label }}</strong>
                        <span class="vault-reward-value">{{ reward.unlocked ? reward.rewardText : reward.progressText }}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <label class="form-field">
                  <span>备注</span>
                  <textarea v-model.trim="item.note" class="input textarea compact-textarea" rows="2" maxlength="160" placeholder="例如：本周团本只打到 4，M+ 已满 8。" />
                </label>
                <div class="vault-attachment-box">
                  <div class="vault-attachment-head">
                    <span>低保凭证附件</span>
                    <label class="mini-btn upload-mini-btn">
                      上传附件
                      <input type="file" hidden :disabled="vaultAttachmentUploading" @change="handleVaultFileSelected($event, item)" />
                    </label>
                  </div>
                  <div v-if="item.attachments.length" class="vault-attachment-list">
                    <div v-for="attachment in item.attachments" :key="attachment.id" class="attachment-row">
                      <button type="button" class="attachment-chip" @click="downloadVaultAttachment(attachment)">
                        <span>{{ attachment.originalFileName }}</span><b>{{ formatFileSize(attachment.fileSize) }}</b>
                      </button>
                      <button type="button" class="attachment-remove" @click="removeVaultAttachment(item, attachment)">×</button>
                    </div>
                  </div>
                  <span v-else class="attachment-empty">可上传截图、PDF 或其他文件，最多 10 个。</span>
                </div>
              </div>
            </div>

            <div v-else-if="weeklyVaultsExpanded" class="empty-inline">保存角色后即可维护本周低保</div>
          </section>

          <section v-if="showEndgameSections" class="dialog-block">
            <div class="dialog-block-head">
              <div>
                <h4 class="dialog-block-title">大秘境赛季记录</h4>
                <p class="dialog-block-tip">默认只显示总分，展开后维护每个副本的分数和最高限时层数。</p>
              </div>
              <button type="button" class="icon-toggle-btn" @click="toggleMythicRuns">
                <img src="/brand/wow-mythic-record-icon.png" alt="大秘境记录" />
                <span>总分 {{ formatScore(formMythicScore) }}</span>
              </button>
            </div>
            <div v-if="mythicRunsExpanded" class="mythic-season-board editable-mythic-board">
              <div class="mythic-season-top">
                <div>
                  <span class="mythic-season-kicker">史诗钥石评分</span>
                  <strong>{{ formatScore(formMythicScore) }}</strong>
                </div>
                <div class="mythic-current-key">
                  <span>当前钥石</span>
                  <b>{{ formatMythicSummary(form) }}</b>
                </div>
              </div>

              <div class="mythic-dungeon-grid editable-dungeon-grid">
                <div
                  v-for="item in form.mythicRuns"
                  :key="item.dungeonName"
                  class="mythic-dungeon-tile"
                  :class="{ empty: !item.bestTimedLevel && !item.score }"
                >
                  <div class="dungeon-tile-art">
                    <span>{{ formatDungeonShortLabel(item.dungeonLabel) }}</span>
                  </div>
                  <div class="dungeon-tile-fields">
                    <label>
                      <span>评分</span>
                      <input v-model.number="item.score" class="tile-input" type="number" min="0" max="9999" step="1" />
                    </label>
                    <label>
                      <span>限时</span>
                      <input v-model.number="item.bestTimedLevel" class="tile-input" type="number" min="0" max="40" step="1" />
                    </label>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section class="dialog-block">
            <div class="dialog-block-head">
              <div>
                <h4 class="dialog-block-title">键位方案</h4>
                <p class="dialog-block-tip">可保存多套用户命名的插件键位字符串，内容默认隐藏。</p>
              </div>
              <button type="button" class="ghost-btn" @click="openKeybindingDialog()">新增方案</button>
            </div>
            <div v-if="form.keybindings.length" class="keybinding-list">
              <div v-for="(item, index) in form.keybindings" :key="item.localKey" class="keybinding-row">
                <div>
                  <strong>{{ item.bindingName }}</strong>
                  <span :class="{ saved: item.bindingContent }">{{ item.bindingContent ? '已保存键位' : '未保存键位' }}</span>
                </div>
                <div class="keybinding-actions">
                  <button type="button" class="mini-btn" @click="openKeybindingDialog(item)">编辑 / 复制</button>
                  <button type="button" class="mini-btn danger" @click="removeKeybinding(index)">删除</button>
                </div>
              </div>
            </div>
            <div v-else class="empty-inline keybinding-empty">还没有键位方案</div>
          </section>

          <section class="dialog-block">
            <div class="dialog-block-head">
              <div>
                <h4 class="dialog-block-title">角色专用宏</h4>
                <p class="dialog-block-tip">与当前角色绑定的宏命令，保存后可随时打开复制到游戏内。</p>
              </div>
              <button type="button" class="ghost-btn" @click="openMacroDialog()">新增宏</button>
            </div>
            <div v-if="form.macros.length" class="keybinding-list">
              <div v-for="(item, index) in form.macros" :key="item.localKey" class="keybinding-row">
                <div>
                  <strong>{{ item.macroName }}</strong>
                  <span class="saved">已保存宏内容</span>
                </div>
                <div class="keybinding-actions">
                  <button type="button" class="mini-btn" @click="openMacroDialog(item)">编辑 / 复制</button>
                  <button type="button" class="mini-btn danger" @click="removeMacro(index)">删除</button>
                </div>
              </div>
            </div>
            <div v-else class="empty-inline keybinding-empty">还没有角色专用宏</div>
          </section>

          <label class="form-field">
            <span>备注</span>
            <textarea v-model.trim="form.note" class="input textarea" rows="3" maxlength="160" placeholder="补充记录当前版本定位、账号用途等" />
          </label>

        </form>
        <template #footer>
          <button type="submit" form="wow-character-dialog-form" class="action-btn" :disabled="submitting">
            {{ submitting ? '提交中...' : (dialogMode === 'create' ? '保存角色' : '更新角色') }}
          </button>
        </template>
    </MacDialog>

    <MacDialog
      v-model="showWeeklyVaultDialog"
      :form-state="quickWeeklyVault"
      :title="`${activeWeeklyVaultCharacter?.characterName || '角色'} · 本周宏伟宝库`"
      subtitle="国服每周四早上 7 点自动重置；这里仅维护本周奖励进度。"
      width="920px"
      panel-class="wow-weekly-vault-dialog"
      :close-disabled="weeklyVaultSubmitting"
      @close="closeWeeklyVaultDialog"
    >
      <div v-if="activeWeeklyVaultCharacter" class="quick-vault-dialog-content">
        <div class="quick-vault-character-meta">
          <span class="name-badge" :style="buildNameBadgeStyle(activeWeeklyVaultCharacter)">
            {{ activeWeeklyVaultCharacter.characterName }}
          </span>
          <span>{{ formatSpecText(activeWeeklyVaultCharacter.specName) || activeWeeklyVaultCharacter.className }}</span>
          <span>·</span>
          <span>{{ activeWeeklyVaultCharacter.realmName }}</span>
        </div>

        <div class="weekly-vault-grid quick-vault-progress-grid">
          <label class="mini-field">
            <span>周起始日</span>
            <input v-model="quickWeeklyVault.weekStartDate" class="input compact-input" type="date" readonly />
          </label>
          <label class="mini-field">
            <span>团本击杀</span>
            <input v-model.number="quickWeeklyVault.raidProgressCount" class="input compact-input" type="number" min="0" max="99" step="1" />
          </label>
          <label class="mini-field">
            <span>大秘境次数</span>
            <input v-model.number="quickWeeklyVault.mythicProgressCount" class="input compact-input" type="number" min="0" max="99" step="1" />
          </label>
          <label class="mini-field">
            <span>世界任务 / 地下堡</span>
            <input v-model.number="quickWeeklyVault.worldProgressCount" class="input compact-input" type="number" min="0" max="99" step="1" />
          </label>
        </div>

        <div class="vault-grand-board quick-vault-grand-board">
          <div class="vault-grand-copy">
            <strong>每周完成活动可以将物品添加到宏伟宝库中。</strong>
            <span>你每周可以选择一件奖励。</span>
          </div>
          <div class="vault-grand-divider" />

          <div
            v-for="track in buildVaultRewardTracks(quickWeeklyVault)"
            :key="`quick-${track.key}`"
            class="vault-reward-row"
          >
            <div class="vault-track-scene" :class="`vault-track-${track.key}`">
              <strong>{{ track.title }}</strong>
              <span>{{ track.progress }} / {{ track.maxProgress }}</span>
            </div>
            <div class="vault-reward-grid">
              <div
                v-for="reward in track.rewards"
                :key="`quick-${track.key}-${reward.threshold}`"
                class="vault-reward-card"
                :class="{ unlocked: reward.unlocked }"
                :style="{ '--vault-progress': `${reward.percent}%` }"
              >
                <span class="vault-state-mark">{{ reward.unlocked ? '✓' : '锁' }}</span>
                <strong>{{ reward.label }}</strong>
                <span class="vault-reward-value">{{ reward.unlocked ? reward.rewardText : reward.progressText }}</span>
              </div>
            </div>
          </div>
        </div>

        <label class="form-field quick-vault-note-field">
          <span>本周备注</span>
          <textarea v-model.trim="quickWeeklyVault.note" class="input textarea compact-textarea" rows="2" maxlength="160" placeholder="例如：本周团本只打到 4，M+ 已满 8。" />
        </label>
        <div class="vault-attachment-box quick-vault-attachments">
          <div class="vault-attachment-head">
            <span>本周低保凭证</span>
            <label class="mini-btn upload-mini-btn">
              {{ vaultAttachmentUploading ? '上传中...' : '上传附件' }}
              <input type="file" hidden :disabled="vaultAttachmentUploading" @change="handleVaultFileSelected($event, quickWeeklyVault)" />
            </label>
          </div>
          <div v-if="quickWeeklyVault.attachments.length" class="vault-attachment-list">
            <div v-for="attachment in quickWeeklyVault.attachments" :key="attachment.id" class="attachment-row">
              <button type="button" class="attachment-chip" @click="downloadVaultAttachment(attachment)">
                <span>{{ attachment.originalFileName }}</span><b>{{ formatFileSize(attachment.fileSize) }}</b>
              </button>
              <button type="button" class="attachment-remove" @click="removeVaultAttachment(quickWeeklyVault, attachment)">×</button>
            </div>
          </div>
          <span v-else class="attachment-empty">上传开箱截图、掉落记录或备注文件，历史周可在角色编辑中查看。</span>
        </div>
      </div>
      <template #footer>
        <button type="button" class="ghost-btn" :disabled="weeklyVaultSubmitting" @click="closeWeeklyVaultDialog">暂不保存</button>
        <button type="button" class="action-btn" :disabled="weeklyVaultSubmitting" @click="saveWeeklyVaultDialog">
          {{ weeklyVaultSubmitting ? '保存中...' : '保存本周低保' }}
        </button>
      </template>
    </MacDialog>

    <MacDialog
      v-model="showMythicHistoryDialog"
      :confirm-on-dirty="false"
      :title="`${activeHistoryCharacter?.characterName || '角色'} · M+ 赛季历史`"
      subtitle="赛季结算时保存总分与逐副本成绩快照。"
      width="760px"
      panel-class="wow-mythic-history-dialog"
      :close-disabled="false"
      @close="closeMythicHistoryDialog"
    >
      <div v-if="mythicHistoryLoading" class="empty-state">历史加载中...</div>
      <div v-else-if="mythicSeasonHistory.length" class="mythic-history-list">
        <article v-for="history in mythicSeasonHistory" :key="history.id" class="mythic-history-card">
          <div class="mythic-history-head">
            <div><span>{{ history.seasonCode }}</span><strong>{{ history.seasonName }}</strong></div>
            <b>{{ formatScore(history.mythicScore) }} 分</b>
          </div>
          <div class="mythic-history-runs">
            <span v-for="run in history.mythicRuns" :key="run.dungeonName">
              {{ formatDungeonShortLabel(run.dungeonName) }} <b>{{ formatScore(run.score) }}</b> / +{{ run.bestTimedLevel || 0 }}
            </span>
          </div>
          <p>归档于 {{ history.archivedAt }}</p>
        </article>
      </div>
      <div v-else class="empty-state">暂无赛季历史；完成一次“赛季结算”后会显示在这里。</div>
    </MacDialog>

    <MacDialog
      v-model="showMacroDialog"
      :form-state="activeMacro"
      :title="activeMacro?.macroName || '新增角色专用宏'"
      subtitle="宏名称在当前角色内唯一，宏内容支持多行命令。"
      width="720px"
      panel-class="wow-keybinding-dialog"
      :close-disabled="false"
      @close="closeMacroDialog"
    >
      <div v-if="activeMacro" class="keybinding-editor">
        <label class="form-field">
          <span>宏名称</span>
          <input v-model.trim="activeMacro.macroName" class="input" maxlength="64" placeholder="例如：爆发、焦点打断" />
        </label>
        <label class="form-field">
          <span>宏内容</span>
          <textarea
            v-model="activeMacro.macroContent"
            class="input textarea keybinding-textarea"
            rows="10"
            placeholder="例如：&#10;/cast [@focus,exists,harm,nodead][] 责难"
          />
        </label>
      </div>
      <template #footer>
        <button v-if="activeMacro" type="button" class="ghost-btn" @click="copyActiveMacro">复制宏内容</button>
        <button v-if="activeMacro" type="button" class="action-btn" @click="saveActiveMacro">保存宏</button>
      </template>
    </MacDialog>

    <MacDialog
      v-model="showKeybindingDialog"
      :form-state="activeKeybinding"
      :title="activeKeybinding?.bindingName || '新增键位方案'"
      subtitle="设置一个容易识别的名称，键位字符串只在这里显示。"
      width="720px"
      panel-class="wow-keybinding-dialog"
      :close-disabled="false"
      @close="closeKeybindingDialog"
    >
      <div v-if="activeKeybinding" class="keybinding-editor">
        <label class="form-field">
          <span>方案名称</span>
          <input v-model.trim="activeKeybinding.bindingName" class="input" maxlength="64" placeholder="例如：团本治疗、大秘境输出" />
        </label>
        <label class="form-field">
          <span>键位字符串</span>
          <textarea
            v-model="activeKeybinding.bindingContent"
            class="input textarea keybinding-textarea"
            rows="10"
            placeholder="粘贴插件导出的键位字符串"
          />
        </label>
      </div>
      <template #footer>
        <button v-if="activeKeybinding" type="button" class="ghost-btn" @click="copyActiveKeybinding">复制字符串</button>
        <button v-if="activeKeybinding" type="button" class="action-btn" @click="saveActiveKeybinding">保存方案</button>
      </template>
    </MacDialog>

    <div
      v-if="activeFeaturedScoreItem"
      class="score-popover floating-score-popover mythic-score-panel"
      :style="featuredScorePopoverStyle"
      @mouseleave="hideFeaturedScorePopover"
    >
      <div class="mythic-panel-header">
        <strong>史诗钥石地下城</strong>
        <button type="button" class="popover-close-btn" @click="hideFeaturedScorePopover">×</button>
      </div>
      <div class="mythic-panel-score">
        <div>
          <span>史诗钥石评分</span>
          <strong>{{ formatScore(activeFeaturedScoreItem.mythicScore) }}</strong>
        </div>
        <p>当前钥石：{{ formatCurrentKey(activeFeaturedScoreItem) }}</p>
      </div>
      <div class="mythic-dungeon-grid popover-dungeon-grid">
        <div
          v-for="run in buildFeaturedScoreDetails(activeFeaturedScoreItem)"
          :key="`${activeFeaturedScoreItem.id}-${run.dungeonName}`"
          class="mythic-dungeon-tile compact-dungeon-tile"
          :class="{ empty: !run.bestTimedLevel && !run.score }"
        >
          <div class="dungeon-tile-art">
            <span>{{ formatDungeonShortLabel(run.dungeonLabel) }}</span>
          </div>
          <div class="dungeon-tile-score">
            <strong>{{ formatScore(run.score) }}</strong>
            <span>{{ run.bestTimedLevel ? run.bestTimedLevel : '-' }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import {unwrapResponse} from '@/utils/unwrapResponse'
import {createLatestRequestGuard} from '@/utils/latestRequestGuard'
import AppPageHeader from '@/components/AppPageHeader.vue'
import {computed, onMounted, reactive, ref, watch} from 'vue'
import {useRouter} from 'vue-router'
import MacDialog from '@/components/MacDialog.vue'
import WowSpecializationGuidePanel from '@/components/wow/WowSpecializationGuidePanel.vue'
import {confirmDialog} from '@/components/systemDialog'
import {listDataDictionaryOptionsByUsage} from '@/api/dataDictionary'
import {
  WOW_CLASS_RULES,
  getAllowedFactionsByRaceCode,
  getAllowedRaceCodesByClassCode,
  getAllowedSpecCodesByClassCode
} from '@/constants/wowCharacterRules'
import {
  createWowCharacter,
  deleteWowCharacter,
  getWowCharacterOverview,
  getWowSeasonInfo,
  listWowCharacterMythicSeasonHistory,
  listWowCharacters,
  resetAllWowCharacterWeeklyProgress,
  resetWowMythicSeason,
  resetWowCharacterWeeklyProgress,
  saveWowCharacterWeeklyVault,
  updateWowCharacter
} from '@/api/wowCharacter'
import {downloadAttachment, uploadAttachment} from '@/api/attachment'
import {shouldShowEndgameSections} from '@/utils/wowCharacterDisplay'

const PAGE_SIZE_OPTIONS = [12, 20, 40]
const CHARACTER_SORT_COLUMNS = [
  {field: 'faction', label: '阵营'},
  {field: 'characterName', label: '角色名', mobileLabel: '角色'},
  {field: 'specName', label: '专精'},
  {field: 'raceName', label: '种族'},
  {field: 'level', label: '等级'},
  {field: 'realmName', label: '服务器'},
  {field: 'itemLevel', label: '装等'},
  {field: 'currentKey', label: '当前钥匙', mobileLabel: '钥匙'},
  {field: 'mythicScore', label: 'M+ 总分', mobileLabel: '评分'}
]
const WOW_APP_CODE = 'APP_WOW_CHARACTER'
const WOW_MODULE_CODE = 'WOW_CHARACTER'
const FACTION_FIELD_CODE = 'faction'
const CLASS_NAME_FIELD_CODE = 'className'
const RACE_NAME_FIELD_CODE = 'raceName'
const SPEC_NAME_FIELD_CODE = 'specName'
const MYTHIC_DUNGEON_FIELD_CODE = 'mythicDungeonName'
const PROFESSION_PRIMARY_FIELD_CODE = 'professionPrimary'
const DEFAULT_FACTION_VALUE = 'ALLIANCE'
const SHOW_SEASON_INTELLIGENCE_HUB = false
const RAID_THRESHOLDS = [2, 4, 6]
const MYTHIC_THRESHOLDS = [1, 4, 8]
const WORLD_THRESHOLDS = [2, 4, 8]
const VAULT_REWARD_TRACKS = [
  {
    key: 'raid',
    title: '团队副本',
    progressField: 'raidProgressCount',
    maxProgress: 6,
    thresholds: RAID_THRESHOLDS,
    rewardText: '团本奖励',
    labels: ['击败 2 个团队首领', '击败 4 个团队首领', '击败 6 个团队首领']
  },
  {
    key: 'mythic',
    title: '地下城',
    progressField: 'mythicProgressCount',
    maxProgress: 8,
    thresholds: MYTHIC_THRESHOLDS,
    rewardText: '地下城奖励',
    labels: ['完成 1 个史诗钥石地下城', '完成 4 个史诗钥石地下城', '完成 8 个史诗钥石地下城']
  },
  {
    key: 'world',
    title: '世界',
    progressField: 'worldProgressCount',
    maxProgress: 8,
    thresholds: WORLD_THRESHOLDS,
    rewardText: '世界奖励',
    labels: ['完成 2 项世界活动', '完成 4 项世界活动', '完成 8 项世界活动']
  }
]
const DUNGEON_SHORT_LABELS = {
  '毒牙祭坛': '毒牙',
  '密谋小径': '密谋',
  '纳洛拉克的洞穴': '纳洛',
  '夺目谷': '夺目',
  '虚空之痕竞技场': '虚痕',
  '诸王之眠': '诸王',
  '红玉新生法池': '红玉',
  '塞塔里斯神庙': '蛇庙',
  '魔导师平台': '魔导',
  '迈萨拉洞窟': '洞窟',
  '节点希纳斯': '节点',
  '风行者之塔': '风行',
  '艾杰斯亚学院': '学院',
  '萨隆矿坑': '矿坑',
  '执政团之座': '执政',
  '通天峰': '通天',
  '通天': '通天',
  '破晨号': '晨号',
  '艾拉-卡拉，回响之城': '回响',
  '塞兹仙林的迷雾': '迷雾',
  '围攻伯拉勒斯': '围攻',
  '格瑞姆巴托': '格瑞',
  '伤逝剧场': '剧场',
  '暴富矿区': '矿区',
  '驭雷栖巢': '栖巢'
}

function classColorToRgba(hex, alpha) {
  const value = hex.replace('#', '')
  const red = parseInt(value.slice(0, 2), 16)
  const green = parseInt(value.slice(2, 4), 16)
  const blue = parseInt(value.slice(4, 6), 16)
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`
}

function getClassMetaByName(classMetaMap, className) {
  return classMetaMap[className] || {
    value: className || '未知职业',
    label: className || '未知职业',
    color: '#64748b',
    textColor: '#ffffff'
  }
}

function normalizeDictionaryOptions(payload, extrasResolver) {
  if (!Array.isArray(payload)) {
    return []
  }
  return payload
    .map((item) => {
      const option = {
        itemCode: item?.itemCode || item?.code || '',
        label: item?.itemLabel || item?.label || item?.itemValue || item?.value || '',
        value: item?.itemValue || item?.value || item?.itemCode || item?.code || '',
        isDefault: Boolean(item?.isDefault)
      }
      return {
        ...option,
        ...(extrasResolver ? extrasResolver(option, item) : {})
      }
    })
    .filter((item) => item.value)
}

function findOptionByAny(options, rawValue) {
  if (rawValue === null || rawValue === undefined || rawValue === '') {
    return null
  }
  return options.find((item) => item.value === rawValue || item.itemCode === rawValue || item.label === rawValue) || null
}

function normalizeSelectedValue(options, rawValue, fallback = '') {
  return findOptionByAny(options, rawValue)?.value || fallback
}

function getOptionLabel(options, rawValue, fallback = '-') {
  return findOptionByAny(options, rawValue)?.label || fallback
}

function getErrorMessage(error, fallback) {
  return error?.response?.data?.message || error?.message || fallback
}

function toNumber(value, defaultValue = 0) {
  const nextValue = Number(value)
  return Number.isFinite(nextValue) ? nextValue : defaultValue
}

function formatDecimal(value) {
  return toNumber(value, 0).toFixed(2)
}

function formatScore(value) {
  return String(Math.round(toNumber(value, 0)))
}

function createWeeklyVaultDraft(source = {}) {
  return {
    id: source.id || null,
    localKey: source.localKey || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    weekStartDate: source.weekStartDate || '',
    raidProgressCount: toNumber(source.raidProgressCount, 0),
    mythicProgressCount: toNumber(source.mythicProgressCount, 0),
    worldProgressCount: toNumber(source.worldProgressCount, 0),
    note: source.note || '',
    attachments: Array.isArray(source.attachments) ? source.attachments.map((attachment) => ({...attachment})) : []
  }
}

function normalizeMythicRunList(rawRuns, dungeonOptions) {
  const runMap = new Map()
  if (Array.isArray(rawRuns)) {
    rawRuns.forEach((item) => {
      const normalizedValue = findOptionByAny(dungeonOptions, item?.dungeonName)?.value || item?.dungeonName || ''
      if (!normalizedValue) {
        return
      }
      runMap.set(normalizedValue, {
        dungeonName: normalizedValue,
        bestTimedLevel: toNumber(item?.bestTimedLevel, 0),
        score: toNumber(item?.score, 0)
      })
    })
  }
  return dungeonOptions.map((option) => ({
    dungeonName: option.value,
    dungeonLabel: option.label,
    bestTimedLevel: runMap.get(option.value)?.bestTimedLevel || 0,
    score: runMap.get(option.value)?.score || 0
  }))
}

function createKeybindingDraft(source = {}, fallbackName = '') {
  return {
    localKey: source.localKey || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    bindingName: source.bindingName || source.specNameLabel || source.specName || fallbackName,
    bindingContent: source.bindingContent || '',
    hasKeybinding: Boolean(source.hasKeybinding || source.bindingContent)
  }
}

function normalizeKeybindingList(rawKeybindings) {
  if (!Array.isArray(rawKeybindings)) {
    return []
  }
  return rawKeybindings.map((item, index) => createKeybindingDraft(item, `键位方案 ${index + 1}`))
}

function createMacroDraft(source = {}, fallbackName = '') {
  return {
    localKey: source.localKey || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    macroName: source.macroName || fallbackName,
    macroContent: source.macroContent || ''
  }
}

function normalizeMacroList(rawMacros) {
  if (!Array.isArray(rawMacros)) {
    return []
  }
  return rawMacros.map((item, index) => createMacroDraft(item, `角色宏 ${index + 1}`))
}

function normalizeCharacter(item = {}, dungeonOptions = []) {
  return {
    id: item.id ?? item.characterId ?? '',
    characterName: item.characterName || item.name || '',
    className: item.className || item.characterClass || '',
    specName: item.specName || item.specialization || '',
    raceName: item.raceName || item.race || '',
    realmName: item.realmName || item.realm || '',
    faction: item.faction || DEFAULT_FACTION_VALUE,
    level: toNumber(item.level, 90),
    itemLevel: toNumber(item.itemLevel ?? item.gearLevel, 0),
    isFeatured: Boolean(item.isFeatured),
    mythicDungeonName: item.mythicDungeonName || item.mythicDungeon || item.bestDungeonName || item.keystoneName || '',
    mythicBestLevel: toNumber(item.mythicBestLevel ?? item.mythicLevel, 0),
    mythicScore: toNumber(item.mythicScore ?? item.mythicRating, 0),
    mythicCompletedDungeonCount: toNumber(item.mythicCompletedDungeonCount, 0),
    mythicRuns: normalizeMythicRunList(item.mythicRuns || item.mythicRunList || [], dungeonOptions),
    keybindings: Array.isArray(item.keybindings) ? item.keybindings : [],
    macros: Array.isArray(item.macros) ? item.macros : [],
    weeklyVaults: Array.isArray(item.weeklyVaults)
      ? item.weeklyVaults.slice(0, 1).map((vault) => createWeeklyVaultDraft(vault))
      : [],
    professionPrimary: item.professionPrimary || item.profession1 || '',
    professionSecondary: item.professionSecondary || item.profession2 || '',
    note: item.note || item.remark || '',
    updatedAt: item.updatedAt || item.updateTime || item.createdAt || item.createTime || ''
  }
}

function normalizeOverview(payload = {}, dungeonOptions = []) {
  return {
    totalCharacters: toNumber(payload.totalCharacters, 0),
    totalRealms: toNumber(payload.totalRealms, 0),
    highestItemLevel: toNumber(payload.highestItemLevel, 0),
    highestMythicScore: toNumber(payload.highestMythicScore, 0),
    averageItemLevel: toNumber(payload.averageItemLevel, 0),
    featuredCharacters: Array.isArray(payload.featuredCharacters)
      ? payload.featuredCharacters.map((item) => normalizeCharacter(item, dungeonOptions))
      : [],
    factionStats: Array.isArray(payload.factionStats)
      ? payload.factionStats.map((item) => ({
        label: item.label || item.name || '-',
        count: toNumber(item.count, 0),
        ratio: item.ratio || '0%'
      }))
      : [],
    classStats: Array.isArray(payload.classStats)
      ? payload.classStats.map((item) => ({
        className: item.className || '-',
        count: toNumber(item.count, 0),
        averageItemLevel: toNumber(item.averageItemLevel, 0)
      }))
      : [],
    realmStats: Array.isArray(payload.realmStats)
      ? payload.realmStats.map((item) => ({
        realmName: item.realmName || '-',
        count: toNumber(item.count, 0),
        highestItemLevel: toNumber(item.highestItemLevel, 0)
      }))
      : []
  }
}

export default {
  name: 'WowCharacterStats',
  components: {AppPageHeader, MacDialog, WowSpecializationGuidePanel},
  setup() {
    const router = useRouter()

    const loading = ref(false)
    const submitting = ref(false)
    const weeklyVaultResetting = ref(false)
    const mythicSeasonResetting = ref(false)
    const seasonTab = ref('briefing')
    const vaultAttachmentUploading = ref(false)
    const total = ref(0)
    const pagedRecords = ref([])
    const featuredCharacters = ref([])
    const activeFeaturedScoreItem = ref(null)
    const factionStats = ref([])
    const classStats = ref([])
    const realmStats = ref([])
    const showDialog = ref(false)
    const showWeeklyVaultDialog = ref(false)
    const showKeybindingDialog = ref(false)
    const showMacroDialog = ref(false)
    const showMythicHistoryDialog = ref(false)
    const mythicHistoryLoading = ref(false)
    const overviewRequests = createLatestRequestGuard()
    const characterRequests = createLatestRequestGuard()
    const mythicHistoryRequests = createLatestRequestGuard()
    const mythicSeasonHistory = ref([])
    const activeHistoryCharacter = ref(null)
    const weeklyVaultSubmitting = ref(false)
    const mythicRunsExpanded = ref(false)
    const weeklyVaultsExpanded = ref(false)
    const activeWeeklyVaultCharacter = ref(null)
    const activeKeybinding = ref(null)
    const activeKeybindingIndex = ref(-1)
    const activeMacro = ref(null)
    const activeMacroIndex = ref(-1)
    const dialogMode = ref('create')
    const editingId = ref('')
    const factionOptions = ref([])
    const classOptions = ref([])
    const raceOptions = ref([])
    const specOptions = ref([])
    const professionOptions = ref([])
    const mythicDungeonOptions = ref([])
    const seasonInfo = reactive({
      versionName: '',
      seasonCode: '',
      seasonName: '',
      headline: '',
      summary: '',
      highlights: [],
      dungeons: [],
      crestLimits: [],
      worldBoss: '待维护',
      holidayThisWeek: '待维护',
      holidayNextWeek: '待维护',
      catalystLimit: '套装转化：待维护',
      sparkLimit: '火花上限：待维护',
      specialEvent: '待维护',
      specialEventDateRange: '时间待维护'
    })

    const query = reactive({
      keyword: '',
      faction: '',
      className: '',
      realmName: '',
      pageNo: 1,
      pageSize: PAGE_SIZE_OPTIONS[0],
      sortField: '',
      sortDirection: ''
    })

    const form = reactive({
      characterName: '',
      className: '',
      specName: '',
      raceName: '',
      realmName: '',
      faction: DEFAULT_FACTION_VALUE,
      level: 90,
      itemLevel: 0,
      isFeatured: false,
      mythicBestLevel: 0,
      mythicDungeonName: '',
      mythicRuns: [],
      weeklyVaults: [],
      keybindings: [],
      macros: [],
      professionPrimary: '',
      professionSecondary: '',
      note: ''
    })
    const quickWeeklyVault = reactive(createWeeklyVaultDraft())

    const overviewFilter = reactive({maxLevelOnly: false})
    const overviewLoading = ref(false)
    const overview = reactive({
      totalCharacters: 0,
      totalRealms: 0,
      highestItemLevel: 0,
      highestMythicScore: 0,
      averageItemLevel: 0
    })
    const featuredScorePopoverPosition = reactive({
      left: 0,
      top: 0
    })

    const totalPages = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)))
    const spotlightPlaceholderCount = computed(() => (
      featuredCharacters.value.length ? Math.max(0, 4 - featuredCharacters.value.length) : 1
    ))
    const featuredScorePopoverStyle = computed(() => ({
      left: `${featuredScorePopoverPosition.left}px`,
      top: `${featuredScorePopoverPosition.top}px`
    }))
    const pageSizeOptions = PAGE_SIZE_OPTIONS
    const sortColumns = CHARACTER_SORT_COLUMNS
    const classMetaMap = computed(() => classOptions.value.reduce((result, item) => {
      const style = WOW_CLASS_RULES[item.itemCode]?.style || {color: '#64748b', textColor: '#ffffff'}
      const meta = {
        value: item.value,
        label: item.label,
        color: style.color,
        textColor: style.textColor
      }
      result[item.value] = meta
      result[item.label] = meta
      result[item.itemCode] = meta
      return result
    }, {}))
    const formFactionOptions = computed(() => {
      const raceOption = findOptionByAny(raceOptions.value, form.raceName)
      if (!raceOption) {
        return factionOptions.value
      }
      const allowedFactions = new Set(getAllowedFactionsByRaceCode(raceOption.itemCode))
      return factionOptions.value.filter((item) => allowedFactions.has(item.value))
    })
    const availableRaceOptions = computed(() => {
      const classOption = findOptionByAny(classOptions.value, form.className)
      const allowedRaceCodes = classOption ? new Set(getAllowedRaceCodesByClassCode(classOption.itemCode)) : null
      return raceOptions.value.filter((item) => {
        const matchesClass = !allowedRaceCodes || allowedRaceCodes.has(item.itemCode)
        const matchesFaction = !form.faction || getAllowedFactionsByRaceCode(item.itemCode).includes(form.faction)
        return matchesClass && matchesFaction
      })
    })
    const availableSpecOptions = computed(() => {
      const classOption = findOptionByAny(classOptions.value, form.className)
      if (!classOption) {
        return []
      }
      const allowedSpecCodes = new Set(getAllowedSpecCodesByClassCode(classOption.itemCode))
      return specOptions.value.filter((item) => allowedSpecCodes.has(item.itemCode))
    })
    const availablePrimaryProfessionOptions = computed(() => professionOptions.value.filter((item) => item.value !== form.professionSecondary))
    const availableSecondaryProfessionOptions = computed(() => professionOptions.value.filter((item) => item.value !== form.professionPrimary))
    const formMythicScore = computed(() => form.mythicRuns.reduce((totalScore, item) => totalScore + toNumber(item.score, 0), 0))
    const showEndgameSections = computed(() => shouldShowEndgameSections(form.level))

    const getDefaultFactionValue = () => {
      const matched = factionOptions.value.find((item) => item.value === DEFAULT_FACTION_VALUE)
      return matched?.value || factionOptions.value[0]?.value || DEFAULT_FACTION_VALUE
    }

    const getDefaultClassValue = () => classOptions.value.find((item) => item.isDefault)?.value || classOptions.value[0]?.value || ''

    const createDefaultMythicRuns = () => normalizeMythicRunList([], mythicDungeonOptions.value)
    const createDefaultKeybindings = () => []
    const createDefaultMacros = () => []

    const normalizeFormSelections = () => {
      form.className = normalizeSelectedValue(classOptions.value, form.className, getDefaultClassValue())
      form.faction = normalizeSelectedValue(factionOptions.value, form.faction, getDefaultFactionValue())
      form.raceName = normalizeSelectedValue(raceOptions.value, form.raceName, '')
      form.specName = normalizeSelectedValue(specOptions.value, form.specName, '')
      form.mythicDungeonName = normalizeSelectedValue(mythicDungeonOptions.value, form.mythicDungeonName, '')
      form.professionPrimary = normalizeSelectedValue(professionOptions.value, form.professionPrimary, '')
      form.professionSecondary = normalizeSelectedValue(professionOptions.value, form.professionSecondary, '')
      if (!formFactionOptions.value.some((item) => item.value === form.faction)) {
        form.faction = formFactionOptions.value[0]?.value || getDefaultFactionValue()
      }
      if (form.raceName && !availableRaceOptions.value.some((item) => item.value === form.raceName)) {
        form.raceName = ''
      }
      if (form.specName && !availableSpecOptions.value.some((item) => item.value === form.specName)) {
        form.specName = ''
      }
      if (query.faction) {
        query.faction = normalizeSelectedValue(factionOptions.value, query.faction, '')
      }
      if (query.className) {
        query.className = normalizeSelectedValue(classOptions.value, query.className, '')
      }
    }

    const loadDictionaryOptions = async () => {
      try {
        const [factionRes, classRes, raceRes, specRes, professionRes, mythicDungeonRes] = await Promise.all([
          listDataDictionaryOptionsByUsage({
            appCode: WOW_APP_CODE,
            moduleCode: WOW_MODULE_CODE,
            bizFieldCode: FACTION_FIELD_CODE
          }),
          listDataDictionaryOptionsByUsage({
            appCode: WOW_APP_CODE,
            moduleCode: WOW_MODULE_CODE,
            bizFieldCode: CLASS_NAME_FIELD_CODE
          }),
          listDataDictionaryOptionsByUsage({
            appCode: WOW_APP_CODE,
            moduleCode: WOW_MODULE_CODE,
            bizFieldCode: RACE_NAME_FIELD_CODE
          }),
          listDataDictionaryOptionsByUsage({
            appCode: WOW_APP_CODE,
            moduleCode: WOW_MODULE_CODE,
            bizFieldCode: SPEC_NAME_FIELD_CODE
          }),
          listDataDictionaryOptionsByUsage({
            appCode: WOW_APP_CODE,
            moduleCode: WOW_MODULE_CODE,
            bizFieldCode: PROFESSION_PRIMARY_FIELD_CODE
          }),
          listDataDictionaryOptionsByUsage({
            appCode: WOW_APP_CODE,
            moduleCode: WOW_MODULE_CODE,
            bizFieldCode: MYTHIC_DUNGEON_FIELD_CODE
          })
        ])
        factionOptions.value = normalizeDictionaryOptions(unwrapResponse(factionRes))
        classOptions.value = normalizeDictionaryOptions(unwrapResponse(classRes))
        raceOptions.value = normalizeDictionaryOptions(unwrapResponse(raceRes))
        specOptions.value = normalizeDictionaryOptions(unwrapResponse(specRes))
        professionOptions.value = normalizeDictionaryOptions(unwrapResponse(professionRes))
        mythicDungeonOptions.value = normalizeDictionaryOptions(unwrapResponse(mythicDungeonRes))
      if (!form.mythicRuns.length) {
        form.mythicRuns = createDefaultMythicRuns()
      } else {
        form.mythicRuns = normalizeMythicRunList(form.mythicRuns, mythicDungeonOptions.value)
      }
      form.keybindings = normalizeKeybindingList(form.keybindings)
      form.macros = normalizeMacroList(form.macros)
      normalizeFormSelections()
      } catch (error) {
        factionOptions.value = []
        classOptions.value = []
        raceOptions.value = []
        specOptions.value = []
        professionOptions.value = []
        mythicDungeonOptions.value = []
        alert(getErrorMessage(error, 'WoW角色字典选项加载失败'))
      }
    }

    const resetOverview = () => {
      overview.totalCharacters = 0
      overview.totalRealms = 0
      overview.highestItemLevel = 0
      overview.highestMythicScore = 0
      overview.averageItemLevel = 0
      featuredCharacters.value = []
      activeFeaturedScoreItem.value = null
      factionStats.value = []
      classStats.value = []
      realmStats.value = []
    }

    const applyOverview = (payload = {}) => {
      const nextOverview = normalizeOverview(payload, mythicDungeonOptions.value)
      overview.totalCharacters = nextOverview.totalCharacters
      overview.totalRealms = nextOverview.totalRealms
      overview.highestItemLevel = nextOverview.highestItemLevel
      overview.highestMythicScore = nextOverview.highestMythicScore
      overview.averageItemLevel = nextOverview.averageItemLevel
      featuredCharacters.value = nextOverview.featuredCharacters
      activeFeaturedScoreItem.value = null
      factionStats.value = nextOverview.factionStats
      classStats.value = nextOverview.classStats
      realmStats.value = nextOverview.realmStats
    }

    const loadOverview = async () => {
      const isCurrent = overviewRequests.start()
      overviewLoading.value = true
      try {
        const overviewRes = await getWowCharacterOverview({maxLevelOnly: overviewFilter.maxLevelOnly})
        if (!isCurrent()) return
        applyOverview(unwrapResponse(overviewRes) || {})
      } catch (error) {
        if (!isCurrent()) return
        resetOverview()
        alert(getErrorMessage(error, 'WoW角色概览加载失败'))
      } finally {
        if (isCurrent()) overviewLoading.value = false
      }
    }

    const changeOverviewScope = async (maxLevelOnly) => {
      if (overviewLoading.value || overviewFilter.maxLevelOnly === maxLevelOnly) return
      overviewFilter.maxLevelOnly = maxLevelOnly
      await loadOverview()
    }

    const loadSeasonInfo = async () => {
      try {
        const response = await getWowSeasonInfo()
        const payload = unwrapResponse(response) || {}
        Object.assign(seasonInfo, {
          versionName: payload.versionName || '',
          seasonCode: payload.seasonCode || '',
          seasonName: payload.seasonName || '',
          headline: payload.headline || '',
          summary: payload.summary || '',
          highlights: Array.isArray(payload.highlights) ? payload.highlights : [],
          dungeons: Array.isArray(payload.dungeons) ? payload.dungeons : [],
          crestLimits: Array.isArray(payload.crestLimits) ? payload.crestLimits : [],
          worldBoss: payload.worldBoss || '待维护',
          holidayThisWeek: payload.holidayThisWeek || '待维护',
          holidayNextWeek: payload.holidayNextWeek || '待维护',
          catalystLimit: payload.catalystLimit || '套装转化：待维护',
          sparkLimit: payload.sparkLimit || '火花上限：待维护',
          specialEvent: payload.specialEvent || '待维护',
          specialEventDateRange: payload.specialEventDateRange || '时间待维护'
        })
      } catch (error) {
        alert(getErrorMessage(error, '版本与赛季资讯加载失败'))
      }
    }

    const loadCharacters = async () => {
      const isCurrent = characterRequests.start()
      loading.value = true
      try {
        const listRes = await listWowCharacters({
          pageNo: query.pageNo,
          pageSize: query.pageSize,
          keyword: query.keyword || undefined,
          faction: query.faction || undefined,
          className: query.className || undefined,
          realmName: query.realmName || undefined,
          sortField: query.sortField || undefined,
          sortDirection: query.sortDirection || undefined
        })
        if (!isCurrent()) return
        const payload = unwrapResponse(listRes) || {}
        const rawList = Array.isArray(payload)
          ? payload
          : (payload.list || payload.records || payload.rows || [])
        const normalizedList = rawList.map((item) => normalizeCharacter(item, mythicDungeonOptions.value))
        pagedRecords.value = normalizedList
        total.value = toNumber(payload.total ?? payload.count, normalizedList.length)
      } catch (error) {
        if (!isCurrent()) return
        pagedRecords.value = []
        total.value = 0
        alert(getErrorMessage(error, 'WoW角色数据加载失败'))
      } finally {
        if (isCurrent()) loading.value = false
      }
    }

    const loadPageData = async () => {
      await loadCharacters()
      await loadOverview()
    }

    const resetForm = () => {
      form.characterName = ''
      form.className = getDefaultClassValue()
      form.specName = ''
      form.raceName = ''
      form.realmName = ''
      form.faction = getDefaultFactionValue()
      form.level = 90
      form.itemLevel = 0
      form.isFeatured = false
      form.mythicBestLevel = 0
      form.mythicDungeonName = ''
      form.mythicRuns = createDefaultMythicRuns()
      form.weeklyVaults = []
      form.keybindings = createDefaultKeybindings()
      form.macros = createDefaultMacros()
      form.professionPrimary = ''
      form.professionSecondary = ''
      form.note = ''
    }

    const fillForm = (record) => {
      form.characterName = record.characterName || ''
      form.className = normalizeSelectedValue(classOptions.value, record.className, getDefaultClassValue())
      form.specName = normalizeSelectedValue(specOptions.value, record.specName, '')
      form.raceName = normalizeSelectedValue(raceOptions.value, record.raceName, '')
      form.realmName = record.realmName || ''
      form.faction = normalizeSelectedValue(factionOptions.value, record.faction, getDefaultFactionValue())
      form.level = Number(record.level || 90)
      form.itemLevel = Number(record.itemLevel || 0)
      form.isFeatured = Boolean(record.isFeatured)
      form.mythicBestLevel = Number(record.mythicBestLevel || 0)
      form.mythicDungeonName = normalizeSelectedValue(mythicDungeonOptions.value, record.mythicDungeonName, '')
      form.mythicRuns = normalizeMythicRunList(record.mythicRuns || [], mythicDungeonOptions.value)
      form.weeklyVaults = Array.isArray(record.weeklyVaults)
        ? record.weeklyVaults.slice(0, 1).map((item) => createWeeklyVaultDraft(item))
        : []
      form.keybindings = normalizeKeybindingList(record.keybindings || [])
      form.macros = normalizeMacroList(record.macros || [])
      form.professionPrimary = normalizeSelectedValue(professionOptions.value, record.professionPrimary, '')
      form.professionSecondary = normalizeSelectedValue(professionOptions.value, record.professionSecondary, '')
      form.note = record.note || ''
      normalizeFormSelections()
    }

    const toggleWeeklyVaults = () => {
      weeklyVaultsExpanded.value = !weeklyVaultsExpanded.value
    }

    const toggleMythicRuns = () => {
      mythicRunsExpanded.value = !mythicRunsExpanded.value
    }

    const openKeybindingDialog = (item = null) => {
      activeKeybindingIndex.value = item
        ? form.keybindings.findIndex((current) => current.localKey === item.localKey)
        : -1
      activeKeybinding.value = createKeybindingDraft(item || {})
      showKeybindingDialog.value = true
    }

    const closeKeybindingDialog = () => {
      showKeybindingDialog.value = false
      activeKeybinding.value = null
      activeKeybindingIndex.value = -1
    }

    const saveActiveKeybinding = () => {
      const bindingName = `${activeKeybinding.value?.bindingName || ''}`.trim()
      if (!bindingName) {
        alert('请输入键位方案名称')
        return
      }
      const normalizedName = bindingName.toLocaleLowerCase()
      const hasDuplicateName = form.keybindings.some((item, index) => (
        index !== activeKeybindingIndex.value
        && `${item.bindingName || ''}`.trim().toLocaleLowerCase() === normalizedName
      ))
      if (hasDuplicateName) {
        alert('键位方案名称不能重复')
        return
      }
      const savedKeybinding = createKeybindingDraft({
        ...activeKeybinding.value,
        bindingName
      })
      if (activeKeybindingIndex.value >= 0) {
        form.keybindings.splice(activeKeybindingIndex.value, 1, savedKeybinding)
      } else {
        form.keybindings.push(savedKeybinding)
      }
      closeKeybindingDialog()
    }

    const removeKeybinding = async (index) => {
      const item = form.keybindings[index]
      if (!item || !await confirmDialog(`删除后，键位方案【${item.bindingName}】将无法恢复。`, {
        title: '删除键位方案？',
        confirmText: '删除方案'
      })) {
        return
      }
      form.keybindings.splice(index, 1)
    }

    const copyActiveKeybinding = async () => {
      const content = activeKeybinding.value?.bindingContent || ''
      if (!content) {
        alert('当前方案还没有保存键位字符串')
        return
      }
      try {
        await navigator.clipboard.writeText(content)
        alert('键位字符串已复制')
      } catch (error) {
        alert('浏览器暂不允许自动复制，请手动复制弹窗中的内容')
      }
    }

    const openMacroDialog = (item = null) => {
      activeMacroIndex.value = item
        ? form.macros.findIndex((current) => current.localKey === item.localKey)
        : -1
      activeMacro.value = createMacroDraft(item || {})
      showMacroDialog.value = true
    }

    const closeMacroDialog = () => {
      showMacroDialog.value = false
      activeMacro.value = null
      activeMacroIndex.value = -1
    }

    const saveActiveMacro = () => {
      const macroName = `${activeMacro.value?.macroName || ''}`.trim()
      const macroContent = `${activeMacro.value?.macroContent || ''}`.trim()
      if (!macroName || !macroContent) {
        alert('请完整填写宏名称和宏内容')
        return
      }
      const normalizedName = macroName.toLocaleLowerCase()
      const hasDuplicateName = form.macros.some((item, index) => (
        index !== activeMacroIndex.value
        && `${item.macroName || ''}`.trim().toLocaleLowerCase() === normalizedName
      ))
      if (hasDuplicateName) {
        alert('角色专用宏名称不能重复')
        return
      }
      const savedMacro = createMacroDraft({...activeMacro.value, macroName, macroContent})
      if (activeMacroIndex.value >= 0) {
        form.macros.splice(activeMacroIndex.value, 1, savedMacro)
      } else {
        form.macros.push(savedMacro)
      }
      closeMacroDialog()
    }

    const removeMacro = async (index) => {
      const item = form.macros[index]
      if (!item || !await confirmDialog(`删除后，角色专用宏【${item.macroName}】将无法恢复。`, {
        title: '删除角色专用宏？',
        confirmText: '删除宏'
      })) {
        return
      }
      form.macros.splice(index, 1)
    }

    const copyActiveMacro = async () => {
      const content = activeMacro.value?.macroContent || ''
      if (!content) {
        alert('当前宏还没有保存内容')
        return
      }
      try {
        await navigator.clipboard.writeText(content)
        alert('宏内容已复制')
      } catch (error) {
        alert('浏览器暂不允许自动复制，请手动复制弹窗中的内容')
      }
    }

    const openCreateDialog = () => {
      dialogMode.value = 'create'
      editingId.value = ''
      resetForm()
      mythicRunsExpanded.value = false
      weeklyVaultsExpanded.value = false
      showDialog.value = true
    }

    const openEditDialog = async (item) => {
      dialogMode.value = 'edit'
      editingId.value = item.id
      mythicRunsExpanded.value = false
      weeklyVaultsExpanded.value = false
      try {
        const response = await resetWowCharacterWeeklyProgress(item.id)
        const record = unwrapResponse(response)
        fillForm(normalizeCharacter(record || item, mythicDungeonOptions.value))
      } catch (error) {
        fillForm(item)
        alert(getErrorMessage(error, '本周低保重置检查失败，已加载原角色数据'))
      } finally {
        showDialog.value = true
      }
    }

    const isMaxLevelCharacter = (item) => shouldShowEndgameSections(item?.level)

    const resetQuickWeeklyVault = (source = {}) => {
      Object.assign(quickWeeklyVault, createWeeklyVaultDraft(source))
    }

    const openWeeklyVaultDialog = async (item) => {
      if (!isMaxLevelCharacter(item) || weeklyVaultSubmitting.value) {
        return
      }
      weeklyVaultSubmitting.value = true
      try {
        const response = await resetWowCharacterWeeklyProgress(item.id)
        const record = normalizeCharacter(unwrapResponse(response) || item, mythicDungeonOptions.value)
        activeWeeklyVaultCharacter.value = record
        resetQuickWeeklyVault(record.weeklyVaults[0])
        showWeeklyVaultDialog.value = true
      } catch (error) {
        alert(getErrorMessage(error, '本周低保加载失败'))
      } finally {
        weeklyVaultSubmitting.value = false
      }
    }

    const closeWeeklyVaultDialog = () => {
      if (weeklyVaultSubmitting.value) {
        return
      }
      showWeeklyVaultDialog.value = false
      activeWeeklyVaultCharacter.value = null
      resetQuickWeeklyVault()
    }

    const handleVaultFileSelected = async (event, vault) => {
      const file = event?.target?.files?.[0]
      if (!file || !vault || vaultAttachmentUploading.value) {
        return
      }
      if (vault.attachments.length >= 10) {
        alert('每周低保最多上传 10 个附件')
        event.target.value = ''
        return
      }
      vaultAttachmentUploading.value = true
      try {
        const response = await uploadAttachment(file, 'ATTACHMENT')
        const attachment = unwrapResponse(response)
        if (attachment?.id) {
          vault.attachments.push(attachment)
        }
      } catch (error) {
        alert(getErrorMessage(error, '低保附件上传失败'))
      } finally {
        vaultAttachmentUploading.value = false
        event.target.value = ''
      }
    }

    const removeVaultAttachment = (vault, attachment) => {
      vault.attachments = vault.attachments.filter((item) => item.id !== attachment.id)
    }

    const downloadVaultAttachment = async (attachment) => {
      try {
        await downloadAttachment(attachment)
      } catch (error) {
        alert(getErrorMessage(error, '附件下载失败'))
      }
    }

    const formatFileSize = (fileSize) => {
      const bytes = toNumber(fileSize, 0)
      if (bytes < 1024) return `${bytes} B`
      if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
      return `${(bytes / 1024 / 1024).toFixed(1)} MB`
    }

    const extractLimitValue = (limitText) => {
      const normalized = `${limitText || ''}`.trim()
      const separatorIndex = normalized.indexOf('：')
      return separatorIndex >= 0 ? normalized.slice(separatorIndex + 1) : (normalized || '待维护')
    }

    const openMythicHistoryDialog = async (item) => {
      const isCurrent = mythicHistoryRequests.start()
      activeHistoryCharacter.value = item
      mythicSeasonHistory.value = []
      showMythicHistoryDialog.value = true
      mythicHistoryLoading.value = true
      try {
        const response = await listWowCharacterMythicSeasonHistory(item.id)
        if (!isCurrent()) return
        const history = unwrapResponse(response)
        mythicSeasonHistory.value = Array.isArray(history) ? history : []
      } catch (error) {
        if (!isCurrent()) return
        alert(getErrorMessage(error, 'M+ 赛季历史加载失败'))
      } finally {
        if (isCurrent()) mythicHistoryLoading.value = false
      }
    }

    const closeMythicHistoryDialog = () => {
      mythicHistoryRequests.invalidate()
      mythicHistoryLoading.value = false
      showMythicHistoryDialog.value = false
      activeHistoryCharacter.value = null
      mythicSeasonHistory.value = []
    }

    const closeDialog = () => {
      if (submitting.value) {
        return
      }
      showDialog.value = false
      closeKeybindingDialog()
      closeMacroDialog()
      resetForm()
    }

    const buildCharacterPayload = (character) => ({
      characterName: character.characterName,
      className: character.className,
      specName: character.specName || null,
      raceName: character.raceName,
      realmName: character.realmName,
      faction: character.faction,
      level: Number(character.level || 0),
      itemLevel: Number(character.itemLevel || 0),
      isFeatured: Boolean(character.isFeatured),
      mythicBestLevel: Number(character.mythicBestLevel || 0),
      mythicDungeonName: character.mythicDungeonName || null,
      mythicRuns: isMaxLevelCharacter(character) ? character.mythicRuns.map((item) => ({
        dungeonName: item.dungeonName,
        bestTimedLevel: Number(item.bestTimedLevel || 0),
        score: Number(item.score || 0)
      })) : [],
      weeklyVaults: isMaxLevelCharacter(character) ? character.weeklyVaults.slice(0, 1).map((item) => ({
        id: item.id || null,
        weekStartDate: item.weekStartDate || null,
        raidProgressCount: Number(item.raidProgressCount || 0),
        mythicProgressCount: Number(item.mythicProgressCount || 0),
        worldProgressCount: Number(item.worldProgressCount || 0),
        note: item.note || '',
        attachmentIds: item.attachments.map((attachment) => attachment.id)
      })) : [],
      keybindings: character.keybindings.map((item) => ({
        bindingName: item.bindingName,
        bindingContent: item.bindingContent || ''
      })),
      macros: character.macros.map((item) => ({
        macroName: item.macroName,
        macroContent: item.macroContent
      })),
      professionPrimary: character.professionPrimary || null,
      professionSecondary: character.professionSecondary || null,
      note: character.note
    })

    const buildFormPayload = () => buildCharacterPayload(form)

    const buildWeeklyVaultPayload = (weeklyVault) => ({
      id: weeklyVault.id || null,
      weekStartDate: weeklyVault.weekStartDate || null,
      raidProgressCount: Number(weeklyVault.raidProgressCount || 0),
      mythicProgressCount: Number(weeklyVault.mythicProgressCount || 0),
      worldProgressCount: Number(weeklyVault.worldProgressCount || 0),
      note: weeklyVault.note || '',
      attachmentIds: weeklyVault.attachments.map((attachment) => attachment.id)
    })

    const saveWeeklyVaultDialog = async () => {
      if (!activeWeeklyVaultCharacter.value || !quickWeeklyVault.weekStartDate || weeklyVaultSubmitting.value) {
        return
      }
      weeklyVaultSubmitting.value = true
      try {
        const character = activeWeeklyVaultCharacter.value
        const currentVault = createWeeklyVaultDraft(quickWeeklyVault)
        await saveWowCharacterWeeklyVault(character.id, buildWeeklyVaultPayload(currentVault))
        showWeeklyVaultDialog.value = false
        activeWeeklyVaultCharacter.value = null
        resetQuickWeeklyVault()
        await loadPageData()
      } catch (error) {
        alert(getErrorMessage(error, '本周低保保存失败'))
      } finally {
        weeklyVaultSubmitting.value = false
      }
    }

    const submitDialog = async () => {
      const classOption = findOptionByAny(classOptions.value, form.className)
      const raceOption = findOptionByAny(raceOptions.value, form.raceName)
      const specOption = findOptionByAny(specOptions.value, form.specName)
      if (!classOption) {
        alert('职业字典未加载完成')
        return
      }
      if (!specOption) {
        alert('请选择专精')
        return
      }
      if (!raceOption) {
        alert('请选择种族')
        return
      }
      if (!form.faction) {
        alert('阵营字典未加载完成')
        return
      }
      const keybindingNames = new Set()
      for (const item of form.keybindings) {
        const bindingName = `${item.bindingName || ''}`.trim()
        if (!bindingName) {
          alert('键位方案名称不能为空')
          return
        }
        const normalizedName = bindingName.toLocaleLowerCase()
        if (keybindingNames.has(normalizedName)) {
          alert('键位方案名称不能重复')
          return
        }
        keybindingNames.add(normalizedName)
      }
      const macroNames = new Set()
      for (const item of form.macros) {
        const macroName = `${item.macroName || ''}`.trim()
        const macroContent = `${item.macroContent || ''}`.trim()
        if (!macroName || !macroContent) {
          alert('角色专用宏的名称和内容不能为空')
          return
        }
        const normalizedName = macroName.toLocaleLowerCase()
        if (macroNames.has(normalizedName)) {
          alert('角色专用宏名称不能重复')
          return
        }
        macroNames.add(normalizedName)
      }
      if (!form.characterName) {
        alert('请输入角色名')
        return
      }
      if (!form.realmName) {
        alert('请输入服务器')
        return
      }
      if (!getAllowedRaceCodesByClassCode(classOption.itemCode).includes(raceOption.itemCode)) {
        alert('当前职业不能选择这个种族')
        return
      }
      if (!getAllowedSpecCodesByClassCode(classOption.itemCode).includes(specOption.itemCode)) {
        alert('当前职业不能选择这个专精')
        return
      }
      if (!getAllowedFactionsByRaceCode(raceOption.itemCode).includes(form.faction)) {
        alert('当前种族不能选择这个阵营')
        return
      }
      if (form.professionPrimary && form.professionPrimary === form.professionSecondary) {
        alert('两个专业不能相同')
        return
      }
      if (form.mythicBestLevel > 0 && !form.mythicDungeonName) {
        alert('当前钥匙层数大于 0 时，请选择当前钥匙副本')
        return
      }
      if (form.mythicDungeonName && toNumber(form.mythicBestLevel, 0) <= 0) {
        alert('选择当前钥匙副本后，请填写大于 0 的当前钥匙层数')
        return
      }
      if (showEndgameSections.value) {
        const weekSet = new Set()
        for (const item of form.weeklyVaults) {
          if (!item.weekStartDate) {
            alert('请完整填写每周低保的周起始日')
            return
          }
          if (weekSet.has(item.weekStartDate)) {
            alert('每周低保存在重复周起始日')
            return
          }
          weekSet.add(item.weekStartDate)
        }
      }
      if (submitting.value) {
        return
      }

      const payload = buildFormPayload()
      submitting.value = true
      try {
        if (dialogMode.value === 'create') {
          await createWowCharacter(payload)
        } else {
          await updateWowCharacter(editingId.value, payload)
        }
        showDialog.value = false
        resetForm()
        await loadPageData()
      } catch (error) {
        alert(getErrorMessage(error, dialogMode.value === 'create' ? '新增角色失败' : '更新角色失败'))
      } finally {
        submitting.value = false
      }
    }

    const removeCharacter = async (item) => {
      if (!await confirmDialog(`删除后，角色【${item.characterName}】及其记录将无法恢复。`, {
        title: '删除角色？',
        confirmText: '删除角色'
      })) {
        return
      }
      try {
        await deleteWowCharacter(item.id)
        await loadPageData()
      } catch (error) {
        alert(getErrorMessage(error, '删除角色失败'))
      }
    }

    const resetAllWeeklyVaults = async () => {
      if (weeklyVaultResetting.value) {
        return
      }
      if (!await confirmDialog('将清空所有满级角色的当前钥匙，并创建本周空白低保记录。此前低保记录和附件将被删除。', {
        title: '重置所有满级角色低保？',
        confirmText: '确认重置'
      })) {
        return
      }
      weeklyVaultResetting.value = true
      try {
        const response = await resetAllWowCharacterWeeklyProgress()
        const resetCount = toNumber(unwrapResponse(response), 0)
        await loadPageData()
        alert(`已重置 ${resetCount} 个满级角色的低保数据`)
      } catch (error) {
        alert(getErrorMessage(error, '低保批量重置失败'))
      } finally {
        weeklyVaultResetting.value = false
      }
    }

    const resetMythicSeason = async () => {
      if (mythicSeasonResetting.value) return
      if (!await confirmDialog('将所有满级角色当前 M+ 总分和逐副本成绩归档到赛季历史，然后清零评分与当前钥匙。本周低保不会受影响。', {
        title: '执行 M+ 赛季结算？',
        confirmText: '归档并重置'
      })) return
      mythicSeasonResetting.value = true
      try {
        const response = await resetWowMythicSeason()
        const resetCount = toNumber(unwrapResponse(response), 0)
        await loadPageData()
        alert(`已归档并重置 ${resetCount} 个满级角色的 M+ 赛季数据`)
      } catch (error) {
        alert(getErrorMessage(error, 'M+ 赛季结算失败'))
      } finally {
        mythicSeasonResetting.value = false
      }
    }

    const handleSearch = () => {
      query.pageNo = 1
      loadCharacters()
    }

    const resetQuery = () => {
      query.keyword = ''
      query.faction = ''
      query.className = ''
      query.realmName = ''
      query.pageNo = 1
      query.pageSize = PAGE_SIZE_OPTIONS[0]
      query.sortField = ''
      query.sortDirection = ''
      loadCharacters()
    }

    const isInsightFilterActive = (filterField, value) => {
      if (filterField === 'faction') {
        return query.faction === normalizeSelectedValue(factionOptions.value, value, value)
      }
      if (filterField === 'className') {
        return query.className === normalizeSelectedValue(classOptions.value, value, value)
      }
      return query.realmName === value
    }

    const applyInsightFilter = async (filterField, value) => {
      if (loading.value) {
        return
      }
      const nextValue = filterField === 'faction'
        ? normalizeSelectedValue(factionOptions.value, value, value)
        : (filterField === 'className'
          ? normalizeSelectedValue(classOptions.value, value, value)
          : value)
      query[filterField] = query[filterField] === nextValue ? '' : nextValue
      query.pageNo = 1
      await loadCharacters()
    }

    const toggleSort = async (field) => {
      if (loading.value) {
        return
      }
      if (query.sortField !== field) {
        query.sortField = field
        query.sortDirection = 'DESC'
      } else if (query.sortDirection === 'DESC') {
        query.sortDirection = 'ASC'
      } else {
        query.sortField = ''
        query.sortDirection = ''
      }
      query.pageNo = 1
      await loadCharacters()
    }

    const getSortIndicator = (field) => {
      if (query.sortField !== field) {
        return '↕'
      }
      return query.sortDirection === 'DESC' ? '↓' : '↑'
    }

    const getSortButtonTitle = (column) => {
      if (query.sortField !== column.field) {
        return `${column.label}：点击按降序排列`
      }
      return query.sortDirection === 'DESC'
        ? `${column.label}：当前降序，点击切换为升序`
        : `${column.label}：当前升序，点击取消排序`
    }

    const changePage = (offset) => {
      const nextPage = query.pageNo + offset
      if (nextPage < 1 || nextPage > totalPages.value) {
        return
      }
      query.pageNo = nextPage
      loadCharacters()
    }

    const handlePageSizeChange = () => {
      query.pageNo = 1
      loadCharacters()
    }

    const goBack = () => {
      router.push('/home')
    }

    const formatFactionText = (value) => getOptionLabel(factionOptions.value, value, value || '-')
    const getFactionIcon = (value) => value === 'HORDE'
      ? '/brand/wow-horde-faction-icon.png'
      : '/brand/wow-alliance-faction-icon.png'
    const formatSpecText = (value) => value ? getOptionLabel(specOptions.value, value, value) : ''
    const formatRaceText = (value) => value ? getOptionLabel(raceOptions.value, value, value) : '-'
    const formatProfessionValue = (value) => value ? getOptionLabel(professionOptions.value, value, value) : ''
    const formatProfessionText = (item) => [formatProfessionValue(item.professionPrimary), formatProfessionValue(item.professionSecondary)].filter(Boolean).join(' / ') || '-'
    const formatMythicSummary = (item) => {
      const dungeonName = getOptionLabel(mythicDungeonOptions.value, item?.mythicDungeonName, item?.mythicDungeonName || '')
      const bestLevel = Number(item?.mythicBestLevel || 0)
      if (bestLevel > 0 && dungeonName) {
        return `+${bestLevel} ${dungeonName}`
      }
      return '未设置'
    }
    const formatCurrentKey = (item) => formatMythicSummary(item)
    const formatLatestVaultText = (weeklyVaults = []) => {
      if (!Array.isArray(weeklyVaults) || !weeklyVaults.length) {
        return '-'
      }
      const latest = weeklyVaults[0]
      const unlocked = [latest.raidProgressCount >= 2 ? 1 : 0, latest.raidProgressCount >= 4 ? 1 : 0, latest.raidProgressCount >= 6 ? 1 : 0].filter(Boolean).length
        + [latest.mythicProgressCount >= 1 ? 1 : 0, latest.mythicProgressCount >= 4 ? 1 : 0, latest.mythicProgressCount >= 8 ? 1 : 0].filter(Boolean).length
        + [latest.worldProgressCount >= 2 ? 1 : 0, latest.worldProgressCount >= 4 ? 1 : 0, latest.worldProgressCount >= 8 ? 1 : 0].filter(Boolean).length
      return `${latest.weekStartDate || '未设日期'} · ${unlocked}/9`
    }
    const buildVaultRewardTracks = (weeklyVault) => VAULT_REWARD_TRACKS.map((track) => {
      const progress = Math.max(0, toNumber(weeklyVault?.[track.progressField], 0))
      return {
        ...track,
        progress,
        rewards: track.thresholds.map((threshold, index) => ({
          threshold,
          label: track.labels[index],
          unlocked: progress >= threshold,
          percent: Math.min(100, Math.round((progress / threshold) * 100)),
          progressText: `${Math.min(progress, threshold)}/${threshold}`,
          rewardText: track.rewardText
        }))
      }
    })
    const buildAvatarText = (name) => `${name || '角'}`.slice(0, 2)
    const formatDungeonShortLabel = (label) => {
      const normalized = `${label || ''}`.trim()
      if (!normalized) {
        return '-'
      }
      return DUNGEON_SHORT_LABELS[normalized] || normalized.slice(-2)
    }
    const buildFeaturedScoreDetails = (item) => Array.isArray(item?.mythicRuns)
      ? item.mythicRuns.map((run) => ({
        dungeonName: run.dungeonName,
        dungeonLabel: getOptionLabel(mythicDungeonOptions.value, run.dungeonName, run.dungeonName || '-'),
        bestTimedLevel: toNumber(run.bestTimedLevel, 0),
        score: toNumber(run.score, 0)
      }))
      : []
    const showFeaturedScorePopover = (event, item) => {
      if (activeFeaturedScoreItem.value?.id === item.id) {
        activeFeaturedScoreItem.value = null
        return
      }
      const viewportWidth = window.innerWidth || document.documentElement.clientWidth || 0
      const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0
      const popoverWidth = Math.min(560, Math.max(280, viewportWidth - 24))
      const popoverHeight = 420
      featuredScorePopoverPosition.left = Math.min(
        Math.max(12, event.clientX + 12),
        Math.max(12, viewportWidth - popoverWidth - 12)
      )
      featuredScorePopoverPosition.top = Math.min(
        Math.max(12, event.clientY + 12),
        Math.max(12, viewportHeight - popoverHeight - 12)
      )
      activeFeaturedScoreItem.value = item
    }
    const hideFeaturedScorePopover = () => {
      activeFeaturedScoreItem.value = null
    }
    const getClassMeta = (className) => getClassMetaByName(classMetaMap.value, className)

    const buildCardStyle = (item) => {
      const classMeta = getClassMeta(item.className)
      const backgroundImage = item.faction === 'HORDE'
        ? 'url(/brand/wow-horde-card-bg.png)'
        : 'url(/brand/wow-alliance-card-bg.png)'
      return {
        '--card-accent': classMeta.color,
        '--card-accent-soft': classColorToRgba(classMeta.color, 0.22),
        '--card-bg-image': backgroundImage
      }
    }

    const buildAvatarStyle = (item) => {
      const classMeta = getClassMeta(item.className)
      return {
        background: `linear-gradient(135deg, ${classMeta.color}, rgba(12, 24, 40, 0.92))`,
        color: classMeta.textColor
      }
    }

    const buildNameBadgeStyle = (item) => {
      const classMeta = getClassMeta(item.className)
      return {
        background: classMeta.color,
        color: classMeta.textColor
      }
    }

    const buildClassStatStyle = (className) => {
      const classMeta = getClassMeta(className)
      return {
        '--business-accent': classMeta.color
      }
    }

    const buildMobileCardStyle = (item) => {
      const classMeta = getClassMeta(item.className)
      return {
        borderColor: classColorToRgba(classMeta.color, 0.36),
        boxShadow: `inset 0 1px 0 ${classColorToRgba(classMeta.color, 0.18)}`
      }
    }

    const buildFactionRowClass = (item) => item?.faction === 'HORDE' ? 'faction-row-horde' : 'faction-row-alliance'

    watch(() => form.className, () => {
      const normalized = normalizeSelectedValue(classOptions.value, form.className, getDefaultClassValue())
      if (normalized !== form.className) {
        form.className = normalized
        return
      }
      if (form.specName && !availableSpecOptions.value.some((item) => item.value === form.specName)) {
        form.specName = ''
      }
      if (form.raceName && !availableRaceOptions.value.some((item) => item.value === form.raceName)) {
        form.raceName = ''
      }
    })

    watch(() => form.faction, () => {
      const normalized = normalizeSelectedValue(factionOptions.value, form.faction, getDefaultFactionValue())
      if (normalized !== form.faction) {
        form.faction = normalized
        return
      }
      if (!formFactionOptions.value.some((item) => item.value === form.faction)) {
        form.faction = formFactionOptions.value[0]?.value || getDefaultFactionValue()
        return
      }
      if (form.raceName && !availableRaceOptions.value.some((item) => item.value === form.raceName)) {
        form.raceName = ''
      }
    })

    watch(() => form.raceName, () => {
      const normalized = normalizeSelectedValue(raceOptions.value, form.raceName, '')
      if (normalized !== form.raceName) {
        form.raceName = normalized
        return
      }
      const raceOption = findOptionByAny(raceOptions.value, form.raceName)
      if (!raceOption) {
        return
      }
      const allowedFactions = getAllowedFactionsByRaceCode(raceOption.itemCode)
      if (!allowedFactions.includes(form.faction)) {
        form.faction = formFactionOptions.value[0]?.value || allowedFactions[0] || getDefaultFactionValue()
      }
    })

    watch(() => form.specName, () => {
      const normalized = normalizeSelectedValue(specOptions.value, form.specName, '')
      if (normalized !== form.specName) {
        form.specName = normalized
      }
    })

    watch(() => form.professionPrimary, () => {
      const normalized = normalizeSelectedValue(professionOptions.value, form.professionPrimary, '')
      if (normalized !== form.professionPrimary) {
        form.professionPrimary = normalized
        return
      }
      if (form.professionPrimary && form.professionPrimary === form.professionSecondary) {
        form.professionSecondary = ''
      }
    })

    watch(() => form.professionSecondary, () => {
      const normalized = normalizeSelectedValue(professionOptions.value, form.professionSecondary, '')
      if (normalized !== form.professionSecondary) {
        form.professionSecondary = normalized
        return
      }
      if (form.professionSecondary && form.professionSecondary === form.professionPrimary) {
        form.professionPrimary = ''
      }
    })

    onMounted(async () => {
      await loadDictionaryOptions()
      resetForm()
      await Promise.all([
        SHOW_SEASON_INTELLIGENCE_HUB ? loadSeasonInfo() : Promise.resolve(),
        loadPageData()
      ])
    })

    return {
      loading,
      submitting,
      weeklyVaultResetting,
      mythicSeasonResetting,
      vaultAttachmentUploading,
      total,
      pagedRecords,
      featuredCharacters,
      activeFeaturedScoreItem,
      featuredScorePopoverStyle,
      factionStats,
      classStats,
      realmStats,
      query,
      form,
      overview,
      overviewFilter,
      overviewLoading,
      changeOverviewScope,
      showSeasonIntelligenceHub: SHOW_SEASON_INTELLIGENCE_HUB,
      seasonInfo,
      seasonTab,
      showDialog,
      showWeeklyVaultDialog,
      showKeybindingDialog,
      activeKeybinding,
      showMacroDialog,
      activeMacro,
      showMythicHistoryDialog,
      mythicHistoryLoading,
      mythicSeasonHistory,
      activeHistoryCharacter,
      weeklyVaultSubmitting,
      activeWeeklyVaultCharacter,
      quickWeeklyVault,
      mythicRunsExpanded,
      weeklyVaultsExpanded,
      dialogMode,
      pageSizeOptions,
      sortColumns,
      factionOptions,
      classOptions,
      raceOptions,
      specOptions,
      professionOptions,
      mythicDungeonOptions,
      classMetaMap,
      formFactionOptions,
      availableRaceOptions,
      availableSpecOptions,
      availablePrimaryProfessionOptions,
      availableSecondaryProfessionOptions,
      totalPages,
      spotlightPlaceholderCount,
      formMythicScore,
      showEndgameSections,
      RAID_THRESHOLDS,
      MYTHIC_THRESHOLDS,
      WORLD_THRESHOLDS,
      formatDecimal,
      formatScore,
      isMaxLevelCharacter,
      isInsightFilterActive,
      handleSearch,
      resetQuery,
      applyInsightFilter,
      toggleSort,
      getSortIndicator,
      getSortButtonTitle,
      changePage,
      handlePageSizeChange,
      openCreateDialog,
      openEditDialog,
      openWeeklyVaultDialog,
      closeWeeklyVaultDialog,
      saveWeeklyVaultDialog,
      closeDialog,
      submitDialog,
      removeCharacter,
      resetAllWeeklyVaults,
      resetMythicSeason,
      openMythicHistoryDialog,
      closeMythicHistoryDialog,
      handleVaultFileSelected,
      removeVaultAttachment,
      downloadVaultAttachment,
      formatFileSize,
      extractLimitValue,
      loadPageData,
      toggleWeeklyVaults,
      toggleMythicRuns,
      openKeybindingDialog,
      closeKeybindingDialog,
      saveActiveKeybinding,
      removeKeybinding,
      copyActiveKeybinding,
      openMacroDialog,
      closeMacroDialog,
      saveActiveMacro,
      removeMacro,
      copyActiveMacro,
      goBack,
      formatFactionText,
      getFactionIcon,
      formatSpecText,
      formatRaceText,
      formatCurrentKey,
      formatMythicSummary,
      formatLatestVaultText,
      buildVaultRewardTracks,
      formatProfessionText,
      buildAvatarText,
      formatDungeonShortLabel,
      buildFeaturedScoreDetails,
      showFeaturedScorePopover,
      hideFeaturedScorePopover,
      getClassMeta,
      buildCardStyle,
      buildAvatarStyle,
      buildNameBadgeStyle,
      buildClassStatStyle,
      buildMobileCardStyle,
      buildFactionRowClass
    }
  }
}
</script>

<style scoped>
.wow-page {
  min-height: 100vh;
  height: 100%;
  padding: 16px 20px 24px;
  color: #fff;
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
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 999px;
  color: #fff;
  cursor: pointer;
  background: rgba(12, 32, 52, 0.58);
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.18);
  backdrop-filter: blur(12px);
  transition: transform 0.18s ease, background 0.18s ease, border-color 0.18s ease;
}

.back-home-btn:hover {
  transform: translateY(-1px);
  background: rgba(16, 40, 64, 0.76);
  border-color: rgba(255, 255, 255, 0.28);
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
  background: rgba(255, 255, 255, 0.14);
}

.hero-panel,
.spotlight-panel,
.filter-panel,
.list-panel,
.insight-panel {
  border-radius: 18px;
  padding: 16px 18px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: linear-gradient(135deg, rgba(7, 22, 39, 0.82), rgba(17, 49, 73, 0.72));
  box-shadow: 0 14px 30px rgba(0, 0, 0, 0.2);
  backdrop-filter: blur(16px);
}

.hero-panel,
.spotlight-panel,
.filter-panel {
  margin-bottom: 14px;
}

.hero-panel,
.toolbar,
.panel-head,
.pager,
.insight-head,
.stats-row,
.mobile-card-actions,
.weekly-vault-head,
.dialog-block-head {
  display: flex;
  align-items: center;
  gap: 12px;
}

.hero-panel,
.toolbar,
.panel-head,
.pager,
.insight-head,
.stats-row,
.weekly-vault-head,
.dialog-block-head {
  justify-content: space-between;
}

.page-title,
.panel-title,
.insight-title,
.dialog-block-title,
.mobile-card-title,
.character-name {
  margin: 0;
}

.page-title {
  font-size: 28px;
}

.page-subtitle,
.panel-tip,
.mobile-card-subtitle,
.empty-card-content span,
.dialog-block-tip {
  margin: 6px 0 0;
  color: rgba(255, 255, 255, 0.74);
}

.hero-tags,
.toolbar-left,
.toolbar-right,
.row-actions,
.mobile-card-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.vault-mini-btn {
  border-color: rgba(218, 164, 60, 0.5);
  color: #ffe4a0;
  background: linear-gradient(135deg, rgba(103, 64, 19, 0.58), rgba(37, 25, 17, 0.7));
  box-shadow: inset 0 1px 0 rgba(255, 232, 155, 0.15);
}

.vault-mini-btn:not(:disabled):hover {
  border-color: rgba(255, 214, 119, 0.9);
  color: #fff4d2;
  background: linear-gradient(135deg, rgba(149, 95, 23, 0.72), rgba(56, 36, 18, 0.82));
}

.hero-tag,
.faction-chip,
.spec-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 28px;
  padding: 0 10px;
  border-radius: 999px;
  font-size: 12px;
}

.hero-tag {
  background: rgba(91, 180, 255, 0.18);
  color: #d7f0ff;
}

.spotlight-grid,
.summary-grid,
.mobile-card-grid,
.form-inline-grid,
.filter-grid,
.weekly-vault-grid {
  display: grid;
  gap: 12px;
}

.spotlight-grid {
  margin-top: 14px;
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.character-card {
  position: relative;
  min-height: 190px;
  overflow: hidden;
  border-radius: 22px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background:
    linear-gradient(140deg, rgba(5, 16, 29, 0.88), rgba(5, 16, 29, 0.4)),
    radial-gradient(circle at top left, var(--card-accent-soft, rgba(255, 255, 255, 0.16)), transparent 48%),
    var(--card-bg-image) center/cover no-repeat,
    linear-gradient(135deg, rgba(8, 19, 38, 0.96), rgba(18, 45, 79, 0.9));
}

.character-card::after {
  content: '';
  position: absolute;
  inset: 0;
  background:
    linear-gradient(125deg, rgba(255, 255, 255, 0.05), transparent 30%),
    radial-gradient(circle at 92% 22%, rgba(255, 255, 255, 0.08), transparent 24%);
  pointer-events: none;
}

.character-card-inner {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 14px;
  height: 100%;
  padding: 16px;
}

.character-watermark {
  position: absolute;
  right: 10px;
  bottom: -8px;
  font-size: 122px;
  line-height: 1;
  font-weight: 800;
  color: rgba(255, 255, 255, 0.08);
  pointer-events: none;
}

.card-top {
  display: flex;
  align-items: center;
  gap: 12px;
}

.avatar-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 58px;
  height: 58px;
  border-radius: 999px;
  border: 2px solid rgba(255, 255, 255, 0.28);
  box-shadow: inset 0 2px 8px rgba(255, 255, 255, 0.16), 0 10px 18px rgba(0, 0, 0, 0.22);
  font-size: 18px;
  font-weight: 700;
}

.card-title-wrap {
  min-width: 0;
}

.title-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.character-name {
  font-size: 22px;
  letter-spacing: 0.4px;
}

.spec-chip {
  background: rgba(255, 218, 119, 0.18);
  color: #ffe7a0;
}

.card-subtitle {
  margin: 6px 0 0;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.74);
}

.card-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.card-stat {
  position: relative;
  padding: 10px 12px;
  border-radius: 14px;
  background: rgba(4, 14, 28, 0.4);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.score-stat {
  cursor: pointer;
}

.score-cell,
.score-mobile-cell {
  cursor: pointer;
}

.score-cell {
  color: #ffd76e;
  font-weight: 800;
}

.score-popover {
  position: relative;
  padding: 14px;
  border-radius: 12px;
  border: 1px solid rgba(255, 207, 89, 0.22);
  background:
    linear-gradient(135deg, rgba(6, 7, 13, 0.9), rgba(35, 25, 42, 0.82)),
    radial-gradient(circle at 18% 18%, rgba(255, 206, 78, 0.2), transparent 28%),
    radial-gradient(circle at 84% 36%, rgba(54, 169, 255, 0.16), transparent 32%);
  box-shadow: 0 22px 36px rgba(0, 0, 0, 0.42);
  backdrop-filter: blur(16px);
}

.floating-score-popover {
  position: fixed;
  z-index: 60;
  width: min(560px, calc(100vw - 24px));
}

.mythic-score-panel {
  overflow: hidden;
}

.mythic-score-panel::before,
.mythic-season-board::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    linear-gradient(90deg, transparent, rgba(255, 206, 78, 0.08), transparent),
    repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.04) 0 1px, transparent 1px 9px);
  mix-blend-mode: screen;
  opacity: 0.48;
}

.mythic-panel-header,
.mythic-season-top {
  position: relative;
  z-index: 1;
}

.mythic-panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  color: #ffdf5f;
}

.mythic-panel-header strong {
  font-size: 16px;
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.52);
}

.popover-close-btn {
  width: 26px;
  height: 26px;
  border: none;
  border-radius: 999px;
  color: #ffffff;
  cursor: pointer;
  background: rgba(255, 255, 255, 0.14);
}

.mythic-panel-score {
  position: relative;
  z-index: 1;
  margin-top: 10px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.34);
  border: 1px solid rgba(255, 207, 89, 0.16);
}

.mythic-panel-score div {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.mythic-panel-score span,
.mythic-panel-score p {
  margin: 0;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.76);
}

.mythic-panel-score strong {
  color: #ff9f1c;
  font-size: 30px;
  line-height: 1;
  letter-spacing: 0;
  text-shadow: 0 2px 0 rgba(0, 0, 0, 0.48);
}

.card-stat span,
.card-meta span,
.field span,
.form-field span,
.mobile-card-grid span,
.summary-card span,
.class-stat-item span,
.stats-row span,
.cell-muted,
.mini-field span {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.72);
}

.card-stat strong {
  display: block;
  margin-top: 6px;
  font-size: 20px;
  line-height: 1.15;
  word-break: break-word;
  color: #ffd76e;
}

.card-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.card-meta span {
  padding: 7px 9px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
}

.empty-card {
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, rgba(14, 28, 48, 0.8), rgba(21, 44, 70, 0.76));
}

.empty-card-content {
  display: flex;
  flex-direction: column;
  gap: 8px;
  text-align: center;
}

.filter-panel {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 12px;
}

.filter-grid {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.field,
.form-field,
.mini-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.filter-actions {
  display: flex;
  align-items: flex-end;
  gap: 10px;
}

.content-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.72fr) minmax(320px, 0.98fr);
  align-items: start;
  gap: 14px;
}

.insight-panel {
  min-width: 0;
  align-self: start;
}

.insight-panel-head {
  flex-wrap: wrap;
  padding-bottom: 9px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.overview-level-switch {
  display: flex;
  margin-left: auto;
  padding: 3px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 9px;
  background: rgba(0, 0, 0, 0.16);
}

.overview-level-switch button {
  padding: 6px 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: rgba(255, 255, 255, 0.72);
  font: inherit;
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
}

.overview-level-switch button[aria-pressed="true"] {
  background: rgba(255, 255, 255, 0.14);
  color: inherit;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
}

.overview-level-switch button:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}

.overview-level-switch button:disabled {
  cursor: wait;
  opacity: 0.65;
}

.summary-grid {
  margin-top: 14px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.overview-metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
  margin-top: 10px;
}

.summary-card,
.overview-metric,
.class-stat-item,
.stats-row,
.mobile-card,
.dialog-block,
.weekly-vault-card {
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.08);
}

.overview-metric {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  min-height: 54px;
  padding: 8px;
  border-radius: 8px;
}

.overview-metric strong {
  overflow: hidden;
  font-size: 16px;
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #ffd76e;
}

.overview-metric span {
  overflow: hidden;
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: rgba(255, 255, 255, 0.72);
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

.insight-block {
  margin-top: 14px;
}

.compact-insight-block {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}

.insight-detail-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0;
}

.compact-insight-block .insight-head {
  min-height: 24px;
  gap: 8px;
}

.compact-insight-block .insight-title {
  font-size: 14px;
}

.insight-head-meta {
  color: rgba(255, 255, 255, 0.54);
  font-size: 11px;
}

.faction-summary-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  margin-top: 7px;
}

.faction-summary-item {
  display: flex;
  width: 100%;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 7px 8px;
  color: inherit;
  font: inherit;
  text-align: left;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.055);
  cursor: pointer;
}

.faction-summary-item > div {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 1px;
}

.faction-summary-item strong,
.faction-summary-item span,
.faction-summary-item b {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.faction-summary-item strong {
  font-size: 12px;
}

.faction-summary-item span {
  color: rgba(255, 255, 255, 0.6);
  font-size: 10px;
}

.faction-summary-item b {
  color: #ffd76e;
  font-size: 12px;
}

.realm-summary-list {
  margin-top: 5px;
}

.realm-summary-row {
  display: grid;
  width: 100%;
  grid-template-columns: minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 8px;
  min-height: 30px;
  padding: 5px 2px;
  color: inherit;
  font: inherit;
  text-align: left;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  background: transparent;
  cursor: pointer;
}

.realm-summary-row:last-child {
  border-bottom: 0;
}

.realm-summary-row strong,
.realm-summary-row span,
.realm-summary-row b {
  overflow: hidden;
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.realm-summary-row span {
  color: rgba(255, 255, 255, 0.56);
}

.realm-summary-row b {
  color: rgba(255, 215, 110, 0.9);
  font-weight: 600;
}

.class-stat-list.compact-class-stat-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  margin-top: 7px;
}

.class-stat-item.compact-class-stat-item {
  min-width: 0;
  gap: 2px;
  padding: 7px 8px;
  border-radius: 8px;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.insight-filter-item {
  transition: border-color 0.18s ease, background 0.18s ease, transform 0.18s ease;
}

.insight-filter-item:hover {
  border-color: rgba(255, 215, 110, 0.52);
  background-color: rgba(255, 215, 110, 0.1);
  transform: translateY(-1px);
}

.insight-filter-item.active {
  border-color: rgba(255, 215, 110, 0.86);
  background: linear-gradient(135deg, rgba(255, 205, 84, 0.2), rgba(255, 255, 255, 0.07));
  box-shadow: inset 3px 0 0 #ffd76e, 0 5px 14px rgba(0, 0, 0, 0.14);
}

.class-stat-main {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.class-stat-main strong {
  overflow: hidden;
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.class-stat-main b {
  flex: 0 0 auto;
  font-size: 12px;
}

.compact-class-stat-item span {
  overflow: hidden;
  font-size: 10px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.stats-list,
.class-stat-list,
.weekly-vault-list,
.mythic-run-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.stats-row,
.class-stat-item {
  padding: 12px 14px;
}

.compact-stats-list {
  gap: 8px;
}

.compact-stats-row {
  padding: 10px 12px;
}

.stats-row > div,
.class-stat-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.class-stat-item {
  border-width: 1px;
  border-style: solid;
}

.toolbar {
  margin-top: 14px;
}

.action-btn,
.ghost-btn,
.mini-btn,
.icon-toggle-btn {
  border: none;
  border-radius: 10px;
  color: #fff;
  cursor: pointer;
}

.action-btn,
.ghost-btn {
  min-height: 38px;
  padding: 0 14px;
}

.action-btn {
  background: linear-gradient(135deg, #1996ff, #27d5a4);
}

.reset-weekly-btn {
  border: 1px solid rgba(255, 195, 74, 0.5);
  color: #ffe5a8;
  background: linear-gradient(135deg, rgba(143, 83, 15, 0.7), rgba(91, 45, 12, 0.74));
  box-shadow: inset 0 1px 0 rgba(255, 236, 179, 0.14);
}

.reset-weekly-btn:not(:disabled):hover {
  border-color: rgba(255, 218, 119, 0.92);
  color: #fff5d7;
  background: linear-gradient(135deg, rgba(184, 111, 18, 0.82), rgba(118, 58, 13, 0.86));
}

.ghost-btn {
  background: rgba(255, 255, 255, 0.12);
}

.mini-btn {
  min-height: 30px;
  padding: 0 10px;
  background: rgba(255, 255, 255, 0.16);
}

.mini-btn.danger {
  background: rgba(239, 68, 68, 0.65);
}

.icon-toggle-btn {
  min-height: 44px;
  padding: 4px 10px 4px 6px;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  background: rgba(255, 255, 255, 0.12);
  border: 1px solid rgba(255, 255, 255, 0.14);
}

.icon-toggle-btn img {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  object-fit: cover;
}

.section-tools {
  display: flex;
  justify-content: flex-end;
  margin: 10px 0;
}

.table-wrap {
  margin-top: 14px;
  overflow-x: auto;
}

.character-table {
  width: 100%;
  min-width: 940px;
  border-collapse: collapse;
}

.character-table th,
.character-table td {
  padding: 10px 8px;
  text-align: left;
  border-bottom: 1px solid rgba(255, 255, 255, 0.15);
  font-size: 13px;
}

.character-table th {
  color: rgba(255, 255, 255, 0.88);
  font-weight: 600;
}

.faction-column {
  width: 58px;
  text-align: center !important;
}

.sort-header-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 30px;
  padding: 0;
  border: 0;
  color: inherit;
  font: inherit;
  white-space: nowrap;
  cursor: pointer;
  background: transparent;
}

.sort-header-btn:disabled {
  cursor: wait;
  opacity: 0.62;
}

.sort-header-btn.active,
.sort-header-btn:hover {
  color: #f8cf62;
}

.sort-indicator {
  width: 12px;
  color: rgba(255, 255, 255, 0.46);
  font-size: 12px;
  text-align: center;
}

.sort-header-btn.active .sort-indicator {
  color: #f8cf62;
}

.faction-icon {
  display: block;
  width: 32px;
  height: 32px;
  margin: 0 auto;
  border: 1px solid rgba(248, 207, 98, 0.46);
  border-radius: 50%;
  object-fit: cover;
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.32);
}

.character-row {
  transition: background 0.18s ease;
}

.character-row.faction-row-alliance {
  background: linear-gradient(90deg, rgba(37, 99, 235, 0.12), rgba(37, 99, 235, 0.03));
}

.character-row.faction-row-horde {
  background: linear-gradient(90deg, rgba(185, 28, 28, 0.12), rgba(185, 28, 28, 0.03));
}

.character-row:hover {
  background-color: rgba(255, 255, 255, 0.06);
}

.name-badge {
  display: inline-flex;
  align-items: center;
  min-height: 34px;
  padding: 0 12px;
  border-radius: 10px;
  font-weight: 700;
}

.class-cell {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.class-dot {
  width: 10px;
  height: 10px;
  border-radius: 999px;
}

.faction-chip.alliance {
  background: rgba(37, 99, 235, 0.24);
  color: #dbeafe;
}

.faction-chip.horde {
  background: rgba(185, 28, 28, 0.26);
  color: #fecaca;
}

.mobile-sort-bar,
.mobile-list {
  display: none;
}

.mobile-list {
  margin-top: 14px;
  gap: 8px;
}

.mobile-card {
  padding: 10px 11px;
  border-radius: 12px;
}

.mobile-card.faction-row-alliance {
  background:
    linear-gradient(135deg, rgba(37, 99, 235, 0.18), rgba(37, 99, 235, 0.04)),
    rgba(255, 255, 255, 0.08);
}

.mobile-card.faction-row-horde {
  background:
    linear-gradient(135deg, rgba(185, 28, 28, 0.18), rgba(185, 28, 28, 0.04)),
    rgba(255, 255, 255, 0.08);
}

.mobile-card-head {
  display: flex;
  justify-content: space-between;
  gap: 10px;
}

.mobile-card-identity {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 9px;
}

.mobile-card-identity > div {
  min-width: 0;
}

.mobile-faction-icon {
  flex: 0 0 auto;
  width: 30px;
  height: 30px;
}

.mobile-card-grid {
  grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
  margin-top: 8px;
  gap: 8px;
}

.mobile-card-grid p {
  margin: 0;
  padding: 8px 9px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.06);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.mobile-card-grid strong {
  font-size: 13px;
  word-break: break-word;
}

.mobile-card-grid .wide {
  grid-column: 1 / -1;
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
  color: #fff;
  background: rgba(255, 255, 255, 0.16);
}

.pager-select option {
  color: #222;
}

.input {
  width: 100%;
  min-height: 40px;
  padding: 9px 12px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
  outline: none;
}

.input::placeholder {
  color: rgba(255, 255, 255, 0.48);
}

.textarea {
  resize: vertical;
  min-height: 92px;
}

.dialog-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.character-fields-section {
  padding: 14px;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.045);
}

.character-fields-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.character-fields-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px 12px;
}

.featured-toggle {
  min-height: 36px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 10px;
  color: rgba(255, 255, 255, 0.82);
  background: rgba(56, 189, 248, 0.1);
  border: 1px solid rgba(56, 189, 248, 0.24);
  cursor: pointer;
  white-space: nowrap;
}

.featured-toggle span {
  font-size: 12px;
  font-weight: 700;
}

.form-inline-grid {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.dialog-block {
  padding: 14px;
}

.dialog-block-title {
  font-size: 16px;
}

.checkbox-input {
  width: 18px;
  height: 18px;
  margin: 2px 0 0;
  accent-color: #38bdf8;
}

.mythic-run-row {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(120px, 0.7fr) 92px;
  gap: 10px;
  align-items: end;
}

.compact-mythic-list {
  gap: 8px;
}

.compact-row {
  grid-template-columns: minmax(0, 1fr) 118px 126px;
  gap: 8px;
  align-items: center;
}

.mythic-season-board {
  position: relative;
  margin-top: 12px;
  padding: 14px;
  border-radius: 14px;
  overflow: hidden;
  border: 1px solid rgba(255, 207, 89, 0.2);
  background:
    linear-gradient(135deg, rgba(7, 8, 16, 0.9), rgba(39, 28, 43, 0.78)),
    radial-gradient(circle at 20% 18%, rgba(255, 206, 78, 0.2), transparent 26%),
    radial-gradient(circle at 84% 34%, rgba(48, 145, 255, 0.14), transparent 28%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 14px 26px rgba(0, 0, 0, 0.24);
}

.mythic-season-top {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 14px;
}

.mythic-season-top > div:first-child {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.mythic-season-kicker {
  color: #ffe16f;
  font-size: 13px;
  font-weight: 700;
}

.mythic-season-top strong {
  color: #ff9f1c;
  font-size: 34px;
  line-height: 1;
  letter-spacing: 0;
  text-shadow: 0 2px 0 rgba(0, 0, 0, 0.48);
}

.mythic-current-key {
  min-width: 180px;
  padding: 9px 11px;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid rgba(255, 207, 89, 0.14);
}

.mythic-current-key span,
.dungeon-tile-fields span {
  display: block;
  margin-bottom: 3px;
  font-size: 11px;
  color: rgba(255, 255, 255, 0.62);
}

.mythic-current-key b {
  display: block;
  color: #fff5c8;
  font-size: 13px;
}

.mythic-dungeon-grid {
  position: relative;
  z-index: 1;
  display: grid;
  gap: 8px;
  margin-top: 12px;
}

.editable-dungeon-grid {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.popover-dungeon-grid {
  grid-template-columns: repeat(8, minmax(0, 1fr));
}

.mythic-dungeon-tile {
  min-width: 0;
  overflow: hidden;
  border-radius: 10px;
  border: 1px solid rgba(255, 207, 89, 0.22);
  background:
    linear-gradient(180deg, rgba(143, 64, 21, 0.72), rgba(38, 14, 21, 0.94)),
    radial-gradient(circle at 50% 4%, rgba(255, 207, 89, 0.32), transparent 34%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.1);
}

.mythic-dungeon-tile.empty {
  border-color: rgba(255, 255, 255, 0.14);
  background:
    linear-gradient(180deg, rgba(47, 56, 72, 0.74), rgba(17, 21, 32, 0.92)),
    radial-gradient(circle at 50% 4%, rgba(255, 255, 255, 0.14), transparent 34%);
}

.dungeon-tile-art {
  min-height: 48px;
  display: flex;
  align-items: end;
  justify-content: center;
  padding: 7px 5px;
  background:
    linear-gradient(180deg, rgba(9, 18, 31, 0.12), rgba(0, 0, 0, 0.44)),
    repeating-linear-gradient(135deg, rgba(255, 255, 255, 0.05) 0 1px, transparent 1px 10px);
}

.dungeon-tile-art span {
  width: 100%;
  min-height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #ffd45f;
  font-size: 13px;
  font-weight: 800;
  text-shadow: 0 2px 0 rgba(0, 0, 0, 0.62);
}

.dungeon-tile-score {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  padding: 5px 3px 7px;
}

.dungeon-tile-score strong {
  color: #ff9f1c;
  font-size: 19px;
  line-height: 1;
  text-shadow: 0 2px 0 rgba(0, 0, 0, 0.58);
}

.dungeon-tile-score span {
  color: #ffd76e;
  font-size: 16px;
  font-weight: 800;
  line-height: 1.05;
}

.dungeon-tile-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  padding: 7px;
  background: rgba(0, 0, 0, 0.26);
}

.tile-input {
  width: 100%;
  height: 32px;
  padding: 0 5px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 7px;
  color: #ffffff;
  background: rgba(6, 13, 25, 0.66);
  outline: none;
  text-align: center;
  font-weight: 800;
}

.compact-dungeon-tile .dungeon-tile-art {
  min-height: 44px;
}

.mythic-run-title {
  min-height: 36px;
  display: flex;
  align-items: center;
  padding: 0 10px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.06);
}

.mythic-run-score {
  min-height: 40px;
  padding: 8px 10px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.06);
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
}

.mythic-run-score strong {
  color: #ffd76e;
}

.weekly-vault-card {
  padding: 12px;
}

.vault-detail-list {
  margin-top: 10px;
}

.weekly-vault-grid {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin-top: 10px;
}

.quick-vault-dialog-content {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.quick-vault-character-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 34px;
  color: rgba(255, 255, 255, 0.68);
  font-size: 13px;
}

.quick-vault-progress-grid {
  grid-template-columns: 1.1fr repeat(3, minmax(0, 1fr));
  margin-top: 0;
}

.quick-vault-progress-grid .mini-field:first-child .input {
  color: #ffe4a0;
  font-variant-numeric: tabular-nums;
}

.quick-vault-grand-board {
  margin-top: 0;
}

.quick-vault-note-field {
  margin-top: 0;
}

.score-field {
  gap: 6px;
}

.compact-input {
  min-height: 36px;
  padding: 7px 10px;
}

.compact-textarea {
  min-height: 72px;
}

.vault-grand-board {
  position: relative;
  margin-top: 12px;
  padding: 18px;
  overflow: hidden;
  border-radius: 12px;
  border: 1px solid rgba(205, 147, 54, 0.28);
  background:
    linear-gradient(135deg, rgba(12, 11, 13, 0.94), rgba(32, 23, 21, 0.9)),
    radial-gradient(circle at 50% 8%, rgba(221, 157, 58, 0.18), transparent 36%),
    url('/brand/wow-great-vault-icon.png') right 18px top 18px/92px 92px no-repeat;
  box-shadow: inset 0 1px 0 rgba(255, 232, 155, 0.08), 0 16px 28px rgba(0, 0, 0, 0.24);
}

.vault-grand-board::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    linear-gradient(90deg, rgba(255, 210, 112, 0.08), transparent 24%, transparent 76%, rgba(255, 210, 112, 0.06)),
    repeating-linear-gradient(135deg, rgba(255, 255, 255, 0.025) 0 1px, transparent 1px 14px);
  opacity: 0.72;
}

.vault-grand-copy,
.vault-grand-divider,
.vault-reward-row {
  position: relative;
  z-index: 1;
}

.vault-grand-copy {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding-right: 88px;
  color: rgba(255, 255, 255, 0.86);
  text-align: center;
}

.vault-grand-copy strong {
  color: #f5e7c5;
  font-size: 17px;
}

.vault-grand-copy span {
  color: rgba(255, 255, 255, 0.72);
  font-size: 14px;
}

.vault-grand-divider {
  width: min(460px, 72%);
  height: 14px;
  margin: 12px auto 16px;
  border-top: 1px solid rgba(206, 149, 57, 0.54);
}

.vault-grand-divider::after {
  content: '';
  position: absolute;
  left: 50%;
  top: -5px;
  width: 14px;
  height: 14px;
  transform: translateX(-50%) rotate(45deg);
  border-right: 1px solid rgba(206, 149, 57, 0.78);
  border-bottom: 1px solid rgba(206, 149, 57, 0.78);
  background: rgba(22, 15, 12, 0.9);
}

.vault-reward-row {
  display: grid;
  grid-template-columns: minmax(160px, 0.72fr) minmax(0, 1.8fr);
  gap: 16px;
  align-items: stretch;
  padding: 14px 0;
  border-top: 1px solid rgba(206, 149, 57, 0.18);
}

.vault-reward-row:first-of-type {
  border-top: none;
}

.vault-track-scene {
  min-height: 116px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 20px 18px 14px;
  overflow: hidden;
  border-radius: 8px;
  border: 1px solid rgba(206, 149, 57, 0.18);
  background:
    linear-gradient(90deg, rgba(16, 12, 10, 0.52), rgba(16, 12, 10, 0.18)),
    radial-gradient(circle at 72% 42%, rgba(245, 158, 11, 0.3), transparent 36%),
    linear-gradient(135deg, rgba(88, 37, 18, 0.84), rgba(16, 23, 28, 0.88));
}

.vault-track-scene strong {
  color: #d9a43c;
  font-size: 25px;
  line-height: 1;
  text-shadow: 0 2px 0 rgba(0, 0, 0, 0.55);
}

.vault-track-scene span {
  width: max-content;
  padding: 4px 8px;
  border-radius: 999px;
  color: #ffe4a0;
  font-size: 12px;
  font-weight: 800;
  background: rgba(0, 0, 0, 0.36);
  border: 1px solid rgba(255, 210, 112, 0.2);
}

.vault-track-mythic {
  background:
    linear-gradient(90deg, rgba(9, 15, 18, 0.58), rgba(9, 15, 18, 0.14)),
    radial-gradient(circle at 72% 40%, rgba(55, 189, 201, 0.28), transparent 38%),
    linear-gradient(135deg, rgba(18, 54, 57, 0.82), rgba(15, 18, 27, 0.9));
}

.vault-track-world {
  background:
    linear-gradient(90deg, rgba(11, 15, 11, 0.56), rgba(11, 15, 11, 0.16)),
    radial-gradient(circle at 74% 42%, rgba(126, 183, 69, 0.26), transparent 40%),
    linear-gradient(135deg, rgba(42, 57, 30, 0.86), rgba(17, 18, 24, 0.9));
}

.vault-reward-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.vault-reward-card {
  position: relative;
  min-height: 116px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 16px 14px 12px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 4px;
  color: rgba(255, 255, 255, 0.7);
  background:
    linear-gradient(180deg, rgba(19, 25, 28, 0.86), rgba(8, 9, 12, 0.92)),
    radial-gradient(circle at 18% 84%, rgba(237, 179, 65, 0.12), transparent 34%);
  box-shadow: inset 0 -4px 0 rgba(214, 151, 48, 0.3);
}

.vault-reward-card::before {
  content: '';
  position: absolute;
  left: 0;
  bottom: 0;
  width: var(--vault-progress);
  height: 4px;
  background: #d9a43c;
}

.vault-reward-card.unlocked {
  color: #ffffff;
  border-color: rgba(50, 214, 93, 0.52);
  background:
    linear-gradient(180deg, rgba(48, 50, 43, 0.8), rgba(15, 18, 15, 0.9)),
    radial-gradient(circle at 20% 84%, rgba(255, 211, 96, 0.4), transparent 36%);
  box-shadow: inset 0 -4px 0 #32d65d, 0 0 22px rgba(255, 205, 84, 0.12);
}

.vault-reward-card.unlocked::before {
  background: #32d65d;
}

.vault-state-mark {
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  color: #111318;
  font-size: 12px;
  font-weight: 900;
  background: rgba(255, 255, 255, 0.22);
}

.vault-reward-card.unlocked .vault-state-mark {
  color: #07340f;
  background: #32d65d;
  box-shadow: 0 0 16px rgba(50, 214, 93, 0.46);
}

.vault-reward-card strong {
  min-height: 38px;
  color: rgba(255, 255, 255, 0.82);
  font-size: 14px;
  line-height: 1.35;
}

.vault-reward-card.unlocked strong {
  color: #fff5d2;
}

.vault-reward-value {
  align-self: flex-end;
  color: #d9a43c;
  font-size: 16px;
  font-weight: 900;
}

.vault-reward-card.unlocked .vault-reward-value {
  color: #31f06a;
}

.empty-inline {
  min-height: 60px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(255, 255, 255, 0.68);
  background: rgba(255, 255, 255, 0.05);
  border-radius: 14px;
}

.keybinding-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-top: 12px;
}

.keybinding-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.keybinding-row > div {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.keybinding-row strong {
  font-size: 13px;
}

.keybinding-row span {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.62);
}

.keybinding-row span.saved {
  color: #86efac;
}

.keybinding-actions {
  flex-direction: row !important;
  flex-shrink: 0;
  gap: 6px !important;
}

.keybinding-empty {
  margin-top: 12px;
}

.keybinding-editor {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.keybinding-textarea {
  min-height: 220px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  word-break: break-all;
}

.empty-state {
  min-height: 220px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(255, 255, 255, 0.68);
}

button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.season-intelligence-hub {
  margin-bottom: 14px;
}

.season-intelligence-tabs {
  display: flex;
  gap: 1px;
  padding: 0 14px;
  border: 1px solid rgba(217, 184, 102, 0.42);
  border-bottom: 0;
  border-radius: 18px 18px 0 0;
  background: linear-gradient(100deg, rgba(18, 12, 11, 0.98), rgba(18, 29, 30, 0.96));
}

.season-intelligence-tabs button {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 190px;
  padding: 11px 15px 9px;
  border: 0;
  border-bottom: 2px solid transparent;
  color: #707d76;
  background: transparent;
  cursor: pointer;
}

.season-intelligence-tabs button.active {
  border-bottom-color: #d8b96d;
  color: #fff3d2;
  background: linear-gradient(0deg, rgba(217, 184, 102, 0.08), transparent 80%);
}

.season-intelligence-tabs button > span {
  color: #a98c4e;
  font-family: Georgia, serif;
  font-size: 18px;
}

.season-intelligence-tabs button div,
.season-intelligence-tabs button b,
.season-intelligence-tabs button small {
  display: block;
  text-align: left;
}

.season-intelligence-tabs button b {
  font-size: 12px;
}

.season-intelligence-tabs button small {
  margin-top: 1px;
  color: #536159;
  font-size: 8px;
  letter-spacing: 0.12em;
}

.season-briefing {
  display: grid;
  grid-template-columns: 160px minmax(270px, 0.7fr) minmax(400px, 1fr) minmax(480px, 1.2fr);
  overflow: hidden;
  border: 1px solid rgba(217, 184, 102, 0.42);
  border-radius: 0 0 18px 18px;
  background:
    radial-gradient(circle at 42% 10%, rgba(174, 73, 32, 0.25), transparent 40%),
    linear-gradient(110deg, rgba(18, 12, 11, 0.96), rgba(24, 35, 37, 0.93));
  box-shadow: 0 18px 42px rgba(0, 0, 0, 0.3), inset 0 1px rgba(255, 235, 181, 0.12);
}

.season-version-mark {
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 16px 20px;
  border-right: 1px solid rgba(217, 184, 102, 0.26);
  background: linear-gradient(145deg, rgba(118, 29, 18, 0.68), rgba(35, 13, 12, 0.25));
}

.season-version-mark span,
.season-kicker,
.season-pool-head span {
  color: #d8b96d;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.season-version-mark strong { margin: 6px 0 3px; font-size: 30px; line-height: 1; }
.season-version-mark b { color: #f1dfb3; font-size: 13px; }
.season-main-copy { align-self: center; padding: 15px 22px; }
.season-main-copy h2 { margin: 6px 0; color: #fff6df; font-size: 20px; }
.season-main-copy p { margin: 0; color: #c8c2b6; font-size: 12px; line-height: 1.55; }
.season-highlight-list { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 9px; }
.season-highlight-list span { padding: 5px 9px; border: 1px solid rgba(222, 188, 106, 0.24); border-radius: 4px; color: #e4d3a6; background: rgba(211, 151, 62, 0.08); font-size: 11px; }
.season-dungeon-pool { align-self: stretch; padding: 14px 18px; border-left: 1px solid rgba(217, 184, 102, 0.2); background: rgba(4, 15, 17, 0.35); }
.season-pool-head { display: flex; justify-content: space-between; margin-bottom: 8px; }
.season-pool-head b { color: #9db6a7; font-size: 12px; }
.season-dungeon-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 7px 12px; }
.season-dungeon-grid span { overflow: hidden; color: #e4e9e5; font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.season-dungeon-grid i { margin-right: 8px; color: #6e8178; font-style: normal; font-size: 10px; }
.season-operations-board { grid-column: 1 / -1; border-top: 1px solid rgba(217, 184, 102, 0.24); background: rgba(3, 11, 12, 0.48); }
.crest-limit-strip { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); border-left: 1px solid rgba(217, 184, 102, 0.2); background: rgba(5, 13, 13, 0.3); }
.crest-limit-item { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; min-width: 0; padding: 10px 7px; border-right: 1px solid rgba(217, 184, 102, 0.18); text-align: center; }
.crest-limit-item:last-child { border-right: 0; }
.crest-limit-item span { color: #f3ead4; font-size: 11px; font-weight: 800; line-height: 1.25; }
.crest-limit-item strong { color: #fff7e6; font-size: 18px; line-height: 1; }
.crest-limit-item b { color: #71857b; font-size: 10px; font-weight: 600; letter-spacing: 0.08em; }
.special-limit-item { background: rgba(217, 184, 102, 0.035); }
.special-limit-item strong { color: #d8c58e; font-size: 15px; }
.season-activity-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); }
.season-activity-card { display: flex; flex-direction: column; justify-content: center; gap: 4px; min-height: 92px; padding: 15px 18px; border-right: 1px solid rgba(217, 184, 102, 0.16); }
.season-activity-card:last-child { border-right: 0; }
.season-activity-card > b { color: #f2eee3; font-size: 14px; }
.season-activity-card > strong { color: #d7c691; font-size: 12px; }
.season-activity-card > span { color: #afb9b4; font-size: 11px; }
.world-boss-card { flex-direction: row; align-items: center; justify-content: flex-start; gap: 13px; }
.world-boss-card div { display: flex; flex-direction: column; gap: 5px; }
.world-boss-card b { color: #f2eee3; }
.world-boss-card strong { color: #d7c691; font-size: 12px; }
.activity-icon { display: inline-flex; align-items: center; justify-content: center; width: 42px; height: 42px; border: 1px solid rgba(217, 184, 102, 0.3); border-radius: 4px; color: #cdb97f; background: radial-gradient(circle, rgba(124, 91, 39, 0.24), rgba(10, 23, 21, 0.82)); font-size: 20px; }
.activity-token-list { display: flex; flex-wrap: wrap; gap: 6px; }
.activity-token-list span { padding: 5px 8px; color: #c9d1cd; background: rgba(211, 220, 215, 0.1); font-size: 11px; }

.vault-attachment-box { margin-top: 12px; padding: 12px; border: 1px dashed rgba(125, 211, 252, 0.25); border-radius: 10px; background: rgba(3, 17, 28, 0.32); }
.vault-attachment-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; color: #d8e9f2; font-size: 12px; font-weight: 700; }
.upload-mini-btn { cursor: pointer; }
.vault-attachment-list { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 10px; }
.attachment-row { display: flex; align-items: center; gap: 3px; }
.attachment-chip { display: inline-flex; gap: 9px; max-width: 260px; padding: 7px 9px; border: 1px solid rgba(125, 211, 252, 0.2); border-radius: 7px; color: #d8edf7; background: rgba(14, 50, 68, 0.52); cursor: pointer; }
.attachment-chip span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.attachment-chip b { color: #7f9aaa; font-size: 10px; white-space: nowrap; }
.attachment-remove { width: 25px; height: 25px; border: 0; border-radius: 50%; color: #ff9b9b; background: rgba(127, 29, 29, 0.36); cursor: pointer; }
.attachment-empty { display: block; margin-top: 9px; color: #738a98; font-size: 11px; }
.mythic-history-list { display: grid; gap: 12px; }
.mythic-history-card { padding: 16px; border: 1px solid rgba(217, 184, 102, 0.25); border-radius: 12px; background: linear-gradient(135deg, rgba(31, 24, 17, 0.8), rgba(12, 31, 39, 0.76)); }
.mythic-history-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.mythic-history-head div { display: flex; flex-direction: column; gap: 4px; }
.mythic-history-head span { color: #a58d55; font-size: 10px; letter-spacing: 0.12em; }
.mythic-history-head strong { color: #fff1c9; }
.mythic-history-head > b { color: #f7d57e; font-size: 22px; }
.mythic-history-runs { display: grid; grid-template-columns: repeat(4, 1fr); gap: 7px; margin-top: 14px; }
.mythic-history-runs span { padding: 7px; border-radius: 6px; color: #aebcc2; background: rgba(255,255,255,0.04); font-size: 11px; }
.mythic-history-runs b { color: #e4eef2; }
.mythic-history-card p { margin: 12px 0 0; color: #697d87; font-size: 10px; }
.season-reset-btn { border-color: rgba(217, 184, 102, 0.4); color: #f0d795; }

@media (max-width: 1400px) {
  .season-briefing {
    grid-template-columns: minmax(280px, 0.8fr) minmax(500px, 1.2fr);
  }

  .season-version-mark {
    border-bottom: 1px solid rgba(217, 184, 102, 0.2);
  }

  .season-main-copy {
    border-bottom: 1px solid rgba(217, 184, 102, 0.2);
  }

  .season-dungeon-pool {
    border-left: 0;
  }

  .spotlight-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 1180px) {
  .season-briefing { grid-template-columns: minmax(250px, 0.75fr) minmax(450px, 1.25fr); }
  .season-dungeon-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .crest-limit-strip { grid-template-columns: repeat(5, minmax(0, 1fr)); }
  .season-activity-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .content-layout {
    grid-template-columns: 1fr;
  }

  .insight-detail-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
  }
}

@media (max-width: 960px) {
  .character-fields-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .filter-grid,
  .summary-grid,
  .keybinding-list,
  .weekly-vault-grid {
    grid-template-columns: 1fr;
  }

  .vault-reward-row {
    grid-template-columns: 1fr;
    gap: 10px;
  }

  .mythic-run-row {
    grid-template-columns: 1fr;
  }

  .mythic-season-top,
  .mythic-panel-score {
    flex-direction: column;
    align-items: stretch;
  }

  .editable-dungeon-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .popover-dungeon-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

}

@media (max-width: 720px) {
  .season-intelligence-tabs {
    padding: 0 7px;
  }

  .season-intelligence-tabs button {
    min-width: 0;
    flex: 1;
    padding: 10px 7px 8px;
  }

  .season-briefing { grid-template-columns: 1fr; }
  .season-version-mark { border-right: 0; border-bottom: 1px solid rgba(217, 184, 102, 0.22); }
  .season-main-copy { border-bottom: 0; }
  .season-dungeon-pool { grid-column: auto; }
  .season-dungeon-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .crest-limit-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); border-top: 1px solid rgba(217, 184, 102, 0.2); border-left: 0; }
  .season-activity-grid { grid-template-columns: 1fr; }
  .crest-limit-item, .season-activity-card { border-right: 0; border-bottom: 1px solid rgba(217, 184, 102, 0.16); }
  .season-activity-card:last-child { border-bottom: 0; }
  .mythic-history-runs { grid-template-columns: repeat(2, 1fr); }
  .wow-page {
    padding: 8px;
    font-size: 13px;
  }

  .page-nav {
    margin-bottom: 8px;
  }

  .back-home-btn {
    min-height: 34px;
    padding: 0 10px;
    gap: 6px;
    font-size: 12px;
  }

  .back-home-icon {
    width: 22px;
    height: 22px;
    font-size: 13px;
  }

  .hero-panel,
  .filter-panel,
  .toolbar,
  .pager,
  .dialog-block-head,
  .weekly-vault-head {
    flex-direction: column;
    align-items: stretch;
  }

  .hero-panel,
  .filter-panel,
  .list-panel {
    padding: 10px;
    border-radius: 12px;
  }

  .hero-panel,
  .filter-panel {
    margin-bottom: 8px;
  }

  .spotlight-panel,
  .insight-panel {
    display: none;
  }

  .page-title {
    font-size: 20px;
    line-height: 1.18;
  }

  .panel-title {
    font-size: 16px;
    line-height: 1.25;
  }

  .page-subtitle,
  .panel-tip {
    display: none;
  }

  .hero-tags {
    gap: 6px;
  }

  .hero-tag {
    min-height: 24px;
    padding: 0 8px;
    font-size: 11px;
  }

  .hero-tag:first-child,
  .hero-tag:last-child {
    display: none;
  }

  .filter-grid {
    gap: 8px;
  }

  .field,
  .form-field,
  .mini-field {
    gap: 5px;
  }

  .field span,
  .form-field span,
  .mini-field span {
    font-size: 11px;
  }

  .input {
    min-height: 34px;
    padding: 7px 9px;
    border-radius: 9px;
    font-size: 13px;
  }

  .textarea {
    min-height: 74px;
  }

  .toolbar {
    margin-top: 8px;
    gap: 8px;
  }

  .action-btn,
  .ghost-btn {
    min-height: 34px;
    padding: 0 10px;
    font-size: 12px;
  }

  .mini-btn {
    min-height: 28px;
    padding: 0 9px;
    font-size: 12px;
  }

  .filter-actions,
  .toolbar-left,
  .toolbar-right,
  .pager-left,
  .pager-right {
    width: 100%;
  }

  .filter-actions .action-btn,
  .filter-actions .ghost-btn,
  .toolbar-left .action-btn,
  .toolbar-left .ghost-btn,
  .pager-right .ghost-btn {
    flex: 1 1 calc(50% - 6px);
  }

  .desktop-table {
    display: none;
  }

  .mobile-sort-bar {
    display: flex;
    margin: 8px -1px 0;
    padding: 0 1px 5px;
    gap: 5px;
    overflow-x: auto;
  }

  .mobile-sort-btn {
    display: inline-flex;
    flex: 0 0 auto;
    min-height: 29px;
    align-items: center;
    gap: 4px;
    padding: 0 8px;
    border: 1px solid rgba(255, 255, 255, 0.14);
    border-radius: 6px;
    color: rgba(255, 255, 255, 0.76);
    font-size: 11px;
    cursor: pointer;
    background: rgba(8, 20, 34, 0.62);
  }

  .mobile-sort-btn.active {
    border-color: rgba(248, 207, 98, 0.62);
    color: #ffe39a;
    background: rgba(108, 73, 17, 0.48);
  }

  .mobile-sort-btn:disabled {
    cursor: wait;
    opacity: 0.62;
  }

  .mobile-list {
    display: grid;
    margin-top: 8px;
    gap: 6px;
  }

  .mobile-card {
    padding: 8px;
    border-radius: 10px;
  }

  .mobile-card-head {
    gap: 6px;
  }

  .mobile-card-identity {
    gap: 7px;
  }

  .mobile-faction-icon {
    width: 27px;
    height: 27px;
  }

  .mobile-card-title {
    font-size: 14px;
    line-height: 1.2;
  }

  .mobile-card-subtitle {
    margin-top: 3px;
    font-size: 11px;
  }

  .mobile-card-actions {
    margin-top: 6px;
    gap: 6px;
  }

  .mobile-card-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    margin-top: 6px;
    gap: 6px;
  }

  .mobile-card-grid p {
    padding: 6px 7px;
    border-radius: 8px;
    gap: 2px;
  }

  .mobile-card-grid p:first-child {
    display: none;
  }

  .mobile-card-grid span {
    font-size: 10px;
  }

  .mobile-card-grid strong {
    font-size: 12px;
  }

  .form-inline-grid,
  .character-fields-grid,
  .overview-metrics,
  .spotlight-grid {
    grid-template-columns: 1fr;
  }

  .character-fields-section {
    padding: 10px;
  }

  .character-fields-head {
    align-items: stretch;
    flex-direction: column;
  }

  .featured-toggle {
    justify-content: space-between;
  }

  .pager {
    margin-top: 10px;
    gap: 8px;
    font-size: 12px;
  }

  .pager-select {
    height: 30px;
    font-size: 12px;
  }

  .dialog-form {
    gap: 10px;
  }

  .dialog-block {
    padding: 10px;
    border-radius: 12px;
  }

  .dialog-block-title {
    font-size: 14px;
  }

  .dialog-block-tip {
    font-size: 11px;
  }

  .icon-toggle-btn {
    min-height: 36px;
    padding: 4px 8px 4px 5px;
    gap: 8px;
    font-size: 12px;
  }

  .icon-toggle-btn img {
    width: 28px;
    height: 28px;
  }

  .mythic-run-title {
    min-height: 32px;
    padding: 0 8px;
    font-size: 12px;
  }

  .mythic-season-board,
  .score-popover {
    padding: 12px;
  }

  .mythic-season-top strong,
  .mythic-panel-score strong {
    font-size: 28px;
  }

  .dungeon-tile-art {
    min-height: 40px;
  }

  .dungeon-tile-art span {
    font-size: 12px;
  }

  .vault-grand-board {
    padding: 12px;
    background:
      linear-gradient(135deg, rgba(12, 11, 13, 0.94), rgba(32, 23, 21, 0.9)),
      radial-gradient(circle at 50% 8%, rgba(221, 157, 58, 0.18), transparent 36%),
      url('/brand/wow-great-vault-icon.png') right 10px top 10px/58px 58px no-repeat;
  }

  .vault-grand-copy {
    align-items: flex-start;
    padding-right: 54px;
    text-align: left;
  }

  .vault-grand-copy strong {
    font-size: 14px;
  }

  .vault-grand-copy span {
    font-size: 12px;
  }

  .vault-grand-divider {
    width: 100%;
    margin: 10px auto 8px;
  }

  .vault-track-scene {
    min-height: 82px;
    padding: 14px;
  }

  .vault-track-scene strong {
    font-size: 21px;
  }

  .vault-reward-grid {
    grid-template-columns: 1fr;
    gap: 8px;
  }

  .vault-reward-card {
    min-height: 88px;
    padding: 12px;
  }

  .vault-reward-card strong {
    min-height: auto;
    font-size: 13px;
  }

  .dungeon-tile-fields {
    gap: 5px;
    padding: 6px;
  }

  .tile-input {
    height: 30px;
    font-size: 12px;
  }

  .keybinding-row {
    align-items: stretch;
    flex-direction: column;
    padding: 8px;
  }

  .keybinding-actions {
    width: 100%;
  }

  .keybinding-actions .mini-btn {
    flex: 1;
  }

  .keybinding-textarea {
    min-height: 180px;
  }
}

@media (max-width: 560px) {
  .hero-panel,
  .spotlight-panel,
  .filter-panel,
  .list-panel,
  .insight-panel {
    padding: 9px;
    border-radius: 12px;
  }

  .page-title {
    font-size: 19px;
  }

  .hero-tags {
    display: none;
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
