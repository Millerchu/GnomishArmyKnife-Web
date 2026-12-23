<template>
  <div
    class="instrument-practice-page"
    :class="{
      'compact-landscape': compactLandscape,
      'chrome-hidden': compactLandscape && landscapeChromeHidden
    }"
  >
    <header
      id="practice-header"
      class="practice-header"
      :aria-hidden="compactLandscape && landscapeChromeHidden"
      :inert="compactLandscape && landscapeChromeHidden"
    >
      <div class="header-leading">
        <button class="icon-button back-button" type="button" aria-label="返回应用首页" @click="goHome">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m14.5 5-7 7 7 7"/>
          </svg>
        </button>
        <div class="page-identity">
          <span class="identity-mark" aria-hidden="true">
            <i/><i/><i/>
          </span>
          <div>
            <p>随身乐器</p>
            <h1>{{ currentDefinition.label }}</h1>
          </div>
        </div>
      </div>

      <nav class="instrument-carousel" aria-label="选择乐器">
        <button
          class="instrument-slide-button previous"
          type="button"
          aria-label="切换到上一件乐器"
          @click="selectAdjacentInstrument(-1)"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 6-6 6 6 6"/></svg>
        </button>
        <div
          ref="instrumentSwitcherRef"
          class="instrument-switcher"
          role="group"
          aria-label="乐器列表，可左右滑动切换"
          @touchstart.passive="onInstrumentSwipeStart"
          @touchend.passive="onInstrumentSwipeEnd"
        >
          <button
            v-for="instrument in instrumentOptions"
            :key="instrument.id"
            type="button"
            :data-instrument-id="instrument.id"
            :class="{selected: currentInstrumentId === instrument.id}"
            :aria-current="currentInstrumentId === instrument.id ? 'page' : undefined"
            @click="selectInstrument(instrument.id)"
          >
            <span class="instrument-glyph" :class="`glyph-${instrument.id}`" aria-hidden="true"/>
            {{ instrument.label }}
            <span
              v-if="audio.loadedInstrumentIds.value.includes(instrument.id)"
              class="loaded-dot"
              aria-label="采样已就绪"
            />
          </button>
        </div>
        <button
          class="instrument-slide-button next"
          type="button"
          aria-label="切换到下一件乐器"
          @click="selectAdjacentInstrument(1)"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 6 6 6-6 6"/></svg>
        </button>
      </nav>

      <div class="header-trailing">
        <div class="audio-status" :class="`status-${audio.status.value}`" role="status" aria-live="polite">
          <span class="status-indicator" aria-hidden="true"/>
          <span>{{ audioStatusLabel }}</span>
          <button
            v-if="canRetryAudio"
            type="button"
            @click="retryAudio"
          >
            重试
          </button>
        </div>
        <MessageHost inline />
      </div>
    </header>

    <main class="practice-main">
      <section
        class="instrument-stage"
        :aria-busy="audio.status.value === 'loading'"
        :aria-disabled="isScorePlaybackRunning"
        :inert="isScorePlaybackRunning"
      >
        <div v-if="audio.status.value === 'loading'" class="loading-material" aria-hidden="true">
          <span/><span/><span/>
        </div>

        <GuzhengSurface
          v-if="currentInstrumentId === 'guzheng'"
          v-model:tuning-id="activeTuningId"
          v-model:tremolo="tremoloActive"
          :reduced-motion="reducedMotion"
          :photo-background-enabled="photoBackgroundEnabled"
          :show-numbered-notes="showNumberedNotes"
          :playback-events="recorder.activePlaybackEvents.value"
          @interaction="handleInteraction"
          @performance="handlePerformance"
        />
        <PianoSurface
          v-else-if="currentInstrumentId === 'piano'"
          :reduced-motion="reducedMotion"
          :photo-background-enabled="photoBackgroundEnabled"
          :show-numbered-notes="showNumberedNotes"
          :playback-events="recorder.activePlaybackEvents.value"
          @interaction="handleInteraction"
          @performance="handlePerformance"
        />
        <FrettedInstrumentSurface
          v-else
          v-model:mode="activeMode"
          v-model:tuning-id="activeTuningId"
          v-model:chord-id="activeChordId"
          :instrument-id="currentInstrumentId"
          :reduced-motion="reducedMotion"
          :photo-background-enabled="photoBackgroundEnabled"
          :show-numbered-notes="showNumberedNotes"
          :playback-events="recorder.activePlaybackEvents.value"
          @interaction="handleInteraction"
          @performance="handlePerformance"
        />
      </section>
      <div
        v-if="isScorePlaybackRunning"
        class="manual-performance-lock"
        role="status"
        aria-live="polite"
      >
        <span class="manual-performance-lock-message">
          <i aria-hidden="true">⌁</i>
          自动演奏中，暂停后可手动弹奏
        </span>
      </div>
    </main>

    <Transition name="score-playback">
      <aside
        v-if="recorder.activePlaybackKind.value === 'score'"
        class="score-playback-strip"
        aria-label="简谱自动演奏控制"
      >
        <div class="score-playback-copy">
          <span class="score-playback-pulse" :class="{paused: recorder.isPlaybackPaused.value}" aria-hidden="true"/>
          <span>
            <strong>{{ recorder.isPlaybackPaused.value ? '简谱已暂停' : `${currentDefinition.label}自动演奏` }}</strong>
            <small>
              {{ formatDuration(recorder.playbackProgressMs.value) }}
              /
              {{ formatDuration(recorder.activePlaybackDurationMs.value) }}
            </small>
          </span>
        </div>
        <progress
          :value="recorder.playbackProgressMs.value"
          :max="Math.max(1, recorder.activePlaybackDurationMs.value)"
          aria-label="简谱演奏进度"
        />
        <div class="score-playback-actions">
          <button
            type="button"
            :aria-label="recorder.isPlaybackPaused.value ? '继续自动演奏' : '暂停自动演奏'"
            @click="toggleScorePlaybackPause"
          >
            <svg v-if="recorder.isPlaybackPaused.value" viewBox="0 0 24 24" aria-hidden="true">
              <path d="m9 7 8 5-8 5V7Z"/>
            </svg>
            <svg v-else viewBox="0 0 24 24" aria-hidden="true">
              <path d="M8 7v10M16 7v10"/>
            </svg>
          </button>
          <button type="button" aria-label="停止自动演奏" @click="stopScorePlayback">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M8 8h8v8H8z"/>
            </svg>
          </button>
        </div>
      </aside>
    </Transition>

    <footer
      id="practice-toolbar"
      class="practice-toolbar"
      aria-label="练习工具"
      :aria-hidden="compactLandscape && landscapeChromeHidden"
      :inert="compactLandscape && landscapeChromeHidden"
    >
      <div class="beat-readout" :class="{active: metronome.isRunning.value}" aria-hidden="true">
        <span
          v-for="beat in visibleBeatCount"
          :key="beat"
          :class="{current: metronome.currentBeat.value === beat}"
        />
      </div>

      <button
        class="tool-button metronome-button"
        :class="{active: metronome.isRunning.value}"
        type="button"
        :aria-pressed="metronome.isRunning.value"
        @click="toggleMetronome"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M8 20h8M9.5 4h5l3.5 16H6L9.5 4Z"/>
          <path d="m12 8 3 5"/>
        </svg>
        <span>{{ metronome.bpm.value }}</span>
        <small>BPM</small>
      </button>

      <button
        class="record-button"
        :class="{recording: recorder.isRecording.value}"
        type="button"
        :disabled="savingTake"
        :aria-pressed="recorder.isRecording.value"
        :aria-label="recorder.isRecording.value ? '停止录制' : '开始录制'"
        @click="toggleRecording"
      >
        <span aria-hidden="true"/>
        <strong>{{ recorder.isRecording.value ? '停止' : '录制' }}</strong>
      </button>

      <button
        class="tool-button score-button"
        :class="{active: recorder.activePlaybackKind.value === 'score'}"
        type="button"
        aria-label="打开简谱自动演奏"
        @click="scoreDialogVisible = true"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 4h12v16H6zM9 8h6M9 12h6M9 16h3"/>
          <circle cx="16.5" cy="15.5" r="1.5"/>
        </svg>
        <span>曲谱</span>
        <small>{{ recorder.activePlaybackKind.value === 'score' ? '演奏中' : '输入' }}</small>
      </button>

      <button
        class="tool-button"
        :class="{active: recorder.activePlaybackKind.value === 'take'}"
        type="button"
        aria-label="打开已保存的练习录音列表"
        @click="takesDialogVisible = true"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 6h14M5 12h14M5 18h9"/>
          <circle cx="18" cy="18" r="2"/>
        </svg>
        <span>片段</span>
        <small>{{ currentInstrumentTakeCount }}/{{ MAX_PERSISTED_TAKES_PER_INSTRUMENT }}</small>
      </button>

      <button
        class="tool-button"
        type="button"
        aria-label="打开练习设置"
        @click="settingsDialogVisible = true"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M6 14v6"/>
        </svg>
        <span>设置</span>
        <small>{{ metronome.meter.value }}</small>
      </button>
    </footer>

    <button
      v-if="compactLandscape"
      class="landscape-chrome-toggle"
      :class="{
        expanded: !landscapeChromeHidden,
        recording: recorder.isRecording.value,
        ticking: metronome.isRunning.value
      }"
      type="button"
      aria-controls="practice-header practice-toolbar"
      :aria-expanded="!landscapeChromeHidden"
      :aria-label="landscapeChromeHidden ? '显示乐器与练习控件' : '隐藏乐器与练习控件'"
      @click="toggleLandscapeChrome"
    >
      <span class="chrome-toggle-status" aria-hidden="true"/>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path v-if="landscapeChromeHidden" d="m7 9 5 5 5-5"/>
        <path v-else d="m7 15 5-5 5 5"/>
      </svg>
      <span>{{ landscapeChromeHidden ? '显示控件' : '隐藏控件' }}</span>
    </button>

    <Transition name="practice-notice">
      <p v-if="noticeMessage" class="practice-notice" role="status">
        {{ noticeMessage }}
      </p>
    </Transition>

    <MacDialog
      v-model="scoreDialogVisible"
      title="简谱自动演奏"
      subtitle="编辑、保存和演奏单声部简谱"
      width="640px"
      mobile-presentation="sheet"
      :confirm-on-dirty="false"
      panel-class="instrument-practice-sheet score-practice-sheet"
    >
      <NumberedScoreSheet
        v-model:draft="scoreDraft"
        @play="startScorePlayback"
      />
    </MacDialog>

    <MacDialog
      v-model="takesDialogVisible"
      :title="`${currentDefinition.label}练习片段`"
      :subtitle="`仅显示${currentDefinition.label}录音；最多保留 ${MAX_PERSISTED_TAKES_PER_INSTRUMENT} 段`"
      width="560px"
      mobile-presentation="sheet"
      :confirm-on-dirty="false"
      panel-class="instrument-practice-sheet"
    >
      <div v-if="currentInstrumentTakes.length" class="take-list">
        <article
          v-for="(take, index) in currentInstrumentTakes"
          :key="take.id"
          class="take-card"
          @dblclick="openRowDetail($event, () => openTakeDetails(take))"
          :class="{playing: recorder.activePlaybackId.value === take.id}"
        >
          <div class="take-index" aria-hidden="true">{{ currentInstrumentTakes.length - index }}</div>
          <div class="take-copy">
            <strong>{{ instrumentLabel(take.instrumentId) }}</strong>
            <span>{{ tuningLabel(take) }} · {{ take.bpm }} BPM · {{ take.meter }}</span>
            <small>{{ formatDuration(take.durationMs) }} · {{ take.eventCount ?? take.events?.length ?? 0 }} 个动作</small>
            <small>完成于 {{ formatTakeCompletedAt(take.createdAt) }}</small>
            <small v-if="unsavedTakeIds.has(String(take.id))" class="take-unsaved">尚未保存到 NAS</small>
          </div>
          <button
            v-if="unsavedTakeIds.has(String(take.id))"
            class="take-retry"
            type="button"
            data-test="retry-take"
            :disabled="savingTake"
            aria-label="重试保存到 NAS"
            @click="persistTake(take)"
          >
            <span>重试</span>
          </button>
          <button
            class="take-play"
            type="button"
            :aria-label="recorder.activePlaybackId.value === take.id ? '停止回放' : '回放片段'"
            :disabled="loadingPlaybackTakeId !== null"
            @click="toggleTakePlayback(take)"
          >
            <svg v-if="recorder.activePlaybackId.value !== take.id" viewBox="0 0 24 24" aria-hidden="true">
              <path d="m9 7 8 5-8 5V7Z"/>
            </svg>
            <svg v-else viewBox="0 0 24 24" aria-hidden="true">
              <path d="M8 8h8v8H8z"/>
            </svg>
          </button>
          <button
            class="take-export"
            type="button"
            :disabled="exportingTakeId === take.id"
            :aria-label="exportingTakeId === take.id ? '正在导出音频' : '导出音频到设备'"
            @click="exportTakeAudio(take)"
          >
            <svg v-if="exportingTakeId !== take.id" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 4v10M8 10l4 4 4-4M5 18v2h14v-2"/>
            </svg>
            <span v-else aria-hidden="true">…</span>
          </button>
          <button
            class="take-delete"
            type="button"
            aria-label="删除片段"
            @click="deleteTake(take)"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 7h14M9 7V4h6v3M8 10v8M12 10v8M16 10v8M7 7l1 13h8l1-13"/>
            </svg>
          </button>
        </article>
      </div>
      <div v-else class="empty-takes">
        <span class="empty-wave" aria-hidden="true"><i/><i/><i/><i/><i/></span>
        <h2>还没有练习片段</h2>
        <p>点击底部录制键，演奏动作会同步保存到 NAS，无需麦克风权限。</p>
      </div>
    </MacDialog>

    <RecordDetailsDialog v-model="takeDetails" />

    <MacDialog
      v-model="settingsDialogVisible"
      title="练习设置"
      subtitle="设置仅在本次页面会话中生效"
      width="560px"
      mobile-presentation="sheet"
      :confirm-on-dirty="false"
      panel-class="instrument-practice-sheet"
    >
      <div class="practice-settings">
        <section class="settings-section">
          <div class="settings-heading">
            <div>
              <span>节拍器</span>
              <p>稳定速度，不写入演奏录音</p>
            </div>
            <button
              type="button"
              :class="{active: metronome.isRunning.value}"
              :aria-pressed="metronome.isRunning.value"
              @click="toggleMetronome"
            >
              {{ metronome.isRunning.value ? '运行中' : '开启' }}
            </button>
          </div>
          <label class="range-field">
            <span>速度</span>
            <input
              :value="metronome.bpm.value"
              type="range"
              min="40"
              max="220"
              step="1"
              @input="metronome.setBpm(Number($event.target.value))"
            >
            <output>{{ metronome.bpm.value }} BPM</output>
          </label>
          <label class="select-field">
            <span>拍号</span>
            <select :value="metronome.meter.value" @change="metronome.setMeter($event.target.value)">
              <option v-for="meter in meterOptions" :key="meter" :value="meter">{{ meter }}</option>
            </select>
          </label>
        </section>

        <section class="settings-section">
          <div class="settings-heading">
            <div>
              <span>声音</span>
              <p>分别控制乐器与节拍提示</p>
            </div>
          </div>
          <label class="range-field">
            <span>乐器</span>
            <input v-model.number="instrumentVolume" type="range" min="0" max="1" step="0.05">
            <output>{{ Math.round(instrumentVolume * 100) }}%</output>
          </label>
          <label class="range-field">
            <span>节拍</span>
            <input v-model.number="metronomeVolume" type="range" min="0" max="1" step="0.05">
            <output>{{ Math.round(metronomeVolume * 100) }}%</output>
          </label>
        </section>

        <section class="settings-section compact-settings">
          <label class="toggle-field">
            <span>
              <strong>真实乐器背景</strong>
              <small>开启后加载当前乐器的写实材质背景</small>
            </span>
            <input
              v-model="photoBackgroundEnabled"
              type="checkbox"
              aria-label="启用真实乐器背景"
            >
          </label>
          <label class="toggle-field">
            <span>
              <strong>显示简谱音符</strong>
              <small>在琴弦、指板和琴键上标注 1–7</small>
            </span>
            <input v-model="showNumberedNotes" type="checkbox">
          </label>
          <label class="toggle-field">
            <span>
              <strong>触感提示</strong>
              <small>仅在开始与停止录制时轻触反馈</small>
            </span>
            <input v-model="hapticsEnabled" type="checkbox">
          </label>
          <div class="source-note">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 8v5M12 17h.01"/>
              <circle cx="12" cy="12" r="9"/>
            </svg>
            <p>采样乐器使用 CC0 公共领域素材；钢琴使用原生合成音色。应用不读取麦克风；演奏事件保存至 NAS，导出音频仅保存在设备。</p>
          </div>
        </section>
      </div>
    </MacDialog>
  </div>
</template>

<script setup>
import {openRowDetail} from '@/utils/rowDetail'
import RecordDetailsDialog from '@/components/RecordDetailsDialog.vue'
import {computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch} from 'vue'
import {useRouter} from 'vue-router'

import MacDialog from '@/components/MacDialog.vue'
import MessageHost from '@/components/MessageHost.vue'
import {confirmDialog} from '@/components/systemDialog.js'
import {
  createInstrumentPracticeTake,
  deleteInstrumentPracticeTake,
  getInstrumentPracticeTake,
  listInstrumentPracticeTakes
} from '@/api/instrumentPractice.js'
import FrettedInstrumentSurface from '@/features/instrument-practice/components/FrettedInstrumentSurface.vue'
import GuzhengSurface from '@/features/instrument-practice/components/GuzhengSurface.vue'
import PianoSurface from '@/features/instrument-practice/components/PianoSurface.vue'
import NumberedScoreSheet from '@/features/instrument-practice/components/NumberedScoreSheet.vue'
import {
  buildTakeAudioFileName,
  renderTakeToWav,
  saveAudioBlobToDevice
} from '@/features/instrument-practice/audio/performanceAudioExport.js'
import {MAX_PERSISTED_TAKES_PER_INSTRUMENT} from '@/features/instrument-practice/audio/sessionRecorder.js'
import {
  useInstrumentAudio,
  useMetronome,
  useSessionRecorder
} from '@/features/instrument-practice/composables/index.js'
import {
  INSTRUMENT_DEFINITIONS,
  getInstrumentDefinition,
  getTuning
} from '@/features/instrument-practice/instruments/definitions.js'
import {
  buildScorePerformanceSequence,
  createDefaultNumberedScoreDraft
} from '@/features/instrument-practice/score/numberedScore.js'

const NOTICE_DURATION_MS = 2600
const INSTRUMENT_SWIPE_THRESHOLD_PX = 42
const meterOptions = Object.freeze(['2/4', '3/4', '4/4', '6/8'])
const router = useRouter()
const audio = useInstrumentAudio()
const metronome = useMetronome({engine: audio.engine})
const recorder = useSessionRecorder({engine: audio.engine, onForcedStop: (take) => persistTake(take)})
const unsavedTakeIds = ref(new Set())

const currentInstrumentId = ref('guzheng')
const instrumentSwitcherRef = ref(null)
const tremoloActive = ref(false)
const takesDialogVisible = ref(false)
const takeDetails = ref(null)
const settingsDialogVisible = ref(false)
const scoreDialogVisible = ref(false)
const scoreDraft = ref(createDefaultNumberedScoreDraft())
const noticeMessage = ref('')
const instrumentVolume = ref(1)
const metronomeVolume = ref(0.55)
const hapticsEnabled = ref(true)
const photoBackgroundEnabled = ref(false)
const showNumberedNotes = ref(false)
const reducedMotion = ref(false)
const compactLandscape = ref(false)
const landscapeChromeHidden = ref(false)
const loadingPlaybackTakeId = ref(null)
const exportingTakeId = ref(null)
const savingTake = ref(false)
const tuningIds = reactive({
  guzheng: 'd-pentatonic',
  guitar: 'standard',
  ukulele: 'high-g',
  pipa: 'standard-adea',
  piano: 'concert-pitch'
})
const modes = reactive({
  guitar: 'chord',
  ukulele: 'chord',
  pipa: 'fret'
})
const chordIds = reactive({
  guitar: 'c-major',
  ukulele: 'c-major'
})

const instrumentOptions = Object.values(INSTRUMENT_DEFINITIONS)
const currentDefinition = computed(() => getInstrumentDefinition(currentInstrumentId.value))
const activeTuningId = computed({
  get: () => tuningIds[currentInstrumentId.value],
  set: (tuningId) => {
    tuningIds[currentInstrumentId.value] = tuningId
  }
})
const activeMode = computed({
  get: () => modes[currentInstrumentId.value] || 'chord',
  set: (mode) => {
    modes[currentInstrumentId.value] = mode
  }
})
const activeChordId = computed({
  get: () => chordIds[currentInstrumentId.value] || 'c-major',
  set: (chordId) => {
    chordIds[currentInstrumentId.value] = chordId
  }
})
const currentInstrumentTakes = computed(() => recorder.takes.value
  .filter((take) => take.instrumentId === currentInstrumentId.value)
  .reverse())
const currentInstrumentTakeCount = computed(() => recorder.takes.value
  .filter((take) => take.instrumentId === currentInstrumentId.value).length)
const isScorePlaybackRunning = computed(() => (
  recorder.activePlaybackKind.value === 'score' && !recorder.isPlaybackPaused.value
))
const visibleBeatCount = computed(() => Number(metronome.meter.value.split('/')[0]) || 4)
const canRetryAudio = computed(() => (
  ['blocked', 'error', 'suspended'].includes(audio.status.value)
))
const audioStatusLabel = computed(() => {
  const instrumentName = currentDefinition.value.label
  const statusLabels = {
    idle: '准备采样',
    loading: `正在加载${instrumentName}`,
    prepared: '轻触琴弦启用声音',
    ready: '实时演奏',
    blocked: '声音等待授权',
    error: '采样加载失败',
    unsupported: '浏览器不支持实时音频',
    suspended: '轻触恢复声音'
  }
  return statusLabels[audio.status.value] || '准备就绪'
})

let noticeTimerId = null
let mediaPreference = null
let compactLandscapePreference = null
let instrumentSwitchToken = 0
let instrumentSwipeStartX = null

function centerCurrentInstrument(behavior = 'smooth') {
  void nextTick(() => {
    const switcher = instrumentSwitcherRef.value
    const selectedButton = switcher?.querySelector?.(`[data-instrument-id="${currentInstrumentId.value}"]`)
    if (!switcher || !selectedButton || typeof switcher.scrollTo !== 'function') {
      return
    }
    switcher.scrollTo({
      left: selectedButton.offsetLeft - (switcher.clientWidth - selectedButton.clientWidth) / 2,
      behavior: reducedMotion.value ? 'auto' : behavior
    })
  })
}

function selectAdjacentInstrument(offset) {
  const currentIndex = instrumentOptions.findIndex((instrument) => instrument.id === currentInstrumentId.value)
  const nextIndex = (currentIndex + offset + instrumentOptions.length) % instrumentOptions.length
  void selectInstrument(instrumentOptions[nextIndex].id)
}

function onInstrumentSwipeStart(event) {
  instrumentSwipeStartX = event.touches?.[0]?.clientX ?? null
}

function onInstrumentSwipeEnd(event) {
  const endX = event.changedTouches?.[0]?.clientX
  if (!Number.isFinite(instrumentSwipeStartX) || !Number.isFinite(endX)) {
    instrumentSwipeStartX = null
    return
  }
  const swipeDistance = endX - instrumentSwipeStartX
  instrumentSwipeStartX = null
  if (Math.abs(swipeDistance) < INSTRUMENT_SWIPE_THRESHOLD_PX) {
    return
  }
  selectAdjacentInstrument(swipeDistance < 0 ? 1 : -1)
}

function showNotice(message) {
  noticeMessage.value = message
  if (noticeTimerId !== null) {
    globalThis.clearTimeout(noticeTimerId)
  }
  noticeTimerId = globalThis.setTimeout(() => {
    noticeMessage.value = ''
    noticeTimerId = null
  }, NOTICE_DURATION_MS)
}

function vibrate(pattern = 12) {
  if (hapticsEnabled.value && typeof globalThis.navigator?.vibrate === 'function') {
    globalThis.navigator.vibrate(pattern)
  }
}

function syncVolumes() {
  audio.setVolumes({
    master: 0.9,
    instrument: instrumentVolume.value,
    metronome: metronomeVolume.value
  })
}

async function prepareInstrument(instrumentId) {
  const definition = getInstrumentDefinition(instrumentId)
  const loaded = await audio.prepareInstrument(definition)
  if (!loaded && audio.error.value) {
    showNotice(audio.error.value)
  }
  return loaded
}

async function selectInstrument(instrumentId, {announce = true} = {}) {
  if (!INSTRUMENT_DEFINITIONS[instrumentId] || instrumentId === currentInstrumentId.value) {
    return true
  }
  const switchToken = ++instrumentSwitchToken
  if (recorder.isRecording.value) {
    await finishRecording({announce: false})
    vibrate([8, 40, 8])
  }
  recorder.stopPlayback()
  audio.stopAll()
  tremoloActive.value = false
  currentInstrumentId.value = instrumentId
  centerCurrentInstrument()
  const loaded = await prepareInstrument(instrumentId)
  if (switchToken !== instrumentSwitchToken) {
    return false
  }
  if (loaded && announce) {
    showNotice(`${getInstrumentDefinition(instrumentId).label}已就绪`)
  }
  return loaded
}

function handleInteraction() {
  if (isScorePlaybackRunning.value) {
    return
  }
  void audio.unlock().then((unlocked) => {
    if (unlocked) {
      syncVolumes()
    }
  })
}

function handlePerformance(performanceEvent) {
  if (isScorePlaybackRunning.value) {
    return
  }
  void audio.playPerformanceEvent(performanceEvent)
  recorder.capture(performanceEvent)
}

async function retryAudio() {
  const recovered = await audio.retry()
  if (recovered) {
    syncVolumes()
    showNotice('声音已恢复')
  }
}

async function toggleMetronome() {
  const running = await metronome.toggle()
  if (!running && !metronome.isRunning.value && audio.status.value === 'blocked') {
    showNotice('请轻触演奏区后再次开启节拍器')
  }
}

async function toggleRecording() {
  if (recorder.isRecording.value) {
    await finishRecording()
    vibrate([10, 35, 10])
    return
  }
  if (currentInstrumentTakeCount.value >= MAX_PERSISTED_TAKES_PER_INSTRUMENT) {
    const confirmed = await confirmDialog(
      `${currentDefinition.value.label}已保存 ${MAX_PERSISTED_TAKES_PER_INSTRUMENT} 段练习。继续录制并保存后，最旧的一段将被覆盖。`,
      {
        title: '覆盖最旧练习片段？',
        tone: 'warning',
        confirmText: '继续录制',
        cancelText: '取消'
      }
    )
    if (!confirmed) {
      return
    }
  }
  recorder.stopPlayback()
  const started = recorder.startRecording({
    instrumentId: currentInstrumentId.value,
    tuningId: activeTuningId.value,
    bpm: metronome.bpm.value,
    meter: metronome.meter.value
  })
  if (started) {
    vibrate(12)
    showNotice('开始记录演奏动作')
  }
}

async function startScorePlayback({draft, parsedScore}) {
  const unlockPromise = audio.unlock()
  if (recorder.isRecording.value) {
    await finishRecording({announce: false})
  }
  recorder.stopPlayback()
  tuningIds[draft.instrumentId] = getTuning(
    getInstrumentDefinition(draft.instrumentId),
    draft.tuningId
  ).id
  if (draft.instrumentId !== currentInstrumentId.value) {
    const switched = await selectInstrument(draft.instrumentId, {announce: false})
    if (!switched) {
      showNotice('目标乐器加载失败，曲谱已保留')
      return
    }
  } else {
    const prepared = await prepareInstrument(draft.instrumentId)
    if (!prepared) {
      showNotice('目标乐器加载失败，曲谱已保留')
      return
    }
  }
  const unlocked = await unlockPromise
  if (!unlocked) {
    showNotice('声音未启用，曲谱已保留，请重试')
    return
  }

  try {
    const sequence = buildScorePerformanceSequence(parsedScore, {
      ...draft,
      tuningId: tuningIds[draft.instrumentId]
    })
    syncVolumes()
    scoreDialogVisible.value = false
    if (recorder.playPerformanceSequence(sequence)) {
      showNotice(`${getInstrumentDefinition(draft.instrumentId).label}开始自动演奏`)
    }
  } catch (error) {
    showNotice(extractErrorMessage(error, '无法生成自动演奏序列'))
  }
}

function toggleScorePlaybackPause() {
  if (recorder.isPlaybackPaused.value) {
    recorder.resumePlayback()
    return
  }
  recorder.pausePlayback()
}

function stopScorePlayback() {
  recorder.stopPlayback()
  showNotice('已停止自动演奏')
}

async function finishRecording({announce = true} = {}) {
  return persistTake(recorder.stopRecording(), {announce})
}

async function persistTake(take, {announce = true} = {}) {
  if (!take) {
    return null
  }
  savingTake.value = true
  try {
    const response = await createInstrumentPracticeTake(take)
    const result = unwrapData(response) || {}
    const savedTake = normalizeTake(result.take)
    if (!savedTake) {
      throw new Error('练习片段保存结果无效')
    }
    const overwritten = new Set((result.overwrittenTakeIds || [result.overwrittenTakeId]).filter(Boolean).map(String))
    const nextTakes = recorder.takes.value.filter((item) => (
      String(item.id) !== String(take.id) && !overwritten.has(String(item.id))
    ))
    unsavedTakeIds.value = new Set([...unsavedTakeIds.value].filter((id) => (
      String(id) !== String(take.id) && !overwritten.has(String(id))
    )))
    recorder.replaceTakes([...nextTakes, savedTake])
    if (announce) {
      showNotice(overwritten.size
        ? '已保存，并移除最旧的练习片段'
        : (savedTake.events.length ? '练习片段已保存至 NAS' : '空白练习片段已保存至 NAS'))
    }
    return savedTake
  } catch (error) {
    unsavedTakeIds.value = new Set([...unsavedTakeIds.value, String(take.id)])
    showNotice(extractErrorMessage(error, '保存至 NAS 失败；当前页面内仍可回放、重试保存或导出'))
    return take
  } finally {
    savingTake.value = false
  }
}

async function deleteTake(take) {
  if (!take) {
    return
  }
  const unsaved = unsavedTakeIds.value.has(String(take.id))
  const confirmed = await confirmDialog(
    unsaved
      ? '这段练习片段尚未保存到 NAS，删除后无法恢复。'
      : `${instrumentLabel(take.instrumentId)}练习片段将被永久删除，无法恢复。`,
    {
      title: '删除练习片段？',
      tone: 'danger',
      confirmText: '删除',
      cancelText: '保留'
    }
  )
  if (!confirmed) {
    return
  }
  if (unsaved) {
    recorder.deleteTake(take.id)
    unsavedTakeIds.value = new Set([...unsavedTakeIds.value].filter((id) => id !== String(take.id)))
    showNotice('未保存的练习片段已删除')
    return
  }
  try {
    await deleteInstrumentPracticeTake(take.id)
    recorder.deleteTake(take.id)
    showNotice('练习片段已删除')
  } catch (error) {
    showNotice(extractErrorMessage(error, '删除练习片段失败，请稍后重试'))
  }
}

async function exportTakeAudio(take) {
  if (!take || exportingTakeId.value !== null) {
    return
  }
  exportingTakeId.value = take.id
  showNotice('正在生成音频文件…')
  try {
    const fullTake = await loadTakeEvents(take)
    const audioBlob = await renderTakeToWav(fullTake, {
      getCachedSampleBuffer: (url) => audio.engine.getCachedSampleBuffer(url)
    })
    const result = await saveAudioBlobToDevice(audioBlob, buildTakeAudioFileName(take))
    if (result === 'cancelled') {
      showNotice('已取消导出音频')
      return
    }
    showNotice(result === 'shared' ? '音频已打开系统分享面板' : '音频已开始下载到设备')
  } catch (error) {
    showNotice(extractErrorMessage(error, '导出音频失败，请稍后重试'))
  } finally {
    exportingTakeId.value = null
  }
}

async function toggleTakePlayback(take) {
  if (recorder.activePlaybackId.value === take.id) {
    recorder.stopPlayback()
    return
  }
  if (loadingPlaybackTakeId.value !== null) return
  const unlockPromise = audio.unlock()
  let fullTake
  loadingPlaybackTakeId.value = take.id
  try {
    fullTake = await loadTakeEvents(take)
  } catch (error) {
    showNotice(extractErrorMessage(error, '无法加载练习片段，请重试'))
    return
  } finally {
    loadingPlaybackTakeId.value = null
  }
  takesDialogVisible.value = false
  if (take.instrumentId !== currentInstrumentId.value) {
    const switched = await selectInstrument(take.instrumentId, {announce: false})
    if (!switched) {
      return
    }
  } else {
    await prepareInstrument(take.instrumentId)
  }
  tuningIds[take.instrumentId] = getTuning(
    getInstrumentDefinition(take.instrumentId),
    take.tuningId
  ).id
  const unlocked = await unlockPromise
  if (!unlocked) {
    showNotice('声音未启用，请轻触演奏区重试')
    return
  }
  syncVolumes()
  const replayed = fullTake === take ? recorder.replayTake(take.id) : recorder.replayTake(take.id, fullTake)
  if (replayed) {
    showNotice(`${instrumentLabel(take.instrumentId)}录音回放中`)
  }
}

function instrumentLabel(instrumentId) {
  return getInstrumentDefinition(instrumentId).label
}

function tuningLabel(take) {
  const definition = getInstrumentDefinition(take.instrumentId)
  return getTuning(definition, take.tuningId).label
}

function openTakeDetails(take) {
  takeDetails.value = {
    title: '练习片段详情',
    fields: [
      ['乐器', instrumentLabel(take.instrumentId)],
      ['调音', tuningLabel(take)],
      ['速度', `${take.bpm} BPM`],
      ['拍号', take.meter],
      ['时长', formatDuration(take.durationMs)],
      ['动作数', take.eventCount ?? take.events?.length ?? 0],
      ['完成时间', formatTakeCompletedAt(take.createdAt)],
      ['保存状态', unsavedTakeIds.value.has(String(take.id)) ? '尚未保存到 NAS' : '已保存']
    ]
  }
}

function formatDuration(durationMs) {
  const totalSeconds = Math.max(0, Math.round(Number(durationMs) / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = `${totalSeconds % 60}`.padStart(2, '0')
  return `${minutes}:${seconds}`
}

function formatTakeCompletedAt(completedAt) {
  const completedDate = new Date(Number(completedAt))
  if (Number.isNaN(completedDate.getTime())) {
    return '时间未知'
  }
  const month = `${completedDate.getMonth() + 1}`.padStart(2, '0')
  const day = `${completedDate.getDate()}`.padStart(2, '0')
  const hour = `${completedDate.getHours()}`.padStart(2, '0')
  const minute = `${completedDate.getMinutes()}`.padStart(2, '0')
  return `${completedDate.getFullYear()}-${month}-${day} ${hour}:${minute}`
}

function unwrapData(response) {
  return response?.data?.data ?? response?.data ?? response
}

function extractErrorMessage(error, fallback) {
  return error?.response?.data?.message
    || error?.response?.data?.msg
    || error?.message
    || fallback
}

function normalizeTake(take) {
  if (!take || !take.id || !INSTRUMENT_DEFINITIONS[take.instrumentId]) {
    return null
  }
  return {
    id: take.id,
    instrumentId: take.instrumentId,
    tuningId: take.tuningId,
    bpm: Number(take.bpm),
    meter: take.meter,
    durationMs: Number(take.durationMs),
    eventCount: Number(take.eventCount ?? take.events?.length ?? 0),
    events: Array.isArray(take.events) ? take.events : null,
    createdAt: Number(take.createdAt) || Date.now()
  }
}

async function loadTakeEvents(take) {
  if (Array.isArray(take.events)) return take
  const loaded = normalizeTake(unwrapData(await getInstrumentPracticeTake(take.id)))
  if (!loaded || !Array.isArray(loaded.events)) {
    throw new Error('练习片段事件加载失败')
  }
  return loaded
}

async function loadPersistedTakes() {
  try {
    const response = await listInstrumentPracticeTakes()
    const takes = Array.isArray(unwrapData(response)) ? unwrapData(response) : []
    recorder.replaceTakes(takes.map(normalizeTake).filter(Boolean))
  } catch (error) {
    showNotice(extractErrorMessage(error, '无法加载 NAS 练习片段，请检查网络后重试'))
  }
}

function updateMotionPreference(event) {
  reducedMotion.value = Boolean(event?.matches)
}

function updateCompactLandscapePreference(event) {
  const nextCompactLandscape = Boolean(event?.matches)
  const enteringCompactLandscape = nextCompactLandscape && !compactLandscape.value
  compactLandscape.value = nextCompactLandscape

  if (enteringCompactLandscape) {
    landscapeChromeHidden.value = true
  } else if (!nextCompactLandscape) {
    landscapeChromeHidden.value = false
  }
}

function toggleLandscapeChrome() {
  if (!compactLandscape.value) {
    return
  }
  landscapeChromeHidden.value = !landscapeChromeHidden.value
}

async function goHome() {
  recorder.stopPlayback()
  if (recorder.isRecording.value) {
    const take = await finishRecording({announce: false})
    if (take && unsavedTakeIds.value.has(String(take.id))) {
      showNotice('练习片段尚未保存到 NAS，请重试保存或导出后再离开')
      return
    }
  }
  router.push('/home')
}

watch([instrumentVolume, metronomeVolume], syncVolumes)

onMounted(async () => {
  mediaPreference = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') || null
  compactLandscapePreference = globalThis.matchMedia?.(
    '(orientation: landscape) and (max-height: 34rem)'
  ) || null
  updateMotionPreference(mediaPreference)
  updateCompactLandscapePreference(compactLandscapePreference)
  mediaPreference?.addEventListener?.('change', updateMotionPreference)
  compactLandscapePreference?.addEventListener?.('change', updateCompactLandscapePreference)
  await Promise.all([
    prepareInstrument(currentInstrumentId.value),
    loadPersistedTakes()
  ])
  audio.prefetchInstruments(
    instrumentOptions.filter((definition) => definition.id !== currentInstrumentId.value)
  )
})

onBeforeUnmount(() => {
  if (noticeTimerId !== null) {
    globalThis.clearTimeout(noticeTimerId)
  }
  mediaPreference?.removeEventListener?.('change', updateMotionPreference)
  compactLandscapePreference?.removeEventListener?.('change', updateCompactLandscapePreference)
  metronome.stop()
  recorder.clearTakes()
  audio.stopAll()
})
</script>

<style scoped>
.instrument-practice-page {
  --practice-cyan: #60e6ee;
  --practice-cyan-soft: rgba(96, 230, 238, 0.16);
  --practice-orange: #ff914d;
  --practice-ink: #06111b;
  --practice-material: rgba(10, 24, 36, 0.72);
  position: fixed;
  inset: 0;
  z-index: 30;
  min-width: 20rem;
  height: 100dvh;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  overflow: hidden;
  color: #f7fbff;
  background:
    radial-gradient(circle at 15% 8%, rgba(57, 127, 150, 0.22), transparent 30rem),
    radial-gradient(circle at 86% 86%, rgba(150, 76, 35, 0.18), transparent 32rem),
    linear-gradient(148deg, #0a1a27, #04101a 58%, #081018);
  isolation: isolate;
}

.instrument-practice-page::before,
.instrument-practice-page::after {
  content: "";
  position: absolute;
  z-index: -1;
  pointer-events: none;
}

.instrument-practice-page::before {
  inset: 0;
  opacity: 0.11;
  background-image:
    repeating-linear-gradient(92deg, transparent 0 28px, rgba(255, 255, 255, 0.04) 29px 30px),
    linear-gradient(120deg, transparent 35%, rgba(96, 230, 238, 0.14) 35.1% 35.3%, transparent 35.4%);
  mask-image: linear-gradient(to bottom, transparent, #000 14%, #000 86%, transparent);
}

.instrument-practice-page::after {
  width: 22rem;
  height: 22rem;
  right: -12rem;
  top: 18%;
  border: 1px solid rgba(96, 230, 238, 0.12);
  border-radius: 50%;
  box-shadow: 0 0 0 4rem rgba(96, 230, 238, 0.018), 0 0 0 8rem rgba(96, 230, 238, 0.012);
}

button,
select,
input {
  font: inherit;
}

button {
  -webkit-tap-highlight-color: transparent;
}

.practice-header {
  position: relative;
  z-index: 20;
  display: grid;
  grid-template-columns: minmax(8rem, 1fr) auto minmax(8rem, 1fr);
  align-items: center;
  gap: 1rem;
  padding:
    max(0.7rem, env(safe-area-inset-top))
    max(1rem, env(safe-area-inset-right))
    0.7rem
    max(1rem, env(safe-area-inset-left));
  background: linear-gradient(180deg, rgba(4, 14, 23, 0.92), rgba(4, 14, 23, 0.58));
  border-bottom: 1px solid rgba(170, 222, 237, 0.12);
  box-shadow: 0 1rem 2rem rgba(0, 0, 0, 0.12);
  backdrop-filter: blur(24px) saturate(145%);
}

.header-leading {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 0.72rem;
}

.icon-button {
  width: 2.75rem;
  height: 2.75rem;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  padding: 0;
  color: rgba(242, 250, 255, 0.86);
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(185, 225, 238, 0.14);
  border-radius: 0.9rem;
  box-shadow: inset 0 1px rgba(255, 255, 255, 0.08);
}

.icon-button:active {
  transform: scale(0.94);
  background: rgba(96, 230, 238, 0.13);
}

.icon-button svg {
  width: 1.25rem;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.page-identity {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 0.58rem;
}

.page-identity p,
.page-identity h1 {
  margin: 0;
}

.page-identity p {
  color: rgba(218, 233, 241, 0.5);
  font-size: 0.62rem;
  font-weight: 720;
  letter-spacing: 0.14em;
}

.page-identity h1 {
  margin-top: 0.1rem;
  font-family: ui-serif, "Songti SC", "STSong", serif;
  font-size: 1.04rem;
  line-height: 1.05;
  letter-spacing: 0.02em;
}

.identity-mark {
  width: 1.85rem;
  height: 1.85rem;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.16rem;
  border-radius: 0.62rem;
  background: linear-gradient(145deg, rgba(96, 230, 238, 0.22), rgba(255, 145, 77, 0.12));
  border: 1px solid rgba(96, 230, 238, 0.22);
}

.identity-mark i {
  width: 1px;
  height: 1rem;
  background: var(--practice-cyan);
  box-shadow: 0 0 0.35rem rgba(96, 230, 238, 0.62);
  transform: rotate(12deg);
}

.identity-mark i:nth-child(2) {
  height: 1.3rem;
}

.instrument-carousel {
  justify-self: center;
  width: min(33rem, 50vw);
  min-width: 0;
  display: grid;
  grid-template-columns: 2.35rem minmax(0, 1fr) 2.35rem;
  align-items: stretch;
  gap: 0.22rem;
}

.instrument-switcher {
  min-width: 0;
  display: flex;
  overflow: hidden;
  padding: 0.22rem;
  background: rgba(1, 9, 15, 0.48);
  border: 1px solid rgba(178, 222, 235, 0.12);
  border-radius: 1rem;
  box-shadow: inset 0 1px rgba(255, 255, 255, 0.05);
  scroll-behavior: smooth;
  scrollbar-width: none;
  touch-action: pan-y;
}

.instrument-switcher::-webkit-scrollbar {
  display: none;
}

.instrument-slide-button {
  min-width: 0;
  display: grid;
  place-items: center;
  padding: 0;
  color: rgba(224, 236, 243, 0.7);
  background: rgba(1, 9, 15, 0.48);
  border: 1px solid rgba(178, 222, 235, 0.12);
  border-radius: 0.85rem;
  box-shadow: inset 0 1px rgba(255, 255, 255, 0.05);
  transition: color 120ms ease, background-color 120ms ease, transform 100ms ease-out;
}

.instrument-slide-button svg {
  width: 1.05rem;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.instrument-slide-button:active {
  color: var(--practice-cyan);
  background: rgba(96, 230, 238, 0.13);
  transform: scale(0.94);
}

.instrument-switcher button {
  position: relative;
  flex: 1 0 5.25rem;
  min-height: 2.65rem;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.38rem;
  padding: 0.35rem 0.72rem;
  color: rgba(224, 236, 243, 0.58);
  background: transparent;
  border: 0;
  border-radius: 0.78rem;
  font-size: 0.76rem;
  font-weight: 720;
  transition: color 120ms ease, background-color 120ms ease, transform 100ms ease-out;
}

.instrument-switcher button:active {
  transform: scale(0.96);
}

.instrument-switcher button.selected {
  color: #06151d;
  background: linear-gradient(145deg, #8cf4f6, #53dce7);
  box-shadow: 0 0.45rem 1.4rem rgba(27, 200, 214, 0.22), inset 0 1px rgba(255, 255, 255, 0.68);
}

.instrument-glyph {
  position: relative;
  width: 1rem;
  height: 1rem;
  flex: 0 0 auto;
  opacity: 0.76;
}

.instrument-glyph::before,
.instrument-glyph::after {
  content: "";
  position: absolute;
}

.glyph-guzheng::before {
  inset: 0.18rem 0.02rem;
  border: 1px solid currentColor;
  border-radius: 45% 20%;
  transform: rotate(-8deg);
}

.glyph-guzheng::after {
  left: 0.2rem;
  right: 0.15rem;
  top: 0.48rem;
  height: 1px;
  background: currentColor;
  box-shadow: 0 -0.2rem currentColor, 0 0.2rem currentColor;
  transform: rotate(-8deg);
}

.glyph-guitar::before,
.glyph-ukulele::before,
.glyph-pipa::before {
  width: 0.62rem;
  height: 0.74rem;
  left: 0;
  bottom: 0;
  border: 1px solid currentColor;
  border-radius: 45%;
  transform: rotate(-24deg);
}

.glyph-guitar::after,
.glyph-ukulele::after,
.glyph-pipa::after {
  width: 0.62rem;
  height: 1px;
  right: 0;
  top: 0.24rem;
  background: currentColor;
  transform: rotate(-50deg);
  transform-origin: right;
}

.glyph-ukulele {
  transform: scale(0.84);
}

.glyph-pipa::before {
  height: 0.8rem;
  border-radius: 48% 48% 58% 58% / 38% 38% 68% 68%;
  transform: rotate(-12deg);
}

.glyph-pipa::after {
  width: 0.5rem;
  transform: rotate(-71deg);
}

.glyph-piano::before {
  inset: 0.12rem 0.05rem 0.18rem;
  border: 1px solid currentColor;
  border-radius: 0.14rem 0.14rem 0.3rem 0.3rem;
  background: repeating-linear-gradient(90deg, transparent 0 calc(25% - 1px), currentColor calc(25% - 1px) 25%);
}

.glyph-piano::after {
  left: 0.16rem;
  right: 0.16rem;
  top: 0.12rem;
  height: 0.38rem;
  background: currentColor;
  border-radius: 0.1rem 0.1rem 0.02rem 0.02rem;
  box-shadow: 0.2rem 0.3rem rgba(0, 0, 0, 0.5), 0.6rem 0.3rem rgba(0, 0, 0, 0.5);
}

.loaded-dot {
  position: absolute;
  right: 0.35rem;
  top: 0.35rem;
  width: 0.28rem;
  height: 0.28rem;
  border-radius: 50%;
  background: currentColor;
  opacity: 0.46;
}

.header-trailing {
  justify-self: end;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.6rem;
}

.audio-status {
  min-width: 0;
  min-height: 2.35rem;
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.35rem 0.6rem;
  color: rgba(224, 237, 244, 0.62);
  background: rgba(255, 255, 255, 0.045);
  border: 1px solid rgba(174, 219, 234, 0.1);
  border-radius: 999px;
  font-size: 0.66rem;
  font-weight: 650;
  white-space: nowrap;
}

.status-indicator {
  width: 0.42rem;
  height: 0.42rem;
  border-radius: 50%;
  background: rgba(202, 219, 227, 0.5);
}

.status-ready .status-indicator {
  background: var(--practice-cyan);
  box-shadow: 0 0 0.55rem rgba(96, 230, 238, 0.72);
}

.status-loading .status-indicator {
  background: #f1c57d;
  animation: status-breathe 1s ease-in-out 2 alternate;
}

.status-error .status-indicator,
.status-blocked .status-indicator {
  background: var(--practice-orange);
}

.audio-status button {
  min-height: 1.65rem;
  padding: 0.15rem 0.45rem;
  color: #fff3e8;
  background: rgba(255, 145, 77, 0.2);
  border: 1px solid rgba(255, 145, 77, 0.35);
  border-radius: 999px;
  font-size: inherit;
}

.practice-main {
  position: relative;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  padding: clamp(0.7rem, 2vw, 1.25rem) max(0.9rem, env(safe-area-inset-right))
    clamp(0.7rem, 2vw, 1.25rem) max(0.9rem, env(safe-area-inset-left));
  scrollbar-width: none;
}

.practice-main::-webkit-scrollbar {
  display: none;
}

.instrument-stage {
  position: relative;
  width: min(100%, 74rem);
  min-height: 100%;
  margin: 0 auto;
  display: flex;
}

.manual-performance-lock {
  position: absolute;
  z-index: 10;
  inset: 0;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 0.72rem;
  color: rgba(230, 249, 253, 0.92);
  background: rgba(3, 14, 22, 0.035);
  font-size: 0.68rem;
  font-weight: 720;
  letter-spacing: 0.01em;
  pointer-events: auto;
  touch-action: none;
}

.manual-performance-lock::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: auto;
}

.manual-performance-lock {
  -webkit-tap-highlight-color: transparent;
}

.manual-performance-lock-message {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.42rem 0.68rem;
  background: rgba(7, 27, 38, 0.82);
  border: 1px solid rgba(96, 230, 238, 0.28);
  border-radius: 999px;
  box-shadow: 0 0.55rem 1.4rem rgba(0, 0, 0, 0.22), inset 0 1px rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(16px);
}

.manual-performance-lock-message i {
  color: var(--practice-cyan);
  font-style: normal;
  font-size: 1rem;
  line-height: 0.7;
}

.loading-material {
  position: absolute;
  z-index: 8;
  right: 0.65rem;
  top: 0.65rem;
  display: flex;
  align-items: center;
  gap: 0.18rem;
  padding: 0.42rem 0.58rem;
  background: rgba(4, 14, 23, 0.7);
  border: 1px solid rgba(96, 230, 238, 0.16);
  border-radius: 999px;
  backdrop-filter: blur(14px);
  pointer-events: none;
}

.loading-material span {
  width: 0.18rem;
  height: 0.7rem;
  border-radius: 999px;
  background: var(--practice-cyan);
  animation: loading-wave 650ms ease-in-out infinite alternate;
}

.loading-material span:nth-child(2) {
  animation-delay: 120ms;
}

.loading-material span:nth-child(3) {
  animation-delay: 240ms;
}

.practice-toolbar {
  position: relative;
  z-index: 12;
  justify-self: center;
  min-width: min(100%, 30rem);
  min-height: 4.65rem;
  display: grid;
  grid-template-columns: repeat(5, minmax(3.5rem, 1fr));
  align-items: center;
  gap: 0.35rem;
  margin: 0 auto max(0.55rem, env(safe-area-inset-bottom));
  padding: 0.42rem;
  background: linear-gradient(180deg, rgba(18, 38, 52, 0.8), rgba(5, 17, 27, 0.86));
  border: 1px solid rgba(178, 222, 235, 0.17);
  border-radius: 1.35rem;
  box-shadow:
    0 1.2rem 3rem rgba(0, 0, 0, 0.34),
    inset 0 1px rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(24px) saturate(150%);
}

.score-playback-strip {
  position: fixed;
  z-index: 16;
  left: 50%;
  bottom: max(6.35rem, calc(env(safe-area-inset-bottom) + 5.8rem));
  width: min(31rem, calc(100% - 1.4rem));
  min-height: 3.45rem;
  display: grid;
  grid-template-columns: auto minmax(4rem, 1fr) auto;
  align-items: center;
  gap: 0.72rem;
  padding: 0.55rem 0.62rem 0.55rem 0.78rem;
  color: rgba(238, 250, 254, 0.9);
  background: linear-gradient(145deg, rgba(15, 42, 55, 0.94), rgba(5, 21, 31, 0.95));
  border: 1px solid rgba(96, 230, 238, 0.25);
  border-radius: 1.08rem;
  box-shadow: 0 1rem 2.6rem rgba(0, 0, 0, 0.34), inset 0 1px rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(22px) saturate(145%);
  transform: translateX(-50%);
}

.score-playback-copy {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.score-playback-copy > span:last-child {
  display: grid;
  white-space: nowrap;
}

.score-playback-copy strong {
  font-size: 0.67rem;
}

.score-playback-copy small {
  margin-top: 0.08rem;
  color: rgba(205, 228, 236, 0.52);
  font-size: 0.55rem;
}

.score-playback-pulse {
  width: 0.48rem;
  height: 0.48rem;
  flex: 0 0 auto;
  border-radius: 50%;
  background: var(--practice-cyan);
  box-shadow: 0 0 0.65rem rgba(96, 230, 238, 0.72);
  animation: status-breathe 760ms ease-in-out 2 alternate;
}

.score-playback-pulse.paused {
  background: #f0c479;
  box-shadow: none;
  animation: none;
}

.score-playback-strip progress {
  width: 100%;
  height: 0.28rem;
  overflow: hidden;
  appearance: none;
  background: rgba(193, 224, 233, 0.13);
  border: 0;
  border-radius: 999px;
}

.score-playback-strip progress::-webkit-progress-bar {
  background: rgba(193, 224, 233, 0.13);
  border-radius: 999px;
}

.score-playback-strip progress::-webkit-progress-value {
  background: linear-gradient(90deg, #4fd9e3, #8ff2ef);
  border-radius: 999px;
}

.score-playback-strip progress::-moz-progress-bar {
  background: linear-gradient(90deg, #4fd9e3, #8ff2ef);
  border-radius: 999px;
}

.score-playback-actions {
  display: flex;
  gap: 0.32rem;
}

.score-playback-actions button {
  width: 2.25rem;
  height: 2.25rem;
  display: grid;
  place-items: center;
  padding: 0;
  color: rgba(234, 248, 252, 0.82);
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(174, 222, 234, 0.13);
  border-radius: 0.7rem;
}

.score-playback-actions button:active {
  transform: scale(0.92);
  background: rgba(96, 230, 238, 0.14);
}

.score-playback-actions svg {
  width: 1rem;
  height: 1rem;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.score-playback-enter-active,
.score-playback-leave-active {
  transition: opacity 160ms ease, transform 240ms cubic-bezier(0.2, 0.8, 0.2, 1);
}

.score-playback-enter-from,
.score-playback-leave-to {
  opacity: 0;
  transform: translate(-50%, 0.65rem) scale(0.97);
}

.beat-readout {
  position: absolute;
  left: 0.8rem;
  right: 0.8rem;
  top: -0.3rem;
  display: flex;
  justify-content: center;
  gap: 0.3rem;
  pointer-events: none;
}

.beat-readout span {
  width: 0.26rem;
  height: 0.26rem;
  border-radius: 50%;
  background: rgba(202, 225, 234, 0.2);
}

.beat-readout.active span.current {
  background: var(--practice-cyan);
  box-shadow: 0 0 0.55rem rgba(96, 230, 238, 0.7);
}

.tool-button,
.record-button {
  min-height: 3.65rem;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 0.05rem;
  padding: 0.28rem 0.35rem;
  color: rgba(225, 237, 244, 0.68);
  background: transparent;
  border: 0;
  border-radius: 0.98rem;
}

.tool-button:active,
.record-button:active {
  transform: scale(0.94);
}

.tool-button.active {
  color: var(--practice-cyan);
  background: rgba(96, 230, 238, 0.08);
}

.tool-button svg {
  width: 1.18rem;
  height: 1.18rem;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.tool-button > span,
.record-button strong {
  font-size: 0.66rem;
  line-height: 1.15;
  font-weight: 720;
}

.tool-button small {
  color: rgba(207, 225, 234, 0.42);
  font-size: 0.54rem;
  font-weight: 680;
}

.record-button {
  color: #ffe9db;
}

.record-button > span {
  width: 1.02rem;
  height: 1.02rem;
  border: 0.18rem solid rgba(255, 255, 255, 0.12);
  border-radius: 50%;
  background: var(--practice-orange);
  box-shadow: 0 0 0.8rem rgba(255, 98, 42, 0.28);
}

.record-button.recording {
  color: #fff6ef;
  background: rgba(255, 91, 45, 0.16);
}

.record-button.recording > span {
  border: 0;
  border-radius: 0.22rem;
  animation: record-pulse 880ms ease-in-out infinite alternate;
}

.landscape-chrome-toggle {
  display: none;
}

.practice-notice {
  position: fixed;
  z-index: 120;
  left: 50%;
  bottom: max(6.3rem, calc(env(safe-area-inset-bottom) + 5.7rem));
  max-width: calc(100vw - 2rem);
  margin: 0;
  padding: 0.62rem 0.85rem;
  color: rgba(247, 252, 255, 0.94);
  background: rgba(7, 23, 34, 0.92);
  border: 1px solid rgba(96, 230, 238, 0.2);
  border-radius: 999px;
  box-shadow: 0 0.8rem 2rem rgba(0, 0, 0, 0.28);
  backdrop-filter: blur(18px);
  font-size: 0.72rem;
  font-weight: 650;
  text-align: center;
  transform: translateX(-50%);
}

.practice-notice-enter-active,
.practice-notice-leave-active {
  transition: opacity 160ms ease, transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
}

.practice-notice-enter-from,
.practice-notice-leave-to {
  opacity: 0;
  transform: translate(-50%, 0.7rem) scale(0.96);
}

.take-list {
  display: grid;
  gap: 0.62rem;
}

.take-card {
  display: grid;
  grid-template-columns: 2.3rem minmax(0, 1fr) 2.75rem 2.75rem 2.75rem;
  align-items: center;
  gap: 0.55rem;
  min-height: 4.55rem;
  padding: 0.55rem;
  background: var(--theme-control-surface, rgba(255, 255, 255, 0.06));
  border: 1px solid var(--theme-border, rgba(255, 255, 255, 0.1));
  border-radius: 1rem;
}

.take-card.playing {
  border-color: rgba(96, 230, 238, 0.46);
  box-shadow: inset 0 0 0 1px rgba(96, 230, 238, 0.1);
}

.take-index {
  width: 2.2rem;
  height: 2.2rem;
  display: grid;
  place-items: center;
  color: #071820;
  background: var(--practice-cyan);
  border-radius: 0.78rem;
  font-size: 0.74rem;
  font-weight: 780;
}

.take-copy {
  min-width: 0;
  display: grid;
  gap: 0.12rem;
}

.take-copy strong {
  color: var(--theme-text, #f5f5f7);
  font-size: 0.84rem;
}

.take-copy span,
.take-copy small {
  overflow: hidden;
  color: var(--theme-text-muted, rgba(235, 235, 245, 0.58));
  font-size: 0.66rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.take-copy small {
  font-size: 0.61rem;
  opacity: 0.7;
}

.take-play,
.take-export,
.take-delete {
  width: 2.65rem;
  height: 2.65rem;
  display: grid;
  place-items: center;
  padding: 0;
  color: var(--theme-text-soft, rgba(245, 245, 247, 0.82));
  background: var(--theme-field-surface, rgba(255, 255, 255, 0.08));
  border: 1px solid var(--theme-border, rgba(255, 255, 255, 0.12));
  border-radius: 0.82rem;
}

.take-play {
  color: var(--practice-cyan);
}

.take-export {
  color: rgba(255, 209, 126, 0.94);
}

.take-export:disabled {
  color: rgba(255, 209, 126, 0.52);
  cursor: progress;
}

.take-delete {
  color: rgba(255, 151, 112, 0.88);
}

.take-unsaved {
  color: rgba(255, 209, 126, 0.94);
}

.take-retry {
  width: auto;
  min-width: 2.65rem;
  padding: 0 0.6rem;
  font-size: 0.8rem;
  font-weight: 600;
  color: rgba(255, 209, 126, 0.94);
  background: var(--theme-field-surface, rgba(255, 255, 255, 0.08));
  border: 1px solid var(--theme-border, rgba(255, 255, 255, 0.12));
  border-radius: 0.82rem;
}

.take-retry:disabled {
  cursor: progress;
  opacity: 0.6;
}

.take-play svg,
.take-export svg,
.take-delete svg {
  width: 1.15rem;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.empty-takes {
  min-height: 15rem;
  display: grid;
  place-content: center;
  justify-items: center;
  padding: 2rem 1rem;
  text-align: center;
}

.empty-takes h2,
.empty-takes p {
  margin: 0;
}

.empty-takes h2 {
  margin-top: 1rem;
  color: var(--theme-text, #f5f5f7);
  font-size: 1rem;
}

.empty-takes p {
  max-width: 20rem;
  margin-top: 0.42rem;
  color: var(--theme-text-muted, rgba(235, 235, 245, 0.58));
  font-size: 0.72rem;
  line-height: 1.55;
}

.empty-wave {
  height: 2.4rem;
  display: flex;
  align-items: center;
  gap: 0.24rem;
}

.empty-wave i {
  width: 0.18rem;
  height: 0.8rem;
  border-radius: 999px;
  background: var(--practice-cyan);
  opacity: 0.74;
}

.empty-wave i:nth-child(2),
.empty-wave i:nth-child(4) {
  height: 1.55rem;
}

.empty-wave i:nth-child(3) {
  height: 2.3rem;
}

.practice-settings {
  display: grid;
  gap: 0.8rem;
}

.settings-section {
  display: grid;
  gap: 0.78rem;
  padding: 0.85rem;
  background: var(--theme-control-surface, rgba(255, 255, 255, 0.055));
  border: 1px solid var(--theme-border, rgba(255, 255, 255, 0.1));
  border-radius: 1rem;
}

.settings-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.settings-heading span {
  color: var(--theme-text, #f5f5f7);
  font-size: 0.82rem;
  font-weight: 740;
}

.settings-heading p {
  margin: 0.12rem 0 0;
  color: var(--theme-text-muted, rgba(235, 235, 245, 0.58));
  font-size: 0.65rem;
}

.settings-heading button {
  min-height: 2.35rem;
  padding: 0.35rem 0.7rem;
  color: var(--practice-cyan);
  background: rgba(96, 230, 238, 0.08);
  border: 1px solid rgba(96, 230, 238, 0.2);
  border-radius: 0.75rem;
  font-size: 0.68rem;
  font-weight: 720;
}

.settings-heading button.active {
  color: #071820;
  background: var(--practice-cyan);
}

.range-field,
.select-field,
.toggle-field {
  display: grid;
  align-items: center;
  gap: 0.6rem;
  color: var(--theme-text-soft, rgba(245, 245, 247, 0.82));
  font-size: 0.7rem;
}

.range-field {
  grid-template-columns: 3.2rem minmax(0, 1fr) 4.2rem;
}

.range-field input {
  width: 100%;
  accent-color: var(--practice-cyan);
}

.range-field output {
  color: var(--theme-text-muted, rgba(235, 235, 245, 0.58));
  font-variant-numeric: tabular-nums;
  text-align: right;
}

.select-field {
  grid-template-columns: 3.2rem minmax(0, 1fr);
}

.select-field select {
  min-height: 2.65rem;
  padding: 0 0.65rem;
  color: var(--theme-text, #f5f5f7);
  background: var(--theme-field-surface, rgba(255, 255, 255, 0.08));
  border: 1px solid var(--theme-border, rgba(255, 255, 255, 0.12));
  border-radius: 0.78rem;
}

.compact-settings {
  gap: 0.9rem;
}

.toggle-field {
  grid-template-columns: minmax(0, 1fr) auto;
}

.toggle-field > span {
  display: grid;
  gap: 0.15rem;
}

.toggle-field strong {
  font-size: 0.76rem;
}

.toggle-field small {
  color: var(--theme-text-muted, rgba(235, 235, 245, 0.58));
  font-size: 0.63rem;
}

.toggle-field input {
  width: 2.9rem;
  height: 1.65rem;
  accent-color: var(--practice-cyan);
}

.source-note {
  display: grid;
  grid-template-columns: 1.4rem minmax(0, 1fr);
  align-items: start;
  gap: 0.55rem;
  padding-top: 0.8rem;
  border-top: 1px solid var(--theme-border, rgba(255, 255, 255, 0.1));
}

.source-note svg {
  width: 1.15rem;
  fill: none;
  stroke: var(--practice-cyan);
  stroke-width: 1.6;
  stroke-linecap: round;
}

.source-note p {
  margin: 0;
  color: var(--theme-text-muted, rgba(235, 235, 245, 0.58));
  font-size: 0.66rem;
  line-height: 1.55;
}

@keyframes status-breathe {
  to {
    opacity: 0.38;
    transform: scale(0.74);
  }
}

@keyframes loading-wave {
  to {
    height: 0.3rem;
    opacity: 0.35;
  }
}

@keyframes record-pulse {
  to {
    opacity: 0.58;
    transform: scale(0.82);
  }
}

@media (max-width: 54rem) {
  .practice-header {
    grid-template-columns: 1fr auto;
    gap: 0.55rem 0.75rem;
  }

  .instrument-switcher {
    width: auto;
  }

  .instrument-carousel {
    grid-column: 1 / -1;
    grid-row: 2;
    width: 100%;
  }

  .audio-status {
    max-width: 10rem;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}

@media (max-width: 30rem) {
  .practice-header {
    padding-inline: max(0.65rem, env(safe-area-inset-left));
  }

  .page-identity p,
  .identity-mark {
    display: none;
  }

  .instrument-switcher button {
    flex-basis: 4.85rem;
    padding-inline: 0.3rem;
  }

  .header-trailing {
    gap: 0.45rem;
  }

  .audio-status {
    max-width: 7.5rem;
  }

  .practice-toolbar {
    width: calc(100% - 1.1rem);
  }

  .score-playback-strip {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 0.5rem;
  }

  .score-playback-strip progress {
    position: absolute;
    left: 0.8rem;
    right: 0.8rem;
    bottom: 0.28rem;
    width: calc(100% - 1.6rem);
  }

  .take-card {
    grid-template-columns: 2.1rem minmax(0, 1fr) 2.55rem 2.55rem 2.55rem;
    gap: 0.38rem;
  }
}

@media (orientation: landscape) and (max-height: 34rem) {
  .instrument-practice-page {
    display: block;
  }

  .practice-header {
    position: absolute;
    inset: 0 0 auto;
    grid-template-columns: minmax(8rem, 1fr) auto minmax(4rem, 1fr);
    padding-top: max(0.45rem, env(safe-area-inset-top));
    padding-right: max(6.8rem, calc(env(safe-area-inset-right) + 6.2rem));
    padding-bottom: 0.45rem;
    transition:
      transform 280ms cubic-bezier(0.22, 1, 0.36, 1),
      opacity 180ms ease-out;
    will-change: transform, opacity;
  }

  .instrument-carousel {
    grid-column: auto;
    grid-row: auto;
    width: min(25rem, 48vw);
  }

  .page-identity p,
  .instrument-glyph {
    display: none;
  }

  .instrument-switcher button {
    flex-basis: 3.75rem;
    min-height: 2.35rem;
  }

  .instrument-carousel {
    grid-template-columns: 2rem minmax(0, 1fr) 2rem;
  }

  .audio-status {
    display: none;
  }

  .practice-main {
    position: absolute;
    inset: 0;
    overflow: hidden;
    padding:
      max(4.15rem, calc(env(safe-area-inset-top) + 3.45rem))
      max(0.65rem, env(safe-area-inset-right))
      max(4.3rem, calc(env(safe-area-inset-bottom) + 3.75rem))
      max(0.65rem, env(safe-area-inset-left));
    transition: padding 280ms cubic-bezier(0.22, 1, 0.36, 1);
  }

  .instrument-stage {
    height: 100%;
  }

  .practice-toolbar {
    position: absolute;
    left: 50%;
    bottom: max(0.25rem, env(safe-area-inset-bottom));
    width: min(30rem, calc(100% - 7rem));
    min-height: 3.8rem;
    margin: 0;
    transform: translateX(-50%);
    transition:
      transform 280ms cubic-bezier(0.22, 1, 0.36, 1),
      opacity 180ms ease-out;
    will-change: transform, opacity;
  }

  .tool-button,
  .record-button {
    min-height: 3rem;
  }

  .score-playback-strip {
    left: max(0.65rem, env(safe-area-inset-left));
    bottom: max(4.55rem, calc(env(safe-area-inset-bottom) + 4rem));
    width: min(27rem, calc(100% - 7rem));
    transform: none;
  }

  .chrome-hidden .score-playback-strip {
    bottom: max(0.55rem, env(safe-area-inset-bottom));
  }

  .score-playback-enter-from,
  .score-playback-leave-to {
    transform: translateY(0.65rem) scale(0.97);
  }

  .landscape-chrome-toggle {
    position: absolute;
    z-index: 24;
    top: max(0.48rem, env(safe-area-inset-top));
    right: max(0.65rem, env(safe-area-inset-right));
    min-height: 2.45rem;
    display: flex;
    align-items: center;
    gap: 0.32rem;
    padding: 0.35rem 0.62rem;
    color: rgba(231, 244, 249, 0.76);
    background: rgba(7, 22, 32, 0.72);
    border: 1px solid rgba(164, 220, 233, 0.16);
    border-radius: 999px;
    box-shadow: 0 0.55rem 1.5rem rgba(0, 0, 0, 0.22), inset 0 1px rgba(255, 255, 255, 0.08);
    backdrop-filter: blur(18px) saturate(145%);
    font-size: 0.64rem;
    font-weight: 720;
    transition:
      transform 100ms ease-out,
      color 160ms ease-out,
      background-color 160ms ease-out,
      border-color 160ms ease-out;
  }

  .landscape-chrome-toggle:active {
    transform: scale(0.94);
  }

  .landscape-chrome-toggle.expanded {
    color: #dffcff;
    background: rgba(12, 42, 54, 0.84);
    border-color: rgba(96, 230, 238, 0.28);
  }

  .landscape-chrome-toggle svg {
    width: 0.9rem;
    height: 0.9rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .chrome-toggle-status {
    width: 0.36rem;
    height: 0.36rem;
    flex: 0 0 auto;
    border-radius: 50%;
    background: rgba(211, 230, 237, 0.42);
  }

  .landscape-chrome-toggle.ticking .chrome-toggle-status {
    background: var(--practice-cyan);
    box-shadow: 0 0 0.48rem rgba(96, 230, 238, 0.7);
  }

  .landscape-chrome-toggle.recording .chrome-toggle-status {
    background: var(--practice-orange);
    box-shadow: 0 0 0.55rem rgba(255, 102, 44, 0.72);
    animation: record-pulse 880ms ease-in-out infinite alternate;
  }

  .chrome-hidden .practice-header {
    opacity: 0;
    pointer-events: none;
    transform: translateY(calc(-100% - env(safe-area-inset-top)));
  }

  .chrome-hidden .practice-toolbar {
    opacity: 0;
    pointer-events: none;
    transform: translate(-50%, calc(100% + env(safe-area-inset-bottom) + 0.5rem));
  }

  .chrome-hidden .practice-main {
    padding:
      max(0.42rem, env(safe-area-inset-top))
      max(0.55rem, env(safe-area-inset-right))
      max(0.42rem, env(safe-area-inset-bottom))
      max(0.55rem, env(safe-area-inset-left));
  }

  .chrome-hidden .practice-notice {
    bottom: max(0.9rem, calc(env(safe-area-inset-bottom) + 0.55rem));
  }
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    scroll-behavior: auto !important;
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }

  .practice-notice-enter-from,
  .practice-notice-leave-to {
    transform: translateX(-50%);
  }
}

@media (prefers-reduced-transparency: reduce) {
  .practice-header,
  .practice-toolbar,
  .score-playback-strip,
  .landscape-chrome-toggle,
  .practice-notice,
  .loading-material {
    background: #0b1a25;
    backdrop-filter: none;
  }
}

@media (prefers-contrast: more) {
  .practice-header,
  .practice-toolbar,
  .score-playback-strip,
  .landscape-chrome-toggle,
  .instrument-switcher,
  .audio-status,
  .icon-button,
  .take-card,
  .settings-section {
    border-width: 2px;
    border-color: rgba(224, 248, 255, 0.62);
  }

  .audio-status,
  .tool-button {
    color: #fff;
  }
}
</style>

<style scoped>
:global(.instrument-practice-sheet .mac-dialog-body) {
  padding: 0.8rem;
}

:global(:root[data-theme="light"]) .instrument-practice-page {
  color: #17242b;
  background:
    radial-gradient(circle at 15% 8%, rgba(72, 181, 192, 0.17), transparent 30rem),
    radial-gradient(circle at 86% 86%, rgba(190, 116, 68, 0.14), transparent 32rem),
    linear-gradient(148deg, #f5f8f8, #e8f0f1 58%, #f4f1ed);
}

:global(:root[data-theme="light"]) .instrument-practice-page .practice-header {
  background: linear-gradient(180deg, rgba(250, 253, 253, 0.94), rgba(238, 246, 247, 0.82));
  border-color: rgba(31, 70, 78, 0.14);
  box-shadow: 0 1rem 2rem rgba(25, 62, 71, 0.08);
}

:global(:root[data-theme="light"]) .instrument-practice-page .page-identity h1,
:global(:root[data-theme="light"]) .instrument-practice-page .tool-button,
:global(:root[data-theme="light"]) .instrument-practice-page .record-button {
  color: #17303a;
}

:global(:root[data-theme="light"]) .instrument-practice-page .page-identity p,
:global(:root[data-theme="light"]) .instrument-practice-page .tool-button small {
  color: rgba(23, 48, 58, 0.54);
}

:global(:root[data-theme="light"]) .instrument-practice-page .icon-button,
:global(:root[data-theme="light"]) .instrument-practice-page .audio-status {
  color: rgba(23, 48, 58, 0.76);
  background: rgba(255, 255, 255, 0.72);
  border-color: rgba(31, 70, 78, 0.14);
}

:global(:root[data-theme="light"]) .instrument-practice-page .instrument-switcher,
:global(:root[data-theme="light"]) .instrument-practice-page .instrument-slide-button,
:global(:root[data-theme="light"]) .instrument-practice-page .mode-switch,
:global(:root[data-theme="light"]) .instrument-practice-page .tuning-switch,
:global(:root[data-theme="light"]) .instrument-practice-page .bank-switch {
  background: rgba(255, 255, 255, 0.68);
  border-color: rgba(31, 70, 78, 0.13);
}

:global(:root[data-theme="light"]) .instrument-practice-page .instrument-switcher button,
:global(:root[data-theme="light"]) .instrument-practice-page .instrument-slide-button,
:global(:root[data-theme="light"]) .instrument-practice-page .mode-switch button,
:global(:root[data-theme="light"]) .instrument-practice-page .tuning-switch button,
:global(:root[data-theme="light"]) .instrument-practice-page .bank-switch button {
  color: rgba(23, 48, 58, 0.6);
}

:global(:root[data-theme="light"]) .instrument-practice-page .instrument-switcher button.selected,
:global(:root[data-theme="light"]) .instrument-practice-page .mode-switch button.selected,
:global(:root[data-theme="light"]) .instrument-practice-page .tuning-switch button.selected,
:global(:root[data-theme="light"]) .instrument-practice-page .bank-switch button.selected {
  color: #06151d;
}

:global(:root[data-theme="light"]) .instrument-practice-page .practice-toolbar {
  background: linear-gradient(180deg, rgba(250, 253, 253, 0.9), rgba(235, 244, 246, 0.94));
  border-color: rgba(31, 70, 78, 0.16);
  box-shadow: 0 1.2rem 3rem rgba(30, 61, 69, 0.18), inset 0 1px rgba(255, 255, 255, 0.8);
}

:global(:root[data-theme="light"]) .instrument-practice-page .score-playback-strip {
  color: #17303a;
  background: linear-gradient(145deg, rgba(250, 253, 253, 0.96), rgba(231, 243, 246, 0.97));
  border-color: rgba(31, 117, 128, 0.24);
  box-shadow: 0 1rem 2.6rem rgba(30, 61, 69, 0.2), inset 0 1px rgba(255, 255, 255, 0.9);
}

:global(:root[data-theme="light"]) .instrument-practice-page .score-playback-copy small {
  color: rgba(23, 48, 58, 0.52);
}

:global(:root[data-theme="light"]) .instrument-practice-page .score-playback-actions button {
  color: rgba(23, 48, 58, 0.82);
  background: rgba(30, 91, 104, 0.08);
  border-color: rgba(31, 70, 78, 0.13);
}

:global(:root[data-theme="light"]) .instrument-practice-page .landscape-chrome-toggle {
  color: rgba(23, 48, 58, 0.76);
  background: rgba(248, 252, 252, 0.86);
  border-color: rgba(31, 70, 78, 0.16);
  box-shadow: 0 0.55rem 1.5rem rgba(30, 61, 69, 0.14), inset 0 1px rgba(255, 255, 255, 0.88);
}

:global(:root[data-theme="light"]) .instrument-practice-page .practice-notice,
:global(:root[data-theme="light"]) .instrument-practice-page .loading-material {
  color: #17303a;
  background: rgba(247, 252, 252, 0.94);
  border-color: rgba(31, 117, 128, 0.2);
}

@media (max-width: 720px) {
  :global(.instrument-practice-sheet.mobile-presentation-sheet) {
    max-height: min(78dvh, 42rem);
  }
}

@media (orientation: landscape) and (max-height: 34rem) {
  .instrument-practice-page .fretted-surface,
  .instrument-practice-page .guzheng-surface,
  .instrument-practice-page .piano-surface {
    position: relative;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: 2.9rem minmax(0, 1fr);
    gap: 0.35rem;
  }

  .instrument-practice-page .surface-controls,
  .instrument-practice-page .guzheng-controls,
  .instrument-practice-page .piano-controls {
    position: relative;
    z-index: 7;
    grid-column: 1;
    grid-row: 1;
    min-height: 2.7rem;
  }

  /* 控制行与和弦条共享横屏网格，空白区域需要把触摸透传给下层和弦按钮。 */
  .instrument-practice-page .surface-controls {
    pointer-events: none;
  }

  .instrument-practice-page .surface-controls .mode-switch,
  .instrument-practice-page .surface-controls .tuning-field {
    pointer-events: auto;
  }

  .instrument-practice-page.chrome-hidden .tuning-field,
  .instrument-practice-page.chrome-hidden .tremolo-status,
  .instrument-practice-page.chrome-hidden .piano-range {
    margin-right: 5.7rem;
  }

  .instrument-practice-page .fretted-surface .chord-rail {
    z-index: 6;
    grid-column: 1;
    grid-row: 1;
    min-width: 0;
    margin-right: 12rem;
    margin-left: 8rem;
    padding: 0.1rem 0 0.2rem;
  }

  .instrument-practice-page .fretted-stage,
  .instrument-practice-page .guzheng-board,
  .instrument-practice-page .piano-keybed {
    grid-column: 1;
    grid-row: 2;
    min-height: 0;
    height: 100%;
  }

  .instrument-practice-page .damp-control,
  .instrument-practice-page .guzheng-actions {
    position: absolute;
    z-index: 8;
    right: 0.65rem;
    bottom: 0.55rem;
  }

  .instrument-practice-page .guzheng-actions {
    min-height: auto;
  }

  .instrument-practice-page .guzheng-board {
    grid-template-rows: repeat(7, minmax(1.62rem, 1fr));
  }

  .instrument-practice-page .guzheng-string-row,
  .instrument-practice-page .guzheng-string-row .pressure-zone,
  .instrument-practice-page .guzheng-string-row .pluck-zone {
    min-height: 1.62rem;
  }

  .instrument-practice-page .guzheng-board .pressure-hint,
  .instrument-practice-page .guzheng-board .pluck-hint {
    display: none;
  }

  .instrument-practice-page .damp-control,
  .instrument-practice-page .damp-button,
  .instrument-practice-page .tremolo-button {
    min-height: 2.35rem;
  }
}
</style>
