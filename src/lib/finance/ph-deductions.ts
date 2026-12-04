export interface PhNetIncomeEstimate {
  grossMonthly: number;
  sssEmployee: number;
  philHealthEmployee: number;
  pagIbigEmployee: number;
  withholdingTax: number;
  totalDeductions: number;
  estimatedNetMonthly: number;
}

const SSS_EMPLOYEE_RATE = 0.05;
const SSS_MSC_MIN = 5000;
const SSS_MSC_MAX = 35000;
const SSS_MSC_STEP = 500;

const PHILHEALTH_EMPLOYEE_RATE = 0.025;
const PHILHEALTH_FLOOR = 10000;
const PHILHEALTH_CEILING = 100000;

const PAGIBIG_LOW_THRESHOLD = 1500;
const PAGIBIG_LOW_RATE = 0.01;
const PAGIBIG_STD_RATE = 0.02;
const PAGIBIG_SALARY_CAP = 10000;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function estimatePhNetIncome(
  grossMonthly: number,
  extraWithholdingTax = 0
): PhNetIncomeEstimate {
  if (!Number.isFinite(grossMonthly) || grossMonthly <= 0) {
    return {
      grossMonthly: 0,
      sssEmployee: 0,
      philHealthEmployee: 0,
      pagIbigEmployee: 0,
      withholdingTax: 0,
      totalDeductions: 0,
      estimatedNetMonthly: 0,
    };
  }

  const roundedMsc = Math.round(grossMonthly / SSS_MSC_STEP) * SSS_MSC_STEP;
  const sssMsc = clamp(roundedMsc, SSS_MSC_MIN, SSS_MSC_MAX);
  const sssEmployee = round2(sssMsc * SSS_EMPLOYEE_RATE);

  const philHealthBase = clamp(grossMonthly, PHILHEALTH_FLOOR, PHILHEALTH_CEILING);
  const philHealthEmployee = round2(philHealthBase * PHILHEALTH_EMPLOYEE_RATE);

  const pagIbigBase = Math.min(grossMonthly, PAGIBIG_SALARY_CAP);
  const pagIbigRate =
    grossMonthly <= PAGIBIG_LOW_THRESHOLD ? PAGIBIG_LOW_RATE : PAGIBIG_STD_RATE;
  const pagIbigEmployee = round2(pagIbigBase * pagIbigRate);

  const withholdingTax =
    Number.isFinite(extraWithholdingTax) && extraWithholdingTax > 0
      ? round2(extraWithholdingTax)
      : 0;

  const totalDeductions = round2(
    sssEmployee + philHealthEmployee + pagIbigEmployee + withholdingTax
  );
  const estimatedNetMonthly = Math.max(0, round2(grossMonthly - totalDeductions));

  return {
    grossMonthly: round2(grossMonthly),
    sssEmployee,
    philHealthEmployee,
    pagIbigEmployee,
    withholdingTax,
    totalDeductions,
    estimatedNetMonthly,
  };
}
