export interface StoreScheduleSettings {
  open_time: string
  close_time: string
  working_days: number[]
  same_day_cutoff: string
  delivery_slots: string[]
  slot_capacity?: number
}

export function getIstanbulNow(): {
  dateStr: string
  timeStr: string
  minutesOfDay: number
  dayOfWeek: number
} {
  const now = new Date()
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now)

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00'
  const year = get('year')
  const month = get('month')
  const day = get('day')
  const hourNum = Number(get('hour')) % 24
  const minNum = Number(get('minute'))
  const dateStr = `${year}-${month}-${day}`
  const timeStr = `${String(hourNum).padStart(2, '0')}:${String(minNum).padStart(2, '0')}`
  const localMidnight = new Date(`${dateStr}T12:00:00Z`)
  const dayOfWeek = localMidnight.getUTCDay()

  return {
    dateStr,
    timeStr,
    minutesOfDay: hourNum * 60 + minNum,
    dayOfWeek,
  }
}

export function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0
  return h * 60 + m
}

export function getAvailableSlotsForDate(
  settings: StoreScheduleSettings,
  targetDateStr: string
): {
  isWorkingDay: boolean
  isSameDay: boolean
  sameDayAllowed: boolean
  availableSlots: string[]
  reason?: string
} {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDateStr)) {
    return {
      isWorkingDay: false,
      isSameDay: false,
      sameDayAllowed: false,
      availableSlots: [],
      reason: 'Geçersiz tarih formatı.',
    }
  }

  const ist = getIstanbulNow()
  if (targetDateStr < ist.dateStr) {
    return {
      isWorkingDay: false,
      isSameDay: false,
      sameDayAllowed: false,
      availableSlots: [],
      reason: 'Geçmiş bir tarih seçilemez.',
    }
  }

  const targetMid = new Date(`${targetDateStr}T12:00:00Z`)
  const weekday = targetMid.getUTCDay()
  const isWorkingDay = settings.working_days.includes(weekday)
  if (!isWorkingDay) {
    return {
      isWorkingDay: false,
      isSameDay: targetDateStr === ist.dateStr,
      sameDayAllowed: false,
      availableSlots: [],
      reason: 'Seçilen gün işletme kapalıdır.',
    }
  }

  const isSameDay = targetDateStr === ist.dateStr
  if (!isSameDay) {
    return {
      isWorkingDay: true,
      isSameDay: false,
      sameDayAllowed: true,
      availableSlots: [...settings.delivery_slots],
    }
  }

  const cutoffMinutes = parseTimeToMinutes(settings.same_day_cutoff)
  if (ist.minutesOfDay >= cutoffMinutes) {
    return {
      isWorkingDay: true,
      isSameDay: true,
      sameDayAllowed: false,
      availableSlots: [],
      reason: `Aynı gün teslimat için son sipariş saati (${settings.same_day_cutoff}) geçmiştir.`,
    }
  }

  const availableSlots = settings.delivery_slots.filter((slot) => {
    const parts = slot.split('-')
    if (parts.length !== 2) return true
    const endMinutes = parseTimeToMinutes(parts[1].trim())
    // Slot must have at least 30 minutes left before end
    return endMinutes - 30 > ist.minutesOfDay
  })

  return {
    isWorkingDay: true,
    isSameDay: true,
    sameDayAllowed: availableSlots.length > 0,
    availableSlots,
    reason: availableSlots.length === 0 ? 'Bugün için uygun teslimat saat aralığı kalmamıştır.' : undefined,
  }
}

export interface SlotAvailabilityDetail {
  slot: string
  available: boolean
  remaining: number | null
  isFull: boolean
}

export function getSlotAvailabilityWithQuota(
  settings: StoreScheduleSettings,
  targetDateStr: string,
  slotCounts: Map<string, number>
): {
  isWorkingDay: boolean
  isSameDay: boolean
  sameDayAllowed: boolean
  availableSlots: string[]
  slotDetails: SlotAvailabilityDetail[]
  reason?: string
} {
  const base = getAvailableSlotsForDate(settings, targetDateStr)
  const cap = Number(settings.slot_capacity ?? 0)

  const slotDetails: SlotAvailabilityDetail[] = settings.delivery_slots.map((slot) => {
    const timeAvailable = base.availableSlots.includes(slot)
    if (cap <= 0) {
      return {
        slot,
        available: timeAvailable,
        remaining: null,
        isFull: false,
      }
    }
    const used = slotCounts.get(slot) ?? 0
    const remaining = Math.max(0, cap - used)
    const isFull = remaining === 0
    return {
      slot,
      available: timeAvailable && !isFull,
      remaining,
      isFull,
    }
  })

  const availableSlots = slotDetails.filter((d) => d.available).map((d) => d.slot)
  const sameDayAllowed = base.isSameDay ? base.sameDayAllowed && availableSlots.length > 0 : base.sameDayAllowed

  let reason = base.reason
  if (!reason && base.availableSlots.length > 0 && availableSlots.length === 0 && cap > 0) {
    reason = 'Seçilen tarihteki tüm teslimat saat aralıklarının kotası dolmuştur.'
  }

  return {
    isWorkingDay: base.isWorkingDay,
    isSameDay: base.isSameDay,
    sameDayAllowed,
    availableSlots,
    slotDetails,
    reason,
  }
}
