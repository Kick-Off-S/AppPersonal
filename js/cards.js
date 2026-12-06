// Tarjetas de crédito o débito para repartir gastos, compras en cuotas, gastos fijos y préstamos.
// Cada gasto puede llevar cardId. En las de crédito se separan tres cifras, como en el banco:
//  - Deuda total (cupo usado): todo lo que debes, incluidas las cuotas que faltan.
//  - Por pagar: lo facturado en el último estado de cuenta (cierre = día de facturación), menos lo ya pagado.
//  - Disponible: cupo − deuda total.
// Con "Ajustar con mi banco" (c.base = { date, amount }) la deuda parte de lo que dice el banco y se mueve
// con las compras y los pagos (c.payments). Sin ajuste se estima: compras de este mes + cuotas que faltan.
// Pagar la tarjeta no es un gasto nuevo (las compras ya se anotaron como gastos), salvo que se elija
// descontarlo del disponible (p. ej., deuda antigua o intereses).
import { state, save } from './store.js';
import { esc, uid, money, parseMoney, openSheet, toast, todayStr, monthKey, monthLabel, shortDate, addMonths } from './util.js';

export const cards = () => state.finance.cards;
export const cardById = (id) => (id ? cards().find((c) => c.id === id) : null);
export const cardName = (id) => cardById(id)?.name || '';
const sum = (list) => list.reduce((a, e) => a + e.amount, 0);

// Campo "Pagado con" para los formularios (no aparece si no hay tarjetas).
export function cardSelect(selected = '', label = 'Pagado con') {
  if (!cards().length) return '';
  return `<label class="field">${label}<select name="cardId"><option value="">Sin tarjeta (efectivo o transferencia)</option>${cards()
    .map((c) => `<option value="${c.id}" ${c.id === selected ? 'selected' : ''}>${esc(c.name)}</option>`)
    .join('')}</select></label>`;
}

// Fecha de compra: en compras en cuotas es la de la primera cuota (todas comparten groupId).
function boughtOn(list) {
  const first = {};
  for (const e of list) if (e.groupId && (!first[e.groupId] || e.date < first[e.groupId])) first[e.groupId] = e.date;
  return (e) => (e.groupId ? first[e.groupId] : e.date);
}
// Cargos de compras hechas después de la fecha d (con todas sus cuotas, también las futuras).
function newSince(c, d) {
  const ch = chargesOf(c);
  const bought = boughtOn(ch);
  return ch.filter((e) => bought(e) > d);
}
// Cuotas que cobran después de d pero de compras anteriores (el banco ya las cuenta en su deuda total).
function oldCuotasSince(c, d) {
  const ch = chargesOf(c);
  const bought = boughtOn(ch);
  return ch.filter((e) => e.date > d && bought(e) <= d);
}
const chargesOf = (c) => state.finance.expenses.filter((e) => e.cardId === c.id);
const paymentsOf = (c) => c.payments || [];
const pad = (n) => String(n).padStart(2, '0');
const dayOfMonth = (ym, day) => {
  const [y, m] = ym.split('-').map(Number);
  return `${ym}-${pad(Math.min(day, new Date(y, m, 0).getDate()))}`;
};
const dueTxt = (b) => (b.due ? ` · ${b.due < todayStr() ? 'venció' : 'vence'} el ${dateLong(b.due)}` : '');
const dateLong = (d) => (d ? new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'short' }).format(new Date(d + 'T12:00')) : '');

// Deuda total de la tarjeta (cupo usado).
export function cardDebt(c, today = todayStr()) {
  const ch = chargesOf(c);
  // c.base.amount = deuda al cierre del día c.base.date; después se suman compras y se restan pagos
  // Las cuotas de compras hechas hasta ese día ya vienen dentro de la cifra del banco: solo suman las compras nuevas.
  if (c.base) return Math.round(c.base.amount + sum(newSince(c, c.base.date)) - sum(paymentsOf(c).filter((p) => p.date > c.base.date)));
  // sin ajuste: lo facturado que falta pagar + lo comprado después del cierre (incluye cuotas futuras)
  const b = cardBill(c, today);
  if (!b) return sum(ch.filter((e) => monthKey(e.date) >= monthKey(today)));
  return b.amount - b.paid + sum(ch.filter((e) => e.date > b.close));
}

// Estado de cuenta vigente: último cierre, lo facturado (o lo que dice el banco), lo pagado y lo que falta.
// Sin día de facturación: lo cargado el mes pasado se paga este mes.
export function cardBill(c, today = todayStr()) {
  if (c.kind === 'debit') return null;
  const ym = monthKey(today);
  let close;
  let prev;
  if (c.closeDay) {
    close = dayOfMonth(ym, c.closeDay);
    if (close > today) close = dayOfMonth(addMonths(ym, -1), c.closeDay);
    prev = dayOfMonth(addMonths(monthKey(close), -1), c.closeDay);
  } else {
    close = dayOfMonth(addMonths(ym, -1), 31);
    prev = dayOfMonth(addMonths(ym, -2), 31);
  }
  let due = '';
  if (c.payDay) {
    due = dayOfMonth(monthKey(close), c.payDay);
    if (due <= close) due = dayOfMonth(addMonths(monthKey(close), 1), c.payDay);
  }
  const ch = chargesOf(c);
  const billed = sum(ch.filter((e) => e.date > prev && e.date <= close));
  const manual = c.bill && c.bill.close === close ? c.bill.amount : null;
  const amount = manual ?? billed;
  const paid = sum(paymentsOf(c).filter((p) => p.date > close));
  return { close, due, billed, amount, manual: manual != null, paid, left: Math.max(0, amount - paid), next: sum(ch.filter((e) => e.date > close && e.date <= today)) };
}

// Desglose de la deuda total, para revisar de dónde sale cada peso.
export function debtParts(c, today = todayStr()) {
  const ch = chargesOf(c);
  const by = (a, b) => a.date.localeCompare(b.date);
  const rows = [];
  if (c.base) {
    rows.push({ label: `Deuda según tu banco al ${dateLong(c.base.date)}`, amount: c.base.amount, items: [] });
    const after = newSince(c, c.base.date).sort(by);
    if (after.length) rows.push({ label: 'Compras nuevas desde entonces (con todas sus cuotas)', amount: sum(after), items: after });
    const pays = paymentsOf(c).filter((p) => p.date > c.base.date).sort(by);
    if (pays.length) rows.push({ label: 'Pagos desde entonces', amount: -sum(pays), items: pays.map((p) => ({ ...p, desc: 'Pago' })) });
    const old = oldCuotasSince(c, c.base.date).sort(by);
    if (old.length) rows.push({ label: 'Cuotas de compras anteriores (ya vienen en la cifra del banco, no se suman)', amount: sum(old), items: old, info: true });
  } else {
    const b = cardBill(c, today);
    const inBill = ch.filter((e) => e.date > dayBefore(b, c) && e.date <= b.close).sort(by);
    rows.push({ label: `Estado de cuenta al ${dateLong(b.close)}${b.manual ? ' (según tu banco)' : ''}`, amount: b.amount, items: b.manual ? [] : inBill });
    const pays = paymentsOf(c).filter((p) => p.date > b.close).sort(by);
    if (pays.length) rows.push({ label: 'Pagado desde el cierre', amount: -sum(pays), items: pays.map((p) => ({ ...p, desc: 'Pago' })) });
    const now = ch.filter((e) => e.date > b.close && e.date <= today).sort(by);
    if (now.length) rows.push({ label: 'Compras después del cierre', amount: sum(now), items: now });
    const future = ch.filter((e) => e.date > today).sort(by);
    if (future.length) rows.push({ label: 'Cuotas y cargos de los próximos meses', amount: sum(future), items: future });
  }
  return { rows, total: cardDebt(c, today) };
}
// inicio del período del estado de cuenta (día anterior al primer cargo que entra)
function dayBefore(b, c) {
  return c.closeDay ? dayOfMonth(addMonths(monthKey(b.close), -1), c.closeDay) : dayOfMonth(addMonths(monthKey(b.close), -1), 31);
}

function debtSheet(c) {
  const { rows, total } = debtParts(c);
  const item = (e) => `<div class="item"><div class="grow"><div class="t">${esc(e.desc || e.cat)}</div><div class="s">${shortDate(e.date)}${e.cuota ? ` · cuota ${e.cuota[0]} de ${e.cuota[1]}` : ''}${e.fixedId ? ' · gasto fijo' : ''}${e.loanId ? ' · préstamo' : ''}</div></div><div class="amount">${money(e.amount)}</div></div>`;
  openSheet(
    `<h3>¿De dónde sale la deuda?</h3>
    <p class="small muted" style="margin-top:0">${c.base ? 'Parte de la cifra que copiaste de tu banco y se mueve con lo que anotas.' : 'Es una estimación con lo que anotaste en esta tarjeta.'} Si no cuadra con tu banco, revisa estos movimientos (se editan en Gastos, en el mes de cada uno) o usa <b>Ajustar con mi banco</b>.</p>
    ${rows
      .map(
        (r) => `<div class="row between" style="margin-top:12px${r.info ? ';opacity:.65' : ''}"><b>${esc(r.label)}</b><b class="${r.amount < 0 ? 'pos' : ''}">${r.info ? 'incluido' : `${r.amount < 0 ? '−' : '+'}${money(Math.abs(r.amount))}`}</b></div>
      <div style="${r.info ? 'opacity:.65' : ''}">${r.items.map(item).join('')}</div>`
      )
      .join('')}
    <div class="row between" style="margin-top:14px;border-top:1px solid var(--line);padding-top:10px"><b>Deuda total</b><b>${money(total)}</b></div>
    <div class="small muted" style="margin-top:8px">Los bancos suelen incluir las cuotas futuras en la "deuda total", pero no en el "monto facturado". Si tu banco muestra menos, revisa compras repetidas, cuotas que ya pagaste por adelantado o gastos que no eran con esta tarjeta.</div>
    <div class="actions"><button class="primary" data-close>Listo</button></div>`
  );
}

export function cardMonth(c, ym) {
  const month = chargesOf(c).filter((e) => monthKey(e.date) === ym);
  const used = cardDebt(c);
  return { month, spent: sum(month), used, avail: c.kind === 'credit' && c.limit ? c.limit - used : null };
}

// Tarjeta "Tarjetas" de la pestaña Gastos.
export function cardsCard(ym) {
  const list = cards();
  const loose = sum(state.finance.expenses.filter((e) => monthKey(e.date) === ym && !cardById(e.cardId)));
  return `<div class="card">
    <div class="row between"><h2 style="margin:0">Tarjetas</h2><button class="sm" data-act="card-new">+ Tarjeta</button></div>
    ${
      list.length
        ? list
            .map((c) => {
              const m = cardMonth(c, ym);
              return `<div class="item" data-act="card-open" data-id="${c.id}"><span class="emoji">💳</span><div class="grow"><div class="t">${esc(c.name)}</div>
                <div class="s">${c.kind === 'credit' ? 'Crédito' : 'Débito'} · ${m.month.length} ${m.month.length === 1 ? 'movimiento' : 'movimientos'}</div>
                ${(() => {
                  const b = cardBill(c);
                  return b && (b.amount || b.paid) ? `<div class="s ${b.left ? 'warn' : 'pos'}">${b.left ? `Por pagar ${money(b.left)}${dueTxt(b)}` : 'Estado de cuenta pagado ✓'}</div>` : '';
                })()}
                ${m.avail != null ? `<div class="bar ${m.avail < 0 ? 'over' : m.used / c.limit >= 0.8 ? 'near' : ''}" style="margin-top:6px"><i style="width:${Math.min(100, (m.used / c.limit) * 100)}%"></i></div><div class="s">${m.avail >= 0 ? `Disponible ${money(m.avail)} de ${money(c.limit)}` : `Te pasaste del cupo en ${money(-m.avail)}`}</div>` : ''}</div>
                <div class="amount">${money(m.spent)}</div></div>`;
            })
            .join('') + `<div class="row between small" style="margin-top:8px"><span class="muted">Sin tarjeta este mes</span><b>${money(loose)}</b></div>`
        : '<div class="small muted" style="margin-top:8px">Agrega tus tarjetas de crédito o débito para ver cuánto gastas con cada una y cuánto cupo te queda. Después eliges la tarjeta al anotar un gasto, un gasto fijo o un préstamo.</div>'
    }</div>`;
}

export function cardDetail(c, ym, onDone) {
  const m = cardMonth(c, ym);
  const b = cardBill(c);
  const pays = [...paymentsOf(c)].sort((x, y) => y.date.localeCompare(x.date)).slice(0, 6);
  const later = state.finance.expenses.filter((e) => e.cardId === c.id && monthKey(e.date) > ym);
  const fixed = state.finance.fixed.filter((f) => f.cardId === c.id);
  const loans = state.finance.loans.filter((l) => l.cardId === c.id);
  openSheet(
    `<div class="row between"><h3>💳 ${esc(c.name)}</h3><button class="sm" id="edit">Editar</button></div>
    ${
      b
        ? `<div class="breakdown">
      <div class="row between"><span class="muted">Por pagar${dueTxt(b)}</span><b class="${b.left ? 'warn' : 'pos'}">${b.left ? money(b.left) : 'Pagado ✓'}</b></div>
      <div class="small muted">Estado de cuenta al ${dateLong(b.close)}: ${money(b.amount)} ${b.manual ? '(según tu banco)' : '(estimado con tus compras)'}${b.paid ? ` · pagaste ${money(b.paid)}` : ''}</div>
      ${b.next ? `<div class="row between"><span class="muted">Para el próximo estado de cuenta</span><span>${money(b.next)}</span></div>` : ''}
      <div class="row between" id="why" style="cursor:pointer"><span class="muted">Deuda total (cupo usado)${c.base ? '' : ' · estimada'} <u>ver detalle</u></span><span>${money(m.used)}</span></div>
      ${m.avail != null ? `<div class="row between"><span class="muted">Disponible de ${money(c.limit)}</span><b class="${m.avail < 0 ? 'neg' : ''}">${money(m.avail)}</b></div>` : ''}
    </div>
    <div class="actions" style="margin-top:8px"><button class="primary" id="pay">💳 Pagar tarjeta</button><button id="adjust">Ajustar con mi banco</button></div>
    ${
      pays.length
        ? `<h4 style="margin:14px 0 4px">Pagos</h4>${pays.map((p) => `<div class="item"><div class="grow"><div class="t">${money(p.amount)}</div><div class="s">${shortDate(p.date)}${p.expenseId ? ' · descontado del disponible' : ''}</div></div><button class="ghost icon sm" data-delpay="${p.id}" aria-label="Eliminar pago">✕</button></div>`).join('')}`
        : ''
    }`
        : `<div class="breakdown"><div class="row between"><span class="muted">${monthLabel(ym)}</span><b>${money(m.spent)}</b></div></div>`
    }
    ${later.length ? `<div class="small muted" style="margin-top:6px">Cuotas de los meses siguientes en esta tarjeta: ${money(sum(later))}.</div>` : ''}
    <h4 style="margin:14px 0 4px">Movimientos del mes</h4>
    ${
      m.month.length
        ? [...m.month]
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((e) => `<div class="item"><div class="grow"><div class="t">${esc(e.desc || e.cat)}</div><div class="s">${shortDate(e.date)}${e.cuota ? ` · cuota ${e.cuota[0]} de ${e.cuota[1]}` : ''}${e.fixedId ? ' · fijo' : ''}${e.loanId ? ' · préstamo' : ''}</div></div><div class="amount">${money(e.amount)}</div></div>`)
            .join('')
        : '<div class="small muted">Sin movimientos con esta tarjeta en el mes.</div>'
    }
    ${fixed.length || loans.length ? `<h4 style="margin:14px 0 4px">Cargos que se pagan con esta tarjeta</h4>${[...fixed.map((f) => `<div class="item"><div class="grow t">${esc(f.name)}</div><div class="s">día ${f.day}</div><div class="amount">${money(f.amount)}</div></div>`), ...loans.map((l) => `<div class="item"><div class="grow t">Préstamo de ${esc(l.person)}</div><div class="amount">${money(l.cuota)}/mes</div></div>`)].join('')}` : ''}
    <div class="actions"><button class="primary" data-close>Listo</button></div>`,
    (sheet, close) => {
      sheet.querySelector('#edit').onclick = () => {
        close();
        cardSheet(c, onDone);
      };
      sheet.querySelector('#pay')?.addEventListener('click', () => paySheet(c, () => (onDone(), cardDetail(c, ym, onDone))));
      sheet.querySelector('#why')?.addEventListener('click', () => debtSheet(c));
      sheet.querySelector('#adjust')?.addEventListener('click', () => adjustSheet(c, () => (onDone(), cardDetail(c, ym, onDone))));
      sheet.addEventListener('click', (e) => {
        const id = e.target.closest('[data-delpay]')?.dataset.delpay;
        if (!id || !confirm('¿Eliminar este pago?')) return;
        const p = paymentsOf(c).find((x) => x.id === id);
        c.payments = paymentsOf(c).filter((x) => x.id !== id);
        if (p?.expenseId) state.finance.expenses = state.finance.expenses.filter((x) => x.id !== p.expenseId);
        save();
        onDone();
        cardDetail(c, ym, onDone);
      });
    }
  );
}

// Pagar la tarjeta: total facturado, toda la deuda u otro monto.
function paySheet(c, onDone) {
  const b = cardBill(c);
  const debt = cardDebt(c);
  openSheet(
    `<h3>Pagar ${esc(c.name)}</h3>
    <div class="breakdown"><div class="row between"><span class="muted">Por pagar${dueTxt(b)}</span><b>${money(b.left)}</b></div>
      <div class="row between"><span class="muted">Deuda total</span><span>${money(debt)}</span></div></div>
    ${
      c.base
        ? ''
        : `<label class="field">Deuda total según tu banco, antes de este pago<input id="base" inputmode="numeric" value="${Math.max(0, debt)}" placeholder="Cupo utilizado"></label>
      <div class="small muted" style="margin-top:4px">Sale en la app de tu banco como "cupo utilizado" o "deuda total". Se usa para que la deuda y el disponible cuadren con el banco.</div>`
    }
    <div class="mchips" style="margin-top:12px">${b.left ? `<button type="button" class="mchip" data-amt="${b.left}">Lo facturado ${money(b.left)}</button>` : ''}${debt > 0 ? `<button type="button" class="mchip" data-amt="${debt}">Toda la deuda ${money(debt)}</button>` : ''}</div>
    <div class="two"><label class="field">Monto pagado<input id="amt" inputmode="numeric" value="${b.left || ''}" placeholder="Ej: 150000"></label>
      <label class="field">Fecha<input id="date" type="date" value="${todayStr()}" max="${todayStr()}"></label></div>
    <label class="mod"><input type="checkbox" class="switch" id="asExp"><span class="grow"><b>Descontar de mi disponible del mes</b><small>Déjalo apagado si las compras de esta tarjeta ya están anotadas como gastos (así no se cuentan dos veces). Actívalo si pagas deuda antigua que no anotaste, o intereses y comisiones.</small></span></label>
    <div class="actions"><button class="ghost" data-close>Cancelar</button><button class="primary" id="ok">Registrar pago</button></div>`,
    (sheet, close) => {
      const $ = (q) => sheet.querySelector(q);
      sheet.querySelector('.mchips').onclick = (e) => {
        const a = e.target.closest('[data-amt]')?.dataset.amt;
        if (a) $('#amt').value = a;
      };
      $('#ok').onclick = () => {
        const amount = parseMoney($('#amt').value);
        const date = $('#date').value || todayStr();
        if (!amount) return toast('Escribe el monto que pagaste');
        if (!c.base) c.base = { date: addDaysStr(date, -1), amount: parseMoney($('#base').value) }; // deuda antes del pago
        const pay = { id: uid(), date, amount };
        if ($('#asExp').checked) {
          pay.expenseId = uid();
          state.finance.expenses.push({ id: pay.expenseId, amount, cat: 'Deudas / Créditos', desc: `Pago tarjeta ${c.name}`, date });
        }
        (c.payments ||= []).push(pay);
        save();
        close();
        toast('Pago registrado 💳');
        onDone();
      };
    }
  );
}

// Cuadrar con el banco: deuda total de hoy y lo facturado en el último estado de cuenta.
function adjustSheet(c, onDone) {
  const b = cardBill(c);
  openSheet(
    `<h3>Ajustar con mi banco</h3>
    <p class="small muted" style="margin-top:0">Copia las cifras que muestra la app o el estado de cuenta de tu banco. Desde hoy, la deuda se mueve con tus compras y pagos.</p>
    <label class="field">Deuda total hoy (cupo utilizado)<input id="debt" inputmode="numeric" value="${Math.max(0, cardDebt(c))}"></label>
    <label class="field">Monto facturado del estado de cuenta al ${dateLong(b.close)}<input id="bill" inputmode="numeric" value="${b.manual ? b.amount : ''}" placeholder="${b.amount ? `Estimado con tus compras: ${money(b.amount)}` : 'Lo que dice el estado de cuenta'}"></label>
    ${c.closeDay ? '' : '<div class="small muted" style="margin-top:4px">Tip: agrega el día de facturación de la tarjeta (Editar) para que el estado de cuenta se calcule como el del banco.</div>'}
    <div class="actions"><button class="ghost" data-close>Cancelar</button><button class="primary" id="ok">Guardar</button></div>`,
    (sheet, close) => {
      sheet.querySelector('#ok').onclick = () => {
        const today = todayStr();
        // la deuda que informa el banco hoy ya incluye las compras y pagos de hoy
        c.base = { date: today, amount: parseMoney(sheet.querySelector('#debt').value) };
        const bill = sheet.querySelector('#bill').value.trim();
        if (bill) c.bill = { close: b.close, amount: parseMoney(bill) };
        else delete c.bill;
        save();
        close();
        toast('Tarjeta ajustada con tu banco');
        onDone();
      };
    }
  );
}
const addDaysStr = (d, n) => {
  const x = new Date(d + 'T12:00');
  x.setDate(x.getDate() + n);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
};

export function cardSheet(c, onDone) {
  const editing = !!c;
  let kind = c?.kind || 'credit';
  openSheet(
    `<h3>${editing ? 'Editar tarjeta' : 'Nueva tarjeta'}</h3>
    <form id="f">
      <label class="field">Nombre<input name="name" required maxlength="30" value="${esc(c?.name)}" placeholder="Ej: Visa BancoEstado, CMR Falabella" autocomplete="off"></label>
      <div class="seg" id="kind" style="margin-top:10px"><button type="button" data-k="credit">Crédito</button><button type="button" data-k="debit">Débito</button></div>
      <div id="credit"><div class="two"><label class="field">Cupo total (opcional)<input name="limit" inputmode="numeric" value="${c?.limit || ''}" placeholder="Ej: 800000"></label>
        <label class="field">Día de pago (opcional)<input name="payDay" inputmode="numeric" maxlength="2" value="${c?.payDay || ''}" placeholder="Ej: 5"></label></div>
        <label class="field">Día de facturación o cierre (opcional)<input name="closeDay" inputmode="numeric" maxlength="2" value="${c?.closeDay || ''}" placeholder="Ej: 25 (sale en tu estado de cuenta)"></label></div>
      <p class="small muted">No escribas el número de la tarjeta: solo un nombre para reconocerla.</p>
      <div class="actions">${editing ? '<button type="button" class="danger" id="del">Eliminar</button>' : '<button type="button" class="ghost" data-close>Cancelar</button>'}<button class="primary">Guardar</button></div>
    </form>`,
    (sheet, close) => {
      const $ = (s) => sheet.querySelector(s);
      const drawKind = () => {
        sheet.querySelectorAll('#kind button').forEach((b) => b.classList.toggle('sel', b.dataset.k === kind));
        $('#credit').hidden = kind !== 'credit';
      };
      $('#kind').onclick = (e) => {
        const b = e.target.closest('[data-k]');
        if (b) (kind = b.dataset.k), drawKind();
      };
      drawKind();
      $('#f').addEventListener('submit', (ev) => {
        ev.preventDefault();
        const f = new FormData(ev.target);
        const name = f.get('name').trim();
        if (!name) return toast('Ponle un nombre a la tarjeta');
        if (/\d{6,}/.test(name.replace(/\s/g, ''))) return toast('No escribas el número de la tarjeta, solo un nombre');
        const day = (k) => (kind === 'credit' ? Math.min(31, Math.max(0, parseInt(f.get(k), 10) || 0)) : 0);
        const data = { name, kind, limit: kind === 'credit' ? parseMoney(f.get('limit')) : 0, payDay: day('payDay'), closeDay: day('closeDay') };
        if (editing) Object.assign(c, data);
        else cards().push({ id: uid(), ...data });
        save();
        close();
        toast('Tarjeta guardada');
        onDone();
      });
      $('#del')?.addEventListener('click', () => {
        if (!confirm(`¿Eliminar la tarjeta "${c.name}"? Los gastos se conservan, pero quedan sin tarjeta.`)) return;
        state.finance.cards = cards().filter((x) => x !== c);
        for (const x of [...state.finance.expenses, ...state.finance.fixed, ...state.finance.loans]) if (x.cardId === c.id) delete x.cardId;
        save();
        close();
        onDone();
      });
    }
  );
}
