import { z } from "zod";

export const logoSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "El nombre es obligatorio")
    .max(150, "El nombre no puede superar los 150 caracteres"),

  customerId: z.string().optional(),

  description: z
    .string()
    .trim()
    .max(1000, "La descripción no puede superar los 1000 caracteres")
    .optional(),

  currentPrice: z.string().refine((value) => {
    if (!value) return true;

    const number = Number(value);

    return Number.isFinite(number) && number >= 0;
  }, "El precio debe ser un número válido"),

  stitchCount: z.string().optional(),
  colorCount: z.string().optional(),
}).superRefine((data, context) => {
  for (const [key, max, label] of [
    ["stitchCount", 2_000_000, "Las puntadas"],
    ["colorCount", 60, "Los colores"],
  ] as const) {
    const value = data[key];
    if (!value) continue;
    const number = Number(value);
    if (!Number.isInteger(number) || number < 0 || number > max) {
      context.addIssue({ code: "custom", path: [key], message: `${label} deben ser un número entero entre 0 y ${max.toLocaleString("es-CL")}` });
    }
  }
});

export type LogoFormData = z.infer<typeof logoSchema>;
