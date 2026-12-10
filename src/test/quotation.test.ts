import { describe, expect, it } from "vitest";
import { changeQuantity, detailFor, totalFor, filterProducts, quotationSchema, whatsappUrl, money, currencyConfig, type Product } from "@/lib/quotation";
const product: Product = { id: "00000000-0000-4000-8000-000000000001", nombre: "Torta de limón", categoria: "Tortas", porciones_info: "12 porciones", unidad: "unidad", precio_unitario: 85.5, activo: true };
const input = { nombre_cliente: "Ana", telefono: "", fecha_evento: "", notas: "", tipo_entrega: "Retiro en pastelería", items: [{ id: product.id, cantidad: 1 }] };
describe("Reglas de cotización", () => {
  it("formatea los importes en dólares estadounidenses", () => {
    expect(currencyConfig.currency).toBe("USD");
    expect(money(85.5)).toBe("USD\u00a085.50");
  });
  it("mantiene el mínimo de una unidad", () => { expect(changeQuantity(1, -1)).toBe(1); expect(changeQuantity(2, 1)).toBe(3); });
  it("rechaza cantidades fraccionarias y no positivas", () => { for (const cantidad of [0, -1, 1.5]) expect(quotationSchema.safeParse({ ...input, items: [{ id: product.id, cantidad }] }).success).toBe(false); });
  it("calcula subtotales y total por cantidad", () => { const detail = detailFor([{ product, cantidad: 3 }, { product: { ...product, precio_unitario: 12.3 }, cantidad: 2 }]); expect(detail[0]?.subtotal).toBe(256.5); expect(totalFor(detail)).toBe(281.1); });
  it("solo muestra productos activos", () => { expect(filterProducts([product, { ...product, activo: false }], "Todos", "")).toEqual([product]); });
  it("filtra por categoría", () => { expect(filterProducts([product], "Cupcakes", "")).toEqual([]); });
  it("busca por nombre sin distinguir acentos", () => { expect(filterProducts([product], "Todos", "LIMON")).toEqual([product]); });
  it("requiere nombre no vacío", () => { expect(quotationSchema.safeParse({ ...input, nombre_cliente: "  " }).success).toBe(false); });
  it("requiere al menos un producto", () => { expect(quotationSchema.safeParse({ ...input, items: [] }).success).toBe(false); });
  it("permite datos de contacto y fecha opcionales", () => { expect(quotationSchema.safeParse(input).success).toBe(true); });
  it("rechaza fechas inexistentes", () => { expect(quotationSchema.safeParse({ ...input, fecha_evento: "2026-02-30" }).success).toBe(false); });
  it("limita entrega a retiro o domicilio", () => { expect(quotationSchema.safeParse({ ...input, tipo_entrega: "otro" }).success).toBe(false); });
  it("usa el número real de la pastelería en el enlace de WhatsApp", () => {
    const cliente = quotationSchema.parse({ ...input });
    const receipt = { id: "ABC", created_at: "", cliente, detalle: detailFor([{ product, cantidad: 2 }]), total: 171 };
    expect(whatsappUrl(receipt)).toContain("https://wa.me/593981019659?text=");
  });
  it("no genera enlace con un número inválido", () => {
    const cliente = quotationSchema.parse({ ...input });
    const receipt = { id: "ABC", created_at: "", cliente, detalle: detailFor([{ product, cantidad: 2 }]), total: 171 };
    for (const phone of ["", "abc123", "1234567"]) expect(whatsappUrl(receipt, phone)).toBeNull();
  });
  it("codifica todos los detalles para WhatsApp", () => {
    const cliente = quotationSchema.parse({ ...input, notas: "Amor & alegría", fecha_evento: "2026-12-20" });
    const receipt = { id: "ABC", created_at: "", cliente, detalle: detailFor([{ product, cantidad: 2 }]), total: 171 };
    const url = whatsappUrl(receipt, "51987654321"); expect(url).toContain("https://wa.me/51987654321?text=");
    const message = decodeURIComponent(url?.split("?text=")[1] ?? "");
    expect(message).toContain("2 × Torta de limón"); expect(message).toContain("2026-12-20"); expect(message).toContain("Amor & alegría"); expect(message).toContain("171");
  });
});
