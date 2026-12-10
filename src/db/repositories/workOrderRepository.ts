import type {
  WorkOrder,
  WorkOrderCreate,
  WorkOrderUpdate,
  WorkOrderFilter,
  WorkOrderItem,
  WorkOrderItemCreate,
  WorkOrderItemUpdate,
  WorkOrderPaymentStatus
} from '../../shared/types'
import { getDatabase } from '../connection'
import { getHourlyRate, getVatRate } from './settingsRepository'
import { calcTotals } from '../../shared/calcTotals'

function getTodayPrefix(prefix: string): string {
  const now = new Date()
  const yyyy = now.getFullYear()
  const mm = String(now.getMonth() + 1).padStart(2, '0')
  const dd = String(now.getDate()).padStart(2, '0')
  return `${prefix}-${yyyy}${mm}${dd}-`
}

function generateOrderNumber(db: ReturnType<typeof getDatabase>): string {
  const todayPrefix = getTodayPrefix('WO')
  const row = db
    .prepare('SELECT order_number FROM work_orders WHERE order_number LIKE ? ORDER BY order_number DESC LIMIT 1')
    .get(`${todayPrefix}%`) as { order_number: string } | undefined

  let next = 1
  if (row?.order_number) {
    const suffix = row.order_number.slice(-3)
    next = Number.parseInt(suffix, 10) + 1
  }

  return `${todayPrefix}${String(next).padStart(3, '0')}`
}

function resolvePaymentStatus(totalCost: number, paidAmount: number): WorkOrderPaymentStatus {
  if (paidAmount <= 0) return 'pending'
  if (paidAmount >= totalCost) return 'paid'
  return 'partial'
}

export function recalculatePaymentStatus(workOrderId: number): void {
  const db = getDatabase()

  const workOrder = getById(workOrderId)
  if (!workOrder) {
    throw new Error(`Work order ${workOrderId} not found`)
  }

  const paymentRow = db
    .prepare('SELECT COALESCE(SUM(amount), 0) AS total FROM payments WHERE work_order_id = ?')
    .get(workOrderId) as { total: number }

  const paidAmount = Number(paymentRow.total)
  const newStatus = resolvePaymentStatus(workOrder.customer_total, paidAmount)

  db.prepare('UPDATE work_orders SET payment_status = ?, updated_at = datetime(\'now\') WHERE id = ?').run(
    newStatus,
    workOrderId
  )
}

function getLineItemsRaw(workOrderId: number): WorkOrderItem[] {
  const db = getDatabase()
  const rows = db
    .prepare('SELECT * FROM work_order_items WHERE work_order_id = ? ORDER BY id')
    .all(workOrderId) as Record<string, unknown>[]
  return rows.map(mapItemRow)
}

export function recalculateTotals(workOrderId: number): void {
  const db = getDatabase()
  const workOrder = getById(workOrderId)
  if (!workOrder) {
    throw new Error(`Work order ${workOrderId} not found`)
  }

  const items = getLineItemsRaw(workOrderId)
  const totals = calcTotals(items, workOrder.labor_hours, workOrder.hourly_rate, workOrder.vat_rate)

  const paidRow = db
    .prepare('SELECT COALESCE(SUM(amount), 0) AS total FROM payments WHERE work_order_id = ?')
    .get(workOrderId) as { total: number }
  if (Math.round(Number(paidRow.total) * 100) > Math.round(totals.customer_total * 100)) {
    throw new Error(TOTAL_BELOW_PAID)
  }

  db.prepare(
    `UPDATE work_orders
     SET customer_total = ?, workshop_total = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(totals.customer_total, totals.workshop_total, workOrderId)

  // A new total can turn a partial order into a paid one
  recalculatePaymentStatus(workOrderId)
}

// The total can never drop below what was already collected. Callers run in
// a transaction so the change that caused it is rolled back.
export const TOTAL_BELOW_PAID = 'TOTAL_BELOW_PAID'
export const LINE_ITEM_DESCRIPTION_REQUIRED = 'LINE_ITEM_DESCRIPTION_REQUIRED'

function inTransaction<T>(fn: () => T): T {
  return getDatabase().transaction(fn)()
}

function validateMileage(mileageIn?: number | null, mileageOut?: number | null): void {
  if (mileageIn !== undefined && mileageIn !== null && mileageOut !== undefined && mileageOut !== null) {
    if (mileageOut < mileageIn) {
      throw new Error('Mileage out must be greater than or equal to mileage in')
    }
  }
}

function mapRow(row: unknown): WorkOrder {
  const r = row as Record<string, unknown>
  return {
    id: r.id as number,
    vehicle_id: r.vehicle_id as number,
    customer_id: r.customer_id as number,
    quote_id: r.quote_id as number | null,
    order_number: r.order_number as string,
    date_in: r.date_in as string,
    date_out: r.date_out as string | null,
    mileage_in: r.mileage_in as number | null,
    mileage_out: r.mileage_out as number | null,
    description: r.description as string | null,
    labor_hours: Number(r.labor_hours ?? 0),
    hourly_rate: Number(r.hourly_rate ?? 0),
    vat_rate: Number(r.vat_rate ?? 0.21),
    customer_total: Number(r.customer_total ?? 0),
    workshop_total: Number(r.workshop_total ?? 0),
    payment_status: r.payment_status as WorkOrderPaymentStatus,
    notes: r.notes as string | null,
    created_at: r.created_at as string,
    updated_at: r.updated_at as string
  }
}

function mapItemRow(row: unknown): WorkOrderItem {
  const r = row as Record<string, unknown>
  return {
    id: r.id as number,
    work_order_id: r.work_order_id as number,
    description: r.description as string,
    quantity: Number(r.quantity ?? 1),
    customer_price: Number(r.customer_price ?? 0),
    workshop_price: Number(r.workshop_price ?? 0),
    item_type: r.item_type as 'parts' | 'labor',
    vat_exempt: Number(r.vat_exempt ?? 0) === 1,
    created_at: r.created_at as string,
    updated_at: r.updated_at as string
  }
}

export function list(filter?: WorkOrderFilter): WorkOrder[] {
  const db = getDatabase()

  const sql = `
    SELECT * FROM work_orders
    WHERE (? IS NULL OR customer_id = ?)
      AND (? IS NULL OR vehicle_id = ?)
      AND (? IS NULL OR date_in >= ?)
      AND (? IS NULL OR date_in <= ?)
      AND (? IS NULL OR payment_status = ?)
    ORDER BY date_in DESC, id DESC
  `

  const customerId = filter?.customer_id ?? null
  const vehicleId = filter?.vehicle_id ?? null
  const dateFrom = filter?.date_from ?? null
  const dateTo = filter?.date_to ?? null
  const paymentStatus = filter?.payment_status ?? null

  const rows = db
    .prepare(sql)
    .all(
      customerId,
      customerId,
      vehicleId,
      vehicleId,
      dateFrom,
      dateFrom,
      dateTo,
      dateTo,
      paymentStatus,
      paymentStatus
    ) as Record<string, unknown>[]

  return rows.map(mapRow)
}

export function getById(id: number): WorkOrder | undefined {
  const db = getDatabase()
  const row = db.prepare('SELECT * FROM work_orders WHERE id = ?').get(id)
  return row ? mapRow(row) : undefined
}

export function create(data: WorkOrderCreate): WorkOrder {
  const db = getDatabase()

  validateMileage(data.mileage_in, data.mileage_out)

  const dateIn = data.date_in ?? new Date().toISOString().slice(0, 10)
  const hourlyRate = data.hourly_rate ?? getHourlyRate()
  const laborHours = data.labor_hours ?? 0
  const vatRate = getVatRate()
  const orderNumber = generateOrderNumber(db)

  const result = db
    .prepare(
      `
      INSERT INTO work_orders (
        vehicle_id, customer_id, quote_id, order_number, date_in, date_out,
        mileage_in, mileage_out, description, labor_hours, hourly_rate, vat_rate, customer_total, workshop_total, payment_status, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 'pending', ?)
    `
    )
    .run(
      data.vehicle_id,
      data.customer_id,
      data.quote_id ?? null,
      orderNumber,
      dateIn,
      data.date_out ?? null,
      data.mileage_in ?? null,
      data.mileage_out ?? null,
      data.description ?? null,
      laborHours,
      hourlyRate,
      vatRate,
      data.notes ?? null
    )

  const workOrderId = Number(result.lastInsertRowid)
  recalculateTotals(workOrderId)

  const workOrder = getById(workOrderId)
  if (!workOrder) {
    throw new Error('Failed to create work order')
  }
  return workOrder
}

// Once paid, the fields that decide the amount and who owes it are frozen.
// Exit date, mileage, description and notes stay editable. The renderer
// matches this code.
export const WORK_ORDER_PAID_LOCKED = 'WORK_ORDER_PAID_LOCKED'

const BILLING_FIELDS = ['customer_id', 'vehicle_id', 'quote_id', 'date_in', 'labor_hours', 'hourly_rate'] as const

function assertBillingUnchanged(existing: WorkOrder, data: WorkOrderUpdate): void {
  if (existing.payment_status !== 'paid') return
  for (const field of BILLING_FIELDS) {
    if (field in data && (data[field] ?? null) !== (existing[field] ?? null)) {
      throw new Error(WORK_ORDER_PAID_LOCKED)
    }
  }
}

export function update(id: number, data: WorkOrderUpdate): WorkOrder {
  return inTransaction(() => updateUnchecked(id, data))
}

function updateUnchecked(id: number, data: WorkOrderUpdate): WorkOrder {
  const db = getDatabase()

  const existing = getById(id)
  if (!existing) {
    throw new Error(`Work order ${id} not found`)
  }

  assertBillingUnchanged(existing, data)

  const vehicleId = 'vehicle_id' in data ? data.vehicle_id : existing.vehicle_id
  const customerId = 'customer_id' in data ? data.customer_id : existing.customer_id
  const quoteId = 'quote_id' in data ? data.quote_id : existing.quote_id
  const dateIn = 'date_in' in data ? data.date_in : existing.date_in
  const dateOut = 'date_out' in data ? data.date_out : existing.date_out
  const mileageIn = 'mileage_in' in data ? data.mileage_in : existing.mileage_in
  const mileageOut = 'mileage_out' in data ? data.mileage_out : existing.mileage_out
  const description = 'description' in data ? data.description : existing.description
  const laborHours = 'labor_hours' in data ? data.labor_hours : existing.labor_hours
  const hourlyRate = 'hourly_rate' in data ? data.hourly_rate : existing.hourly_rate
  const notes = 'notes' in data ? data.notes : existing.notes

  validateMileage(mileageIn, mileageOut)

  const result = db
    .prepare(
      `
      UPDATE work_orders
      SET vehicle_id = ?,
          customer_id = ?,
          quote_id = ?,
          date_in = ?,
          date_out = ?,
          mileage_in = ?,
          mileage_out = ?,
          description = ?,
          labor_hours = ?,
          hourly_rate = ?,
          notes = ?,
          updated_at = datetime('now')
      WHERE id = ?
    `
    )
    .run(
      vehicleId ?? existing.vehicle_id,
      customerId ?? existing.customer_id,
      quoteId ?? null,
      dateIn,
      dateOut ?? null,
      mileageIn ?? null,
      mileageOut ?? null,
      description ?? null,
      laborHours ?? 0,
      hourlyRate ?? 0,
      notes ?? null,
      id
    )

  if (result.changes === 0) {
    throw new Error(`Work order ${id} not updated`)
  }

  recalculateTotals(id)

  const workOrder = getById(id)
  if (!workOrder) {
    throw new Error(`Work order ${id} disappeared after update`)
  }
  return workOrder
}

export function remove(id: number): void {
  const db = getDatabase()

  const existing = getById(id)
  if (!existing) {
    throw new Error(`Work order ${id} not found`)
  }

  const result = db.prepare('DELETE FROM work_orders WHERE id = ?').run(id)
  if (result.changes === 0) {
    throw new Error(`Work order ${id} not found`)
  }
}

export function getLineItems(workOrderId: number): WorkOrderItem[] {
  return getLineItemsRaw(workOrderId)
}

export function addLineItem(workOrderId: number, data: WorkOrderItemCreate): WorkOrderItem {
  return inTransaction(() => addLineItemUnchecked(workOrderId, data))
}

function addLineItemUnchecked(workOrderId: number, data: WorkOrderItemCreate): WorkOrderItem {
  const db = getDatabase()

  const workOrder = getById(workOrderId)
  if (!workOrder) {
    throw new Error(`Work order ${workOrderId} not found`)
  }

  if (workOrder.payment_status === 'paid') {
    throw new Error('Cannot edit line items on a paid work order')
  }

  const quantity = data.quantity ?? 1
  const customerPrice = data.customer_price ?? 0
  const workshopPrice = data.workshop_price ?? 0
  const itemType = data.item_type ?? 'parts'
  const vatExempt = data.vat_exempt === true ? 1 : 0

  if (quantity <= 0) {
    throw new Error('Quantity must be greater than zero')
  }

  if (!(data.description ?? '').trim()) {
    throw new Error(LINE_ITEM_DESCRIPTION_REQUIRED)
  }

  if (customerPrice < 0 || workshopPrice < 0) {
    throw new Error('Price must be non-negative')
  }

  const result = db
    .prepare(
      `
      INSERT INTO work_order_items (work_order_id, description, quantity, customer_price, workshop_price, item_type, vat_exempt)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `
    )
    .run(workOrderId, data.description, quantity, customerPrice, workshopPrice, itemType, vatExempt)

  recalculateTotals(workOrderId)

  const item = db.prepare('SELECT * FROM work_order_items WHERE id = ?').get(Number(result.lastInsertRowid))
  if (!item) {
    throw new Error('Failed to create work order item')
  }
  return mapItemRow(item)
}

export function updateLineItem(itemId: number, data: WorkOrderItemUpdate): WorkOrderItem {
  return inTransaction(() => updateLineItemUnchecked(itemId, data))
}

function updateLineItemUnchecked(itemId: number, data: WorkOrderItemUpdate): WorkOrderItem {
  const db = getDatabase()

  const existing = db.prepare('SELECT * FROM work_order_items WHERE id = ?').get(itemId) as Record<
    string,
    unknown
  > | undefined
  if (!existing) {
    throw new Error(`Work order item ${itemId} not found`)
  }

  const workOrderId = existing.work_order_id as number
  const workOrder = getById(workOrderId)
  if (!workOrder) {
    throw new Error(`Work order ${workOrderId} not found`)
  }

  if (workOrder.payment_status === 'paid') {
    throw new Error('Cannot edit line items on a paid work order')
  }

  const description = (data.description ?? existing.description) as string
  const quantity = data.quantity ?? (existing.quantity as number)
  const customerPrice = data.customer_price ?? (existing.customer_price as number)
  const workshopPrice = data.workshop_price ?? (existing.workshop_price as number)
  const itemType = (data.item_type ?? existing.item_type) as 'parts' | 'labor'
  const vatExempt =
    data.vat_exempt === undefined ? Number(existing.vat_exempt ?? 0) : data.vat_exempt ? 1 : 0

  if (quantity <= 0) {
    throw new Error('Quantity must be greater than zero')
  }

  if (!description.trim()) {
    throw new Error(LINE_ITEM_DESCRIPTION_REQUIRED)
  }

  if (customerPrice < 0 || workshopPrice < 0) {
    throw new Error('Price must be non-negative')
  }

  const result = db
    .prepare(
      `
      UPDATE work_order_items
      SET description = ?,
          quantity = ?,
          customer_price = ?,
          workshop_price = ?,
          item_type = ?,
          vat_exempt = ?,
          updated_at = datetime('now')
      WHERE id = ?
    `
    )
    .run(description, quantity, customerPrice, workshopPrice, itemType, vatExempt, itemId)

  if (result.changes === 0) {
    throw new Error(`Work order item ${itemId} not updated`)
  }

  recalculateTotals(workOrderId)

  const item = db.prepare('SELECT * FROM work_order_items WHERE id = ?').get(itemId)
  if (!item) {
    throw new Error(`Work order item ${itemId} disappeared after update`)
  }
  return mapItemRow(item)
}

export function deleteLineItem(itemId: number): void {
  return inTransaction(() => deleteLineItemUnchecked(itemId))
}

function deleteLineItemUnchecked(itemId: number): void {
  const db = getDatabase()

  const existing = db.prepare('SELECT * FROM work_order_items WHERE id = ?').get(itemId) as Record<
    string,
    unknown
  > | undefined
  if (!existing) {
    throw new Error(`Work order item ${itemId} not found`)
  }

  const workOrderId = existing.work_order_id as number
  const workOrder = getById(workOrderId)
  if (workOrder && workOrder.payment_status === 'paid') {
    throw new Error('Cannot edit line items on a paid work order')
  }

  const result = db.prepare('DELETE FROM work_order_items WHERE id = ?').run(itemId)
  if (result.changes === 0) {
    throw new Error(`Work order item ${itemId} not found`)
  }

  recalculateTotals(workOrderId)
}

export const workOrderRepository = {
  list,
  getById,
  create,
  update,
  delete: remove,
  getLineItems,
  addLineItem,
  updateLineItem,
  deleteLineItem
}
