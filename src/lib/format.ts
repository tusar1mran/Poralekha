import type { AnySubjectKey } from "./types";

const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

export function toBanglaDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export function toEnglishDigits(input: string): string {
  return input.replace(/[০-৯]/g, (d) => {
    const idx = BN_DIGITS.indexOf(d);
    return idx >= 0 ? String(idx) : d;
  });
}

export function getSubjectLabel(key: AnySubjectKey): string {
  switch (key) {
    case "bangla":
      return "বাংলা";
    case "english":
      return "ইংরেজি";
    case "math":
      return "গণিত";
    case "gk_and_ict":
      return "সাধারণ জ্ঞান ও আইসিটি";
    case "focus":
      return "সাপ্তাহিক বিশেষ অনুশীলন";
    case "banking_economy":
      return "ব্যাংকিং ও অর্থনীতি";
    case "bank_math":
      return "ব্যাংক ম্যাথ";
    case "bank_english":
      return "ব্যাংক ইংলিশ";
    case "analytical":
      return "অ্যানালিটিক্যাল অ্যাবিলিটি";
    case "bank_ict":
      return "ব্যাংকিং আইসিটি";
    case "bank_bangla":
      return "ব্যাংক বাংলা";
    case "written_viva":
      return "লিখিত ও ভাইভা";
    default:
      return key;
  }
}

export function getSubjectBadgeClass(_key: AnySubjectKey): string {
  return "bg-[var(--bg-surface-alt)] text-[var(--text-primary)] border-[var(--border-strong)]";
}

export function buildLecturePrompt(
  template: string,
  week: number,
  month: number,
  theme: string,
  subjects?: { bangla: string; english: string; math: string; gk_and_ict: string },
  focus?: string
): string {
  const bnWeek = toBanglaDigits(week);
  const replacements: Record<string, string> = {
    "{{WEEK}}": bnWeek,
    "{{MONTH}}": String(month),
    "{{THEME}}": theme,
    "{{BANGLA}}": subjects?.bangla ?? focus ?? "সমন্বিত বাংলা অনুশীলন",
    "{{ENGLISH}}": subjects?.english ?? focus ?? "সমন্বিত ইংরেজি অনুশীলন",
    "{{MATH}}": subjects?.math ?? focus ?? "সমন্বিত গণিত অনুশীলন",
    "{{GK_AND_ICT}}": subjects?.gk_and_ict ?? focus ?? "সমন্বিত সাধারণ জ্ঞান ও আইসিটি অনুশীলন",
  };
  let output = template;
  for (const [token, value] of Object.entries(replacements)) {
    output = output.split(token).join(value);
  }
  return output;
}

/** Format an exam set title with its Bangla year suffix when not already present. */
export function examSetDisplayTitle(set: { title: string; year: number | null }): string {
  if (!set.year) return set.title;
  const bnYear = toBanglaDigits(set.year);
  if (set.title.includes(bnYear) || set.title.includes(String(set.year))) {
    return set.title;
  }
  return `${set.title} (${bnYear})`;
}
