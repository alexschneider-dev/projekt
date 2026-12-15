import { z } from "zod";


export const bestellung = z.strictObject({
  artikel: z.string().trim().min(1).max(120),
  menge: z.int().min(1).max(1000),
});
export const ereignis = bestellung.extend({ id: z.uuid() });
export type Eingabe = z.infer<typeof bestellung>;
