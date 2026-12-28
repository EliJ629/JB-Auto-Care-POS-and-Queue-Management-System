import { z } from "zod";

// Every form is checked again on the server with these rules, whatever the
// browser sends. The browser checks are only for convenience.

const trimmed = (max: number) => z.string().trim().max(max);

export const personName = z
  .string()
  .trim()
  .min(2, "Enter at least 2 characters")
  .max(80, "Use 80 characters or fewer")
  .regex(/^[\p{L} .,'-]+$/u, "Use letters, spaces, periods, commas, apostrophes or hyphens only");

// Philippine mobile number, written as 09XXXXXXXXX. Spaces and dashes are removed.
export const phMobile = z
  .string()
  .transform((v) => v.replace(/[\s-]/g, ""))
  .pipe(z.string().regex(/^09\d{9}$/, "Use an 11-digit mobile number starting with 09"));

export const optionalPhMobile = z
  .string()
  .transform((v) => v.replace(/[\s-]/g, ""))
  .pipe(z.union([z.literal(""), z.string().regex(/^09\d{9}$/, "Use an 11-digit mobile number starting with 09")]))
  .transform((v) => (v === "" ? null : v));

// Plate numbers: letters, digits, one space or dash. Stored in capitals.
export const plateNumber = z
  .string()
  .trim()
  .transform((v) => v.toUpperCase().replace(/\s+/g, " "))
  .pipe(z.string().regex(/^[A-Z0-9][A-Z0-9 -]{1,9}$/, "Use 2 to 10 letters and numbers, like ABC 1234"));

const money = z.coerce
  .number({ message: "Enter an amount" })
  .finite()
  .min(0, "Amount can't be negative")
  .max(100000, "Amount is too large")
  .transform((v) => Math.round(v * 100) / 100);

export const sizeTier = z.enum(["small", "medium", "large", "xl", "van"]);

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(8, "Password has at least 8 characters").max(72),
  openingFloat: money,
});

export const jobLineSchema = z.object({
  serviceId: z.number().int().positive(),
  price: money,
});

export const customLineSchema = z.object({
  description: trimmed(80).min(2, "Describe the custom service"),
  price: money.refine((v) => v > 0, "Enter a price above zero"),
});

export const newJobSchema = z
  .object({
    plate: plateNumber,
    customerName: personName,
    contactNumber: optionalPhMobile,
    vehicleTypeId: z.number().int().positive("Choose a vehicle type"),
    sizeTier: sizeTier.nullable(),
    model: trimmed(60).transform((v) => (v === "" ? null : v)),
    staffId: z.string().uuid("Choose a washer"),
    lines: z.array(jobLineSchema).max(20),
    customLines: z.array(customLineSchema).max(10),
    action: z.enum(["queue", "start"]),
  })
  .refine((v) => v.lines.length + v.customLines.length > 0, {
    message: "Add at least one service",
    path: ["lines"],
  });
export type NewJobInput = z.input<typeof newJobSchema>;

export const uuidSchema = z.string().uuid();

export const reasonSchema = trimmed(200).min(3, "Give a short reason (at least 3 characters)");

export const cashPaymentSchema = z.object({
  jobId: uuidSchema,
  cashReceived: money,
});

export const closeShiftSchema = z.object({
  cashCounted: money,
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
  });

export const staffSchema = z.object({
  fullName: personName,
  phone: optionalPhMobile,
  commissionRate: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : Number(v)))
    .pipe(z.number().min(0).max(100).nullable()),
});

export const accountSchema = z.object({
  fullName: personName,
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  role: z.enum(["manager", "admin"]),
  password: strongPassword,
});

export const priceSchema = z.object({
  priceId: z.coerce.number().int().positive(),
  price: money,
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
}
