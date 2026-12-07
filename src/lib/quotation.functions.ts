import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { productSchema, quotationSchema, type Receipt } from './quotation';
export const getCatalog = createServerFn({ method: 'GET' }).handler(async () => {
  const { publicDatabase } = await import('./quotation.server');
  const { data, error } = await publicDatabase().from('items_cotizables').select('id,nombre,categoria,porciones_info,unidad,precio_unitario,activo,descripcion,imagen_url,orden').eq('activo', true).order('orden').limit(100);
  if (error) throw new Error('No pudimos cargar el catálogo. Intenta nuevamente.');
  return z.array(productSchema.extend({ descripcion: z.string(), imagen_url: z.string() })).parse(data);
});
export const saveQuotation = createServerFn({ method: 'POST' })
  .inputValidator((data) => quotationSchema.parse(data))
  .handler(async ({ data }): Promise<Receipt> => {
    const { publicDatabase } = await import('./quotation.server');
    const { data: receipt, error } = await publicDatabase().rpc('crear_cotizacion', { p_datos: data });
    if (error) throw new Error('No pudimos guardar la cotización. Revisa los productos e intenta nuevamente.');
    return receipt as unknown as Receipt;
  });
