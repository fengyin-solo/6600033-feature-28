<template>
  <div class="min-h-screen bg-slate-900 text-slate-200">
    <header class="border-b border-slate-700 px-6 py-4">
      <h1 class="text-2xl font-bold text-cyan-400">蒙特卡洛模拟与统计假设检验平台</h1>
      <p class="text-sm text-slate-500 mt-1">随机采样模拟 · 6种MC场景 · 多方法假设检验对比 · 置信区间可视化</p>
    </header>
    <div class="flex flex-col lg:flex-row gap-4 p-4">
      <div class="lg:w-1/4 space-y-4">
        <div class="bg-slate-800 rounded-lg p-4 border border-slate-700">
          <h3 class="text-sm font-bold text-slate-400 mb-3">模拟场景</h3>
          <div class="space-y-1">
            <div v-for="s in SCENARIOS" :key="s.id" @click="store.setScenario(s)"
              :class="['cursor-pointer p-2 rounded border text-sm transition-all', store.currentScenario.id === s.id ? 'border-cyan-500 bg-cyan-900/30 text-cyan-400' : 'border-slate-700 text-slate-300 hover:border-slate-500']">
              <div class="font-bold">{{ s.name }}</div>
              <div class="text-xs text-slate-500 mt-0.5">{{ s.description }}</div>
            </div>
          </div>
        </div>
        <div class="bg-slate-800 rounded-lg p-4 border border-slate-700">
          <h3 class="text-sm font-bold text-slate-400 mb-3">参数控制</h3>
          <label class="text-xs text-slate-500">迭代次数: {{ store.iterations }}</label>
          <input type="range" min="100" max="5000" step="100" v-model.number="store.iterations" class="w-full mt-1 mb-3 accent-cyan-500" />
          <button @click="store.runSimulation" :disabled="store.isRunning" class="w-full py-2 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 rounded text-sm font-bold">
            {{ store.isRunning ? '运行中...' : '▶ 开始模拟' }}
          </button>
        </div>
        <div v-if="store.result" class="bg-slate-800 rounded-lg p-4 border border-slate-700 text-sm">
          <h3 class="text-sm font-bold text-slate-400 mb-3">模拟结果</h3>
          <div class="space-y-2">
            <div class="flex justify-between"><span class="text-slate-500">估算值</span><span class="text-cyan-400 font-bold font-mono">{{ store.result.estimate.toFixed(6) }}</span></div>
            <div v-if="store.result.trueValue !== undefined" class="flex justify-between"><span class="text-slate-500">真实值</span><span class="text-green-400 font-mono">{{ store.result.trueValue.toFixed(6) }}</span></div>
            <div v-if="store.result.error !== undefined" class="flex justify-between"><span class="text-slate-500">误差</span><span class="text-orange-400 font-mono">{{ store.result.error.toFixed(6) }}</span></div>
            <div class="flex justify-between"><span class="text-slate-500">样本数</span><span class="text-slate-300">{{ store.result.iterations }}</span></div>
          </div>
        </div>
      </div>
      <div class="lg:w-3/4 space-y-4">
        <div class="bg-slate-800 rounded-lg p-4 border border-slate-700">
          <h3 class="text-sm font-bold text-slate-400 mb-3">收敛过程</h3>
          <div ref="convergenceRef" class="w-full rounded" style="height:240px;background:#0f172a;"></div>
        </div>
        <div class="bg-slate-800 rounded-lg p-4 border border-slate-700">
          <h3 class="text-sm font-bold text-slate-400 mb-3">样本分布直方图</h3>
          <div ref="histogramRef" class="w-full rounded" style="height:220px;background:#0f172a;"></div>
        </div>
        <div class="bg-slate-800 rounded-lg p-4 border border-slate-700">
          <div class="flex items-center justify-between mb-3">
            <h3 class="text-sm font-bold text-slate-400">假设检验 · 多方法对比</h3>
            <span class="text-xs text-slate-500">已选 {{ store.selectedTestIds.length }} / {{ TEST_METHODS.length }} 种方法</span>
          </div>
          <div class="mb-4">
            <h4 class="text-xs font-bold text-slate-500 mb-2">检验方法选择（可多选对比）</h4>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div v-for="tm in TEST_METHODS" :key="tm.id" @click="store.toggleTest(tm.id)"
                :class="['cursor-pointer p-3 rounded-lg border text-xs transition-all', store.selectedTestIds.includes(tm.id) ? 'border-purple-500 bg-purple-900/20' : 'border-slate-600 bg-slate-900 hover:border-slate-400']">
                <div class="flex items-start gap-2">
                  <div :class="['w-4 h-4 mt-0.5 rounded border flex-shrink-0 flex items-center justify-center', store.selectedTestIds.includes(tm.id) ? 'bg-purple-600 border-purple-500' : 'border-slate-500']">
                    <svg v-if="store.selectedTestIds.includes(tm.id)" class="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7" /></svg>
                  </div>
                  <div class="flex-1 min-w-0">
                    <div class="flex items-center gap-2 flex-wrap">
                      <span :class="['font-bold', store.selectedTestIds.includes(tm.id) ? 'text-purple-300' : 'text-slate-300']">{{ tm.shortName }}</span>
                      <span :class="['text-[10px] px-1.5 py-0.5 rounded', categoryColor(tm.category)]">{{ tm.category }}</span>
                    </div>
                    <div class="text-[11px] text-slate-500 mt-1 leading-tight">{{ tm.description }}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-4 mb-3">
            <div>
              <label class="text-xs text-slate-500">样本组A (逗号分隔)</label>
              <textarea v-model="group1Input" rows="2" class="w-full mt-1 bg-slate-900 border border-slate-600 rounded px-2 py-1 text-xs font-mono focus:outline-none focus:border-cyan-500 resize-none"></textarea>
            </div>
            <div>
              <label class="text-xs text-slate-500">样本组B (逗号分隔)</label>
              <textarea v-model="group2Input" rows="2" class="w-full mt-1 bg-slate-900 border border-slate-600 rounded px-2 py-1 text-xs font-mono focus:outline-none focus:border-cyan-500 resize-none"></textarea>
            </div>
          </div>
          <button @click="runTests" :disabled="store.isTestRunning || store.selectedTestIds.length === 0" class="px-5 py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 rounded text-sm font-bold transition-all">
            {{ store.isTestRunning ? '检验中...' : `▶ 执行已选检验 (${store.selectedTestIds.length})` }}
          </button>
          <button v-if="store.testResults.length > 0" @click="quickFill" class="ml-2 px-3 py-2 bg-slate-700 hover:bg-slate-600 rounded text-xs transition-all">载入示例数据</button>
          <button v-if="store.testResults.length > 0" @click="clearTests" class="ml-2 px-3 py-2 bg-slate-700 hover:bg-slate-600 rounded text-xs transition-all">清除结果</button>

          <div v-if="store.comparisonSummary" class="mt-5">
            <div :class="['rounded-lg p-4 border', store.comparisonSummary.allAgree ? (store.comparisonSummary.consensus ? 'bg-green-900/20 border-green-700' : 'bg-slate-900/50 border-slate-600') : 'bg-yellow-900/20 border-yellow-700']">
              <div class="flex items-center gap-3 flex-wrap">
                <div :class="['px-3 py-1.5 rounded-full text-sm font-bold', store.comparisonSummary.allAgree ? (store.comparisonSummary.consensus ? 'bg-green-600 text-white' : 'bg-slate-600 text-slate-200') : 'bg-yellow-600 text-white']">
                  <span v-if="store.comparisonSummary.allAgree && store.comparisonSummary.consensus">✅ 结论一致：显著</span>
                  <span v-else-if="store.comparisonSummary.allAgree && !store.comparisonSummary.consensus">✅ 结论一致：不显著</span>
                  <span v-else>⚠️ 结论存在分歧</span>
                </div>
                <div class="text-sm text-slate-300">
                  <span class="font-bold">{{ store.comparisonSummary.sigCount }}</span> / {{ store.comparisonSummary.totalCount }} 种方法判定显著
                  <span class="mx-2 text-slate-500">|</span>
                  <span :class="store.comparisonSummary.consensus ? 'text-green-400' : 'text-slate-400'">{{ store.comparisonSummary.majorityConclusion }}</span>
                </div>
              </div>
            </div>
            <div v-if="store.comparisonSummary.conflicting" class="mt-2 text-xs text-yellow-400/80 bg-yellow-900/10 rounded p-2 border border-yellow-800/50">
              💡 提示：不同检验方法关注的假设不同（如 F 检验检验方差，T 检验检验均值），结论分歧属正常现象，请结合数据分布特征与检验前提综合判断。
            </div>
          </div>

          <div v-if="store.testResults.length > 1" class="mt-4">
            <h4 class="text-xs font-bold text-slate-500 mb-2">p 值对比图（虚线为 α = 0.05 阈值）</h4>
            <div ref="pValueRef" class="w-full rounded" style="height:180px;background:#0f172a;"></div>
          </div>

          <div v-if="store.testResults.length > 0" class="mt-5 space-y-3">
            <h4 class="text-xs font-bold text-slate-500 mb-1">各检验详细结果</h4>
            <div v-for="r in store.testResults" :key="r.testId" :class="['rounded-lg border p-4 transition-all', r.significant ? 'bg-slate-900/70 border-red-700/60' : 'bg-slate-900/70 border-slate-600']">
              <div class="flex items-start justify-between gap-3 mb-3 flex-wrap">
                <div>
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="font-bold text-sm text-slate-200">{{ r.testName }}</span>
                    <span :class="['text-[10px] px-1.5 py-0.5 rounded', categoryColor(r.testType as any)]">{{ r.testType }}</span>
                  </div>
                  <div :class="['text-xs mt-1 font-medium', r.significant ? 'text-red-400' : 'text-green-400']">{{ r.conclusion }}</div>
                </div>
                <div :class="['px-2.5 py-1 rounded-full text-xs font-bold', r.significant ? 'bg-red-600/30 text-red-300 border border-red-500/50' : 'bg-green-600/30 text-green-300 border border-green-500/50']">
                  {{ r.significant ? '显著 (p < α)' : '不显著 (p ≥ α)' }}
                </div>
              </div>
              <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 mb-3">
                <div class="bg-slate-800 rounded p-2 text-center">
                  <div class="text-[10px] text-slate-500 mb-1">统计量 {{ r.statisticLabel }}</div>
                  <div class="text-cyan-400 font-bold font-mono text-sm">{{ r.statistic }}</div>
                </div>
                <div class="bg-slate-800 rounded p-2 text-center">
                  <div class="text-[10px] text-slate-500 mb-1">p 值</div>
                  <div :class="['font-bold font-mono text-sm', r.pValue < 0.05 ? 'text-red-400' : 'text-green-400']">{{ r.pValue }}</div>
                </div>
                <div class="bg-slate-800 rounded p-2 text-center">
                  <div class="text-[10px] text-slate-500 mb-1">α 水准</div>
                  <div class="text-slate-300 font-mono text-sm">{{ r.alpha }}</div>
                </div>
                <div v-if="r.df !== undefined" class="bg-slate-800 rounded p-2 text-center">
                  <div class="text-[10px] text-slate-500 mb-1">自由度 df</div>
                  <div class="text-slate-300 font-mono text-sm">{{ r.df }}</div>
                </div>
                <div v-else class="bg-slate-800 rounded p-2 text-center">
                  <div class="text-[10px] text-slate-500 mb-1">{{ r.effectSizeLabel || '效应量' }}</div>
                  <div class="text-slate-300 font-mono text-sm">{{ r.effectSize ?? '-' }}</div>
                </div>
                <div v-if="r.effectSize !== undefined && r.df !== undefined" class="bg-slate-800 rounded p-2 text-center">
                  <div class="text-[10px] text-slate-500 mb-1">{{ r.effectSizeLabel || '效应量' }}</div>
                  <div class="text-slate-300 font-mono text-sm">{{ r.effectSize }}</div>
                </div>
                <div v-if="r.ci" class="bg-slate-800 rounded p-2 text-center sm:col-span-2 lg:col-span-2">
                  <div class="text-[10px] text-slate-500 mb-1">95% 置信区间</div>
                  <div class="text-cyan-300 font-mono text-sm">[{{ r.ci[0] }}, {{ r.ci[1] }}]</div>
                </div>
              </div>
              <div v-if="r.assumptions && r.assumptions.length > 0" class="pt-2 border-t border-slate-700">
                <div class="text-[10px] text-slate-500 mb-1">📋 检验前提假设：</div>
                <div class="text-[11px] text-slate-400 flex flex-wrap gap-x-3">
                  <span v-for="(a, idx) in r.assumptions" :key="idx">• {{ a }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onMounted, nextTick } from 'vue'
import * as echarts from 'echarts'
import { useMCStore, SCENARIOS, TEST_METHODS } from './store/mc'

const store = useMCStore()
const convergenceRef = ref<HTMLDivElement | null>(null)
const histogramRef = ref<HTMLDivElement | null>(null)
const pValueRef = ref<HTMLDivElement | null>(null)
const group1Input = ref('5.1,4.8,5.3,4.9,5.2,5.0,4.7,5.1,5.4,4.8')
const group2Input = ref('4.6,4.2,4.9,4.3,4.5,4.7,4.4,4.8,4.1,4.6')
let convChart: echarts.ECharts | null = null
let histChart: echarts.ECharts | null = null
let pValueChart: echarts.ECharts | null = null

function categoryColor(cat: '参数检验' | '非参数检验' | '重采样检验' | '分布检验' | string) {
  switch (cat) {
    case '参数检验': return 'bg-blue-900/40 text-blue-300 border border-blue-700/50'
    case '非参数检验': return 'bg-emerald-900/40 text-emerald-300 border border-emerald-700/50'
    case '重采样检验': return 'bg-fuchsia-900/40 text-fuchsia-300 border border-fuchsia-700/50'
    case '分布检验': return 'bg-amber-900/40 text-amber-300 border border-amber-700/50'
    default: return 'bg-slate-700/60 text-slate-300'
  }
}

function initCharts() {
  if (convergenceRef.value) convChart = echarts.init(convergenceRef.value, 'dark')
  if (histogramRef.value) histChart = echarts.init(histogramRef.value, 'dark')
  if (pValueRef.value) pValueChart = echarts.init(pValueRef.value, 'dark')
  window.addEventListener('resize', () => {
    convChart?.resize(); histChart?.resize(); pValueChart?.resize()
  })
}

function updateCharts() {
  if (convChart && store.convergenceData.length > 0) {
    convChart.setOption({
      backgroundColor: '#0f172a',
      grid: { top: 20, bottom: 35, left: 65, right: 20 },
      xAxis: { type: 'value', axisLabel: { color: '#94a3b8', fontSize: 10 } },
      yAxis: { type: 'value', axisLabel: { color: '#94a3b8', fontSize: 10 } },
      series: [{ type: 'line', data: store.convergenceData, smooth: true, lineStyle: { color: '#06b6d4', width: 2 }, areaStyle: { color: 'rgba(6,182,212,0.1)' }, symbol: 'none' }],
      tooltip: { trigger: 'axis', backgroundColor: '#1e293b', borderColor: '#475569' }
    })
  }
  if (histChart && store.histogramData.xAxis.length > 0) {
    histChart.setOption({
      backgroundColor: '#0f172a',
      grid: { top: 15, bottom: 40, left: 55, right: 15 },
      xAxis: { type: 'category', data: store.histogramData.xAxis, axisLabel: { color: '#94a3b8', fontSize: 9, rotate: 30 } },
      yAxis: { type: 'value', axisLabel: { color: '#94a3b8', fontSize: 10 } },
      series: [{ type: 'bar', data: store.histogramData.data, itemStyle: { color: '#8b5cf6' } }],
      tooltip: { trigger: 'axis', backgroundColor: '#1e293b', borderColor: '#475569' }
    })
  }
}

function updatePValueChart() {
  if (!store.comparisonSummary) return
  if (!pValueChart && pValueRef.value) pValueChart = echarts.init(pValueRef.value, 'dark')
  if (!pValueChart) return
  const items = store.comparisonSummary.pValues
  const colors = items.map((it: { p: number; sig: boolean; short: string }) => it.sig ? '#ef4444' : '#22c55e')
  pValueChart.setOption({
    backgroundColor: '#0f172a',
    grid: { top: 25, bottom: 50, left: 110, right: 30 },
    xAxis: {
      type: 'value', min: 0, max: 1, axisLabel: { color: '#94a3b8', fontSize: 10 },
      name: 'p 值', nameTextStyle: { color: '#94a3b8', fontSize: 10 }
    },
    yAxis: {
      type: 'category', data: items.map((it: { short: string }) => it.short),
      axisLabel: { color: '#cbd5e1', fontSize: 11, width: 100, overflow: 'truncate' },
      inverse: true
    },
    series: [
      {
        type: 'bar', data: items.map((it: { p: number }, i: number) => ({ value: it.p, itemStyle: { color: colors[i] } })),
        barWidth: 14, label: { show: true, position: 'right', formatter: '{c}', color: '#e2e8f0', fontSize: 10 }
      },
      {
        type: 'line',
        data: items.map(() => 0.05),
        markLine: {
          silent: true,
          symbol: 'none',
          lineStyle: { color: '#f59e0b', type: 'dashed', width: 1.5 },
          label: {
            formatter: 'α = 0.05 阈值',
            color: '#f59e0b',
            fontSize: 10,
            position: 'insideEndTop'
          },
          data: [{ xAxis: 0.05 }]
        },
        lineStyle: { opacity: 0 }, symbol: 'none'
      }
    ],
    tooltip: { trigger: 'axis', backgroundColor: '#1e293b', borderColor: '#475569' }
  }, true)
  pValueChart.resize()
}

function parseSamples(input: string): number[] {
  return input.split(',').map((s: string) => parseFloat(s.trim())).filter((n: number) => !isNaN(n))
}

function runTests() {
  const g1 = parseSamples(group1Input.value)
  const g2 = parseSamples(group2Input.value)
  if (g1.length > 1 && g2.length > 1) {
    store.runSelectedTests(g1, g2)
  }
}

function quickFill() {
  const g1: number[] = [], g2: number[] = []
  for (let i = 0; i < 30; i++) {
    g1.push(Math.round((5 + (Math.random() - 0.5) * 1.5) * 100) / 100)
    g2.push(Math.round((4.3 + (Math.random() - 0.5) * 1.2) * 100) / 100)
  }
  group1Input.value = g1.join(',')
  group2Input.value = g2.join(',')
}

function clearTests() {
  store.testResults.length = 0
}

onMounted(() => {
  initCharts()
  store.runSimulation()
  const g1 = parseSamples(group1Input.value)
  const g2 = parseSamples(group2Input.value)
  if (g1.length > 1 && g2.length > 1) store.runSelectedTests(g1, g2)
})
watch(() => store.result, () => updateCharts(), { deep: true })
watch(() => store.testResults, async () => {
  await nextTick()
  updatePValueChart()
}, { deep: true })
</script>
