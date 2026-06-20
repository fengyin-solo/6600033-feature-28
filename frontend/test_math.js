function lgamma(x) {
  const g = 7
  const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7]
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgamma(1 - x)
  x -= 1
  let a = c[0]
  const t = x + g + 0.5
  for (let i = 1; i < g + 2; i++) a += c[i] / (x + i)
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a)
}

function betacf(x, a, b) {
  const MAXIT = 1000, EPS = 3e-14, FPMIN = 1e-300
  const qab = a + b, qap = a + 1, qam = a - 1
  let c = 1, d = 1 - qab * x / qap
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

function betai(a, b, x) {
  if (x <= 0) return 0
  if (x >= 1) return 1
  const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x))
  return x < (a + 1) / (a + b + 2) ? bt * betacf(x, a, b) / a : 1 - bt * betacf(1 - x, b, a) / b
}

function erf(x) {
  const sign = x < 0 ? -1 : 1
  x = Math.abs(x)
  const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741
  const a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911
  const t = 1 / (1 + p * x)
  const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x)
  return sign * y
}
function normalCDF(x) { return 0.5 * (1 + erf(x / Math.sqrt(2))) }

function tCDF(t, df) {
  if (df <= 0) return 0.5
  if (t === 0) return 0.5
  const x = df / (df + t * t)
  const ib = betai(df / 2, 0.5, x)
  return Math.max(0, Math.min(1, 0.5 * (1 + Math.sign(t) * (1 - ib))))
}

function fCDF(f, df1, df2) {
  if (f <= 0) return 0
  const x = (df1 * f) / (df1 * f + df2)
  return betai(df1 / 2, df2 / 2, x)
}

function mean(arr) { return arr.reduce((a, b) => a + b, 0) / arr.length }
function variance(arr, ddof = 1) {
  const m = mean(arr)
  return arr.reduce((s, x) => s + (x - m) ** 2, 0) / (arr.length - ddof)
}

console.log('lgamma(1)=', lgamma(1).toFixed(10), '期望=0')
console.log('lgamma(2)=', lgamma(2).toFixed(10), '期望=0')
console.log('lgamma(5)=', lgamma(5).toFixed(10), '期望=ln(24)=', Math.log(24))
console.log('betai(1,1,0.5)=', betai(1,1,0.5).toFixed(10), '期望=0.5')
console.log('betai(2,2,0.5)=', betai(2,2,0.5).toFixed(10), '期望=0.5')
console.log('tCDF(2, 10)=', tCDF(2, 10).toFixed(6), '期望≈0.963304')
console.log('tCDF(0, 10)=', tCDF(0, 10).toFixed(6), '期望=0.5')
console.log('tCDF(-2, 10)=', tCDF(-2, 10).toFixed(6), '期望≈0.036696')
console.log('tCDF(3, 20)=', tCDF(3, 20).toFixed(6), '期望≈0.996456')
console.log('fCDF(2, 10, 10)=', fCDF(2, 10, 10).toFixed(6), '期望≈0.754880')
console.log('fCDF(1, 10, 10)=', fCDF(1, 10, 10).toFixed(6), '期望=0.5')
console.log('fCDF(3, 5, 8)=', fCDF(3, 5, 8).toFixed(6), '期望≈0.9298')
console.log('normalCDF(0)=', normalCDF(0).toFixed(6), '期望=0.5')
console.log('normalCDF(1.96)=', normalCDF(1.96).toFixed(6), '期望≈0.975')
console.log('normalCDF(-1.96)=', normalCDF(-1.96).toFixed(6), '期望≈0.025')

console.log('')
console.log('======== 测试完整检验 ========')

function welchTTest(g1, g2) {
  const n1 = g1.length, n2 = g2.length
  const m1 = mean(g1), m2 = mean(g2)
  const v1 = variance(g1), v2 = variance(g2)
  const se = Math.sqrt(v1 / n1 + v2 / n2)
  const t = (m1 - m2) / se
  const dfNum = (v1 / n1 + v2 / n2) ** 2
  const dfDen = (v1 / n1) ** 2 / (n1 - 1) + (v2 / n2) ** 2 / (n2 - 1)
  const df = dfNum / dfDen
  return { t, df, p: 2 * (1 - tCDF(Math.abs(t), df)) }
}

function fVarianceTest(g1, g2) {
  const v1 = variance(g1), v2 = variance(g2)
  const n1 = g1.length, n2 = g2.length
  const df1 = n1 - 1, df2 = n2 - 1
  const F = v1 / v2
  const pUpper = 1 - fCDF(Math.max(F, 1 / F), v1 >= v2 ? df1 : df2, v1 >= v2 ? df2 : df1)
  return { F, p: Math.min(1, 2 * pUpper) }
}

function mannWhitneyUTest(g1, g2) {
  const combined = [...g1, ...g2]
  const sorted = [...combined].sort((a, b) => a - b)
  const valToRanks = new Map()
  let i = 0
  while (i < sorted.length) {
    let j = i
    while (j < sorted.length && sorted[j] === sorted[i]) j++
    const avgRank = (i + 1 + j) / 2
    if (!valToRanks.has(sorted[i])) valToRanks.set(sorted[i], [])
    for (let k = i; k < j; k++) valToRanks.get(sorted[i]).push(avgRank)
    i = j
  }
  const used = new Map()
  function getRank(v) {
    const list = valToRanks.get(v)
    const idx = used.get(v) || 0
    used.set(v, idx + 1)
    return list[idx % list.length]
  }
  const n1 = g1.length, n2 = g2.length
  const r1 = g1.reduce((s, x) => s + getRank(x), 0)
  const u1 = r1 - n1 * (n1 + 1) / 2
  const mu = n1 * n2 / 2
  let tieSum = 0
  valToRanks.forEach(list => {
    const t = list.length
    if (t > 1) tieSum += t * (t * t - 1)
  })
  const N = n1 + n2
  const sigmaU = Math.sqrt((n1 * n2 / 12) * ((N + 1) - tieSum / (N * (N - 1))))
  const z = (u1 - mu + (u1 < mu ? 0.5 : u1 > mu ? -0.5 : 0)) / (sigmaU || 1)
  return { U: u1, z, p: 2 * (1 - normalCDF(Math.abs(z))) }
}

function ksTwoSampleTest(g1, g2) {
  const s1 = [...g1].sort((a, b) => a - b)
  const s2 = [...g2].sort((a, b) => a - b)
  const n1 = s1.length, n2 = s2.length
  let D = 0
  let i = 0, j = 0
  while (i < n1 && j < n2) {
    if (s1[i] <= s2[j]) { D = Math.max(D, Math.abs((i + 1) / n1 - j / n2)); i++ }
    else { D = Math.max(D, Math.abs(i / n1 - (j + 1) / n2)); j++ }
  }
  while (i < n1) { D = Math.max(D, Math.abs((i + 1) / n1 - 1)); i++ }
  while (j < n2) { D = Math.max(D, Math.abs(1 - (j + 1) / n2)); j++ }
  const n = (n1 * n2) / (n1 + n2)
  const lambda = (Math.sqrt(n) + 0.12 + 0.11 / Math.sqrt(n)) * D
  let K = 0
  for (let k = -100; k <= 100; k++) {
    if (k === 0) continue
    K += Math.pow(-1, k + 1) * Math.exp(-2 * k * k * lambda * lambda)
  }
  K = 1 - 2 * K
  return { D, p: Math.max(0, Math.min(1, 1 - K)) }
}

function permutationTest(g1, g2, nPerm = 10000) {
  const m1 = mean(g1), m2 = mean(g2)
  const observedDiff = Math.abs(m1 - m2)
  const combined = [...g1, ...g2]
  const n1 = g1.length
  let extreme = 0
  for (let p = 0; p < nPerm; p++) {
    const arr = [...combined]
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]]
    }
    const pm1 = mean(arr.slice(0, n1))
    const pm2 = mean(arr.slice(n1))
    if (Math.abs(pm1 - pm2) >= observedDiff) extreme++
  }
  return { p: (extreme + 1) / (nPerm + 1) }
}

// 测试 1: 相同样本
const sameA = [1,2,3,4,5,6,7,8,9,10]
const sameB = [1,2,3,4,5,6,7,8,9,10]
console.log('【测试1】相同样本 (所有p应>0.05)')
console.log('  T:', welchTTest(sameA, sameB))
console.log('  U:', mannWhitneyUTest(sameA, sameB))
console.log('  K-S:', ksTwoSampleTest(sameA, sameB))
console.log('  F:', fVarianceTest(sameA, sameB))
console.log('  Perm:', permutationTest(sameA, sameB))

// 测试 2: 显著差异
const diffA = [10.1,10.5,9.8,10.3,9.9,10.2,10.0,10.4,10.1,9.7,10.3,10.0,9.9,10.2,10.1]
const diffB = [8.1,8.5,7.8,8.3,7.9,8.2,8.0,8.4,8.1,7.7,8.3,8.0,7.9,8.2,8.1]
console.log('')
console.log('【测试2】显著差异 (T/U/K-S/Perm p应<<0.05, F应>0.05)')
console.log('  T:', welchTTest(diffA, diffB))
console.log('  U:', mannWhitneyUTest(diffA, diffB))
console.log('  K-S:', ksTwoSampleTest(diffA, diffB))
console.log('  F:', fVarianceTest(diffA, diffB))
console.log('  Perm:', permutationTest(diffA, diffB))

// 测试 3: 方差极端差异
const varA = new Array(20).fill(5)
const varB = [0,10,0,10,0,10,0,10,0,10,0,10,0,10,0,10,0,10,0,10]
console.log('')
console.log('【测试3】方差极端 (T p≈1, F p<<0.05, K-S p<<0.05)')
console.log('  T:', welchTTest(varA, varB))
console.log('  K-S:', ksTwoSampleTest(varA, varB))
console.log('  F:', fVarianceTest(varA, varB))
