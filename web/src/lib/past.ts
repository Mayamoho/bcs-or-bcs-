// Facts about the past preliminary exams: the day, and how many questions the paper had.

const days: Record<number, string> = {
  27: "2005-11-18", 28: "2008-11-28", 29: "2009-08-14", 30: "2010-07-30", 31: "2011-05-27", 33: "2012-06-01", 34: "2013-05-24", 35: "2015-03-06", 36: "2016-01-08", 37: "2016-09-30",
  38: "2017-12-29", 40: "2019-05-03", 41: "2021-03-19", 43: "2021-10-29", 44: "2022-05-27", 45: "2023-05-19", 46: "2024-04-26", 47: "2025-09-19", 50: "2026-01-30",
};

/** The day of an exam, or undefined for one we do not know, such as an exam an admin has added. */
export const examDay = (bcs: number): string | undefined => days[bcs];

/** Since the 35th BCS the preliminary has 200 questions. */
export const paperSize = (bcs: number) => (bcs < 35 ? 100 : 200);
