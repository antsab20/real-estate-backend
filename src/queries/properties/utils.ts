import type { QueryValues } from "./types";

export type SqlFilterBuilder = {
  where: string[];
  values: QueryValues;
  nextIndex: number;
};

export type SqlUpdateBuilder = {
  sets: string[];
  values: QueryValues;
  nextIndex: number;
};

export function addNumberFilter(
  builder: SqlFilterBuilder,
  column: string,
  operator: ">=" | "<=" | "=",
  value: number | null
): void {
  if (value !== null && Number.isFinite(value)) {
    builder.where.push(`${column} ${operator} $${builder.nextIndex++}`);
    builder.values.push(value);
  }
}

export function addStringFilter(
  builder: SqlFilterBuilder,
  column: string,
  value: string | null
): void {
  if (value !== null) {
    builder.where.push(`${column} = $${builder.nextIndex++}`);
    builder.values.push(value);
  }
}

export function addUpdateField<T>(
  builder: SqlUpdateBuilder,
  column: string,
  value: T,
  isValid: (candidate: T) => boolean
): void {
  if (isValid(value)) {
    builder.sets.push(`${column} = $${builder.nextIndex++}`);
    builder.values.push(value as QueryValues[number]);
  }
}
