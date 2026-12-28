// A fiscal year starts March 1. A pending purchase reserves funds but is not an expense.
window.jamFund = function ({
  $,
  esc,
  btn,
  today,
  isDay,
  year,
  show,
  closeModal,
  msg,
  save,
  draw,
  book,
  go,
}) {
  const kinds = { pay: '지출', refund: '환불', add: '추경 · 증액', less: '감액', plan: '품의 예정' }
  const amount = (n) => Number(n).toLocaleString('ko-KR') + '원'
  const money = (n) => Number.isSafeInteger(n) && n >= 0 && n <= 99999999999
  const str = (s) => typeof s === 'string' && s.length <= 1200
  const valid = (v, y) =>
    Array.isArray(v.funds) &&
    Array.isArray(v.rows) &&
    v.funds.every((f) => str(f.name) && str(f.memo) && str(f.deadline) && money(f.base)) &&
    v.rows.every(
      (r) =>
        Number.isInteger(r.idx) &&
        v.funds[r.idx] &&
        Object.hasOwn(kinds, r.type) &&
        isDay(r.date) &&
        year(r.date) === y &&
        money(r.value) &&
        r.value > 0 &&
        ['name', 'where', 'method', 'proof', 'memo'].every((k) => str(r[k])) &&
        typeof r.approved === 'boolean' &&
        typeof r.checked === 'boolean',
    )
  const sum = (a, f) => a.reduce((n, v) => n + f(v), 0)
  const net = (r) => (r.type === 'pay' ? r.value : r.type === 'refund' ? -r.value : 0)
  const add = (r) => (r.type === 'add' ? r.value : r.type === 'less' ? -r.value : 0)
  function totals(funds, rows) {
    const base = sum(funds, (f) => f.base),
      delta = sum(rows, add),
      paid = sum(rows, net),
      planned = sum(rows, (r) => (r.type === 'plan' ? r.value : 0))
    const total = base + delta,
      left = total - paid
    return { base, delta, total, paid, left, planned, free: left - planned }
  }
  const monthlist = (y) =>
    Array.from({ length: 12 }, (_, i) =>
      [y + Number(i >= 10), String(((i + 2) % 12) + 1).padStart(2, '0')].join('-'),
    )
  let idx = -1,
    month = '',
    filter = '',
    query = '',
    data,
    Y
  const options = (arr, v) =>
    arr
      .map(
        ([key, label]) =>
          `<option value="${esc(key)}" ${String(key) === String(v) ? 'selected' : ''}>${esc(label)}</option>`,
      )
      .join('')
  const F = (k, label, value = '', attrs = '') =>
    `<label>${label}<input name="${k}" value="${esc(value)}" maxlength="160" ${attrs}></label>`
  const S = (k, label, opts, v) =>
    `<label>${label}<select name="${k}">${options(opts, v)}</select></label>`
  const choice = (a) => a.split('|').map((x) => [x, x])
  const numeric = 'type="text" inputmode="numeric" required placeholder="0"'
  const amt = (s) => (/^[0-9]+$|^\d{1,3}(,\d{3})+$/.test(s) ? Number(s.replaceAll(',', '')) : NaN)
  const limits = () => `min="${Y}-03-01" max="${Y + 1}-02-${new Date(Y + 1, 2, 0).getDate()}"`
  function edit(title, body, submit, remove, info = '') {
    show(
      title,
      `<form class="moneyform">${body}<p role="alert">${info}</p><footer>${remove ? '<button type="button" class="danger">삭제</button>' : ''}<button class="primary" type="submit">저장하기</button></footer></form>`,
      'moneybox',
    )
    const form = $('.moneyform')
    const commit = async () => {
      closeModal()
      const pending = save()
      draw()
      if (await pending)
        msg(window.jamSession.demo ? '체험 장부에 반영했어요.' : '장부에 저장했어요.')
    }
    form.onsubmit = (e) => {
      e.preventDefault()
      const o = Object.fromEntries(new FormData(form))
      for (const k of Object.keys(o)) o[k] = o[k].trim()
      const err = submit(o)
      if (err) {
        form.querySelector('p').textContent = err
        return
      }
      commit()
    }
    if (remove)
      form.querySelector('.danger').onclick = (e) => {
        if (!e.target.dataset.yes) {
          e.target.dataset.yes = '1'
          e.target.textContent = '한 번 더 눌러 삭제'
          return
        }
        remove()
        commit()
      }
  }
  function fund(i = -1, name = '') {
    const f = data.funds[i] || { name, base: '', deadline: '', memo: '' }
    const used = data.rows.some((r) => r.idx === i)
    edit(
      i < 0 ? '업무 예산 추가' : '배정액과 마감일',
      F('name', '담당 업무', f.name, 'required placeholder="예) 독서 교육"') +
        F('base', '본예산 (원)', f.base, numeric) +
        F('deadline', '집행 마감일', f.deadline, 'type="date" ' + limits()) +
        F('memo', '메모', f.memo),
      (o) => {
        o.base = amt(o.base)
        if (!money(o.base) || !o.name || (o.deadline && year(o.deadline) !== Y))
          return '업무명과 원 단위 배정액, 마감일을 확인하세요.'
        if (data.funds.some((a, j) => i !== j && a.name === o.name)) return '이미 등록한 업무예요.'
        if (i < 0) {
          data.funds.push(o)
          idx = data.funds.length - 1
        } else data.funds[i] = o
      },
      i >= 0 && !used
        ? () => {
            data.funds.splice(i, 1)
            for (const r of data.rows) if (r.idx > i) r.idx--
            idx = -1
          }
        : null,
      used ? '거래가 있는 업무는 삭제할 수 없어요.' : '',
    )
  }
  function entry(i = -1, kind = 'pay') {
    if (!data.funds.length) return fund()
    const def = month
      ? today().startsWith(month)
        ? today()
        : month + '-01'
      : year(today()) === Y
        ? today()
        : Y + '-03-01'
    const r = data.rows[i] || {
      idx: Math.max(0, idx),
      date: def,
      type: kind,
      value: '',
      name: '',
      where: '',
      method: '미지정',
      proof: '없음',
      memo: '',
    }
    edit(
      i < 0 ? '거래 쓰기' : '거래 수정',
      S(
        'idx',
        '담당 업무',
        data.funds.map((f, j) => [j, f.name]),
        r.idx,
      ) +
        F('date', '날짜', r.date, 'type="date" required ' + limits()) +
        S('type', '거래 구분', Object.entries(kinds), r.type) +
        F('value', '금액 (원)', r.value, numeric) +
        F('name', '품목 · 수량 · 내용', r.name, 'required') +
        F('where', '사용처 · 업체', r.where) +
        S('method', '결제', choice('미지정|카드|현금|계좌이체|기타'), r.method) +
        S('proof', '증빙', choice('없음|전표|명세서|사진|영수증|기타'), r.proof) +
        F('memo', '메모 · 품의 번호', r.memo) +
        `<div class="flags"><label><input type="checkbox" name="approved" ${r.approved ? 'checked' : ''}>품의</label><label><input type="checkbox" name="checked" ${r.checked ? 'checked' : ''}>검수</label></div>`,
      (o) => {
        o.idx = Number(o.idx)
        o.value = amt(o.value)
        o.approved = !!o.approved
        o.checked = !!o.checked
        if (!o.name || !valid({ funds: data.funds, rows: [o] }, Y))
          return '날짜와 내용, 1원 이상의 정수 금액을 확인하세요.'
        if (i < 0) data.rows.push(o)
        else data.rows[i] = o
        if (idx >= 0) idx = o.idx
        if (month) month = o.date.slice(0, 7)
        filter = ''
        query = ''
      },
      i < 0 ? null : () => data.rows.splice(i, 1),
      '품의 예정은 잔액에서 빠지지 않아요. 집행한 뒤 이 거래를 지출로 바꾸세요.',
    )
  }
  const b = (a, t, c = '') => `<button data-fund="${a}" class="${c}">${t}</button>`
  const stats = (label, n, sub = '') =>
    `<div><span>${label}</span><strong class="${n < 0 ? 'debt' : ''}">${amount(n)}</strong><small>${sub}</small></div>`
  function visible() {
    let balance = sum(
      data.funds.filter((_, j) => idx < 0 || idx === j),
      (f) => f.base,
    )
    return data.rows
      .map((r, i) => ({ ...r, i }))
      .filter((r) => idx < 0 || r.idx === idx)
      .sort((a, b) => a.date.localeCompare(b.date) || a.i - b.i)
      .map((r) => ({ ...r, balance: (balance += add(r) - net(r)) }))
      .filter(
        (r) =>
          (!month || r.date.startsWith(month)) &&
          (!filter || r.type === filter) &&
          (!query ||
            [r.name, r.where, r.memo, data.funds[r.idx].name]
              .join(' ')
              .toLowerCase()
              .includes(query.trim().toLowerCase())),
      )
      .reverse()
  }
  function lines() {
    const rows = visible()
    $('#fundRows').innerHTML =
      `<div class="receiptTotal">${rows.length}건  ·  조회 기간 순지출 <b>${amount(sum(rows, net))}</b> <span>추경·감액 ${amount(sum(rows, add))}</span></div>` +
      (rows.length
        ? rows
            .map(
              (r) =>
                `<button data-fund="row:${r.i}" class="receipt"><small>${r.date.slice(5).replace('-', '.')}</small><em class="${r.type}">${kinds[r.type]}</em><span>${esc(r.name)}<small>${esc(data.funds[r.idx].name)} · ${esc(r.where)} ${r.approved ? ' · 품의 ✓' : ''}${r.checked ? ' · 검수 ✓' : ''}</small></span><strong>${amount(r.value)}<small>잔액 ${amount(r.balance)}</small></strong></button>`,
            )
            .join('')
        : '<p class="blankNote">이 조건에 맞는 거래가 없어요.</p>')
  }
  function csv() {
    const safe = (x) =>
      '"' +
      (typeof x === 'string' && /^[\s=+@-]/.test(x) ? "'" : '') +
      String(x).replaceAll('"', '""') +
      '"'
    const lines = [
      [
        '날짜',
        '업무',
        '거래',
        '품목',
        '금액',
        '거래 후 잔액',
        '사용처',
        '결제',
        '증빙',
        '품의',
        '검수',
        '메모',
        '본예산',
      ],
      ...visible().map((r) => [
        r.date,
        data.funds[r.idx].name,
        kinds[r.type],
        r.name,
        r.value,
        r.balance,
        r.where,
        r.method,
        r.proof,
        r.approved ? 'O' : '',
        r.checked ? 'O' : '',
        r.memo,
        data.funds[r.idx].base,
      ]),
    ]
    const a = document.createElement('a')
    a.download = Y + '학년도-업무예산.csv'
    a.href = URL.createObjectURL(
      new Blob(['\ufeff' + lines.map((l) => l.map(safe).join(',')).join('\r\n')], {
        type: 'text/csv;charset=utf-8',
      }),
    )
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 10000)
  }
  function open(y, v, route) {
    data = v
    data.funds ??= []
    data.rows ??= []
    if (Y !== y || route === 'all') {
      idx = -1
      query = filter = month = ''
    }
    Y = y
    if (route === 'class') idx = data.funds.findIndex((f) => f.name === '학급운영비')
    if (route?.startsWith('task'))
      idx = data.funds.findIndex((f) => f.name === book(+route.slice(4)))
    if (!data.funds[idx]) idx = -1
    const selected = data.rows.filter((r) => idx < 0 || idx === r.idx)
    const t = totals(
      data.funds.filter((_, i) => idx < 0 || idx === i),
      selected,
    )
    const months = monthlist(Y),
      spend = months.map((m) =>
        sum(
          selected.filter((r) => r.date.startsWith(m)),
          net,
        ),
      ),
      max = Math.max(1, ...spend.map(Math.abs))
    const topics = Array.from({ length: 4 }, (_, i) => book(i)).filter(Boolean)
    const suggestions = [...new Set(['학급운영비', ...topics])].filter(
      (name) => !data.funds.some((f) => f.name === name),
    )
    const section = $('#fund')
    section.innerHTML = `<div class="budgetTop"><div><small>${Y}. 3. 1  —  ${Y + 1}. 2. ${new Date(Y + 1, 2, 0).getDate()}  /  ${idx < 0 ? '전체 업무' : esc(data.funds[idx].name)}</small>
 <h2>업무 예산 장부</h2></div><div>${b('new', '＋ 업무 추가', 'soft')}${b('pay', '＋ 거래 쓰기', 'primary')}</div></div>
 <div class="totals">${stats('배정 예산', t.total, '본예산 ' + amount(t.base) + ' · 조정 ' + amount(t.delta))}${stats('집행액', t.paid, '환불 반영 · 집행률 ' + (t.total > 0 ? ((100 * t.paid) / t.total).toFixed(1) + '%' : '—'))}${stats(t.left < 0 ? '예산 초과' : '남은 예산', t.left, '품의 예정 ' + amount(t.planned))}${stats('품의 후 가용액', t.free, t.free < 0 ? '추가 배정이 필요해요' : '미집행 품의 제외')}</div>
 <div class="moneyspread"><section><div class="moneyTitle"><h3>담당 업무</h3>${b('choose:-1', '전체 보기', idx < 0 ? 'pressed' : '')}</div>
 ${data.funds
   .map((f, i) => {
     const a = totals(
       [f],
       data.rows.filter((r) => r.idx === i),
     )
     return `<div class="fundItem ${idx === i ? 'selected' : ''}"><button data-fund="choose:${i}"><strong>${esc(f.name)}</strong><b class="${a.left < 0 ? 'debt' : ''}">${amount(a.left)} 남음</b><progress value="${Math.max(0, a.paid)}" max="${Math.max(1, a.total)}"></progress>
 <small>${amount(a.paid)} / ${amount(a.total)} ${f.deadline ? ' · ' + esc(f.deadline) + ' 마감' : ''}</small></button>${b('edit:' + i, '수정')}</div>`
   })
   .join('')}
 ${!data.funds.length ? '<p class="blankNote">담당 업무와 본예산을 먼저 등록하세요. 올해 업무에 적은 이름도 여기에서 선택할 수 있어요.</p>' : ''}
 <div class="chips">${suggestions.map((n) => b('suggest:' + suggestions.indexOf(n), '＋ ' + esc(n), 'soft')).join('')}${btn('nb:duty:0', '올해 업무 →', 'soft')}</div>
 <h3>월별 집행액</h3><div class="bars">${spend.map((n, i) => `<button data-fund="bar:${i}" class="${month === months[i] ? 'pressed' : ''}" title="${amount(n)}"><i style="height:${Math.max(2, (Math.abs(n) * 73) / max)}px;background:${n < 0 ? 'var(--red)' : ''}"></i>${Number(months[i].slice(-2))}월</button>`).join('')}</div>
 <small>월을 누르면 해당 거래만 보여요. 한 번 더 누르면 연간 장부로 돌아와요.</small>
 </section><section><div class="moneyTitle"><h3>집행 내역</h3>${b('csv', 'CSV 내려받기')}${b('plan', '＋ 품의 · 구입', 'soft')}</div>
 <div class="moneyfilters"><select aria-label="조회 월">${options([['', '모든 달'], ...months.map((m) => [m, m])], month)}</select><select aria-label="구분">${options([['', '전체 구분'], ...Object.entries(kinds)], filter)}</select><input type="search" placeholder="품목 · 업체 검색" value="${esc(query)}"></div>
 <div id="fundRows"></div><small>거래를 누르면 증빙·검수 확인과 수정, 삭제가 가능해요. 잔액은 필터 적용 전 거래 순서대로 계산해요.</small></section></div>`
    lines()
    const [m, k, q] = section.querySelectorAll('.moneyfilters > *')
    m.onchange = () => {
      month = m.value
      draw()
    }
    k.onchange = () => {
      filter = k.value
      lines()
    }
    q.oninput = () => {
      query = q.value
      lines()
    }
    section.onclick = (e) => {
      const a = e.target.closest('[data-fund]')?.dataset.fund
      if (!a) return
      const [cmd, n] = a.split(':')
      if (cmd === 'new') fund()
      if (cmd === 'suggest') fund(-1, suggestions[n])
      if (cmd === 'edit') fund(+n)
      if (cmd === 'choose') {
        idx = +n
        draw()
      }
      if (cmd === 'pay' || cmd === 'plan') entry(-1, cmd)
      if (cmd === 'row') entry(+n)
      if (cmd === 'csv') csv()
      if (cmd === 'bar') {
        month = month === months[n] ? '' : months[n]
        draw()
      }
    }
    if (route === 'class' && idx < 0) fund(-1, '학급운영비')
    if (route?.startsWith('task') && idx < 0) fund(-1, book(+route.slice(4)) || '')
  }
  return { open, valid, totals }
}
