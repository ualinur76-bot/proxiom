import type { Sql } from "postgres";
export const VERSION: number;
export function migrate(sql: Sql, options?: { log?: (message: string) => void; resetAdmin?: boolean }): Promise<void>;
