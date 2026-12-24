import { z } from 'zod';

export const campaignQuerySchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
});

const missionChecklistItemSchema = z.object({
  key: z.string().trim().min(1).max(80),
  label: z.string().trim().min(1).max(200),
  completed: z.boolean(),
});

export const completeMissionSchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  notes: z.string().trim().max(2000).optional().nullable(),
  evidence_path: z.string().trim().max(600).optional().nullable(),
  evidence_name: z.string().trim().max(255).optional().nullable(),
  checklist: z.array(missionChecklistItemSchema).min(1).max(30).optional(),
});

export const skipMissionSchema = z.object({
  reason: z.string().trim().max(1000).optional().nullable(),
});
