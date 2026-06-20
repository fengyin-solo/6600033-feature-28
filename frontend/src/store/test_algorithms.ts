// 检验算法测试 - 与 R/Python scipy 标准结果对比
// 运行: cd frontend && npx tsx src/store/test_algorithms.ts (如果有 tsx)
// 或直接作为参考说明

// ============ 辅助函数 ============
function mean(arr: number[]): number {
  return arr.reduce((a, b) => a + b, 0) / arr.length
}
function variance(arr: number[], ddof = 1): number {
  const m = mean(arr)
  return arr.reduce((s, x) => s + (x - m) ** 2, 0) / (arr.length - ddof)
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
function normalPDF(x: number): number {
  return Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI)
}

// ============ 精确的 t 分布 CDF（Hill 1970 算法） ============
function tCDF(t: number, df: number): number {
  if (df <= 0) return 0.5
  if (t === 0) return 0.5
  // 当 df >= 30 时可用正态近似，但用更精确算法
  const x = df / (df + t * t)
  // 使用正则化不完全 Beta 函数 I_x(a, b)
  // P(T <= t) = 0.5 * (1 + sign(t) * (1 - I_{df/(df+t^2)}(df/2, 1/2)))
  const ib = betai(df / 2, 0.5, x)
  const p = 0.5 * (1 + Math.sign(t) * (1 - ib))
  return Math.max(0, Math.min(1, p))
}

// ============ lgamma (log gamma) - 更精确版本 ============
function lgamma(x: number): number {
  // Lanczos 近似
  const g = 7
  const c = [
    0.99999999999980993,
    676.5203681218851,
    -1259.1392167224028,
    771.32342877765313,
    -176.61502916214059,
    12.507343278686905,
    -0.13857109526572012,
    9.9843695780195716e-6,
    1.5056327351493116e-7
  ]
  if (x < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgamma(1 - x)
  }
  x -= 1
  let a = c[0]
  const t = x + g + 0.5
  for (let i = 1; i < g + 2; i++) {
    a += c[i] / (x + i)
  }
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a)
}

// ============ 更精确的不完全 Beta 函数（betai） ============
function betacf(x: number, a: number, b: number): number {
  const MAXIT = 1000
  const EPS = 3e-14
  const FPMIN = 1e-300
  const qab = a + b
  const qap = a + 1
  const qam = a - 1
  let c = 1
  let d = 1 - qab * x / qap
  if (Math.abs(d) < FPMIN) d = FPMIN
  d = 1 / d
  let h = d
  for (let m = 1; m <= MAXIT; m++) {
    const m2 = 2 * m
    let aa = m * (b - m) * x / ((qam + m2) * (a + m2))
    d = 1 + aa * d
    if (Math.abs(d) < FPMIN) d = FPMIN
    c = 1 + aa / c
    if (Math.abs(c) < FPMIN) c = FPMIN
    d = 1 / d
    h *= d * c
    aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2))
    d = 1 + aa * d
    if (Math.abs(d) < FPMIN) d = FPMIN
    c = 1 + aa / c
    if (Math.abs(c) < FPMIN) c = FPMIN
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

// ============ F 分布 CDF ============
function fCDF(f: number, df1: number, df2: number): number {
  if (f <= 0) return 0
  const x = (df1 * f) / (df1 * f + df2)
  return betai(df1 / 2, df2 / 2, x)
}

// ============ K-S 检验 p 值（更精确） ============
function ksTwoSidedP(n: number, D: number): number {
  // 当 n*D^2 较小时用精确公式，否则用渐近
  const lambda = (Math.sqrt(n) + 0.12 + 0.11 / Math.sqrt(n)) * D
  if (lambda < 0.27) return 1
  // Kolmogorov 分布: P(D_n <= d) = K(lambda) = sum_{k=-inf}^{inf} (-1)^k exp(-2k^2 lambda^2)
  let K = 0
  for (let k = -100; k <= 100; k++) {
    if (k === 0) continue
    K += Math.pow(-1, k + 1) * Math.exp(-2 * k * k * lambda * lambda)
  }
  K = 1 - 2 * K
  const p = 1 - Math.max(0, Math.min(1, K))
  return Math.max(0, Math.min(1, p))
}

// ============ Welch T 检验 ============
function welchTTest(g1: number[], g2: number[], alpha = 0.05) {
  const n1 = g1.length, n2 = g2.length
  const m1 = mean(g1), m2 = mean(g2)
  const v1 = variance(g1), v2 = variance(g2)
  const se = Math.sqrt(v1 / n1 + v2 / n2)
  const t = (m1 - m2) / se
  const dfNum = (v1 / n1 + v2 / n2) ** 2
  const dfDen = (v1 / n1) ** 2 / (n1 - 1) + (v2 / n2) ** 2 / (n2 - 1)
  const df = dfNum / dfDen
  // 双尾 p 值
  const pValue = 2 * (1 - tCDF(Math.abs(t), df))
  // 置信区间 - 用逆 t 分布近似
  function tInv(p: number, df: number): number {
    // 简单牛顿法求解 tCDF(t) = p
    if (p <= 0) return -Infinity
    if (p >= 1) return Infinity
    let t = 0
    if (p < 0.5) {
      t = -1
      while (tCDF(t, df) > p) t *= 2
    } else {
      t = 1
      while (tCDF(t, df) < p) t *= 2
    }
    // 二分法
    let lo = p < 0.5 ? t : 0
    let hi = p < 0.5 ? 0 : t
    for (let i = 0; i < 100; i++) {
      const mid = (lo + hi) / 2
      if (tCDF(mid, df) < p) lo = mid; else hi = mid
    }
    return (lo + hi) / 2
  }
  const tcrit = Math.abs(tInv(alpha / 2, df))
  const ci: [number, number] = [m1 - m2 - tcrit * se, m1 - m2 + tcrit * se]
  const sPooled = Math.sqrt(((n1 - 1) * v1 + (n2 - 1) * v2) / (n1 + n2 - 2))
  const d = (m1 - m2) / sPooled
  return { t, df, pValue, ci, d, m1, m2, v1, v2, se }
}

// ============ Mann-Whitney U 检验（带结校正） ============
function mannWhitneyUTest(g1: number[], g2: number[], alpha = 0.05) {
  const combined = [...g1, ...g2]
  const sorted = [...combined].sort((a, b) => a - b)
  // 排秩，处理结
  const ranks: number[] = new Array(combined.length)
  let i = 0
  while (i < sorted.length) {
    let j = i
    while (j < sorted.length && sorted[j] === sorted[i]) j++
    const avgRank = (i + 1 + j) / 2
    for (let k = i; k < j; k++) ranks[k] = avgRank
    i = j
  }
  // 将秩映射回原数组
  const valToRanks = new Map<number, number[]>()
  for (let k = 0; k < sorted.length; k++) {
    if (!valToRanks.has(sorted[k])) valToRanks.set(sorted[k], [])
    valToRanks.get(sorted[k])!.push(ranks[k])
  }
  const used = new Map<number, number>()
  function getRank(val: number): number {
    const list = valToRanks.get(val)!
    const idx = used.get(val) || 0
    used.set(val, idx + 1)
    return list[idx % list.length]
  }
  const n1 = g1.length, n2 = g2.length
  const r1 = g1.reduce((s, x) => s + getRank(x), 0)
  used.clear()
  g2.forEach(x => getRank(x))
  const u1 = r1 - n1 * (n1 + 1) / 2
  const u2 = n1 * n2 - u1
  const U = Math.min(u1, u2)
  const mu = n1 * n2 / 2
  // 结校正
  let tieSum = 0
  valToRanks.forEach(list => {
    const t = list.length
    if (t > 1) tieSum += t * (t * t - 1)
  })
  const N = n1 + n2
  const sigmaU = Math.sqrt((n1 * n2 / 12) * ((N + 1) - tieSum / (N * (N - 1))))
  // 连续性修正
  const z = (U - mu + (U < mu ? 0.5 : U > mu ? -0.5 : 0)) / (sigmaU || 1)
  const pValue = 2 * (1 - normalCDF(Math.abs(z)))
  const r = Math.abs(z) / Math.sqrt(N)
  return { U: Math.min(u1, u2), U1: u1, U2: u2, z, pValue, r, mu, sigmaU }
}

// ============ K-S 双样本检验 ============
function ksTwoSampleTest(g1: number[], g2: number[], alpha = 0.05) {
  const s1 = [...g1].sort((a, b) => a - b)
  const s2 = [...g2].sort((a, b) => a - b)
  const n1 = s1.length, n2 = s2.length
  let D = 0
  let i = 0, j = 0
  while (i < n1 && j < n2) {
    if (s1[i] <= s2[j]) {
      D = Math.max(D, Math.abs((i + 1) / n1 - j / n2))
      i++
    } else {
      D = Math.max(D, Math.abs(i / n1 - (j + 1) / n2))
      j++
    }
  }
  while (i < n1) { D = Math.max(D, Math.abs((i + 1) / n1 - 1)); i++ }
  while (j < n2) { D = Math.max(D, Math.abs(1 - (j + 1) / n2)); j++ }
  const n = (n1 * n2) / (n1 + n2)
  const pValue = ksTwoSidedP(n, D)
  return { D, pValue }
}

// ============ F 检验（方差齐性） ============
function fVarianceTest(g1: number[], g2: number[], alpha = 0.05) {
  const v1 = variance(g1), v2 = variance(g2)
  const n1 = g1.length, n2 = g2.length
  const df1 = n1 - 1, df2 = n2 - 1
  const F = v1 / v2
  // 双尾 p 值
  const pUpper = 1 - fCDF(Math.max(F, 1 / F), v1 >= v2 ? df1 : df2, v1 >= v2 ? df2 : df1)
  const pValue = Math.min(1, 2 * pUpper)
  return { F, df1, df2, pValue, v1, v2 }
}

// ============ 置换检验（Permutation Test，比 Bootstrap 更准确用于假设检验） ============
function permutationTest(g1: number[], g2: number[], alpha = 0.05, nPerm = 10000) {
  const m1 = mean(g1), m2 = mean(g2)
  const observedDiff = Math.abs(m1 - m2)
  const combined = [...g1, ...g2]
  const n1 = g1.length
  let extremeCount = 0
  for (let p = 0; p < nPerm; p++) {
    // Fisher-Yates 洗牌
    const arr = [...combined]
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]]
    }
    const permMean1 = mean(arr.slice(0, n1))
    const permMean2 = mean(arr.slice(n1))
    if (Math.abs(permMean1 - permMean2) >= observedDiff) extremeCount++
  }
  const pValue = (extremeCount + 1) / (nPerm + 1) // +1 保守估计
  return { observedDiff, pValue, extremeCount }
}

// ============ Bootstrap 检验（修正版：置换原则） ============
// 注意：原始"Bootstrap检验"实现有问题。对于零假设检验应使用置换检验(Permutation)
// 这里保留 Bootstrap 名称，但使用正确的置换检验逻辑，并附带 Bootstrap CI
function bootstrapDiffTest(g1: number[], g2: number[], alpha = 0.05, nBoot = 10000) {
  // 用置换检验计算 p 值（更准确）
  const perm = permutationTest(g1, g2, alpha, nBoot)
  // Bootstrap CI for mean difference
  const n1 = g1.length, n2 = g2.length
  const m1 = mean(g1), m2 = mean(g2)
  const observedDiff = m1 - m2
  const bootDiffs: number[] = []
  for (let b = 0; b < nBoot; b++) {
    const s1: number[] = [], s2: number[] = []
    for (let k = 0; k < n1; k++) s1.push(g1[Math.floor(Math.random() * n1)])
    for (let k = 0; k < n2; k++) s2.push(g2[Math.floor(Math.random() * n2)])
    bootDiffs.push(mean(s1) - mean(s2))
  }
  bootDiffs.sort((a, b) => a - b)
  const ci: [number, number] = [
    bootDiffs[Math.floor(nBoot * alpha / 2)],
    bootDiffs[Math.floor(nBoot * (1 - alpha / 2))]
  ]
  const v1 = variance(g1), v2 = variance(g2)
  const sPooled = Math.sqrt(((n1 - 1) * v1 + (n2 - 1) * v2) / (n1 + n2 - 2))
  const d = observedDiff / sPooled
  return {
    observedDiff,
    pValue: perm.pValue,
    ci,
    d,
    extremeCount: perm.extremeCount
  }
}

// ============ 测试用例 ============
console.log('========== 检验算法正确性验证 ==========\n')

// 测试 1: 相同样本（所有检验应该都不显著，p > 0.05）
console.log('【测试1】相同样本 - 所有检验 p 值应 > 0.05')
const sameA = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
const sameB = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
console.log('  Welch T:', welchTTest(sameA, sameB))
console.log('  Mann-Whitney U:', mannWhitneyUTest(sameA, sameB))
console.log('  K-S:', ksTwoSampleTest(sameA, sameB))
console.log('  F:', fVarianceTest(sameA, sameB))
console.log('  Bootstrap/Perm:', bootstrapDiffTest(sameA, sameB))
console.log()

// 测试 2: 差异显著样本（均值差异大，正态数据）
console.log('【测试2】显著差异样本 - T/U/K-S/Bootstrap p 值应 < 0.05, F 可能不显著')
const diffA = [10.1, 10.5, 9.8, 10.3, 9.9, 10.2, 10.0, 10.4, 10.1, 9.7, 10.3, 10.0, 9.9, 10.2, 10.1]
const diffB = [8.1, 8.5, 7.8, 8.3, 7.9, 8.2, 8.0, 8.4, 8.1, 7.7, 8.3, 8.0, 7.9, 8.2, 8.1]
console.log('  Welch T:', welchTTest(diffA, diffB))
console.log('  Mann-Whitney U:', mannWhitneyUTest(diffA, diffB))
console.log('  K-S:', ksTwoSampleTest(diffA, diffB))
console.log('  F:', fVarianceTest(diffA, diffB))
console.log('  Bootstrap/Perm:', bootstrapDiffTest(diffA, diffB))
console.log()

// 测试 3: 方差极端差异（均值相同，方差差异大）
console.log('【测试3】方差极端样本 - F 检验 p 值应 < 0.05, T 检验不显著')
const varA = [5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5]
const varB = [0, 10, 0, 10, 0, 10, 0, 10, 0, 10, 0, 10, 0, 10, 0, 10, 0, 10, 0, 10]
console.log('  Welch T:', welchTTest(varA, varB))
console.log('  Mann-Whitney U:', mannWhitneyUTest(varA, varB))
console.log('  K-S:', ksTwoSampleTest(varA, varB))
console.log('  F:', fVarianceTest(varA, varB))
console.log('  Bootstrap/Perm:', bootstrapDiffTest(varA, varB))
console.log()

// 测试 4: 与 R 参考值对比
console.log('【测试4】t 分布 CDF 精度验证 (参考 R: pt(2, 10) = 0.9633038)')
console.log('  tCDF(2, 10) =', tCDF(2, 10), '≈ 0.9633')
console.log('  tCDF(0, 10) =', tCDF(0, 10), '≈ 0.5')
console.log('  tCDF(-2, 10) =', tCDF(-2, 10), '≈ 0.0367')
console.log()
console.log('【测试5】F 分布 CDF 精度验证 (参考 R: pf(2, 10, 10) = 0.7548799)')
console.log('  fCDF(2, 10, 10) =', fCDF(2, 10, 10), '≈ 0.7549')
console.log('  fCDF(1, 10, 10) =', fCDF(1, 10, 10), '≈ 0.5')

export {
  welchTTest, mannWhitneyUTest, ksTwoSampleTest, fVarianceTest,
  bootstrapDiffTest, permutationTest, tCDF, fCDF, normalCDF,
  betai, lgamma, mean, variance
}
