import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export interface MCScenario {
  id: string
  name: string
  description: string
  params: Record<string, number>
  category: string
}

export interface MCResult {
  scenario: string
  iterations: number
  estimate: number
  trueValue?: number
  error?: number
  samples: number[]
  convergence: number[]
}

export interface HypTestResult {
  testId: string
  testName: string
  testType: string
  statistic: number
  statisticLabel: string
  pValue: number
  significant: boolean
  alpha: number
  df?: number
  ci?: [number, number]
  effectSize?: number
  effectSizeLabel?: string
  conclusion: string
  assumptions?: string[]
}

export interface TestMethod {
  id: string
  name: string
  shortName: string
  description: string
  category: '参数检验' | '非参数检验' | '重采样检验' | '分布检验'
  assumptions: string[]
}

export const TEST_METHODS: TestMethod[] = [
  {
    id: 'welch_t',
    name: 'Welch 独立样本 T 检验',
    shortName: 'T 检验',
    description: '检验两组独立样本均值是否存在显著差异，不假设方差齐性',
    category: '参数检验',
    assumptions: ['两组样本相互独立', '数据近似服从正态分布']
  },
  {
    id: 'mann_whitney_u',
    name: 'Mann-Whitney U 秩和检验',
    shortName: 'U 检验',
    description: '非参数检验，比较两组独立样本的分布位置是否相同，无需正态假设',
    category: '非参数检验',
    assumptions: ['两组样本相互独立', '观测值有序']
  },
  {
    id: 'ks_test',
    name: 'Kolmogorov-Smirnov 双样本检验',
    shortName: 'K-S 检验',
    description: '检验两组样本是否来自同一分布，对分布形状差异敏感',
    category: '分布检验',
    assumptions: ['两组样本相互独立', '观测值连续']
  },
  {
    id: 'f_test',
    name: 'F 方差齐性检验',
    shortName: 'F 检验',
    description: '检验两组独立样本的方差是否存在显著差异',
    category: '参数检验',
    assumptions: ['两组样本相互独立', '数据服从正态分布']
  },
  {
    id: 'bootstrap_diff',
    name: 'Bootstrap 均值差重采样检验',
    shortName: 'Bootstrap',
    description: '通过有放回重采样估计均值差的分布，计算经验 p 值，无需分布假设',
    category: '重采样检验',
    assumptions: ['两组样本相互独立']
  }
]

function normalRandom(): number {
  let u = 0, v = 0
  while (u === 0) u = Math.random()
  while (v === 0) v = Math.random()
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v)
}

function runMC(scenario: MCScenario, n: number): MCResult {
  const samples: number[] = []
  const convergence: number[] = []

  if (scenario.id === 'pi') {
    let inside = 0
    for (let i = 0; i < n; i++) {
      const x = Math.random() * 2 - 1, y = Math.random() * 2 - 1
      if (x * x + y * y <= 1) inside++
      samples.push(x * x + y * y <= 1 ? 1 : 0)
      convergence.push((inside / (i + 1)) * 4)
    }
    const estimate = (inside / n) * 4
    return { scenario: 'pi', iterations: n, estimate, trueValue: Math.PI, error: Math.abs(estimate - Math.PI), samples, convergence }
  }
  if (scenario.id === 'brownian') {
    let pos = 0
    const dt = scenario.params.dt || 0.01
    for (let i = 0; i < n; i++) { pos += normalRandom() * Math.sqrt(dt); samples.push(pos) }
    convergence.push(...samples.slice(0, 200))
    return { scenario: 'brownian', iterations: n, estimate: pos, samples, convergence }
  }
  if (scenario.id === 'option') {
    const { S0 = 100, K = 105, r = 0.05, sigma = 0.2, T = 1 } = scenario.params
    let payoffSum = 0
    for (let i = 0; i < n; i++) {
      const ST = S0 * Math.exp((r - 0.5 * sigma * sigma) * T + sigma * Math.sqrt(T) * normalRandom())
      const p = Math.max(ST - K, 0); payoffSum += p; samples.push(p)
      if ((i + 1) % 50 === 0) convergence.push((payoffSum / (i + 1)) * Math.exp(-r * T))
    }
    return { scenario: 'option', iterations: n, estimate: (payoffSum / n) * Math.exp(-r * T), samples, convergence }
  }
  if (scenario.id === 'random_walk') {
    let pos = 0
    for (let i = 0; i < n; i++) { pos += Math.random() > 0.5 ? 1 : -1; samples.push(pos) }
    convergence.push(...samples.slice(0, 200))
    return { scenario: 'random_walk', iterations: n, estimate: pos, samples, convergence }
  }
  if (scenario.id === 'diffusion') {
    const { D = 1, dt = 0.01 } = scenario.params
    let x = 0, y = 0
    for (let i = 0; i < n; i++) {
      x += normalRandom() * Math.sqrt(2 * D * dt); y += normalRandom() * Math.sqrt(2 * D * dt)
      samples.push(Math.sqrt(x * x + y * y))
    }
    convergence.push(...samples.slice(0, 200))
    return { scenario: 'diffusion', iterations: n, estimate: Math.sqrt(x * x + y * y), samples, convergence }
  }
  const { p = 0.45, bankroll = 50, goal = 100 } = scenario.params
  let ruinCount = 0
  for (let i = 0; i < n; i++) {
    let money = bankroll
    let steps = 0
    while (money > 0 && money < goal && steps < 10000) { money += Math.random() < p ? 1 : -1; steps++ }
    if (money <= 0) ruinCount++
    samples.push(money <= 0 ? 0 : 1)
    convergence.push(ruinCount / (i + 1))
  }
  return { scenario: 'gambler', iterations: n, estimate: ruinCount / n, samples, convergence }
}

export const SCENARIOS: MCScenario[] = [
  { id: 'pi', name: '圆周率π估算', description: '随机投点估算π值，观察收敛过程', params: {}, category: '基础' },
  { id: 'brownian', name: '布朗运动模拟', description: '粒子热运动随机路径模拟', params: { dt: 0.01 }, category: '物理' },
  { id: 'option', name: '欧式期权定价', description: 'Black-Scholes期权价格蒙特卡洛估算', params: { S0: 100, K: 105, r: 0.05, sigma: 0.2, T: 1 }, category: '金融' },
  { id: 'random_walk', name: '随机游走', description: '一维离散随机游走轨迹模拟', params: {}, category: '基础' },
  { id: 'diffusion', name: '粒子扩散', description: '二维粒子随机扩散位移分析', params: { D: 1, dt: 0.01 }, category: '物理' },
  { id: 'gambler', name: '赌徒破产', description: '不利赌局下资金耗尽概率估算', params: { p: 0.45, bankroll: 50, goal: 100 }, category: '概率' }
]

function mean(arr: number[]): number {
  return arr.reduce((a, b) => a + b, 0) / arr.length
}

function variance(arr: number[], ddof = 1): number {
  const m = mean(arr)
  return arr.reduce((s, x) => s + (x - m) ** 2, 0) / (arr.length - ddof)
}

function std(arr: number[], ddof = 1): number {
  return Math.sqrt(variance(arr, ddof))
}

function erf(x: number): number {
  const sign = x < 0 ? -1 : 1
  x = Math.abs(x)
  const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741
  const a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911
  const t = 1 / (1 + p * x)
  const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x)
  return sign * y
}

function normalCDF(x: number): number {
  return 0.5 * (1 + erf(x / Math.sqrt(2)))
}

function tCDFApprox(t: number, df: number): number {
  if (df <= 0) return 0.5
  const x = df / (df + t * t)
  const z = 0.5 * (1 - Math.sign(t) * Math.sqrt(1 - x) * hypergeom(0.5, 0.5, df / 2 + 0.5, 1 - x))
  return t >= 0 ? 1 - z : z
}

function hypergeom(a: number, b: number, c: number, z: number): number {
  let sum = 1
  let term = 1
  for (let n = 0; n < 100; n++) {
    term *= (a + n) * (b + n) / ((c + n) * (n + 1)) * z
    if (Math.abs(term) < 1e-12) break
    sum += term
  }
  return sum
}

function betacf(x: number, a: number, b: number): number {
  const MAXIT = 200
  const EPS = 3e-7
  const qab = a + b
  const qap = a + 1
  const qam = a - 1
  let c = 1
  let d = 1 - qab * x / qap
  if (Math.abs(d) < EPS) d = EPS
  d = 1 / d
  let h = d
  for (let m = 1; m <= MAXIT; m++) {
    const m2 = 2 * m
    let aa = m * (b - m) * x / ((qam + m2) * (a + m2))
    d = 1 + aa * d
    if (Math.abs(d) < EPS) d = EPS
    c = 1 + aa / c
    if (Math.abs(c) < EPS) c = EPS
    d = 1 / d
    h *= d * c
    aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2))
    d = 1 + aa * d
    if (Math.abs(d) < EPS) d = EPS
    c = 1 + aa / c
    if (Math.abs(c) < EPS) c = EPS
    d = 1 / d
    const del = d * c
    h *= del
    if (Math.abs(del - 1) < EPS) break
  }
  return h
}

function betai(a: number, b: number, x: number): number {
  if (x <= 0) return 0
  if (x >= 1) return 1
  const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x))
  return x < (a + 1) / (a + b + 2) ? bt * betacf(x, a, b) / a : 1 - bt * betacf(1 - x, b, a) / b
}

function lgamma(x: number): number {
  const cof = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5]
  let y = x, tmp = x + 5.5
  tmp -= (x + 0.5) * Math.log(tmp)
  let ser = 1.000000000190015
  for (let j = 0; j < 6; j++) ser += cof[j] / ++y
  return -tmp + Math.log(2.5066282746310005 * ser / x)
}

function fCDFApprox(f: number, df1: number, df2: number): number {
  if (f <= 0) return 0
  const x = (df1 * f) / (df1 * f + df2)
  return betai(df1 / 2, df2 / 2, x)
}

function ksCDFApprox(lambda: number): number {
  if (lambda <= 0) return 0
  if (lambda >= 10) return 1
  let sum = 0
  for (let k = 1; k <= 100; k++) {
    const term = 2 * Math.pow(-1, k + 1) * Math.exp(-2 * k * k * lambda * lambda)
    sum += term
    if (Math.abs(term) < 1e-12) break
  }
  return Math.max(0, Math.min(1, sum))
}

function welchTTest(g1: number[], g2: number[], alpha = 0.05): HypTestResult {
  const n1 = g1.length, n2 = g2.length
  const m1 = mean(g1), m2 = mean(g2)
  const v1 = variance(g1), v2 = variance(g2)
  const se = Math.sqrt(v1 / n1 + v2 / n2)
  const t = (m1 - m2) / se
  const dfNum = (v1 / n1 + v2 / n2) ** 2
  const dfDen = (v1 / n1) ** 2 / (n1 - 1) + (v2 / n2) ** 2 / (n2 - 1)
  const df = Math.round(dfNum / dfDen)
  const pValue = 2 * (1 - tCDFApprox(Math.abs(t), df))
  const tcrit = Math.abs(df >= 30 ? 1.96 : (df === 1 ? 12.706 : 2 + (1.96 - 2) / 29 * Math.min(29, df - 1)))
  const ci: [number, number] = [m1 - m2 - tcrit * se, m1 - m2 + tcrit * se]
  const sPooled = Math.sqrt(((n1 - 1) * v1 + (n2 - 1) * v2) / (n1 + n2 - 2))
  const d = (m1 - m2) / sPooled
  return {
    testId: 'welch_t',
    testName: TEST_METHODS.find(m => m.id === 'welch_t')!.name,
    testType: TEST_METHODS.find(m => m.id === 'welch_t')!.category,
    statistic: Math.round(t * 1000) / 1000,
    statisticLabel: 't',
    pValue: Math.max(0, Math.min(1, Math.round(pValue * 10000) / 10000)),
    significant: pValue < alpha,
    alpha,
    df,
    ci: [Math.round(ci[0] * 1000) / 1000, Math.round(ci[1] * 1000) / 1000],
    effectSize: Math.round(d * 1000) / 1000,
    effectSizeLabel: "Cohen's d",
    conclusion: pValue < alpha ? `拒绝 H₀：两组均值存在显著差异（p < ${alpha}）` : `不拒绝 H₀：未发现两组均值存在显著差异（p ≥ ${alpha}）`,
    assumptions: TEST_METHODS.find(m => m.id === 'welch_t')!.assumptions
  }
}

function mannWhitneyUTest(g1: number[], g2: number[], alpha = 0.05): HypTestResult {
  const combined = [...g1, ...g2]
  const ranks = new Map<number, number>()
  const sorted = [...combined].sort((a, b) => a - b)
  let i = 0
  while (i < sorted.length) {
    let j = i
    while (j < sorted.length && sorted[j] === sorted[i]) j++
    const avgRank = (i + 1 + j) / 2
    ranks.set(sorted[i], avgRank)
    i = j
  }
  const r1 = g1.reduce((s, x) => s + (ranks.get(x) || 0), 0)
  const r2 = g2.reduce((s, x) => s + (ranks.get(x) || 0), 0)
  const n1 = g1.length, n2 = g2.length
  const u1 = r1 - n1 * (n1 + 1) / 2
  const u2 = r2 - n2 * (n2 + 1) / 2
  const U = Math.min(u1, u2)
  const mu = n1 * n2 / 2
  const sigmaU = Math.sqrt(n1 * n2 * (n1 + n2 + 1) / 12)
  const z = (U - mu + 0.5) / sigmaU
  const pValue = 2 * (1 - normalCDF(Math.abs(z)))
  const r = Math.abs(z) / Math.sqrt(n1 + n2)
  return {
    testId: 'mann_whitney_u',
    testName: TEST_METHODS.find(m => m.id === 'mann_whitney_u')!.name,
    testType: TEST_METHODS.find(m => m.id === 'mann_whitney_u')!.category,
    statistic: Math.round(U * 1000) / 1000,
    statisticLabel: 'U',
    pValue: Math.max(0, Math.min(1, Math.round(pValue * 10000) / 10000)),
    significant: pValue < alpha,
    alpha,
    effectSize: Math.round(r * 1000) / 1000,
    effectSizeLabel: "r (秩相关)",
    conclusion: pValue < alpha ? `拒绝 H₀：两组分布位置存在显著差异（p < ${alpha}）` : `不拒绝 H₀：未发现两组分布位置存在显著差异（p ≥ ${alpha}）`,
    assumptions: TEST_METHODS.find(m => m.id === 'mann_whitney_u')!.assumptions
  }
}

function ksTwoSampleTest(g1: number[], g2: number[], alpha = 0.05): HypTestResult {
  const s1 = [...g1].sort((a, b) => a - b)
  const s2 = [...g2].sort((a, b) => a - b)
  const n1 = s1.length, n2 = s2.length
  let D = 0
  let i = 0, j = 0
  while (i < n1 && j < n2) {
    if (s1[i] <= s2[j]) {
      const edf1 = (i + 1) / n1
      const edf2 = j / n2
      D = Math.max(D, Math.abs(edf1 - edf2))
      i++
    } else {
      const edf1 = i / n1
      const edf2 = (j + 1) / n2
      D = Math.max(D, Math.abs(edf1 - edf2))
      j++
    }
  }
  while (i < n1) { D = Math.max(D, Math.abs((i + 1) / n1 - 1)); i++ }
  while (j < n2) { D = Math.max(D, Math.abs(1 - (j + 1) / n2)); j++ }
  const n = (n1 * n2) / (n1 + n2)
  const lambda = (Math.sqrt(n) + 0.12 + 0.11 / Math.sqrt(n)) * D
  const pValue = 1 - ksCDFApprox(lambda)
  return {
    testId: 'ks_test',
    testName: TEST_METHODS.find(m => m.id === 'ks_test')!.name,
    testType: TEST_METHODS.find(m => m.id === 'ks_test')!.category,
    statistic: Math.round(D * 1000) / 1000,
    statisticLabel: 'D',
    pValue: Math.max(0, Math.min(1, Math.round(pValue * 10000) / 10000)),
    significant: pValue < alpha,
    alpha,
    effectSize: Math.round(D * 1000) / 1000,
    effectSizeLabel: 'D (最大偏差)',
    conclusion: pValue < alpha ? `拒绝 H₀：两组样本来自不同分布（p < ${alpha}）` : `不拒绝 H₀：未发现两组分布存在显著差异（p ≥ ${alpha}）`,
    assumptions: TEST_METHODS.find(m => m.id === 'ks_test')!.assumptions
  }
}

function fVarianceTest(g1: number[], g2: number[], alpha = 0.05): HypTestResult {
  const v1 = variance(g1), v2 = variance(g2)
  const n1 = g1.length, n2 = g2.length
  const df1 = n1 - 1, df2 = n2 - 1
  const F = v1 / v2
  const pUpper = 1 - fCDFApprox(Math.max(F, 1 / F), v1 >= v2 ? df1 : df2, v1 >= v2 ? df2 : df1)
  const pValue = 2 * pUpper
  const ratio = v1 / v2
  return {
    testId: 'f_test',
    testName: TEST_METHODS.find(m => m.id === 'f_test')!.name,
    testType: TEST_METHODS.find(m => m.id === 'f_test')!.category,
    statistic: Math.round(F * 1000) / 1000,
    statisticLabel: 'F',
    pValue: Math.max(0, Math.min(1, Math.round(pValue * 10000) / 10000)),
    significant: pValue < alpha,
    alpha,
    df: undefined,
    effectSize: Math.round(ratio * 1000) / 1000,
    effectSizeLabel: '方差比 (s1²/s2²)',
    conclusion: pValue < alpha ? `拒绝 H₀：两组方差存在显著差异（p < ${alpha}）` : `不拒绝 H₀：未发现两组方差存在显著差异（p ≥ ${alpha}）`,
    assumptions: TEST_METHODS.find(m => m.id === 'f_test')!.assumptions
  }
}

function bootstrapDiffTest(g1: number[], g2: number[], alpha = 0.05, nBoot = 5000): HypTestResult {
  const m1 = mean(g1), m2 = mean(g2)
  const observedDiff = m1 - m2
  const n1 = g1.length, n2 = g2.length
  const combined = [...g1.map(x => x - m1 + (m1 + m2) / 2), ...g2.map(x => x - m2 + (m1 + m2) / 2)]
  let extremeCount = 0
  const bootDiffs: number[] = []
  for (let b = 0; b < nBoot; b++) {
    const s1: number[] = [], s2: number[] = []
    for (let k = 0; k < n1; k++) s1.push(combined[Math.floor(Math.random() * combined.length)])
    for (let k = 0; k < n2; k++) s2.push(combined[Math.floor(Math.random() * combined.length)])
    const d = mean(s1) - mean(s2)
    bootDiffs.push(d)
    if (Math.abs(d) >= Math.abs(observedDiff)) extremeCount++
  }
  const pValue = extremeCount / nBoot
  bootDiffs.sort((a, b) => a - b)
  const ciLow = bootDiffs[Math.floor(nBoot * alpha / 2)]
  const ciHigh = bootDiffs[Math.floor(nBoot * (1 - alpha / 2))]
  const sPooled = Math.sqrt(((n1 - 1) * variance(g1) + (n2 - 1) * variance(g2)) / (n1 + n2 - 2))
  const d = observedDiff / sPooled
  return {
    testId: 'bootstrap_diff',
    testName: TEST_METHODS.find(m => m.id === 'bootstrap_diff')!.name,
    testType: TEST_METHODS.find(m => m.id === 'bootstrap_diff')!.category,
    statistic: Math.round(observedDiff * 1000) / 1000,
    statisticLabel: 'Δ均值',
    pValue: Math.max(0, Math.min(1, Math.round(pValue * 10000) / 10000)),
    significant: pValue < alpha,
    alpha,
    ci: [Math.round((observedDiff + ciLow) * 1000) / 1000, Math.round((observedDiff + ciHigh) * 1000) / 1000],
    effectSize: Math.round(d * 1000) / 1000,
    effectSizeLabel: "Cohen's d (近似)",
    conclusion: pValue < alpha ? `拒绝 H₀：重采样经验 p 值表明均值差显著（p < ${alpha}）` : `不拒绝 H₀：重采样未发现均值差显著（p ≥ ${alpha}）`,
    assumptions: TEST_METHODS.find(m => m.id === 'bootstrap_diff')!.assumptions
  }
}

export const useMCStore = defineStore('mc', () => {
  const currentScenario = ref<MCScenario>(SCENARIOS[0])
  const iterations = ref(1000)
  const result = ref<MCResult | null>(null)
  const testResults = ref<HypTestResult[]>([])
  const selectedTestIds = ref<string[]>(['welch_t'])
  const isRunning = ref(false)
  const isTestRunning = ref(false)

  function runSimulation() {
    isRunning.value = true
    setTimeout(() => { result.value = runMC(currentScenario.value, iterations.value); isRunning.value = false }, 10)
  }

  function toggleTest(testId: string) {
    const idx = selectedTestIds.value.indexOf(testId)
    if (idx >= 0) {
      if (selectedTestIds.value.length > 1) selectedTestIds.value.splice(idx, 1)
    } else {
      selectedTestIds.value.push(testId)
    }
  }

  function runSelectedTests(g1: number[], g2: number[]) {
    if (g1.length < 2 || g2.length < 2) return
    isTestRunning.value = true
    setTimeout(() => {
      const results: HypTestResult[] = []
      for (const id of selectedTestIds.value) {
        try {
          if (id === 'welch_t') results.push(welchTTest(g1, g2))
          else if (id === 'mann_whitney_u') results.push(mannWhitneyUTest(g1, g2))
          else if (id === 'ks_test') results.push(ksTwoSampleTest(g1, g2))
          else if (id === 'f_test') results.push(fVarianceTest(g1, g2))
          else if (id === 'bootstrap_diff') results.push(bootstrapDiffTest(g1, g2))
        } catch (e) {
          console.error('Test error:', id, e)
        }
      }
      testResults.value = results
      isTestRunning.value = false
    }, 30)
  }

  function setScenario(s: MCScenario) { currentScenario.value = s; result.value = null }

  const convergenceData = computed(() => {
    if (!result.value) return [] as [number, number][]
    return result.value.convergence.slice(0, 200).map((v: number, i: number): [number, number] => [i, Math.round(v * 100000) / 100000])
  })

  const histogramData = computed(() => {
    if (!result.value) return { xAxis: [] as number[], data: [] as number[] }
    const s = result.value.samples.slice(0, 1000)
    const mn = Math.min(...s), mx = Math.max(...s)
    const bins = 20, bs = (mx - mn) / bins || 1
    const counts = new Array(bins).fill(0)
    s.forEach((v: number) => { counts[Math.min(bins - 1, Math.floor((v - mn) / bs))]++ })
    return { xAxis: Array.from({ length: bins }, (_, i) => Math.round((mn + i * bs) * 100) / 100), data: counts }
  })

  const comparisonSummary = computed(() => {
    if (testResults.value.length === 0) return null
    const sigCount = testResults.value.filter((r: HypTestResult) => r.significant).length
    const totalCount = testResults.value.length
    const allAgree = sigCount === 0 || sigCount === totalCount
    const consensus = sigCount > totalCount / 2
    return {
      sigCount,
      totalCount,
      allAgree,
      consensus,
      majorityConclusion: consensus ? '多数检验认为存在显著差异' : '多数检验认为不存在显著差异',
      conflicting: !allAgree,
      pValues: testResults.value.map((r: HypTestResult) => ({ name: r.testName.split(' ')[0].replace('检验', ''), p: r.pValue, sig: r.significant, short: TEST_METHODS.find((m: TestMethod) => m.id === r.testId)?.shortName || r.testId }))
    }
  })

  return {
    currentScenario, iterations, result, testResults, selectedTestIds,
    isRunning, isTestRunning, convergenceData, histogramData, comparisonSummary,
    runSimulation, toggleTest, runSelectedTests, setScenario
  }
})
