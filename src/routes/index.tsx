import { createFileRoute, Link, useRouter, type ErrorComponentProps } from '@tanstack/react-router';
import { fallback, zodValidator } from '@tanstack/zod-adapter';
import { useMutation, useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import { CakeSlice, Heart, Search, Plus, Minus, Trash2, ShoppingBag, ArrowRight, Check, Sparkles, ShieldCheck, X, MessageCircle, Store, Truck, ChevronRight, ClipboardCheck, LoaderCircle, Leaf } from 'lucide-react';
import { catalogOptions } from '@/lib/catalog.query';
import { saveQuotation } from '@/lib/quotation.functions';
import { categories, deliveryTypes, changeQuantity, detailFor, totalFor, filterProducts, money, quotationSchema, BAKERY_NAME, whatsappUrl, type Product, type SelectedItem, type Receipt } from '@/lib/quotation';
import { productImages } from '@/lib/product-images';

export const Route = createFileRoute('/')({
  validateSearch: zodValidator(z.object({ categoria: fallback(z.string(), 'Todos').default('Todos'), q: fallback(z.string(), '').default('') })),
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogOptions()),
  head: () => ({ meta: [
    { title: 'Cotiza tu momento dulce | Dulces caprichos' },
    { name: 'description', content: 'Crea tu cotización de tortas y postres artesanales. Elige tus favoritos y personaliza tu celebración con Dulces caprichos.' },
    { property: 'og:title', content: 'Tu próxima celebración, un poco más dulce' },
    { property: 'og:description', content: 'Cotizador de tortas y postres de Dulces caprichos.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  errorComponent: CatalogError,
  notFoundComponent: () => <p className="empty-state">No encontramos este catálogo.</p>,
  pendingComponent: () => <p className="empty-state">Preparando nuestros dulces caprichos…</p>,
  component: Index,
});
const quickLinks = [
  { categoria: 'Tortas', label: 'Cotizar torta', nav: 'Tortas' },
  { categoria: 'Cupcakes', label: 'Cotizar cupcakes', nav: 'Cupcakes' },
  { categoria: 'Kits Evento', label: 'Armar mi evento', nav: 'Eventos' },
  { categoria: 'Postres', label: 'Cotizar postres', nav: 'Postres' },
  { categoria: 'Bocaditos', label: 'Cotizar bocaditos', nav: 'Bocaditos' },
] as const;

function CatalogError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return <div className="empty-state"><CakeSlice size={40} /><h1>No pudimos cargar el catálogo</h1><button className="primary-button" onClick={() => { void router.invalidate(); reset(); }}>Intentar nuevamente</button></div>;
}
function Index() {
  const { data: catalog } = useSuspenseQuery(catalogOptions());
  const { categoria, q } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [ready, setReady] = useState(false);
  const [cart, setCart] = useState<SelectedItem[]>([]);
  const [client, setClient] = useState({ nombre_cliente: '', telefono: '', fecha_evento: '', notas: '', tipo_entrega: 'Retiro en pastelería' as typeof deliveryTypes[number] });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [help, setHelp] = useState(false);
  useEffect(() => setReady(true), []);
  const queryClient = useQueryClient();
  const save = useServerFn(saveQuotation);
  const mutation = useMutation({ mutationFn: save, onSuccess: (result) => { setReceipt(result); void queryClient.invalidateQueries({ queryKey: ['catalog'] }); } });
  const category = categories.find((c) => c === categoria) ?? 'Todos';
  const products = filterProducts(catalog, category, q);
  const details = detailFor(cart);
  const total = totalFor(details);
  const count = cart.reduce((sum, item) => sum + item.cantidad, 0);
  function add(product: Product) {
    setErrors({}); mutation.reset();
    setCart((prev) => prev.some((i) => i.product.id === product.id) ? prev.map((i) => i.product.id === product.id ? { ...i, cantidad: changeQuantity(i.cantidad, 1) } : i) : [...prev, { product, cantidad: 1 }]);
  }
  function quantity(id: string, delta: number) { setCart((prev) => prev.map((i) => i.product.id === id ? { ...i, cantidad: changeQuantity(i.cantidad, delta) } : i)); }
  function submit(event: React.FormEvent) {
    event.preventDefault();
    const result = quotationSchema.safeParse({ ...client, items: cart.map((i) => ({ id: i.product.id, cantidad: i.cantidad })) });
    if (!result.success) { const next: Record<string, string> = {}; for (const issue of result.error.issues) next[String(issue.path[0])] = issue.message; setErrors(next); return; }
    setErrors({}); mutation.mutate({ data: result.data });
  }
  const goToCategory = () => window.setTimeout(() => document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  const scrollToSummary = () => document.getElementById('tu-cotizacion')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return <div className="bakery-app">
    <div className="announcement"><Heart size={12} /> Hecho a mano, pensado para tus momentos especiales <Heart size={12} /></div>
    <header className="site-header"><div className="header-inner">
      <Link to="/" className="brand" aria-label="Dulces caprichos, inicio"><span className="brand-symbol"><CakeSlice strokeWidth={1.4} size={29} /></span><span><span className="brand-name">Dulces caprichos<span className="brand-heart">♡</span></span><span className="brand-subtitle">PASTELERÍA ARTESANAL</span></span></Link>
      <nav aria-label="Navegación principal"><span className="nav-current">Cotizador</span>{quickLinks.slice(0,3).map((l) => <Link key={l.categoria} to="/" search={{ categoria: l.categoria, q: '' }} resetScroll={false} onClick={goToCategory} className="nav-link">{l.nav}</Link>)}<button className="text-button" onClick={() => setHelp(true)}>¿Cómo funciona?</button></nav>
      <button className="header-cart" onClick={scrollToSummary}><ShoppingBag size={17} /><span>Mi cotización</span><span className="cart-count">{count}</span></button>
    </div></header>
    <main className="page-wrap">
      <div className="breadcrumb"><Link to="/">Inicio</Link><ChevronRight size={12} /><span>Cotizador de tortas y postres</span></div>
      <section className="intro"><div className="eyebrow"><span /> UN CAPRICHO PARA CADA OCASIÓN</div><h1>Tu próxima celebración,<br />un poquito <em>más dulce.</em> <span className="title-spark">✧</span></h1><p>Elige tus favoritos, cuéntanos los detalles y crea tu cotización.<br className="desktop-break" /> Nosotros ponemos el cariño en cada bocado.</p><div className="intro-tags"><span><CakeSlice size={15} /> Elaboración artesanal</span><span><Leaf size={15} /> Ingredientes de calidad</span><span><Heart size={15} /> Hecho con amor</span></div></section>
      <div className="steps"><span className="step active"><b>1</b> Elige tus caprichos</span><span className="step-line" /><span className="step"><b>2</b> Personaliza tu pedido</span><span className="step-line" /><span className="step"><b>3</b> Guarda y comparte</span></div>
      <nav className="quick-ctas" aria-label="Cotizar por categoría">{quickLinks.map((l) => <Link key={l.categoria} to="/" search={{ categoria: l.categoria, q: '' }} resetScroll={false} onClick={goToCategory} className={category === l.categoria ? 'quick-cta selected' : 'quick-cta'}>{l.label}<ArrowRight size={14} /></Link>)}</nav>
      <div className="quote-layout">
        <section id="catalogo" className="catalog-section" aria-labelledby="catalog-title"><div className="section-heading"><div><h2 id="catalog-title">Nuestros dulces caprichos</h2><p>Cada detalle cuenta. Encuentra el tuyo.</p></div><span className="product-count">{products.length} productos</span></div>
          <div className="search-box"><Search size={18} /><input aria-label="Buscar por nombre" placeholder="¿Qué se te antoja? Busca tu favorito…" maxLength={100} value={q.slice(0,100)} onChange={(e) => void navigate({ search: (prev) => ({ ...prev, q: e.target.value }), replace: true, resetScroll: false })} />{q && <button aria-label="Limpiar búsqueda" onClick={() => void navigate({ search: (prev) => ({ ...prev, q: '' }), replace: true, resetScroll: false })}><X size={16} /></button>}</div>
          <div className="category-tabs" aria-label="Categorías">{categories.map((c) => <button key={c} aria-pressed={category === c} className={category === c ? 'category selected' : 'category'} onClick={() => void navigate({ search: (prev) => ({ ...prev, categoria: c }), replace: true, resetScroll: false })}>{c}</button>)}</div>
          <div className="sample-note"><Sparkles size={13} /> Catálogo de ejemplo · Fotografías y precios provisionales en USD</div>
          <div className="product-grid">{products.map((p) => {
            const selected = cart.find((i) => i.product.id === p.id);
            const original = catalog.find((i) => i.id === p.id);
            return <article className="product-card" key={p.id} aria-label={p.nombre}>
              <div className="product-photo"><img src={original?.imagen_url || productImages[p.id]} alt={p.nombre} width={508} height={508} loading={p.id.endsWith('000001') ? 'eager' : 'lazy'} fetchPriority={p.id.endsWith('000001') ? 'high' : 'auto'} /><span className="photo-tag">{p.categoria === 'Kits Evento' ? 'Para celebrar' : p.categoria}</span>{selected && <span className="selected-photo"><Check size={12} /> En tu cotización</span>}</div>
              <div className="product-content"><h3>{p.nombre}</h3><p className="description">{original?.descripcion}</p><div className="product-meta"><span><CakeSlice size={13} /> {p.porciones_info}</span><span className="unit">{p.unidad}</span></div><div className="product-bottom"><strong>{money(p.precio_unitario)}</strong><button className={selected ? 'add-button added' : 'add-button'} aria-label={`Agregar ${p.nombre}`} onClick={() => add(p)}><Plus size={16} /> Agregar</button></div></div>
            </article>;
          })}</div>
          {products.length === 0 && <div className="no-results"><Search size={30} /><h3>No encontramos ese capricho</h3><p>Prueba con otro nombre o categoría.</p><button className="text-button" onClick={() => void navigate({ search: { categoria: 'Todos', q: '' }, resetScroll: false })}>Ver todos los productos</button></div>}
          <div className="custom-note"><Heart size={20} /><div><strong>¿Tienes algo especial en mente?</strong><p>Déjanos tus ideas en las notas. Nos encantará darle un toque único a tu pedido.</p></div></div>
        </section>
        <aside className="summary-panel" id="tu-cotizacion"><div className="summary-top"><div><ShoppingBag size={21} /><h2>Tu cotización</h2></div><span className="cart-count">{count}</span></div><div className="summary-body">
          <div className="summary-caption"><span>Un dulce momento empieza aquí</span>{cart.length > 0 && <button onClick={() => { setCart([]); setErrors({}); mutation.reset(); }} className="text-button clear-button">Vaciar</button>}</div>
          {cart.length === 0 ? <div className="cart-empty"><span className="empty-icon"><CakeSlice size={33} strokeWidth={1.3} /></span><h3>Aún no hay caprichos por aquí</h3><p>Agrega tus favoritos del catálogo<br />y empieza a crear tu momento dulce.</p></div> : <div className="cart-items">{cart.map(({ product, cantidad }) => <div className="cart-item" key={product.id}><img src={productImages[product.id]} alt="" width={52} height={52} /><div className="cart-item-info"><strong>{product.nombre}</strong><span>{product.porciones_info} · {product.unidad}</span><div className="cart-item-bottom"><div className="quantity-control"><button aria-label={`Disminuir ${product.nombre}`} disabled={cantidad === 1} onClick={() => quantity(product.id,-1)}><Minus size={12} /></button><output aria-label={`Cantidad de ${product.nombre}`}>{cantidad}</output><button aria-label={`Aumentar ${product.nombre}`} disabled={cantidad === 999} onClick={() => quantity(product.id,1)}><Plus size={12} /></button></div><b>{money(product.precio_unitario * cantidad)}</b></div></div><button className="remove-button" aria-label={`Eliminar ${product.nombre}`} onClick={() => setCart((prev) => prev.filter((i) => i.product.id !== product.id))}><Trash2 size={13} /></button></div>)}</div>}
          {errors['items'] && <p className="field-error" role="alert">{errors['items']}</p>}
          <div className="total-row"><div><strong>Total de tu cotización</strong><span>Precios expresados en USD</span></div><strong data-testid="quotation-total">{money(total)}</strong></div>
          <form onSubmit={submit} noValidate><div className="form-title"><Heart size={16} /><h3>Hagámoslo tuyo</h3></div><p className="form-subtitle">Cuéntanos un poquito sobre tu pedido.</p>
            <label className="field-label" htmlFor="client-name">Nombre del cliente <span>*</span></label><input id="client-name" className="form-input" placeholder="Tu nombre completo" maxLength={100} autoComplete="name" value={client.nombre_cliente} aria-invalid={Boolean(errors['nombre_cliente'])} onChange={(e) => setClient({ ...client, nombre_cliente: e.target.value })} />{errors['nombre_cliente'] && <p className="field-error" role="alert">{errors['nombre_cliente']}</p>}
            <div className="form-two"><div><label className="field-label" htmlFor="phone">WhatsApp <small>(opcional)</small></label><input id="phone" className="form-input" type="tel" placeholder="Tu teléfono" maxLength={25} autoComplete="tel" value={client.telefono} onChange={(e) => setClient({ ...client, telefono: e.target.value })} /></div><div><label className="field-label" htmlFor="event-date">Fecha del evento <small>(opcional)</small></label><input id="event-date" className="form-input date-input" type="date" value={client.fecha_evento} onChange={(e) => setClient({ ...client, fecha_evento: e.target.value })} /></div></div>{errors['telefono'] && <p className="field-error" role="alert">{errors['telefono']}</p>}{errors['fecha_evento'] && <p className="field-error" role="alert">{errors['fecha_evento']}</p>}
            <label className="field-label" htmlFor="notes">Dedicatoria o notas especiales <small>(opcional)</small></label><textarea id="notes" className="form-input" rows={3} placeholder="Un mensaje para la torta, tu sabor favorito, una idea especial…" maxLength={500} value={client.notas} onChange={(e) => setClient({ ...client, notas: e.target.value })} /><div className="note-counter">{client.notas.length}/500</div>
            <fieldset className="delivery-field"><legend>¿Cómo deseas recibirlo?</legend>{deliveryTypes.map((type, i) => <label key={type} className={client.tipo_entrega === type ? 'delivery-option checked' : 'delivery-option'}><input type="radio" name="delivery" value={type} checked={client.tipo_entrega === type} onChange={() => setClient({ ...client, tipo_entrega: type })} />{i === 0 ? <Store size={16} /> : <Truck size={16} />}<span>{type}</span></label>)}</fieldset>
            {mutation.isError && <p className="field-error" role="alert">{mutation.error.message}</p>}
            <button className="primary-button save-button" type="submit" disabled={mutation.isPending || !ready}>{mutation.isPending ? <LoaderCircle size={17} className="spin" /> : <ClipboardCheck size={17} />}{mutation.isPending ? 'Guardando cotización…' : 'Generar y Guardar Cotización'}<ArrowRight size={16} /></button>
            <p className="privacy-note"><ShieldCheck size={13} /> Tus datos y tu cotización se guardan de forma segura.</p>
          </form>
        </div></aside>
      </div>
      <div className="bottom-promise"><Heart size={17} /><span>No solo hacemos postres. Creamos recuerdos dulces.</span><Heart size={17} /></div>
    </main><footer><span>© {new Date().getFullYear()} {BAKERY_NAME}</span><span>Pequeños caprichos, grandes momentos.</span><span className="footer-love">Hecho con amor <Heart size={12} /></span></footer>
    {help && <div className="modal-backdrop" onClick={() => setHelp(false)}><section className="help-modal" role="dialog" aria-modal="true" aria-label="Cómo funciona" onClick={(e) => e.stopPropagation()}><button className="modal-close" aria-label="Cerrar ayuda" onClick={() => setHelp(false)}><X size={20} /></button><h2>Un momento dulce, en tres pasos</h2><p>1. Agrega tus favoritos y ajusta las cantidades.</p><p>2. Completa tu nombre y los detalles de tu celebración.</p><p>3. Guarda tu cotización y compártela con la pastelería.</p><p className="sample-note">Los productos y precios actuales son de ejemplo. La cotización no confirma disponibilidad ni reserva tu pedido.</p><button className="primary-button" onClick={() => setHelp(false)}>¡Vamos a elegir!</button></section></div>}
    {receipt && <ReceiptModal receipt={receipt} onClose={() => setReceipt(null)} />}
  </div>;
}
function ReceiptModal({ receipt, onClose }: { receipt: Receipt; onClose: () => void }) {
  const url = whatsappUrl(receipt);
  useEffect(() => {
    const close = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', close);
    const previous = document.body.style.overflow; document.body.style.overflow = 'hidden';
    document.getElementById('receipt-close')?.focus();
    return () => { document.removeEventListener('keydown', close); document.body.style.overflow = previous; };
  }, [onClose]);
  return <div className="modal-backdrop"><section className="receipt-modal" role="dialog" aria-modal="true" aria-labelledby="receipt-title"><button className="modal-close" id="receipt-close" aria-label="Cerrar comprobante" onClick={onClose}><X size={20} /></button><div className="receipt-check"><Check size={27} /></div><span className="eyebrow">DULCES CAPRICHOS</span><h2 id="receipt-title">¡Tu cotización está lista!</h2><p>Un paso más cerca de tu momento dulce.</p><div className="receipt-reference">Cotización #{receipt.id.slice(0,8).toUpperCase()} · Guardada correctamente</div><h3>{receipt.cliente.nombre_cliente}</h3>{receipt.detalle.map((i) => <div className="receipt-line" key={i.id}><span><b>{i.cantidad} × {i.nombre}</b><small>{i.porciones_info} · {i.unidad} · {money(i.precio_unitario)} c/u</small></span><strong>{money(i.subtotal)}</strong></div>)}<div className="receipt-total"><span>Total</span><strong>{money(receipt.total)}</strong></div><div className="receipt-details"><p><b>Entrega:</b> {receipt.cliente.tipo_entrega}</p><p><b>Fecha del evento:</b> {receipt.cliente.fecha_evento || 'Por confirmar'}</p>{receipt.cliente.telefono && <p><b>Contacto:</b> {receipt.cliente.telefono}</p>}{receipt.cliente.notas && <p><b>Dedicatoria / notas:</b> {receipt.cliente.notas}</p>}</div>{url ? <a className="primary-button whatsapp-button" href={url} target="_blank" rel="noopener noreferrer"><MessageCircle size={19} />Enviar pedido por WhatsApp</a> : <><button className="primary-button whatsapp-button" disabled><MessageCircle size={19} />Enviar pedido por WhatsApp</button><p className="whatsapp-pending">El WhatsApp de la pastelería está pendiente de configurar.</p></>}<p className="receipt-disclaimer">Catálogo provisional. Esta cotización no confirma ni reserva el pedido.</p><button className="text-button" onClick={onClose}>Volver al cotizador</button></section></div>;
}
