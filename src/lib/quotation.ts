import { z } from "zod";

export const categories = ["Todos", "Tortas", "Cupcakes", "Postres", "Bocaditos", "Kits Evento"] as const;
export const deliveryTypes = ["Retiro en pastelería", "Envío a domicilio"] as const;
export const quantitySchema = z.number().int().min(1).max(999);
export const productSchema = z.object({
  id: z.string().uuid(), nombre: z.string().trim().min(1).max(160),
  categoria: z.enum(["Tortas", "Cupcakes", "Postres", "Bocaditos", "Kits Evento"]),
  porciones_info: z.string().max(160), unidad: z.enum(["unidad", "caja", "docena", "kit"]),
  precio_unitario: z.coerce.number().nonnegative().max(1000000), activo: z.boolean(),
});
export type Product = z.infer<typeof productSchema>;
export type SelectedItem = { product: Product; cantidad: number };
export const quotationSchema = z.object({
  nombre_cliente: z.string().trim().min(1, "Escribe el nombre del cliente.").max(100, "El nombre no puede superar 100 caracteres."),
  telefono: z.string().trim().max(25).regex(/^[+\d\s()-]*$/, "Ingresa un teléfono válido."),
  fecha_evento: z.string().refine((v) => v === "" || (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v), "Selecciona una fecha válida."),
  notas: z.string().trim().max(500, "Las notas no pueden superar 500 caracteres."),
  tipo_entrega: z.enum(deliveryTypes),
  items: z.array(z.object({ id: z.string().uuid(), cantidad: quantitySchema })).min(1, "Agrega al menos un producto.").max(100)
    .refine((items) => new Set(items.map((item) => item.id)).size === items.length, "Hay productos duplicados."),
});
export type QuotationInput = z.infer<typeof quotationSchema>;
export function changeQuantity(value: number, delta: number) { return Math.max(1, Math.min(999, value + delta)); }
export function detailFor(items: SelectedItem[]) {
  return items.map(({ product, cantidad }) => ({
    id: product.id, nombre: product.nombre, porciones_info: product.porciones_info, unidad: product.unidad,
    cantidad: quantitySchema.parse(cantidad), precio_unitario: product.precio_unitario,
    subtotal: Math.round(cantidad * product.precio_unitario * 100) / 100,
  }));
}
export function totalFor(items: ReturnType<typeof detailFor>) { return Math.round(items.reduce((sum, item) => sum + item.subtotal, 0) * 100) / 100; }
export function filterProducts(products: Product[], category: string, search: string) {
  const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es");
  return products.filter((p) => p.activo && (category === "Todos" || p.categoria === category) && normalize(p.nombre).includes(normalize(search.trim().slice(0, 100))));
}
export const currencyConfig = { currency: "USD", locale: "es-PE" };
export const BAKERY_NAME = "Dulces caprichos";
export function money(value: number) { return new Intl.NumberFormat(currencyConfig.locale, { style: "currency", currency: currencyConfig.currency, currencyDisplay: "code" }).format(value); }
// Número del negocio en formato internacional, solo dígitos (Ecuador: +593 98 101 9659).
export const WHATSAPP_NUMBER = "593981019659";
export type Receipt = { id: string; created_at: string; cliente: Omit<QuotationInput, "items">; detalle: ReturnType<typeof detailFor>; total: number };
export function whatsappUrl(receipt: Receipt, phone = WHATSAPP_NUMBER) {
  const validPhone = z.string().regex(/^\d{8,15}$/).safeParse(phone);
  if (!validPhone.success) return null;
  const text = [`*${BAKERY_NAME} — Cotización de tortas y postres*`, `N.º ${receipt.id}`, `Cliente: ${receipt.cliente.nombre_cliente}`,
    receipt.cliente.telefono ? `Contacto: ${receipt.cliente.telefono}` : "",
    ...receipt.detalle.map((item) => `• ${item.cantidad} × ${item.nombre} (${item.porciones_info}; ${item.unidad}) — ${money(item.precio_unitario)} c/u — ${money(item.subtotal)}`),
    `*Total: ${money(receipt.total)}*`, `Entrega: ${receipt.cliente.tipo_entrega}`,
    receipt.cliente.fecha_evento ? `Fecha del evento: ${receipt.cliente.fecha_evento}` : "Fecha del evento: por confirmar",
    receipt.cliente.notas ? `Dedicatoria / notas: ${receipt.cliente.notas}` : "",
  ].filter(Boolean).join("\n");
  return `https://wa.me/${validPhone.data}?text=${encodeURIComponent(text)}`;
}
