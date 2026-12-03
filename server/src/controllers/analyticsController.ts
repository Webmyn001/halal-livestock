import type { Request, Response } from 'express';
import { SiteVisit } from '../models/SiteVisit';
import { sendSuccess } from '../utils/apiResponse';
import type { RecordVisitInput, VisitorAnalyticsQuery } from '../validation/analyticsSchemas';
import { recordVisitSchema, visitorAnalyticsQuerySchema } from '../validation/analyticsSchemas';

const BUSINESS_TIMEZONE = 'Africa/Lagos';

interface DailyCountRow {
  _id: string;
  visitors: number;
}

interface UniqueCountRow {
  count: number;
}

function businessDay(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: BUSINESS_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? '';
  return `${value('year')}-${value('month')}-${value('day')}`;
}

function shiftDay(dateKey: string, offset: number): string {
  const date = new Date(`${dateKey}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function dayLabel(dateKey: string): string {
  return new Date(`${dateKey}T12:00:00Z`).toLocaleDateString('en-NG', { weekday: 'short', timeZone: 'UTC' });
}

function fullDayLabel(dateKey: string): string {
  return new Date(`${dateKey}T12:00:00Z`).toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** Public beacon. It is idempotent per browser per day, so reloads never double count. */
export async function recordVisit(req: Request, res: Response): Promise<void> {
  const input = recordVisitSchema.parse(req.body) as RecordVisitInput;
  const date = businessDay();

  // Make sure the browser/day uniqueness index exists before the first upsert.
  await SiteVisit.init();

  try {
    await SiteVisit.updateOne(
      { visitorId: input.visitorId, date },
      { $setOnInsert: { visitorId: input.visitorId, date } },
      { upsert: true }
    );
  } catch (err) {
    // Another tab may have written the same browser/day first. That is still one visitor.
    if ((err as { code?: number }).code !== 11000) throw err;
  }

  sendSuccess(res, { recorded: true });
}

export async function getVisitorAnalytics(req: Request, res: Response): Promise<void> {
  const query = visitorAnalyticsQuerySchema.parse(req.query) as VisitorAnalyticsQuery;
  const today = businessDay();
  const firstDay = shiftDay(today, -(query.days - 1));

  const [rows, uniqueRows] = await Promise.all([
    SiteVisit.aggregate<DailyCountRow>([
      { $match: { date: { $gte: firstDay, $lte: today } } },
      { $group: { _id: '$date', visitors: { $sum: 1 } } },
    ]),
    SiteVisit.aggregate<UniqueCountRow>([{ $group: { _id: '$visitorId' } }, { $count: 'count' }]),
  ]);

  const byDate = new Map(rows.map((row) => [row._id, row.visitors]));
  const series = Array.from({ length: query.days }, (_, index) => {
    const date = shiftDay(firstDay, index);
    return {
      date,
      label: dayLabel(date),
      fullLabel: fullDayLabel(date),
      visitors: byDate.get(date) ?? 0,
    };
  });

  const periodVisitors = series.reduce((sum, day) => sum + day.visitors, 0);
  const peakVisitors = series.reduce((max, day) => Math.max(max, day.visitors), 0);

  sendSuccess(res, {
    analytics: {
      days: query.days,
      timezone: BUSINESS_TIMEZONE,
      todayVisitors: byDate.get(today) ?? 0,
      periodVisitors,
      uniqueVisitors: uniqueRows[0]?.count ?? 0,
      averageVisitors: Math.round(periodVisitors / query.days),
      peakVisitors,
      series,
    },
  });
}
