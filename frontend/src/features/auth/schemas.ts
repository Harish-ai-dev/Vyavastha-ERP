import { z } from "zod";

export const loginSchema = z.object({
  user_id: z.string().trim().min(1, "Enter your User ID"),
  password: z.string().min(1, "Enter your password"),
  license_key: z.string().optional(),
});

export type LoginFormData = z.infer<typeof loginSchema>;

export function formatActivationKey(raw: string): string {
  const clean = raw.trim().toUpperCase();
  if (!clean) return "";
  if (clean.startsWith("VEDA-")) {
    const rest = clean.slice(5).replace(/[^A-Z0-9]/g, "");
    if (rest.length > 4) {
      return `VEDA-${rest.slice(0, 4)}-${rest.slice(4, 8)}`;
    }
    return `VEDA-${rest}`;
  }
  const alnum = clean.replace(/[^A-Z0-9]/g, "");
  if (alnum.startsWith("VEDA") && alnum.length > 4) {
    const rest = alnum.slice(4);
    return rest.length > 4
      ? `VEDA-${rest.slice(0, 4)}-${rest.slice(4, 8)}`
      : `VEDA-${rest}`;
  }
  if (alnum.length === 8) {
    return `VEDA-${alnum.slice(0, 4)}-${alnum.slice(4)}`;
  }
  return clean;
}

export const registerSchema = z
  .object({
    company_name: z.string().trim().min(2, "Company name must be at least 2 characters"),
    username: z
      .string()
      .trim()
      .min(3, "Username must be at least 3 characters")
      .max(20, "Username must be under 20 characters")
      .regex(/^[a-zA-Z0-9_]+$/, "Only letters, numbers, and underscores allowed"),
    license_key: z
      .string()
      .trim()
      .min(1, "Activation key is required")
      .transform((val) => {
        const clean = val.trim().toUpperCase();
        if (!clean.startsWith("VEDA-")) {
          const alnum = clean.replace(/[^A-Z0-9]/g, "");
          if (alnum.length === 8) {
            return `VEDA-${alnum.slice(0, 4)}-${alnum.slice(4)}`;
          }
          return `VEDA-${clean}`;
        }
        return clean;
      }),
    password: z.string().min(6, "Choose a password with at least 6 characters"),
    confirm_password: z.string().min(1, "Repeat your password"),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });

export type RegisterFormData = z.infer<typeof registerSchema>;
