import { z } from 'zod';
import { BLOCK_IDS, ISSUE_CATEGORIES, SEVERITY_LEVELS } from '../types';

export const issueReportSchema = z.object({
  title: z
    .string()
    .trim()
    .min(5, 'Enter at least 5 characters.')
    .max(120, 'Keep the title under 120 characters.'),
  description: z
    .string()
    .trim()
    .min(15, 'Enter at least 15 characters describing the issue.')
    .max(1500, 'Keep the description under 1500 characters.'),
  category: z.enum(ISSUE_CATEGORIES, { error: 'Select a valid category.' }),
  blockId: z.enum(BLOCK_IDS, { error: 'Select a neighbourhood block.' }),
  reportedSeverity: z.enum(SEVERITY_LEVELS, { error: 'Select reported severity.' }),
  locationNote: z.string().trim().max(180).optional(),
  estimatedBudgetPkr: z
    .string()
    .trim()
    .optional()
    .refine(
      (v) => !v || /^\d+$/.test(v),
      'Enter a whole PKR amount (digits only, no decimals).',
    ),
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
});

export type IssueReportFormValues = z.infer<typeof issueReportSchema>;

export const residentRegistrationSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter your full name.').max(100),
    email: z.string().trim().email('Enter a valid email address.'),
    phone: z.string().trim().min(7, 'Enter a valid fictional phone number.').max(24),
    requestedBlockId: z.enum(BLOCK_IDS, { error: 'Select your requested block.' }),
    householdInfo: z
      .string()
      .trim()
      .min(5, 'Provide fictional household verification details.')
      .max(400),
    password: z.string().min(8, 'Password must be at least 8 characters.'),
    confirmPassword: z.string().min(8, 'Confirm your password.'),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  });

export const vendorRegistrationSchema = z
  .object({
    businessName: z.string().trim().min(2, 'Enter your business name.').max(120),
    contactPerson: z.string().trim().min(2, 'Enter contact person name.').max(100),
    email: z.string().trim().email('Enter a valid email address.'),
    phone: z.string().trim().min(7, 'Enter a valid fictional phone number.').max(24),
    serviceCategory: z.string().trim().min(2, 'Enter your primary service category.').max(80),
    experience: z.string().trim().min(10, 'Summarize relevant work experience.').max(500),
    password: z.string().min(8, 'Password must be at least 8 characters.'),
    confirmPassword: z.string().min(8, 'Confirm your password.'),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  });

export const pledgeSchema = z.object({
  amountPkr: z
    .string()
    .trim()
    .refine((v) => /^\d+$/.test(v) && Number(v) >= 100, 'Minimum simulated pledge is Rs. 100.'),
  anonymousPublic: z.boolean().optional(),
  acknowledgedSimulation: z
    .boolean()
    .refine((v) => v === true, 'Confirm that this is a simulated pledge only.'),
});

export const receiptSchema = z.object({
  sourceType: z.enum(['citizen', 'csr']),
  amountPkr: z
    .string()
    .trim()
    .refine((v) => /^\d+$/.test(v) && Number(v) > 0, 'Enter a positive whole PKR amount.'),
  relatedPledgeId: z.string().optional(),
  privateReceiptRef: z.string().trim().min(3, 'Enter a fictional receipt reference.').max(80),
  publicDescription: z.string().trim().min(5, 'Enter a public-safe description.').max(200),
  privateReceiptNote: z.string().trim().max(300).optional(),
});

export const bidSchema = z.object({
  pricePkr: z
    .string()
    .trim()
    .refine((v) => /^\d+$/.test(v) && Number(v) >= 500, 'Enter a valid bid amount (min Rs. 500).'),
  durationDays: z
    .string()
    .trim()
    .refine(
      (v) => /^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 365,
      'Enter duration between 1 and 365 days.',
    ),
  proposal: z
    .string()
    .trim()
    .min(15, 'Describe your proposed repair scope (at least 15 characters).')
    .max(1000),
  supportingNote: z.string().trim().max(400).optional(),
});

export const disputeSchema = z.object({
  projectId: z.string().min(1, 'Select a project.'),
  category: z.enum([
    'suspected_misuse',
    'incomplete_work',
    'poor_quality',
    'conflict_of_interest',
    'financial_discrepancy',
    'other',
  ]),
  reason: z.string().trim().min(5, 'Provide a short reason title.').max(140),
  description: z.string().trim().min(15, 'Describe the concern clearly.').max(1000),
  supportingNote: z.string().trim().max(400).optional(),
});
