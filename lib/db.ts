import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { DB_FILE } from "./paths";

const url = "file:" + DB_FILE.split(path.sep).join("/");

const g = globalThis as unknown as { __prisma?: PrismaClient };

export const prisma: PrismaClient = g.__prisma ?? new PrismaClient({ datasourceUrl: url });
g.__prisma = prisma;

export const notDeleted = { deletedAt: null } as const;
