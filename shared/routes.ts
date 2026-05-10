import { z } from 'zod';
import { 
  insertReceiptSchema, 
  insertPersonSchema, 
  insertItemSchema, 
  insertItemAssignmentSchema,
  receipts,
  people,
  items,
  itemAssignments,
  treats
} from './schema';

export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
};

// Full receipt response schema
const fullReceiptSchema = z.custom<typeof receipts.$inferSelect>().and(
  z.object({
    people: z.array(z.custom<typeof people.$inferSelect>()),
    items: z.array(z.custom<typeof items.$inferSelect>()),
    assignments: z.array(z.custom<typeof itemAssignments.$inferSelect>()),
    treats: z.array(z.custom<typeof treats.$inferSelect>()),
  })
);

export const api = {
  receipts: {
    list: {
      method: 'GET' as const,
      path: '/api/receipts' as const,
      responses: {
        200: z.array(fullReceiptSchema),
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/receipts' as const,
      input: insertReceiptSchema,
      responses: {
        201: z.custom<typeof receipts.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/receipts/:id' as const,
      responses: {
        200: fullReceiptSchema,
        404: errorSchemas.notFound,
      },
    },
    update: {
      method: 'PATCH' as const,
      path: '/api/receipts/:id' as const,
      input: insertReceiptSchema.partial().extend({ hostPersonId: z.number().nullable().optional() }),
      responses: {
        200: z.custom<typeof receipts.$inferSelect>(),
        400: errorSchemas.validation,
        404: errorSchemas.notFound,
      },
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/receipts/:id' as const,
      responses: {
        204: z.void(),
        404: errorSchemas.notFound,
      },
    },
  },
  people: {
    create: {
      method: 'POST' as const,
      path: '/api/receipts/:receiptId/people' as const,
      input: insertPersonSchema.omit({ receiptId: true }),
      responses: {
        201: z.custom<typeof people.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
    update: {
      method: 'PATCH' as const,
      path: '/api/people/:id' as const,
      input: insertPersonSchema.partial(),
      responses: {
        200: z.custom<typeof people.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/people/:id' as const,
      responses: {
        204: z.void(),
        404: errorSchemas.notFound,
      },
    }
  },
  items: {
    create: {
      method: 'POST' as const,
      path: '/api/receipts/:receiptId/items' as const,
      input: insertItemSchema.omit({ receiptId: true }),
      responses: {
        201: z.custom<typeof items.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
    update: {
      method: 'PATCH' as const,
      path: '/api/items/:id' as const,
      input: insertItemSchema.partial(),
      responses: {
        200: z.custom<typeof items.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/items/:id' as const,
      responses: {
        204: z.void(),
        404: errorSchemas.notFound,
      },
    }
  },
  assignments: {
    set: {
      method: 'POST' as const,
      path: '/api/items/:itemId/assignments' as const,
      input: z.object({ personIds: z.array(z.number()), quantities: z.record(z.string(), z.number().int().min(1)).optional() }),
      responses: {
        200: z.array(z.custom<typeof itemAssignments.$inferSelect>()),
      },
    }
  },
  treats: {
    set: {
      method: 'POST' as const,
      path: '/api/items/:itemId/treats' as const,
      input: z.object({
        treats: z.array(z.object({
          recipientPersonId: z.number(),
          payerPersonId: z.number(),
          quantity: z.number().int().min(1),
        })),
      }),
      responses: {
        200: z.array(z.custom<typeof treats.$inferSelect>()),
      },
    }
  }
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}

export type FullReceiptResponse = z.infer<typeof fullReceiptSchema>;
