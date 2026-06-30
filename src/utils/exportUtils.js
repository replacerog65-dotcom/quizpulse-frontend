// src/utils/exportUtils.js
// PDF export using jsPDF + autoTable
// Excel export using SheetJS (xlsx)

// Prevent CSV/Excel formula injection: a cell whose text starts with = + - @
// (or a leading control char) is executed as a formula when opened in a
// spreadsheet app. Prefix such user-supplied strings with a single quote so
// they are treated as literal text. Non-strings (numbers) pass through.
function sanitizeCell(value) {
  if (typeof value !== 'string') return value
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
}

export async function exportToPDF(reportData, title = 'Quiz Results') {
  const { default: jsPDF } = await import('jspdf')
  const { default: autoTable } = await import('jspdf-autotable')

  const doc = new jsPDF()

  // Header
  doc.setFillColor(0, 87, 184)
  doc.rect(0, 0, 210, 40, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(20)
  doc.setFont('helvetica', 'bold')
  doc.text('⚡ GamifiedQuiz', 14, 18)
  doc.setFontSize(12)
  doc.setFont('helvetica', 'normal')
  doc.text(title, 14, 30)

  // Date
  doc.setTextColor(100, 100, 100)
  doc.setFontSize(10)
  doc.text(`Generated: ${new Date().toLocaleDateString('en-US', { dateStyle: 'full' })}`, 14, 50)

  // Summary boxes
  const stats = [
    { label: 'Total Students', value: reportData.totalStudents },
    { label: 'Average Score',  value: reportData.avgScore + '%' },
    { label: 'Highest Score',  value: reportData.highScore + '%' },
    { label: 'Completion',     value: reportData.completion + '%' },
  ]
  stats.forEach((s, i) => {
    const x = 14 + i * 47
    doc.setFillColor(238, 244, 255)
    doc.roundedRect(x, 56, 44, 24, 3, 3, 'F')
    doc.setTextColor(0, 87, 184)
    doc.setFontSize(14)
    doc.setFont('helvetica', 'bold')
    doc.text(String(s.value), x + 22, 67, { align: 'center' })
    doc.setTextColor(90, 106, 138)
    doc.setFontSize(8)
    doc.setFont('helvetica', 'normal')
    doc.text(s.label, x + 22, 75, { align: 'center' })
  })

  // Table
  autoTable(doc, {
    startY: 88,
    head: [['#', 'Student', 'Score', 'Correct', 'Time Taken', 'Grade']],
    body: reportData.students.map((s, i) => [
      i + 1, s.name, s.score + '%', s.correct + '/' + s.total,
      s.time, s.grade
    ]),
    headStyles: { fillColor: [0, 87, 184], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [244, 247, 252] },
    styles: { fontSize: 11, cellPadding: 6 },
    columnStyles: { 0: { cellWidth: 12 }, 2: { fontStyle: 'bold' }, 5: { fontStyle: 'bold' } },
  })

  // Footer
  const pageCount = doc.internal.getNumberOfPages()
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    doc.setFontSize(9)
    doc.setTextColor(150)
    doc.text(`GamifiedQuiz Export · Page ${i} of ${pageCount}`, 105, 290, { align: 'center' })
  }

  doc.save(`${title.replace(/\s+/g, '_')}_results.pdf`)
}

export async function exportToExcel(reportData, title = 'Quiz Results') {
  const XLSX = await import('xlsx')

  // Summary sheet
  const summaryData = [
    [sanitizeCell('GamifiedQuiz — ' + title)],
    ['Generated', new Date().toLocaleDateString()],
    [],
    ['Total Students', reportData.totalStudents],
    ['Average Score',  reportData.avgScore + '%'],
    ['Highest Score',  reportData.highScore + '%'],
    ['Completion Rate', reportData.completion + '%'],
  ]

  // Students sheet
  const studentsData = [
    ['#', 'Student Name', 'Score (%)', 'Correct Answers', 'Total Questions', 'Time Taken', 'Grade'],
    ...reportData.students.map((s, i) => [
      i + 1, sanitizeCell(s.name), s.score, s.correct, s.total, sanitizeCell(s.time), sanitizeCell(s.grade)
    ])
  ]

  const wb = XLSX.utils.book_new()

  const ws1 = XLSX.utils.aoa_to_sheet(summaryData)
  ws1['!cols'] = [{ wch: 20 }, { wch: 20 }]
  XLSX.utils.book_append_sheet(wb, ws1, 'Summary')

  const ws2 = XLSX.utils.aoa_to_sheet(studentsData)
  ws2['!cols'] = [{ wch:4 },{ wch:22 },{ wch:12 },{ wch:16 },{ wch:16 },{ wch:14 },{ wch:8 }]
  XLSX.utils.book_append_sheet(wb, ws2, 'Student Results')

  XLSX.writeFile(wb, `${title.replace(/\s+/g, '_')}_results.xlsx`)
}

/**
 * Export real session data (from /reports/:id API) to PDF.
 * Includes nickname and points for every player, sorted by rank.
 */
export async function exportSessionToPDF(session, players, summary) {
  const { default: jsPDF } = await import('jspdf')
  const { default: autoTable } = await import('jspdf-autotable')

  const title = session.quiz_title || 'Quiz Results'
  const doc = new jsPDF()

  // Header banner
  doc.setFillColor(0, 87, 184)
  doc.rect(0, 0, 210, 40, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(20)
  doc.setFont('helvetica', 'bold')
  doc.text('GamifiedQuiz', 14, 18)
  doc.setFontSize(12)
  doc.setFont('helvetica', 'normal')
  doc.text(title, 14, 30)

  // Meta line
  doc.setTextColor(100, 100, 100)
  doc.setFontSize(10)
  doc.text(
    `Generated: ${new Date().toLocaleDateString('en-US', { dateStyle: 'full' })}  ·  PIN: ${session.pin}`,
    14, 50,
  )

  // Summary stat boxes
  const stats = [
    { label: 'Total Players', value: summary.total_players },
    { label: 'Avg Score',     value: summary.avg_score },
    { label: 'Top Score',     value: summary.top_score },
    { label: 'Completion',    value: summary.completion_rate + '%' },
  ]
  stats.forEach((s, i) => {
    const x = 14 + i * 47
    doc.setFillColor(238, 244, 255)
    doc.roundedRect(x, 56, 44, 24, 3, 3, 'F')
    doc.setTextColor(0, 87, 184)
    doc.setFontSize(14)
    doc.setFont('helvetica', 'bold')
    doc.text(String(s.value), x + 22, 67, { align: 'center' })
    doc.setTextColor(90, 106, 138)
    doc.setFontSize(8)
    doc.setFont('helvetica', 'normal')
    doc.text(s.label, x + 22, 75, { align: 'center' })
  })

  // Player results table — nickname + points
  const sorted = [...players].sort((a, b) => b.score - a.score)
  autoTable(doc, {
    startY: 88,
    head: [['#', 'Nickname', 'Points', 'Streak']],
    body: sorted.map((p, i) => [i + 1, p.nickname, p.score, p.streak || 0]),
    headStyles: { fillColor: [0, 87, 184], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [244, 247, 252] },
    styles: { fontSize: 11, cellPadding: 6 },
    columnStyles: { 0: { cellWidth: 12 }, 2: { fontStyle: 'bold' } },
  })

  // Page footer
  const pageCount = doc.internal.getNumberOfPages()
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    doc.setFontSize(9)
    doc.setTextColor(150)
    doc.text(`GamifiedQuiz Export · Page ${i} of ${pageCount}`, 105, 290, { align: 'center' })
  }

  doc.save(`${title.replace(/\s+/g, '_')}_${session.pin}_results.pdf`)
}

/**
 * Export real session data (from /reports/:id API) to Excel.
 * Includes nickname and points for every player, sorted by rank.
 */
export async function exportSessionToExcel(session, players, summary) {
  const XLSX = await import('xlsx')
  const title = session.quiz_title || 'Quiz Results'
  const sorted = [...players].sort((a, b) => b.score - a.score)

  const summarySheet = [
    [sanitizeCell('GamifiedQuiz — ' + title)],
    ['PIN', sanitizeCell(session.pin)],
    ['Generated', new Date().toLocaleDateString()],
    [],
    ['Total Players',   summary.total_players],
    ['Average Score',   summary.avg_score],
    ['Top Score',       summary.top_score],
    ['Completion Rate', summary.completion_rate + '%'],
  ]

  const playersSheet = [
    ['#', 'Nickname', 'Points', 'Streak'],
    ...sorted.map((p, i) => [i + 1, sanitizeCell(p.nickname), p.score, p.streak || 0]),
  ]

  const wb = XLSX.utils.book_new()

  const ws1 = XLSX.utils.aoa_to_sheet(summarySheet)
  ws1['!cols'] = [{ wch: 20 }, { wch: 20 }]
  XLSX.utils.book_append_sheet(wb, ws1, 'Summary')

  const ws2 = XLSX.utils.aoa_to_sheet(playersSheet)
  ws2['!cols'] = [{ wch: 4 }, { wch: 26 }, { wch: 12 }, { wch: 10 }]
  XLSX.utils.book_append_sheet(wb, ws2, 'Player Results')

  XLSX.writeFile(wb, `${title.replace(/\s+/g, '_')}_${session.pin}_results.xlsx`)
}

/* ── Island session exports (host monitor) ───────────────────
   Per-student rows: level reached, levels passed, score, achievements,
   status and last-active — sorted by score (leaderboard order). */
function islandRows(runs) {
  const sorted = [...runs].sort((a, b) => (b.score || 0) - (a.score || 0))
  return sorted.map((r, i) => {
    const total = Math.max(1, r.total_levels || 1)
    const ach = (r.achievements_detail || [])
      .map(a => (a.count > 1 ? `${a.title} x${a.count}` : a.title))
      .join(', ')
    return {
      rank: i + 1,
      nickname: r.nickname || '—',
      levelReached: `${r.current_level || 0}/${total}`,
      levelsPassed: r.levels_passed || 0,
      score: Number(r.score || 0),
      achievements: ach || '—',
      status: r.completed ? 'Completed' : 'Playing',
      lastActive: r.last_activity_at ? new Date(r.last_activity_at).toLocaleString() : '—',
    }
  })
}

function islandSummary(runs) {
  const n = runs.length
  return {
    players: n,
    completed: runs.filter(r => r.completed).length,
    topScore: runs.reduce((m, r) => Math.max(m, r.score || 0), 0),
    avgLevel: n ? (runs.reduce((a, r) => a + (r.current_level || 0), 0) / n).toFixed(1) : 0,
  }
}

const ISLAND_HEADER = ['#', 'Nickname', 'Level Reached', 'Levels Passed', 'Score', 'Achievements', 'Status', 'Last Active']
const islandAoaRows = rows => rows.map(r => [
  r.rank, sanitizeCell(r.nickname), sanitizeCell(r.levelReached), r.levelsPassed,
  r.score, sanitizeCell(r.achievements), r.status, sanitizeCell(r.lastActive),
])

export async function exportIslandToPDF(island, runs) {
  const { default: jsPDF } = await import('jspdf')
  const { default: autoTable } = await import('jspdf-autotable')
  const title = island?.title || 'Island'
  const doc = new jsPDF()

  // Ocean-themed header banner.
  doc.setFillColor(11, 53, 86)
  doc.rect(0, 0, 210, 40, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(20)
  doc.setFont('helvetica', 'bold')
  doc.text('Island Session Results', 14, 18)
  doc.setFontSize(12)
  doc.setFont('helvetica', 'normal')
  doc.text(title, 14, 30)
  doc.setTextColor(100, 100, 100)
  doc.setFontSize(10)
  doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 50)

  const s = islandSummary(runs)
  const stats = [
    { label: 'Players', value: s.players },
    { label: 'Completed', value: s.completed },
    { label: 'Avg Level', value: s.avgLevel },
    { label: 'Top Score', value: s.topScore },
  ]
  stats.forEach((st, i) => {
    const x = 14 + i * 47
    doc.setFillColor(238, 244, 255)
    doc.roundedRect(x, 56, 44, 24, 3, 3, 'F')
    doc.setTextColor(11, 53, 86)
    doc.setFontSize(14)
    doc.setFont('helvetica', 'bold')
    doc.text(String(st.value), x + 22, 67, { align: 'center' })
    doc.setTextColor(90, 106, 138)
    doc.setFontSize(8)
    doc.setFont('helvetica', 'normal')
    doc.text(st.label, x + 22, 75, { align: 'center' })
  })

  const rows = islandRows(runs)
  autoTable(doc, {
    startY: 88,
    head: [['#', 'Nickname', 'Level', 'Passed', 'Score', 'Achievements', 'Status']],
    body: rows.map(r => [r.rank, r.nickname, r.levelReached, r.levelsPassed, r.score, r.achievements, r.status]),
    headStyles: { fillColor: [11, 53, 86], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [244, 247, 252] },
    styles: { fontSize: 10, cellPadding: 5 },
    columnStyles: { 0: { cellWidth: 10 }, 4: { fontStyle: 'bold' }, 5: { cellWidth: 52 } },
  })

  const pageCount = doc.internal.getNumberOfPages()
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    doc.setFontSize(9)
    doc.setTextColor(150)
    doc.text(`GamifiedQuiz · Island Export · Page ${i} of ${pageCount}`, 105, 290, { align: 'center' })
  }

  doc.save(`${title.replace(/\s+/g, '_')}_island_results.pdf`)
}

export async function exportIslandToExcel(island, runs) {
  const XLSX = await import('xlsx')
  const title = island?.title || 'Island'
  const s = islandSummary(runs)

  const summary = [
    [sanitizeCell('GamifiedQuiz — Island: ' + title)],
    ['Generated', new Date().toLocaleString()],
    [],
    ['Players', s.players],
    ['Completed', s.completed],
    ['Avg Level Reached', s.avgLevel],
    ['Top Score', s.topScore],
  ]
  const students = [ISLAND_HEADER, ...islandAoaRows(islandRows(runs))]

  const wb = XLSX.utils.book_new()
  const ws1 = XLSX.utils.aoa_to_sheet(summary)
  ws1['!cols'] = [{ wch: 22 }, { wch: 24 }]
  XLSX.utils.book_append_sheet(wb, ws1, 'Summary')
  const ws2 = XLSX.utils.aoa_to_sheet(students)
  ws2['!cols'] = [{ wch: 4 }, { wch: 22 }, { wch: 14 }, { wch: 14 }, { wch: 10 }, { wch: 42 }, { wch: 12 }, { wch: 20 }]
  XLSX.utils.book_append_sheet(wb, ws2, 'Students')

  XLSX.writeFile(wb, `${title.replace(/\s+/g, '_')}_island_results.xlsx`)
}

export async function exportIslandToCSV(island, runs) {
  const XLSX = await import('xlsx')
  const title = island?.title || 'Island'
  const students = [ISLAND_HEADER, ...islandAoaRows(islandRows(runs))]

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(students), 'Students')
  // A .csv extension makes SheetJS emit CSV (first sheet) instead of a workbook.
  XLSX.writeFile(wb, `${title.replace(/\s+/g, '_')}_island_results.csv`)
}

// Sample report data generator
export function generateSampleReport(quizTitle) {
  const names = ['Zawadi Makundi','Brian Kimani','Amina Hassan','John Odhiambo','Sarah Mwangi','Peter Osei','Grace Njeri','David Mwenda','Faith Akinyi','Moses Kamau']
  const students = names.map(name => {
    const score = Math.floor(55 + Math.random() * 45)
    const total = 10
    const correct = Math.round(score / 100 * total)
    const mins = Math.floor(2 + Math.random() * 8)
    const grade = score >= 90 ? 'A' : score >= 80 ? 'B' : score >= 70 ? 'C' : score >= 60 ? 'D' : 'F'
    return { name, score, correct, total, time: `${mins}m ${Math.floor(Math.random()*59)}s`, grade }
  })
  return {
    title: quizTitle,
    totalStudents: students.length,
    avgScore: Math.round(students.reduce((a,s)=>a+s.score,0)/students.length),
    highScore: Math.max(...students.map(s=>s.score)),
    completion: 94,
    students,
  }
}
