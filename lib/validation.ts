import { z } from "zod";
import { normalizePhone, phoneProblem } from "@/lib/phone";
import { canonicalPlate } from "@/lib/plates";

// Every form is checked again on the server with these rules, whatever the
// browser sends. The browser checks are only for convenience.

const trimmed = (max: number) => z.string().trim().max(max);

export const personName = z
  .string()
  .trim()
  .min(2, "Enter at least 2 characters")
  .max(80, "Use 80 characters or fewer")
  .regex(/^[\p{L} .,'-]+$/u, "Use letters, spaces, periods, commas, apostrophes or hyphens only")
  .refine((v) => (v.match(/\p{L}/gu) ?? []).length >= 2, "Enter a real name")
  .transform((v) => v.replace(/\s{2,}/g, " "));

// Philippine mobile number, written as 09XXXXXXXXX. Spaces and dashes are
// removed, and +63 is turned into 0.
// Mobile numbers: 09XXXXXXXXX (11 digits), +639XXXXXXXXX (13 characters) or
// 639XXXXXXXXX (12 digits). Saved as 09XXXXXXXXX. Rules in lib/phone.ts.
export const phMobile = z
  .string()
  .superRefine((v, ctx) => {
    const problem = v.trim() === "" ? "Enter a mobile number" : phoneProblem(v);
    if (problem) ctx.addIssue({ code: "custom", message: problem });
  })
  .transform(normalizePhone);

export const optionalPhMobile = z
  .string()
  .superRefine((v, ctx) => {
    const problem = phoneProblem(v);
    if (problem) ctx.addIssue({ code: "custom", message: problem });
  })
  .transform((v) => (v.trim() === "" ? null : normalizePhone(v)));

// Plate numbers, saved as "ABC 1234". Whether the format fits the vehicle type
// is checked with plateProblem (lib/plates.ts), which needs the type's category.
export const plateNumber = z
  .string()
  .transform(canonicalPlate)
  .pipe(
    z
      .string()
      .min(3, "Enter the full plate number")
      .max(10, "A plate has at most 10 characters")
      .refine((v) => /\d/.test(v), "A plate number includes at least one digit"),
  );

// Vehicle model, custom service names: letters, digits, basic punctuation.
const safeText = (min: number, max: number, what: string) =>
  z
    .string()
    .trim()
    .max(max, `Use ${max} characters or fewer`)
    .refine((v) => v.length === 0 || v.length >= min, `${what} needs at least ${min} characters`)
    .refine((v) => /^[\p{L}\d .,'()&\/:-]*$/u.test(v), "Use letters, numbers and basic punctuation only");

export const money = z
  .union([z.string(), z.number()])
  .transform((v) => (typeof v === "number" ? String(v) : v.trim()))
  .refine((v) => v !== "", "Enter an amount")
  .refine((v) => /^\d+(\.\d{1,2})?$/.test(v), "Use numbers only, with up to 2 decimals")
  .transform(Number)
  .refine((v) => v <= 100000, "Amount can't be more than 100,000")
  .transform((v) => Math.round(v * 100) / 100);

export const sizeTier = z.enum(["small", "medium", "large", "xl", "van"]);

export const emailSchema = z.string().trim().toLowerCase().max(254, "Email is too long").email("Enter a valid email address");

// Sign-in messages. A wrong or short password gets the same answer as a wrong
// email (see app/login/actions.ts), so the form never hints which part was right.
export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Enter your email address.")
    .max(254, "That email is too long.")
    .email("That doesn't look like an email address. Example: juan@gmail.com"),
  password: z.string().min(1, "Enter your password.").max(72, "That password is too long."),
  openingFloat: money,
});

export const jobLineSchema = z.object({
  serviceId: z.number().int().positive(),
  price: money.refine((v) => v > 0, "Each service needs a price above zero"),
});

export const customLineSchema = z.object({
  description: safeText(2, 80, "The custom service").refine((v) => v.length > 0, "Describe the custom service"),
  price: money.refine((v) => v > 0, "Enter a price above zero"),
});

export const newJobSchema = z
  .object({
    plate: plateNumber,
    customerName: personName,
    contactNumber: optionalPhMobile,
    vehicleTypeId: z.number().int().positive("Choose a vehicle type"),
    sizeTier: sizeTier.nullable(),
    model: safeText(2, 60, "The model").transform((v) => (v === "" ? null : v)),
    staffIds: z
      .array(z.string().uuid())
      .min(1, "Choose at least one washer")
      .max(10, "Choose 10 washers or fewer")
      .refine((ids) => new Set(ids).size === ids.length, "A washer is listed twice"),
    lines: z.array(jobLineSchema).max(20),
    customLines: z.array(customLineSchema).max(10),
    totalAmount: money.refine((v) => v > 0, "Total amount must be above zero"),
    action: z.enum(["queue", "start"]),
  })
  .refine((v) => v.lines.length + v.customLines.length > 0, {
    message: "Add at least one service",
    path: ["lines"],
  });
export type NewJobInput = z.input<typeof newJobSchema>;

export const uuidSchema = z.string().uuid();

export const reasonSchema = trimmed(200)
  .min(3, "Give a short reason (at least 3 characters)")
  .refine((v) => (v.match(/\p{L}/gu) ?? []).length >= 3, "Write the reason in words");

export const cashPaymentSchema = z.object({
  jobId: uuidSchema,
  cashReceived: money,
});

export const strongPassword = z
  .string()
  .min(10, "Use at least 10 characters")
  .max(72, "Use 72 characters or fewer")
  .regex(/[A-Za-z]/, "Include at least one letter")
  .regex(/\d/, "Include at least one number");

export const newPasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: strongPassword,
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  })
  .refine((v) => v.newPassword !== v.currentPassword, {
    message: "Use a password different from your current one",
    path: ["newPassword"],
  });

// The code emailed to the user before a password change (6 to 10 digits).
export const emailCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{6,10}$/, "Enter the code from your email");

// Commission: optional, a whole number from 1 to 100 (at most 3 digits).
export const commissionRate = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\d{1,3}$/.test(v), "Use a whole number, up to 3 digits")
  .transform((v) => (v === "" ? null : Number(v)))
  .refine((v) => v === null || v !== 0, "Commission can't be 0%. Leave it empty for no commission")
  .refine((v) => v === null || v <= 100, "Commission can't be more than 100%");

// Custom date range for histories, as YYYY-MM-DD.
export const dateRangeSchema = z
  .object({
    from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  })
  .refine((v) => !Number.isNaN(Date.parse(v.from)) && !Number.isNaN(Date.parse(v.to)), "Invalid date")
  .refine((v) => v.from <= v.to, "The start date must be on or before the end date")
  .refine((v) => (Date.parse(v.to) - Date.parse(v.from)) / 86400000 <= 366, "Choose a range of one year or less");

export const staffSchema = z.object({
  fullName: personName,
  phone: optionalPhMobile,
  commissionRate,
});

export const accountSchema = z.object({
  fullName: personName,
  email: emailSchema,
  role: z.enum(["manager", "admin"]),
  password: strongPassword,
});

export const priceSchema = z.object({
  priceId: z.coerce.number().int().positive(),
  price: money.refine((v) => v > 0, "A price must be above zero"),
});

// Turns zod errors into { field: "first message" } for showing under inputs.
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export interface ActionResult {
  ok: boolean;
  message?: string;
  errors?: Record<string, string>;
  // Values to put back in the form after a failed try (never passwords).
  values?: Record<string, string>;
}
