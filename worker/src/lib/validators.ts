import { type Issue, readEnum, readInt, readNumber, readString, throwIfIssues } from './http';
import type { BookInput, CourseInput } from './records';

export const PARITY = ['every', 'odd', 'even'] as const;
export const CONDITIONS = ['全新', '九成新', '八成新', '七成及以下'] as const;
export const BOOK_STATUSES = ['on_sale', 'sold', 'off_shelf'] as const;
export const TARGET_TYPES = ['classroom', 'book'] as const;
export const THEMES = ['light', 'dark'] as const;
export const SCHEDULE_VIEWS = ['week', 'day'] as const;
export const CLASSROOM_VIEWS = ['list', 'matrix'] as const;
export const BOOKS_VIEWS = ['card', 'list'] as const;
export const COVER_KEY_PATTERN = /^covers\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9-]+\.(jpg|png|webp)$/;

export function readCourseInput(body: Record<string, unknown>, maxSection: number): CourseInput {
  const issues: Issue[] = [];
  const name = readString(body, 'name', issues, { required: true, max: 100, label: '课程名' });
  const teacher = readString(body, 'teacher', issues, { max: 50, label: '授课教师' });
  const location = readString(body, 'location', issues, { max: 100, label: '上课地点' });
  const weekday = readInt(body, 'weekday', issues, { required: true, min: 1, max: 7, label: '星期' });
  const startSection = readInt(body, 'startSection', issues, {
    required: true,
    min: 1,
    max: maxSection,
    label: '起始节次',
  });
  const endSection = readInt(body, 'endSection', issues, {
    required: true,
    min: 1,
    max: maxSection,
    label: '结束节次',
  });
  const startWeek = readInt(body, 'startWeek', issues, { required: true, min: 1, max: 20, label: '起始周' });
  const endWeek = readInt(body, 'endWeek', issues, { required: true, min: 1, max: 20, label: '结束周' });
  const parity = readEnum(body, 'parity', issues, PARITY, { required: true, label: '单双周规则' });

  if (startSection !== null && endSection !== null && startSection > endSection) {
    issues.push({ field: 'endSection', message: '结束节次不能小于起始节次' });
  }
  if (startWeek !== null && endWeek !== null && startWeek > endWeek) {
    issues.push({ field: 'endWeek', message: '结束周不能小于起始周' });
  }
  throwIfIssues(issues);

  return {
    name: name as string,
    teacher,
    location,
    weekday: weekday as number,
    startSection: startSection as number,
    endSection: endSection as number,
    startWeek: startWeek as number,
    endWeek: endWeek as number,
    parity: parity as string,
  };
}

export function readBookInput(body: Record<string, unknown>): BookInput {
  const issues: Issue[] = [];
  const title = readString(body, 'title', issues, { required: true, max: 100, label: '书名' });
  const author = readString(body, 'author', issues, { max: 100, label: '作者' });
  const courseName = readString(body, 'courseName', issues, { max: 100, label: '对应课程' });
  const price = readNumber(body, 'price', issues, { required: true, min: 0, label: '售价' });
  const condition = readEnum(body, 'condition', issues, CONDITIONS, { required: true, label: '成色' });
  const contact = readString(body, 'contact', issues, { required: true, max: 100, label: '联系方式' });
  const description = readString(body, 'description', issues, { max: 1000, label: '书况描述' });
  const coverKey = readString(body, 'coverKey', issues, { max: 200, label: '封面图' });

  if (coverKey !== null && !COVER_KEY_PATTERN.test(coverKey)) {
    issues.push({ field: 'coverKey', message: '封面图标识不合法' });
  }
  throwIfIssues(issues);

  return {
    title: title as string,
    author,
    courseName,
    price: Math.round((price as number) * 100) / 100,
    condition: condition as string,
    contact: contact as string,
    description,
    coverKey,
  };
}
