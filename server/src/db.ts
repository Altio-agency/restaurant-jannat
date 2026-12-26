import path from "node:path";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../generated/prisma/client.ts";
import { env } from "./env.ts";

// One client for the whole process. Prisma builds every query from parameters,
// so no SQL is ever assembled from strings.
const adapter = new PrismaBetterSqlite3({ url: path.resolve(env.databaseFile) });

export const db = new PrismaClient({ adapter });
